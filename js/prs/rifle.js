// Tirador con carabina y visor (modalidad PRS): tendido, en mesa o de pie con trípode (POSITIONS).
//
// Modelo de puntería (radianes y mil; 1 mil = 1 mrad = 10 cm a 100 m):
//   - yaw/pitch: hacia dónde mira la cámara. Se mueve con el ratón, las flechas o el 1.er dedo, con visor o sin él
//     (sin visor, para buscar el blanco; con visor, para afinar).
//   - El centro de la retícula es siempre el centro de la pantalla; la respiración, el temblor y el retroceso
//     mueven la cámara, y con ella la retícula sobre el blanco.
//   - Disparo: se sigue la trayectoria en tramos de 2 m; a x metros la bala está, respecto a la cruz, en mil:
//       arriba  = elevación de la torreta − caída(x)                    (+ dispersión)
//       derecha = deriva de la torreta + deriva del viento cruzado(x)   (+ dispersión)
//     El impacto llega tras el tiempo de vuelo; el sonido del acero, además, tras la vuelta del sonido.
//   - Inclinación del arma (cant, Mayús + ← →, o dos dedos girando): gira la retícula y, con ella, las torretas y
//     el ángulo del cañón, pero no la gravedad; así la elevación marcada lleva el impacto hacia el lado inclinado.
//   - Visor de 4 a 16 aumentos con retícula en mil en primer plano focal: las marcas miden lo mismo a
//     cualquier aumento. Campo real del visor: 22° / aumentos.
import * as THREE from 'three';
import { RIFLE, buildRifle } from './model.js';
import { boreMil, gravityMil, driftMil, timeOfFlight } from './ballistics.js';
import * as Audio from '../audio.js';
import { $ } from '../common.js';

// Posiciones de tiro. Con bípode (tendido y en mesa) el arma pesa en el apoyo y la cruz apenas se mueve; en el
// trípode el tirador sostiene parte del peso de pie.
// eye: altura de los ojos (m) · breath: respiración [vertical, horizontal] (mil que se mueve la cruz de la pausa
// al pecho lleno) · sway: vaivén lento del cuerpo (mil) · trem: temblor (mil) · kick: retroceso relativo.
// Respiración, vaivén y temblor son los máximos: se aplican en una fracción (ver steadiness) que crece con la
// distancia a lo que hay bajo la cruz y con los aumentos.
export const POSITIONS = {
  prone: { label: 'Tendido', eye: 0.3, breath: [1.1, 0.3], sway: 0, trem: 0.5, kick: 1,
    note: 'Tendido sobre la esterilla, con la carabina en el bípode: muy estable.' },
  bench: { label: 'Mesa', eye: 1.2, breath: [0.8, 0.24], sway: 0, trem: 0.4, kick: 0.9,
    note: 'Sentado ante una mesa de tiro, con la carabina en el bípode: la más estable.' },
  tripod: { label: 'Trípode', eye: 1.55, breath: [1.8, 0.6], sway: 0.35, trem: 1.2, kick: 1.6,
    note: 'De pie con la carabina en un trípode, como en las barricadas de PRS: la cruz se mueve más.' },
};
// Movimiento de la cruz: fracción de los máximos de POSITIONS. Nada a 25 m o menos con 4 aumentos; crece por igual
// con la distancia (hasta 200 m) y con los aumentos (hasta 16), y como mucho llega a SHAKE_MAX: siempre leve.
const SHAKE_MAX = 0.15;
function steadiness(dist, zoom) {
  const kd = THREE.MathUtils.clamp((dist - 25) / 175, 0, 1), kz = THREE.MathUtils.clamp((zoom - 4) / 12, 0, 1);
  return SHAKE_MAX * (kd + kz) / 2;
}
const SCREEN_CENTER = new THREE.Vector2(0, 0);
const BASE_FOV = 55;           // campo de visión sin visor (grados)
const TFOV = 22;               // campo real del visor por aumento (grados · aumentos)
// radio del círculo del visor, en fracción del lado corto de la pantalla: en pantallas pequeñas (móvil) más grande,
// aunque el borde se salga un poco por los lados, para que un mil se vea mayor (el campo real no cambia)
const scopeR = (w, h) => (Math.min(w, h) < 600 ? 0.58 : 0.46) * Math.min(w, h);
// Ciclo de respiración de BREATH_T s: inspirar, espirar y una pausa con el pecho vacío (el momento de disparar).
// Devuelve de 0 (pausa) a 1 (pecho lleno), con transiciones suaves.
const BREATH_T = 5.2;
function breathCurve(t) {
  const p = (t % BREATH_T) / BREATH_T, s = x => x * x * (3 - 2 * x);
  if (p < 0.34) return s(p / 0.34);              // inspirar
  if (p < 0.68) return 1 - s((p - 0.34) / 0.34); // espirar
  return 0;                                      // pausa
}
const AIM_YAW = 0.2, AIM_PITCH = 0.1; // límites de la puntería (rad)
const CANT_MAX = 20, CANT_RATE = 8;   // inclinación del arma: límite (grados) y velocidad con Mayús + flechas (grados/s)
// el arma apoyada (suelo, mesa o trípode) no queda a nivel: al empezar y en cada recarga toma una inclinación al azar
// entre −CANT_RAND y +CANT_RAND grados, que hay que corregir con el nivel
const CANT_RAND = 5;
const randomCant = () => (Math.random() * 2 - 1) * CANT_RAND;
// Polvo del impacto en tierra: núcleo denso de color tierra, para que destaque sobre la hierba y el talud
const DUST_TEX = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(105,80,52,1)'); g.addColorStop(0.45, 'rgba(120,92,60,0.85)'); g.addColorStop(1, 'rgba(140,110,75,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

const gauss = () => { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); };

export class Rifle {
  constructor(app) {
    this.app = app;
    this.camera = app.camera;
    this.weapon = RIFLE;
    this.yaw = 0; this.pitch = 0;
    this.recoilPitch = 0; this.recoilYaw = 0;
    this.ads = false; this.adsHold = false; this.adsT = 0; // mirar por el visor: conmutado (Z), mantenido (clic der.) y transición
    this.kick = 0;
    this.zoom = 8;                  // aumentos del visor
    this.elev = 0; this.wind = 0;   // torretas (mil): elevación (+ sube el impacto) y deriva (+ lo lleva a la derecha)
    this.cant = randomCant();       // inclinación del arma sobre el eje del cañón (grados, + = arriba hacia la derecha); al azar al empezar
    this.aimDist = 100; this.aimDistT = 0; // distancia a lo que hay bajo la cruz (m), medida cada 0,15 s
    this.pos = POSITIONS.prone;     // posición de tiro (setPosition)
    this.demo = false;              // tutorial: sin temblor ni dispersión
    this.reloading = null;
    this.lastShot = -10; this.boltT = 1;
    this.time = 0;
    this.rounds = RIFLE.capacity;
    this.pending = [];              // disparos en vuelo: { t, hit, dist }
    this.effects = [];
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 400;

    // Escena del arma (encima del campo, sin visor)
    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(50, 1, 0.01, 10);
    this.vmScene.add(new THREE.HemisphereLight(0xe8f0ff, 0x6a7a50, 2.4));
    const sun = new THREE.DirectionalLight(0xffffff, 2.8);
    sun.position.set(0.5, 1, 0.6);
    this.vmScene.add(sun);
    this.holder = new THREE.Group();
    this.vmScene.add(this.holder);
    this.model = buildRifle();
    this.holder.add(this.model);

    this.scopeCanvas = $('scope');
    this.updateHUD();
  }

  // Cambia la posición de tiro: altura de los ojos, apoyo de la carabina y estabilidad
  setPosition(key) {
    this.pos = POSITIONS[key] || POSITIONS.prone;
    this.model.getObjectByName('bipod').visible = this.pos !== POSITIONS.tripod;
    this.model.getObjectByName('tripod').visible = this.pos === POSITIONS.tripod;
  }
  get eye() { return this.pos.eye; }

  isAiming() { return this.ads || this.adsHold; }
  scoped() { return this.adsT > 0.5; }
  canFire() { return this.isAiming() && this.adsT > 0.9 && !this.reloading && this.time - this.lastShot >= this.weapon.bolt; }

  // Geometría del visor en la pantalla actual: radio del círculo (px CSS), píxeles por mil y FOV vertical
  // que debe tener la cámara para que el círculo abarque el campo real del visor
  scopeGeom() {
    const w = innerWidth, h = innerHeight;
    const R = scopeR(w, h);
    const tfov = THREE.MathUtils.degToRad(TFOV / this.zoom);
    const pxPerMil = 2 * R / (tfov * 1000);
    const fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(tfov / 2) * h / (2 * R)));
    return { w, h, R, pxPerMil, fov };
  }

  // Mueve la puntería (dx, dy en píxeles): un píxel de ratón mueve un píxel de imagen
  // (también sin visor: se gira la carabina sobre su apoyo para buscar el blanco)
  look(dx, dy) {
    const k = THREE.MathUtils.degToRad(this.camera.fov) / innerHeight;
    this.aimBy(-dx * k, -dy * k);
  }
  // Inclina el arma (grados)
  cantBy(deg) { this.cant = THREE.MathUtils.clamp(this.cant + deg, -CANT_MAX, CANT_MAX); }
  // Apoya el arma de nuevo: inclinación al azar (±CANT_RAND°)
  randomCant() { this.cant = randomCant(); }
  aimBy(dyaw, dpitch) {
    this.yaw = THREE.MathUtils.clamp(this.yaw + dyaw, -AIM_YAW, AIM_YAW);
    this.pitch = THREE.MathUtils.clamp(this.pitch + dpitch, -AIM_PITCH, AIM_PITCH);
  }

  // Aumentos del visor (paso de 2, entre 4 y 16)
  stepZoom(dir) {
    const m = this.weapon.mag;
    const z = THREE.MathUtils.clamp(this.zoom + dir * m.step, m.min, m.max);
    if (z === this.zoom) return;
    this.zoom = z;
    this.drawScope();
    this.updateHUD();
  }

  // Torretas: dElev y dWind en clics de 0,1 mil
  dial(dElev, dWind) {
    const t = this.weapon.turret;
    const e = Math.round(THREE.MathUtils.clamp(this.elev + dElev * t.click, -2, t.elevMax) * 10) / 10;
    const w = Math.round(THREE.MathUtils.clamp(this.wind + dWind * t.click, -t.windMax, t.windMax) * 10) / 10;
    if (e === this.elev && w === this.wind) return;
    this.elev = e; this.wind = w;
    Audio.turretClick();
    this.updateHUD();
    this.app.syncWheels?.(); // la escala de las ruedas sigue también a las teclas y al tutorial
  }

  // Recargar: se aparta el ojo del visor y, al manipular el arma, la puntería se desvía (de 1,7° a 3,4° a un lado
  // y algo arriba o abajo), repartido a lo largo de la recarga: hay que volver a encarar y buscar el blanco.
  // Al volver a apoyarla queda inclinada al azar (±CANT_RAND°), también repartido a lo largo de la recarga.
  // Con el clic derecho mantenido hay que soltarlo y volver a pulsarlo. Sin desvío en las demostraciones.
  startReload() {
    if (this.reloading || this.rounds >= this.weapon.capacity) return;
    this.ads = false; this.adsHold = false;
    const off = this.demo ? { yaw: 0, pitch: 0, cant: 0 } : {
      yaw: (Math.random() < 0.5 ? -1 : 1) * (0.03 + Math.random() * 0.03),
      pitch: -0.012 + Math.random() * 0.032,
      cant: randomCant() - this.cant, // de la inclinación que llevaba a una nueva al azar
    };
    this.reloading = { t: 0, dur: this.weapon.reload, off, k: 0 };
    this.app.syncTouch?.();
    Audio.reloadSound(0);
    this.updateHUD();
  }

  // ---------------- Disparo ----------------
  fire() {
    if (!this.canFire()) return;
    if (this.rounds <= 0) { Audio.dryClick(); this.app.toast('Vacío — R para recargar'); return; }
    const stage = this.app.stageShot(); // etapa con cuenta atrás: null si no la hay; false si ya no quedan disparos
    if (stage === false) return;
    this.rounds--;
    this.lastShot = this.time;
    this.boltT = 0;
    Audio.gunshot(this.weapon.loud);

    // Trayectoria: se sigue la bala en tramos de 2 m desde el ojo, en los ejes de la cámara. A x metros va
    //   x · (torretas + dispersión)      ángulo fijo que da la corrección marcada
    //   − x · caída(x) + x · deriva(x)   lo que cae y lo que la lleva el viento a esa distancia
    // y el primer objeto que corta un tramo es el impacto. Con el arma inclinada, torretas y ángulo del cañón
    // giran con ella, pero la gravedad sigue tirando hacia el suelo: la elevación marcada se va de lado. Así da igual qué haya detrás de la cruz:
    // corrigiendo con la retícula (cruz alta) la bala cae sobre el blanco igual que marcando la torreta.
    this.camera.updateMatrixWorld();
    const q = this.camera.quaternion;
    const origin = new THREE.Vector3().setFromMatrixPosition(this.camera.matrixWorld);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    // ejes a nivel (la gravedad y el viento) y ejes del visor, girados con la inclinación del arma
    const rightL = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const upL = new THREE.Vector3().crossVectors(rightL, fwd);
    const c = THREE.MathUtils.degToRad(this.cant), cc = Math.cos(c), sc = Math.sin(c);
    const upV = upL.clone().multiplyScalar(cc).addScaledVector(rightL, sc);
    const rightV = rightL.clone().multiplyScalar(cc).addScaledVector(upL, -sc);
    const sp = this.demo ? 0 : this.weapon.spread;
    const up0 = (this.elev + gauss() * sp) / 1000, right0 = (this.wind + gauss() * sp) / 1000;
    const pointAt = x => origin.clone().addScaledVector(fwd, x)
      .addScaledVector(upV, x * (up0 + boreMil(x) / 1000))
      .addScaledVector(rightV, x * right0)
      .addScaledVector(upL, -x * gravityMil(x) / 1000)
      .addScaledVector(rightL, x * driftMil(x, this.app.windX) / 1000);
    let hit = null, prev = origin, x = 0;
    const seg = new THREE.Vector3();
    while (!hit && x < 300) {
      x += 2;
      const p = pointAt(x);
      seg.subVectors(p, prev);
      const len = seg.length();
      this.raycaster.set(prev, seg.divideScalar(len));
      this.raycaster.far = len;
      const h = this.raycaster.intersectObjects(this.app.shootables, false)[0];
      if (h) hit = h;
      prev = p;
    }
    this.raycaster.far = 400;
    const dist = hit ? hit.point.distanceTo(origin) : null;
    this.pending.push({ t: this.time + (dist ? timeOfFlight(dist) : 0.8), hit, dist, stage });

    // retroceso (leve con bípode, más en el trípode)
    const kk = this.pos.kick;
    this.recoilPitch += (0.0025 + Math.random() * 0.001) * kk;
    this.recoilYaw += (Math.random() - 0.5) * 0.0012 * kk;
    this.kick = 1;
    this.updateHUD();
  }

  // Llega la bala: acero (suena y se balancea) o tierra (polvo)
  resolve(ev) {
    const info = ev.hit?.object.userData.hit;
    if (info?.kind === 'steel') {
      this.app.steel.hit(info, ev.hit.point);
      Audio.steelRing(ev.dist / 343, info.mil * info.d / 1000);
      this.app.shotResolved({ hit: true, d: info.d, pts: info.pts, mil: info.mil, plate: info, stage: ev.stage });
    } else {
      if (ev.hit) this.spawnDust(ev.hit.point, ev.dist);
      this.app.shotResolved({ hit: false, d: ev.dist ? Math.round(ev.dist) : null, stage: ev.stage });
    }
  }

  spawnDust(point, dist) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: DUST_TEX, transparent: true, depthWrite: false }));
    s.position.copy(point).y += 0.03;
    const size = 0.1 + dist * 0.004; // más grande lejos, para verlo por el visor
    this.app.scene.add(s);
    this.effects.push({ s, t: 0, life: 1.4, size }); // el polvo queda flotando un momento: da tiempo a verlo por el visor
  }

  // Blancos limpios y marcador a cero
  resetTarget() {
    this.app.clearStage();
    this.app.resetBase();
    this.app.steel.reset();
    this.app.last = null;
    this.app.shots = [];
    this.updateHUD();
  }

  // ---------------- Bucle ----------------
  update(dt, keys) {
    this.time += dt;
    const w = this.weapon;
    const aiming = this.isAiming();

    // flechas: empiezan finas y aceleran; la velocidad es proporcional al campo de visión.
    // Con Mayús, ← → inclinan el arma
    const shift = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (shift) {
      const c = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
      if (c) this.cantBy(c * CANT_RATE * dt);
      this.arrowHold = 0;
    } else {
      const ax = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0);
      const ay = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
      this.arrowHold = ax || ay ? (this.arrowHold || 0) + dt : 0;
      const k = Math.min(1, this.arrowHold / 1.2);
      const speed = THREE.MathUtils.degToRad(this.camera.fov) * (0.03 + 0.6 * k * k) * dt;
      this.aimBy(ax * speed, ay * speed);
    }

    const target = aiming && !this.reloading ? 1 : 0;
    this.adsT += (target - this.adsT) * (1 - Math.exp(-dt * 10));
    if (Math.abs(this.adsT - target) < 0.002) this.adsT = target;

    this.recoilPitch *= Math.exp(-dt * 7);
    this.recoilYaw *= Math.exp(-dt * 7);
    this.kick *= Math.exp(-dt * 12);

    // cerrojo: se acciona tras cada disparo
    if (this.boltT < 1) {
      const before = this.boltT;
      this.boltT = Math.min(1, this.boltT + dt / w.bolt);
      if (before < 0.3 && this.boltT >= 0.3) Audio.boltSound(0);
      if (before < 0.75 && this.boltT >= 0.75) Audio.boltSound(1);
    }
    if (this.reloading) {
      const r = this.reloading;
      r.t += dt;
      // desvío de la puntería: suave, como quien baja el arma, mete el cargador y la vuelve a apoyar
      const x = Math.min(1, r.t / r.dur), k = x * x * (3 - 2 * x);
      this.aimBy(r.off.yaw * (k - r.k), r.off.pitch * (k - r.k));
      this.cantBy(r.off.cant * (k - r.k));
      r.k = k;
      if (this.reloading.t >= this.reloading.dur) { this.rounds = w.capacity; this.reloading = null; Audio.reloadSound(1); this.updateHUD(); }
    }

    // respiración (sube y baja la cruz), vaivén y temblor: un movimiento leve que crece con la distancia a lo que
    // hay bajo la cruz y con los aumentos (steadiness); sin visor, nada. No hay cansancio. El tutorial, al enseñar
    // la respiración, la muestra al 60 %.
    if (this.scoped() && (this.aimDistT += dt) > 0.15) {
      this.aimDistT = 0;
      this.camera.updateMatrixWorld();
      this.raycaster.setFromCamera(SCREEN_CENTER, this.camera);
      const h = this.raycaster.intersectObjects(this.app.shootables, false)[0];
      this.aimDist = h ? h.distance : 230;
    }
    const shake = this.demo ? (this.breathDemo ? 0.6 : 0) : this.scoped() ? steadiness(this.aimDist, this.zoom) : 0;
    this.shake = shake;
    const calm = shake;
    const P = this.pos, t = this.time;
    // respiración y, de pie, un vaivén lento del cuerpo (suma de senos lentos, sin periodo visible)
    const sway = (a, b) => (Math.sin(t * a) + 0.7 * Math.sin(t * b + 1.9)) / 1.7;
    const b = breathCurve(t); // en la pausa la cruz está donde apuntas; al inspirar sube y se va un poco de lado
    this.breathNow = b * calm; // 0 en la pausa (el tutorial espera a ella para disparar)
    const breathP = (b * P.breath[0] + sway(0.31, 0.83) * P.sway * 0.6) / 1000 * calm;
    const breathY = (b * P.breath[1] + sway(0.23, 0.61) * P.sway) / 1000 * calm;
    const trem = P.trem / 1000 * shake;
    const tremP = (Math.sin(this.time * 21.1) + Math.sin(this.time * 33.7 + 1.3)) * 0.5 * trem;
    const tremY = (Math.sin(this.time * 17.3 + 0.7) + Math.sin(this.time * 39.9)) * 0.5 * trem;

    this.camera.position.set(0, P.eye, 0);
    this.camera.rotation.order = 'YXZ';
    // mirando por el visor, la retícula gira con el arma; sin visor la cabeza sigue a nivel
    const roll = -THREE.MathUtils.degToRad(this.cant) * THREE.MathUtils.clamp((this.adsT - 0.45) * 4, 0, 1);
    this.camera.rotation.set(this.pitch + this.recoilPitch + breathP + tremP, this.yaw + this.recoilYaw + breathY + tremY, roll);
    const fov = this.scoped() ? this.scopeGeom().fov : BASE_FOV;
    if (Math.abs(this.camera.fov - fov) > 1e-4) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    // el visor aparece al acercar el ojo
    const op = THREE.MathUtils.clamp((this.adsT - 0.45) * 4, 0, 1);
    if (op !== this.scopeOp) { this.scopeOp = op; this.scopeCanvas.style.opacity = op; document.body.classList.toggle('scoped', op > 0.5); this.app.syncWheels?.(); }

    // balas en vuelo
    for (let i = this.pending.length - 1; i >= 0; i--) {
      if (this.time >= this.pending[i].t) { const ev = this.pending.splice(i, 1)[0]; this.resolve(ev); }
    }
    this.app.steel.update(dt);
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.t += dt;
      const k = e.t / e.life;
      e.s.scale.setScalar(e.size * (0.5 + k));
      e.s.material.opacity = 1 - k * k; // se mantiene y se disipa al final
      if (k >= 1) { this.app.scene.remove(e.s); e.s.material.dispose(); this.effects.splice(i, 1); }
    }
    this.updateViewModel();

    // nivel (N): luz verde con el arma a nivel, roja desde 0,5° de inclinación
    const off = Math.abs(this.cant) >= 0.5;
    if (off !== this.levelOff) { this.levelOff = off; $('level').classList.toggle('off', off); }

  }

  // Carabina ante la cámara: en su apoyo (bípode o trípode) y, al mirar por el visor, con el ocular ante el ojo
  updateViewModel() {
    const S = this.model.userData.sightLine;
    const rest = new THREE.Vector3(0.11, -0.2, -0.78); // apoyada, abajo a la derecha
    const eye = new THREE.Vector3(0, -S, -0.02);
    const p = rest.lerp(eye, this.adsT);
    p.z += this.kick * 0.02;
    const bolt = this.model.getObjectByName('bolt');
    const b = this.boltT < 1 ? Math.sin(this.boltT * Math.PI) : 0;
    bolt.rotation.z = b * 1.1;
    bolt.position.z = b * 0.05;
    let rx = this.kick * 0.05, ry = (1 - this.adsT) * 0.06;
    if (this.reloading) { const c = Math.sin(Math.min(1, this.reloading.t / this.reloading.dur) * Math.PI); rx -= 0.25 * c; p.y -= 0.05 * c; }
    this.holder.position.copy(p);
    this.holder.rotation.set(rx, ry, -THREE.MathUtils.degToRad(this.cant));
  }

  // Retícula en mil (primer plano focal) y sombra del tubo, en el lienzo #scope. Se redibuja al cambiar
  // los aumentos o el tamaño de la pantalla.
  drawScope() {
    const c = this.scopeCanvas, dpr = Math.min(devicePixelRatio, 2);
    const { w, h, R, pxPerMil } = this.scopeGeom();
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    const cx = w / 2, cy = h / 2, m = pxPerMil;
    // tubo: negro fuera del círculo y un poco de viñeteado en el borde
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    const vg = ctx.createRadialGradient(cx, cy, R * 0.86, cx, cy, R);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.85)');
    ctx.fillStyle = vg;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = '#0b0b0b'; ctx.fillStyle = '#0b0b0b';
    const L = 10; // la cruz fina llega a ±10 mil; más allá, postes gruesos
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx - L * m, cy); ctx.lineTo(cx + L * m, cy);
    ctx.moveTo(cx, cy - L * m); ctx.lineTo(cx, cy + L * m);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - R, cy); ctx.lineTo(cx - L * m, cy); ctx.moveTo(cx + L * m, cy); ctx.lineTo(cx + R, cy);
    ctx.moveTo(cx, cy + L * m); ctx.lineTo(cx, cy + R); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy - L * m);
    ctx.stroke();
    // marcas cada 0,5 mil (las enteras más largas) y números cada 2 mil
    ctx.lineWidth = 1;
    ctx.font = `${Math.max(9, Math.min(13, m * 0.55))}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.beginPath();
    for (let i = -L * 2; i <= L * 2; i++) {
      if (!i) continue;
      const v = i / 2, len = (i % 2 ? 0.15 : 0.35) * m;
      if (i % 2 && m < 9) continue; // a pocos aumentos, solo las enteras
      ctx.moveTo(cx + v * m, cy - len); ctx.lineTo(cx + v * m, cy + len);
      ctx.moveTo(cx - len, cy + v * m); ctx.lineTo(cx + len, cy + v * m);
    }
    ctx.stroke();
    for (let v = 2; v <= L; v += 2) {
      if (m * 2 < 16) break;
      ctx.fillText(String(v), cx + v * m, cy - 0.75 * m);
      ctx.fillText(String(v), cx - 0.75 * m, cy + v * m);
    }
    // árbol de puntos bajo la cruz: para corregir caída y viento sin tocar las torretas
    for (let k = 1; k <= 8; k++) {
      for (let j = 1; j <= Math.min(4, Math.ceil(k / 2)); j++) {
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + s * j * m, cy + k * m, Math.max(1, m * 0.06), 0, Math.PI * 2); ctx.fill(); }
      }
    }
    // punto central
    ctx.fillStyle = '#d0201a';
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.2, m * 0.07), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Cartuchos y aumentos (en el tablero) y valores de las ruedas de las torretas; refresca el tablero
  updateHUD() {
    $('b-ammo').innerHTML = this.reloading ? '<span class="rl">…</span>' : String(this.rounds); // solo los que quedan: 10, 9, 8…
    $('b-ammo').parentElement.classList.toggle('empty', !this.reloading && this.rounds === 0);
    $('t-zoom').textContent = `${this.zoom}×`;
    const f = v => Math.abs(v).toFixed(1).replace('.', ',');
    $('wh-elev-v').textContent = (this.elev < 0 ? '−' : '') + f(this.elev);
    $('wh-wind-v').textContent = f(this.wind) + (this.wind > 0 ? ' D' : this.wind < 0 ? ' I' : '');
    this.app.syncWheels?.();
    this.app.updateScore();
  }
}
