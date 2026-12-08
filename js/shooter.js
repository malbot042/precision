// Tirador en primera persona: puntería, arma, disparo, retroceso y recarga.
//
// Modelo de puntería (todo en radianes):
//   - yaw/pitch: hacia dónde mira la cámara (ratón, flechas o primer dedo).
//   - sightAdj: desalineación de alza y guion. Sube distinta de cero cada vez que se encara, se mueve
//     con el salto del cañón y con el cansancio, y el tirador la corrige (WASD o segundo dedo).
//   - El disparo sale en la dirección de la cámara + sightAdj · sightLever() + holdOffset() + dispersión.
//   - En pantalla el arma gira sightAdj · SIGHT_GAIN sobre el alza: el guion se ve ir hacia donde irá el disparo.
// El arma se dibuja en una escena aparte (vmScene/vmCamera) encima de la galería.
import * as THREE from 'three';
import { PISTOL, buildPistol } from './weapon.js';
import { hitTarget, resetTarget, BLACK_RADIUS } from './target.js';
import * as Audio from './audio.js';

const $ = id => document.getElementById(id);
const BASE_FOV = 75;       // campo de visión sin encarar (grados)
export const EYE = 1.65;          // altura de los ojos, de pie (m)
const SENS = 1;            // sensibilidad del ratón
// Apuntado con flechas (rad/s): empieza fino, para afinar con toques cortos (un toque de 80 ms mueve unos
// 0,25 mrad, 6 mm a 25 m), y acelera si se mantiene la tecla, para recorrer distancias largas.
const ARROW_MIN = 0.003, ARROW_MAX = 0.08, ARROW_RAMP = 1.2; // velocidad inicial, máxima y segundos hasta alcanzarla
const SIGHT_GAIN = 7;      // cuánto se exagera en pantalla la desalineación de las miras
// Pie de negro: línea de blanco que se deja ver entre la punta del guion y el círculo negro (rad).
// Es un ángulo, no una medida sobre la tarjeta, para que la línea se vea igual de fina a cualquier distancia
// (1,8 mrad son 4,5 cm a 25 m y 1,8 cm a 10 m).
export const HOLD_GAP = 0.0018;
const HOLD_REST = 6;       // segundos de encare antes de empezar a cansarse
const AIM_YAW = 0.3, AIM_PITCH = 0.25; // límites de la puntería (rad): no se puede girar a mirar la galería

// Textura radial para los sprites de polvo y fogonazo
function makeSpriteTex(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner); g.addColorStop(1, outer);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const DUST_TEX = makeSpriteTex('rgba(200,180,140,0.9)', 'rgba(200,180,140,0)');
const FLASH_TEX = makeSpriteTex('rgba(255,250,210,1)', 'rgba(255,150,30,0)');

export class Shooter {
  constructor(app) {
    this.app = app;
    this.camera = app.camera;
    this.weapon = PISTOL;
    this.yaw = 0; this.pitch = 0;
    this.recoilPitch = 0; this.recoilYaw = 0;
    this.ads = false; this.adsHold = false; this.adsT = 0; // encare: conmutado (Z/botón), mantenido (clic der.) y transición 0-1
    this.kick = 0;                  // retroceso visual del arma 0-1
    this.sightAdj = { x: 0, y: 0 }; // desalineación de miras (deriva/alza), se corrige con WASD
    this.aimTime = 0;               // tiempo continuo apuntando (para la respiración)
    this.fatigue = 0;               // cansancio 0-1: sube al mantener el encare y con cada disparo sin bajar el arma
    this.wasAiming = false;
    this.driftAng = 0;              // dirección hacia la que se van las miras con el cansancio
    this.demo = false;              // tutorial: sin desalineación ni cansancio automáticos
    this.reloading = null;          // { t, dur } mientras se recarga
    this.lastShot = -1;             // instante del último disparo (cadencia)
    this.time = 0;
    this.mag = PISTOL.capacity;     // cartuchos en el cargador
    this.effects = [];              // sprites de polvo en curso
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 450;

    // Escena del arma (se renderiza encima de la galería)
    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(55, 1, 0.005, 10);
    this.vmScene.add(new THREE.HemisphereLight(0xdde8ff, 0x8a7a60, 2.6));
    const d = new THREE.DirectionalLight(0xffffff, 3.2);
    d.position.set(0.6, 1, 1.2);
    this.vmScene.add(d);
    this.holder = new THREE.Group();
    this.vmScene.add(this.holder);
    this.model = buildPistol(PISTOL);
    this.holder.add(this.model);
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: FLASH_TEX, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.flash.scale.setScalar(0.12);
    this.flash.visible = false;
    this.flash.position.set(0, this.model.userData.muzzleY, this.model.userData.muzzleZ - 0.04);
    this.model.add(this.flash);
    this.flashLight = new THREE.PointLight(0xffb060, 0, 12, 2);
    app.scene.add(this.flashLight);

    this.updateHUD();
  }

  // Mueve la puntería (dx, dy en píxeles de ratón); más fino cuanto más zoom.
  // Solo con el arma encarada: sin encarar, la vista queda fija al frente.
  look(dx, dy) {
    if (!this.isAiming()) return;
    const s = SENS * 0.0022 / Math.max(1, this.currentZoom() * 0.85);
    this.aimBy(-dx * s, -dy * s);
  }
  // Desplaza la puntería dentro de sus límites
  aimBy(dyaw, dpitch) {
    this.yaw = THREE.MathUtils.clamp(this.yaw + dyaw, -AIM_YAW, AIM_YAW);
    this.pitch = THREE.MathUtils.clamp(this.pitch + dpitch, -AIM_PITCH, AIM_PITCH);
  }
  // Se puede disparar solo con el arma ya encarada
  canFire() { return this.isAiming() && this.adsT >= 0.8 && !this.reloading; }

  // Centrado del arma: ángulo (rad) que el impacto sube sobre la punta del guion.
  //  - «pie de negro»: se apunta justo por debajo del círculo negro, dejando ver una línea fina de blanco
  //    entre el guion y el negro (HOLD_GAP), y el disparo va al 10: sube un radio del negro, a la distancia
  //    de la diana, más esa línea.
  //  - «centro»: el disparo va donde apunta la punta del guion.
  holdOffset() {
    const { hold, distance } = this.app.settings;
    if (hold !== 'six') return 0;
    return BLACK_RADIUS / Math.hypot(distance, EYE - this.app.cardCenterY) + HOLD_GAP;
  }

  // Corrige la alineación de las miras (rad): x a la derecha, y hacia arriba
  adjustSights(dx, dy) {
    const lim = 0.03;
    this.sightAdj.x = THREE.MathUtils.clamp(this.sightAdj.x + dx, -lim, lim);
    this.sightAdj.y = THREE.MathUtils.clamp(this.sightAdj.y + dy, -lim, lim);
  }

  // Cuánto desvía el disparo una desalineación de miras (rad de disparo por rad de desalineación).
  // Dos partes que se suman:
  //  1. Lo que el guion se ve desplazado en pantalla. El dibujo exagera la desalineación (SIGHT_GAIN), y
  //     si el disparo se desviara menos que eso, bastaría con poner el guion sobre la diana, aunque
  //     estuviera fuera de la ranura, para dar un 10. Con esta parte, el disparo va como poco a donde
  //     se ve el guion.
  //  2. Un castigo más allá del guion, en la misma dirección: cada mrad de desalineación mueve el impacto
  //     9 cm + 0,3 cm por metro de distancia (9,3 cm a 1 m, 12 cm a 10 m, 16,5 cm a 25 m).
  // Así, con el guion sobre el punto de mira pero mal centrado en la ranura, a 10 m:
  //   un cuarto de la luz fuera del centro (0,23 mrad) → 2,8 cm → 10 justo
  //   a media luz (0,45 mrad)                          → 5,4 cm → 9
  //   tocando el lado de la ranura (0,9 mrad)          → 10,8 cm → 6
  sightLever() {
    const d = this.app.settings.distance;
    const half = c => Math.tan(THREE.MathUtils.degToRad(c.fov / 2));
    const front = this.weapon.look.slideLen - 0.014; // del eje de giro (trasera de la corredera) al guion
    const seen = SIGHT_GAIN * front / (this.model.userData.adsDist + front) * half(this.camera) / half(this.vmCamera);
    return seen + (0.09 + 0.003 * d) / (0.001 * d);
  }

  // Desalinea las miras una cantidad (rad) en una dirección al azar
  misalign(amount) {
    const a = Math.random() * Math.PI * 2;
    this.adjustSights(Math.cos(a) * amount, Math.sin(a) * amount);
  }

  // Zoom de la cámara según el encare, y si el tirador quiere encarar
  currentZoom() { return 1 + (this.weapon.zoom - 1) * this.adsT; }
  isAiming() { return this.ads || this.adsHold; }

  // Empieza la recarga (dura weapon.reload segundos); baja el arma mientras tanto
  startReload() {
    const w = this.weapon;
    if (this.reloading || this.mag >= w.capacity) return;
    this.ads = false;
    this.reloading = { t: 0, dur: w.reload };
    this.mag = 0;
    Audio.reloadSound(0);
    this.updateHUD();
  }

  // ---------------- Disparo ----------------
  // Dispara: comprueba cadencia y cartuchos, traza el disparo contra la galería y la diana,
  // puntúa, y aplica retroceso, salto de miras y cansancio
  fire() {
    const w = this.weapon;
    if (!this.canFire()) return; // sin encarar no hay disparo
    if (this.time - this.lastShot < w.minInterval) return;
    if (this.mag <= 0) { Audio.dryClick(); this.app.toast('Vacío — R para recargar'); return; }
    this.mag--;
    this.lastShot = this.time;
    Audio.gunshot(w.loud);

    const spreadM = w.spread; // dispersión propia del arma (mrad)

    this.camera.updateMatrixWorld();
    const origin = new THREE.Vector3().setFromMatrixPosition(this.camera.matrixWorld);
    const r = spreadM / 1000 * 0.5 * Math.sqrt(Math.random());
    const a = Math.random() * Math.PI * 2;
    // la desalineación de miras (alza/deriva) desvía el disparo; el centrado del arma lo sube a «pie de negro»
    const lever = this.sightLever();
    const dir = new THREE.Vector3(Math.cos(a) * r + this.sightAdj.x * lever, Math.sin(a) * r + this.sightAdj.y * lever + this.holdOffset(), -1).normalize().applyQuaternion(this.camera.quaternion);
    this.raycaster.set(origin, dir);
    let ring = null;
    for (const h of this.raycaster.intersectObjects(this.app.shootables, false)) {
      const info = h.object.userData.hit;
      if (!info) continue;
      if (info.kind === 'paper') {
        ring = hitTarget(info.state, h.point, w.holeR);
        if (ring == null) continue;
        break;
      }
      // superficie dura: polvo
      const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
      this.spawnEffect(h.point.clone().addScaledVector(n, 0.03), DUST_TEX, info.ground ? 0.35 : 0.18, 0.6);
      break;
    }
    this.app.shotFired(ring);

    // Retroceso / salto de cañón: desplazamiento aleatorio (nunca cae en el mismo sitio)
    const kickForce = w.recoil * 1.6;
    const dp = kickForce * (0.45 + (Math.random() - 0.5) * 1.1); // arriba/abajo
    const dy = (Math.random() - 0.5) * kickForce * 1.1;          // izquierda/derecha
    this.recoilPitch += dp; // salto que se recupera
    this.recoilYaw += dy;
    // desplazamiento residual leve: la mira no vuelve exactamente al mismo punto
    this.aimBy(dy * 0.2, dp * 0.2);
    // el salto del cañón desalinea las miras, más cuanto más cansado; y cada disparo sin bajar el arma cansa
    this.misalign((0.0003 + Math.random() * 0.0003) * (1 + 1.5 * this.fatigue));
    if (!this.demo) this.fatigue = Math.min(1, this.fatigue + 0.2);
    this.kick = 1;
    this.flash.visible = true;
    this.flash.material.rotation = Math.random() * Math.PI;
    this.flashT = 0.04;
    this.flashLight.intensity = 6;
    this.flashLight.position.copy(origin);

    this.updateHUD();
  }

  // Sprite que crece y se desvanece (polvo del impacto en suelo o pared)
  spawnEffect(point, tex, size, life) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    s.position.copy(point);
    s.scale.setScalar(size * 0.4);
    this.app.scene.add(s);
    this.effects.push({ s, t: 0, life, size });
  }

  // Diana nueva: tarjeta limpia y casillero a cero
  resetTarget() {
    resetTarget(this.app.target);
    this.app.last = null;
    this.app.shots = [];
    this.updateHUD();
  }

  // ---------------- Bucle ----------------
  // Un fotograma: entrada por teclado, encare, cansancio, retroceso, recarga, respiración, cámara y efectos.
  // keys: conjunto de códigos de tecla pulsados (vacío si la entrada está bloqueada)
  update(dt, keys) {
    this.time += dt;
    const w = this.weapon;

    // Apuntado con flechas (solo con el arma encarada)
    const aiming = this.isAiming();
    if (aiming) {
      const ax = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0);
      const ay = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
      this.arrowHold = ax || ay ? (this.arrowHold || 0) + dt : 0;
      const k = Math.min(1, this.arrowHold / ARROW_RAMP);
      const aimSpeed = (ARROW_MIN + (ARROW_MAX - ARROW_MIN) * k * k) * dt;
      this.aimBy(ax * aimSpeed, ay * aimSpeed);
    } else this.arrowHold = 0;

    // Al apuntar, WASD ajusta la alineación de las miras (alza/deriva)
    // (W sube el guion, S lo baja, D lo lleva a la derecha y A a la izquierda)
    if (aiming) {
      const step = 0.0012 * dt;
      this.adjustSights(
        ((keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0)) * step,
        ((keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0)) * step);
    }

    // Encarar y cansancio
    if (!this.demo) {
      // cada vez que se encara, las miras suben desalineadas (más si se está cansado): hay que centrarlas
      if (aiming && !this.wasAiming) {
        this.sightAdj.x = this.sightAdj.y = 0;
        this.misalign((0.0005 + Math.random() * 0.0005) * (1 + 0.6 * this.fatigue));
      }
      if (aiming) {
        // pasado un tiempo de encare el brazo se cansa: las miras se van solas y el arma tiembla
        if (this.aimTime > HOLD_REST) this.fatigue = Math.min(1, this.fatigue + dt / 10);
        this.driftAng += (Math.random() - 0.5) * dt * 4;
        const drift = 0.0003 * this.fatigue * dt;
        this.adjustSights(Math.cos(this.driftAng) * drift, Math.sin(this.driftAng) * drift);
      } else {
        this.fatigue = Math.max(0, this.fatigue - dt * 0.3); // bajar el arma descansa
      }
    }
    this.wasAiming = aiming;

    // Encare (ADS)
    const adsTarget = this.isAiming() && !this.reloading ? 1 : 0;
    this.adsT += (adsTarget - this.adsT) * (1 - Math.exp(-dt * 9));
    if (Math.abs(this.adsT - adsTarget) < 0.002) this.adsT = adsTarget;

    // Recuperación de retroceso
    const k = w.recover * 14;
    this.recoilPitch *= Math.exp(-dt * k);
    this.recoilYaw *= Math.exp(-dt * k);
    this.kick *= Math.exp(-dt * 16);

    // Recarga
    if (this.reloading) {
      this.reloading.t += dt;
      if (this.reloading.t >= this.reloading.dur) {
        this.mag = w.capacity;
        this.reloading = null;
        Audio.reloadSound(1);
        this.updateHUD();
      }
    }

    // Respiración al apuntar: movimiento leve que crece con el tiempo en mira; se reinicia al desencarar
    if (this.isAiming() && this.adsT > 0.5) this.aimTime += dt;
    else this.aimTime = 0;
    const breathK = Math.min(1, this.aimTime / 6);
    const breathP = Math.sin(this.time * 1.7) * 0.0006 * breathK;
    const breathY = Math.sin(this.time * 0.85 + 0.8) * 0.0003 * breathK;
    // temblor del brazo cansado: rápido e irregular, crece con el cansancio
    const trem = 0.0011 * this.fatigue * Math.min(1, this.adsT * 2);
    const tremP = (Math.sin(this.time * 23.1) + Math.sin(this.time * 37.7 + 1.3)) * 0.5 * trem;
    const tremY = (Math.sin(this.time * 19.3 + 0.7) + Math.sin(this.time * 41.9)) * 0.5 * trem;

    // Cámara
    this.camera.position.set(0, EYE, 0); // el tirador no se mueve del puesto
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.pitch + this.recoilPitch + breathP + tremP, this.yaw + this.recoilYaw + breathY + tremY, 0);
    const fov = BASE_FOV / this.currentZoom();
    if (Math.abs(this.camera.fov - fov) > 0.01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }

    this.updateViewModel();

    // Efectos
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.flash.visible = false; }
    this.flashLight.intensity *= Math.exp(-dt * 40);
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.t += dt;
      const k2 = e.t / e.life;
      e.s.scale.setScalar(e.size * (0.4 + k2));
      e.s.material.opacity = 1 - k2;
      if (k2 >= 1) { this.app.scene.remove(e.s); e.s.material.dispose(); this.effects.splice(i, 1); }
    }

    // FOV del arma: al apuntar se «acerca» para ver mejor alza y guion
    const vmFov = 55 + (this.model.userData.vmAds - 55) * this.adsT;
    if (Math.abs(this.vmCamera.fov - vmFov) > 0.01) { this.vmCamera.fov = vmFov; this.vmCamera.updateProjectionMatrix(); }
    // Indicador de aguante y cansancio, en una sola barra:
    //  - sin cansancio: verde, llena al encarar, y se vacía hacia atrás durante los HOLD_REST segundos de aguante;
    //  - con cansancio: naranja, se llena con el cansancio, y roja desde el 60 %.
    const tired = this.fatigue > 0;
    const pct = Math.round((tired ? this.fatigue : 1 - Math.min(1, this.aimTime / HOLD_REST)) * 100);
    const state = tired ? (pct >= 60 ? 'high' : 'tired') : '';
    if (pct !== this.barPct || state !== this.barState) {
      this.barPct = pct; this.barState = state;
      const bar = $('fatigue');
      bar.style.width = pct + '%';
      bar.parentElement.classList.toggle('tired', state === 'tired');
      bar.parentElement.classList.toggle('high', state === 'high');
    }
  }

  // Coloca el arma ante la cámara: de la cadera a la línea de mira según adsT, con retroceso,
  // desalineación de miras y gesto de recarga
  updateViewModel() {
    const ud = this.model.userData;
    const S = ud.sightLine;
    const hip = new THREE.Vector3(0.14, -0.15 - S, -0.4);
    const ads = new THREE.Vector3(0, -S, -ud.adsDist);
    const p = hip.lerp(ads, this.adsT);
    // retroceso visual
    p.z += this.kick * 0.035;
    p.y += this.kick * 0.01;
    let rx = this.kick * 0.22;
    let ry = (1 - this.adsT) * 0.04;
    // desalineación de miras: el arma gira sobre el alza, que sigue ante el ojo, y el guion se va hacia
    // donde irá el disparo (guion a la derecha o alto → disparo a la derecha o alto). Exagerada para verla.
    rx += this.sightAdj.y * SIGHT_GAIN * this.adsT;
    ry -= this.sightAdj.x * SIGHT_GAIN * this.adsT;
    // recarga
    if (this.reloading) {
      const c = Math.sin(Math.min(1, this.reloading.t / this.reloading.dur) * Math.PI);
      rx -= 0.5 * c; p.y -= 0.08 * c; ry += 0.3 * c;
    }
    // corredera atrás en vacío
    this.model.getObjectByName('slide').position.z = this.mag === 0 ? 0.03 : this.kick * 0.03;
    this.holder.position.copy(p);
    this.holder.rotation.set(rx, ry, 0);
  }

  // Cartuchos y calibre, y refresca el tablero
  updateHUD() {
    const w = this.weapon;
    $('ammo').innerHTML = `<b>${this.mag}</b> / ${w.capacity}${this.reloading ? ' <span class="rl">recargando…</span>' : ''}`;
    $('wname').textContent = w.caliber;
    this.app.updateScore();
  }
}
