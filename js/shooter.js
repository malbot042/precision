// Tirador en primera persona: puntería, arma, disparo, retroceso, recarga y serie cronometrada.
import * as THREE from 'three';
import { PISTOL, buildPistol } from './weapon.js';
import { hitTarget, resetTarget, BLACK_RADIUS } from './target.js';
import * as Audio from './audio.js';

const $ = id => document.getElementById(id);
const BASE_FOV = 75;
export const EYE = 1.65;          // altura de los ojos, de pie (m)
const SENS = 1;            // sensibilidad del ratón
const ARROW_SENS = 1;      // velocidad de apuntado con flechas
export const SERIES = 10;  // disparos de una serie
const SIGHT_GAIN = 5;      // cuánto se exagera en pantalla la desalineación de las miras
const HOLD_REST = 6;       // segundos de encare antes de empezar a cansarse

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
    this.pos = new THREE.Vector3(0, 0, 0);
    this.yaw = 0; this.pitch = 0;
    this.recoilPitch = 0; this.recoilYaw = 0;
    this.ads = false; this.adsHold = false; this.adsT = 0;
    this.kick = 0;
    this.sightAdj = { x: 0, y: 0 }; // desalineación de miras (deriva/alza), se corrige con WASD
    this.aimTime = 0;               // tiempo continuo apuntando (para la respiración)
    this.fatigue = 0;               // cansancio 0-1: sube al mantener el encare y con cada disparo sin bajar el arma
    this.wasAiming = false;
    this.driftAng = 0;              // dirección hacia la que se van las miras con el cansancio
    this.demo = false;              // tutorial: sin desalineación ni cansancio automáticos
    this.reloading = null;
    this.lastShot = -1;
    this.time = 0;
    this.mag = PISTOL.capacity;
    this.effects = [];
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

    // serie cronometrada: free (práctica libre) → ready (standby) → running
    this.run = { state: 'free', t0: 0, lastShot: 0, shots: 0, timer: null };
    this.updateHUD();
  }

  look(dx, dy) {
    const s = SENS * 0.0022 / Math.max(1, this.currentZoom() * 0.85);
    this.yaw -= dx * s;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * s, -1.45, 1.45);
  }

  // Centrado del arma: ángulo (rad) que el impacto sube sobre la punta del guion.
  //  - «pie de negro»: se apunta al borde inferior del círculo negro (se ve entero sobre las miras) y el
  //    disparo va al 10, así que sube un radio del negro a la distancia de la diana.
  //  - «centro»: el disparo va donde apunta la punta del guion.
  holdOffset() {
    const { hold, distance } = this.app.settings;
    if (hold !== 'six') return 0;
    return BLACK_RADIUS / Math.hypot(distance, EYE - this.app.cardCenterY);
  }

  // Corrige la alineación de las miras (rad): x a la derecha, y hacia arriba
  adjustSights(dx, dy) {
    const lim = 0.03;
    this.sightAdj.x = THREE.MathUtils.clamp(this.sightAdj.x + dx, -lim, lim);
    this.sightAdj.y = THREE.MathUtils.clamp(this.sightAdj.y + dy, -lim, lim);
  }

  // Desalinea las miras una cantidad (rad) en una dirección al azar
  misalign(amount) {
    const a = Math.random() * Math.PI * 2;
    this.adjustSights(Math.cos(a) * amount, Math.sin(a) * amount);
  }

  currentZoom() { return 1 + (this.weapon.zoom - 1) * this.adsT; }
  isAiming() { return this.ads || this.adsHold; }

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
  fire() {
    const w = this.weapon;
    if (this.run.state === 'ready') { this.app.toast('¡Espera al «Ya»!'); return; }
    if (this.run.state === 'stopped') return; // «Alto»: ya no se dispara
    if (this.reloading) return;
    if (this.time - this.lastShot < w.minInterval) return;
    if (this.mag <= 0) { Audio.dryClick(); this.app.toast('Vacío — R para recargar'); return; }
    this.mag--;
    this.lastShot = this.time;
    Audio.gunshot(w.loud);

    // Dispersión total (mrad): la del arma, más una penalización si no se apunta con las miras
    let spreadM = w.spread;
    if (!this.isAiming() || this.adsT < 0.8) spreadM += 6;

    this.camera.updateMatrixWorld();
    const origin = new THREE.Vector3().setFromMatrixPosition(this.camera.matrixWorld);
    const r = spreadM / 1000 * 0.5 * Math.sqrt(Math.random());
    const a = Math.random() * Math.PI * 2;
    // la desalineación de miras (alza/deriva) desvía el disparo; el centrado del arma lo sube a «pie de negro»
    const dir = new THREE.Vector3(Math.cos(a) * r + this.sightAdj.x, Math.sin(a) * r + this.sightAdj.y + this.holdOffset(), -1).normalize().applyQuaternion(this.camera.quaternion);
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
    this.pitch = THREE.MathUtils.clamp(this.pitch + dp * 0.2, -1.45, 1.45);
    this.yaw += dy * 0.2;
    // el salto del cañón desalinea las miras, más cuanto más cansado; y cada disparo sin bajar el arma cansa
    this.misalign((0.0004 + Math.random() * 0.0005) * (1 + 1.5 * this.fatigue));
    if (!this.demo) this.fatigue = Math.min(1, this.fatigue + 0.2);
    this.kick = 1;
    this.flash.visible = true;
    this.flash.material.rotation = Math.random() * Math.PI;
    this.flashT = 0.04;
    this.flashLight.intensity = 6;
    this.flashLight.position.copy(origin);

    if (this.run.state === 'running') {
      this.run.shots++;
      this.run.lastShot = (performance.now() - this.run.t0) / 1000;
      if (this.seriesComplete()) {
        clearTimeout(this.autoFinish);
        this.autoFinish = setTimeout(() => { if (this.run.state === 'running' && this.seriesComplete()) this.finishRun(); }, 600);
      }
    }
    this.updateHUD();
  }

  spawnEffect(point, tex, size, life) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    s.position.copy(point);
    s.scale.setScalar(size * 0.4);
    this.app.scene.add(s);
    this.effects.push({ s, t: 0, life, size });
  }

  // ---------------- Serie cronometrada ----------------
  seriesComplete() { return this.app.target.hits.length >= SERIES; }

  resetTarget() {
    this.cancelRun();
    resetTarget(this.app.target);
    this.app.last = null;
    this.updateHUD();
  }

  makeReady() {
    if (this.run.state === 'running') { this.finishRun(); return; }
    if (this.run.state === 'ready' || this.run.state === 'stopped') return;
    resetTarget(this.app.target);
    this.app.last = null;
    this.yaw = this.pitch = 0;
    this.recoilPitch = this.recoilYaw = 0;
    this.fatigue = 0;
    this.mag = this.weapon.capacity;
    this.reloading = null;
    this.run.state = 'ready';
    this.run.shots = 0;
    // Órdenes de galería: «Atención»… «¡Ya!» (con pitido) y empieza a contar el tiempo
    this.app.command('Atención');
    const delay = 2000 + Math.random() * 2500;
    this.run.timer = setTimeout(() => {
      this.run.state = 'running';
      this.run.t0 = performance.now();
      this.run.lastShot = 0;
      Audio.timerBeep();
      this.app.command('¡Ya!');
      this.run.timer = setTimeout(() => this.app.setRunMsg(''), 900);
    }, delay);
    this.updateHUD();
  }

  // El tiempo se para en el último disparo. Cuentan los 10 mejores impactos; cada disparo que falte, −10.
  finishRun() {
    clearTimeout(this.autoFinish);
    if (this.run.state !== 'running') return;
    clearTimeout(this.run.timer);
    this.run.state = 'stopped';
    const time = this.run.lastShot || (performance.now() - this.run.t0) / 1000;
    const best = [...this.app.target.hits].sort((a, b) => b - a).slice(0, SERIES);
    const miss = SERIES - best.length;
    const points = Math.max(0, best.reduce((s, v) => s + v, 0) - miss * 10);
    const result = { time, best, miss, points, shots: this.run.shots };
    // Órdenes de galería: «¡Alto!»… «Descarguen», y después el resultado
    this.ads = false;
    this.app.command('¡Alto!');
    this.run.timer = setTimeout(() => {
      this.app.command('Descarguen');
      this.run.timer = setTimeout(() => {
        this.run.state = 'free';
        this.app.setRunMsg('');
        this.app.showResults(result);
        this.updateHUD();
      }, 1600);
    }, 1300);
    this.updateHUD();
  }

  cancelRun() {
    clearTimeout(this.run.timer);
    clearTimeout(this.autoFinish);
    this.run.state = 'free';
    this.app.setRunMsg('');
  }

  // ---------------- Bucle ----------------
  update(dt, keys) {
    this.time += dt;
    const w = this.weapon;

    // Apuntado con flechas
    const aimSpeed = 1.5 / Math.max(1, this.currentZoom() * 0.8) * ARROW_SENS;
    if (keys.has('ArrowLeft')) this.yaw += aimSpeed * dt;
    if (keys.has('ArrowRight')) this.yaw -= aimSpeed * dt;
    if (keys.has('ArrowUp')) this.pitch = Math.min(1.45, this.pitch + aimSpeed * dt);
    if (keys.has('ArrowDown')) this.pitch = Math.max(-1.45, this.pitch - aimSpeed * dt);

    // Al apuntar, WASD ajusta la alineación de las miras (alza/deriva)
    // (W sube el guion, S lo baja, D lo lleva a la derecha y A a la izquierda)
    const aiming = this.isAiming();
    if (aiming) {
      const step = 0.0025 * ARROW_SENS * dt;
      this.adjustSights(
        ((keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0)) * step,
        ((keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0)) * step);
    }

    // Encarar y cansancio
    if (!this.demo) {
      // cada vez que se encara, las miras suben desalineadas (más si se está cansado): hay que centrarlas
      if (aiming && !this.wasAiming) {
        this.sightAdj.x = this.sightAdj.y = 0;
        this.misalign((0.0008 + Math.random() * 0.0008) * (1 + 0.6 * this.fatigue));
      }
      if (aiming) {
        // pasado un tiempo de encare el brazo se cansa: las miras se van solas y el arma tiembla
        if (this.aimTime > HOLD_REST) this.fatigue = Math.min(1, this.fatigue + dt / 10);
        this.driftAng += (Math.random() - 0.5) * dt * 4;
        const drift = 0.0005 * this.fatigue * dt;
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
    this.camera.position.set(this.pos.x, EYE, this.pos.z);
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
    if (this.run.state === 'running') $('timer').textContent = ((performance.now() - this.run.t0) / 1000).toFixed(2);
    // indicador de cansancio
    const pct = Math.round(this.fatigue * 100);
    if (pct !== this.fatiguePct) { this.fatiguePct = pct; $('fatigue').style.width = pct + '%'; $('fatigue').parentElement.classList.toggle('high', pct >= 60); }
  }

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

  updateHUD() {
    const w = this.weapon;
    $('ammo').innerHTML = `<b>${this.mag}</b> / ${w.capacity}${this.reloading ? ' <span class="rl">recargando…</span>' : ''}`;
    $('wname').textContent = w.caliber;
    if (this.run.state !== 'running') $('timer').textContent = { ready: 'ATENCIÓN', stopped: 'ALTO' }[this.run.state] || 'LIBRE';
    this.app.updateScore();
  }
}
