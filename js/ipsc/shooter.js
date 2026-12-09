// Tirador de la modalidad IPSC: puntería, encare, miras, disparo contra cartón y acero, retroceso y recarga.
//
// Puntería (radianes): yaw/pitch de la cámara, con o sin encarar (sin encarar es la cabeza buscando el blanco).
// Miras:
//   - abiertas: al encarar y tras cada disparo, alza y guion quedan desalineados (sightAdj) y vuelven solos, con la
//     constante de tiempo `settle` del arma. Disparar antes de que vuelvan desvía el tiro: es el equilibrio entre
//     velocidad y precisión de IPSC. En pantalla el arma gira sightAdj · SIGHT_GAIN sobre el alza.
//   - punto rojo: el disparo va donde está el punto (el centro de la pantalla). Con el magnificador (×3) se ve más
//     cerca, sin el arma, dentro de un círculo.
// El disparo sale en la dirección de la cámara + sightAdj · LEVER + dispersión.
import * as THREE from 'three';
import { WEAPONS, MAGNIFIER, buildWeapon } from './weapons.js';
import { hitPaper, hitSteel } from './targets.js';
import * as Audio from '../audio.js';
import { $, makeSpriteTex } from '../common.js';
import { GALLERY } from '../range.js';

const BASE_FOV = 75;
export const EYE = 1.65;
const AIM_YAW = Math.PI / 2, AIM_PITCH = 0.4; // límites de la puntería (rad): ±90°, la regla de los 180° de IPSC
const WALK = 1.6;                      // velocidad al andar con WASD (m/s)
const SIGHT_GAIN = 7;                  // giro del arma en pantalla por radián de desalineación
const LEVER = 4.5;                     // rad de desvío del disparo por rad de desalineación de las miras abiertas
const ARROW_MIN = 0.01, ARROW_MAX = 0.5, ARROW_RAMP = 0.8; // flechas: rad/s inicial y máximo, y segundos hasta el máximo

const DUST_TEX = makeSpriteTex('rgba(200,180,140,0.9)', 'rgba(200,180,140,0)');
const FLASH_TEX = makeSpriteTex('rgba(255,250,210,1)', 'rgba(255,150,30,0)');
const rnd = ([a, b]) => a + Math.random() * (b - a);

export class IpscShooter {
  constructor(app) {
    this.app = app;
    this.camera = app.camera;
    this.yaw = 0; this.pitch = -0.05;
    this.pos = new THREE.Vector3(); // dónde está el tirador en el suelo (y = 0); el puesto es el origen
    this.recoilPitch = 0; this.recoilYaw = 0;
    this.ads = false; this.adsHold = false; this.adsT = 0;
    this.kick = 0;
    this.sightAdj = { x: 0, y: 0 };
    this.mag = false;       // magnificador puesto (solo con punto rojo)
    this.demo = false;      // tutorial: sin dispersión ni desalineación
    this.reloading = null;
    this.lastShot = -1;
    this.time = 0;
    this.effects = [];
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 80;

    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(55, 1, 0.005, 10);
    this.vmScene.add(new THREE.HemisphereLight(0xdde8ff, 0x8a7a60, 2.6));
    const d = new THREE.DirectionalLight(0xffffff, 3.2);
    d.position.set(0.6, 1, 1.2);
    this.vmScene.add(d);
    this.holder = new THREE.Group();
    this.vmScene.add(this.holder);
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: FLASH_TEX, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.flash.scale.setScalar(0.12);
    this.flash.visible = false;
    this.flashLight = new THREE.PointLight(0xffb060, 0, 12, 2);
    app.scene.add(this.flashLight);
    this.setLoadout(app.settings.weapon, app.settings.sight);
  }

  // Arma y miras: cambia el modelo y llena el cargador
  setLoadout(weapon, sight) {
    this.weaponKey = weapon; this.sight = sight;
    this.weapon = WEAPONS[weapon];
    if (this.model) this.holder.remove(this.model);
    this.model = buildWeapon(weapon, sight);
    this.holder.add(this.model);
    this.flash.position.set(0, this.model.userData.muzzleY, this.model.userData.muzzleZ - 0.04);
    this.model.add(this.flash);
    this.mag = false;
    this.rounds = this.weapon.capacity;
    this.reloading = null;
    this.sightAdj.x = this.sightAdj.y = 0;
    this.updateHUD();
  }
  isDot() { return this.sight === 'dot'; }
  toggleMag() {
    if (!this.isDot()) return false;
    this.mag = !this.mag;
    this.updateHUD();
    return true;
  }

  look(dx, dy) {
    const s = 0.0022 / Math.max(1, this.currentZoom() * 0.85);
    this.aimBy(-dx * s, -dy * s);
  }
  aimBy(dyaw, dpitch) {
    this.yaw = THREE.MathUtils.clamp(this.yaw + dyaw, -AIM_YAW, AIM_YAW);
    this.pitch = THREE.MathUtils.clamp(this.pitch + dpitch, -AIM_PITCH, AIM_PITCH);
  }
  isAiming() { return this.ads || this.adsHold; }
  canFire() { return this.isAiming() && this.adsT >= 0.8 && !this.reloading; }
  currentZoom() { return 1 + (this.weapon.zoom * (this.mag ? MAGNIFIER : 1) - 1) * this.adsT; }

  // Desalinea las miras abiertas una cantidad (mrad) en una dirección al azar
  misalign(mrad) {
    if (this.isDot() || this.demo) return;
    const a = Math.random() * Math.PI * 2;
    this.sightAdj.x += Math.cos(a) * mrad / 1000;
    this.sightAdj.y += Math.sin(a) * mrad / 1000;
  }

  startReload() {
    const w = this.weapon;
    if (this.reloading || this.rounds >= w.capacity) return;
    this.ads = false;
    this.reloading = { t: 0, dur: w.reload };
    this.rounds = 0;
    Audio.reloadSound(0);
    this.updateHUD();
  }

  // ---------------- Disparo ----------------
  // Traza el disparo: la bala se queda en el primer cartón puntuable (salvo que rompa el borde troquelado o caiga
  // en el borde no puntuable), en el acero o en cualquier superficie dura. Pasa a la app la lista de lo tocado:
  // 'A' | 'C' | 'D' | 'NS' (no-shoot) | 'S' (metal abatido) | 's' (metal ya caído); vacía = Miss.
  fire() {
    const w = this.weapon;
    if (!this.canFire()) return;
    if (this.time - this.lastShot < w.minInterval) return;
    if (this.rounds <= 0) { Audio.dryClick(); this.app.toast('Vacío — R para recargar'); return; }
    this.rounds--;
    const gap = this.time - this.lastShot; // tiempo desde el disparo anterior (pareja o ráfaga si es corto)
    this.lastShot = this.time;
    Audio.gunshot(w.loud);

    this.camera.updateMatrixWorld();
    const origin = new THREE.Vector3().setFromMatrixPosition(this.camera.matrixWorld);
    const r = this.demo ? 0 : w.spread / 1000 * 0.5 * Math.sqrt(Math.random());
    const a = Math.random() * Math.PI * 2;
    const dir = new THREE.Vector3(Math.cos(a) * r + this.sightAdj.x * LEVER, Math.sin(a) * r + this.sightAdj.y * LEVER, -1)
      .normalize().applyQuaternion(this.camera.quaternion);
    this.raycaster.set(origin, dir);
    this.app.targets.group.updateMatrixWorld(true); // metales recién levantados o caídos: matrices al día
    const codes = [];
    let where = null;
    for (const h of this.raycaster.intersectObjects(this.app.shootables, false)) {
      const info = h.object.userData.hit;
      if (!info) continue;
      if (info.kind === 'paper') {
        const res = hitPaper(info.state, h.point, w.holeR);
        if (res.zone) { codes.push(info.state.kind === 'noshoot' ? 'NS' : res.zone); where = where || info.state; }
        if (res.pass) continue;
        break;
      }
      if (info.kind === 'steel') {
        const fell = hitSteel(info.state, h.point);
        codes.push(fell ? 'S' : 's');
        where = where || info.state;
        Audio.steelRing(h.distance / 343, 0.2);
        if (fell && info.state.id === 'popper') this.app.targets.releaseMover();
        break;
      }
      const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
      this.spawnEffect(h.point.clone().addScaledVector(n, 0.03), DUST_TEX, 0.18, 0.5);
      break;
    }
    this.app.shotFired(codes, where);

    // Retroceso: salto de cañón al azar que se recupera
    const k = w.recoil * 1.6;
    const dp = k * (0.55 + (Math.random() - 0.5) * 0.8);
    const dy = (Math.random() - 0.5) * k * 0.9;
    this.recoilPitch += dp;
    this.recoilYaw += dy;
    // y la boca del cañón no vuelve al mismo sitio: queda desplazada, cada vez hacia una dirección distinta (al menos
    // 90° de la anterior), y más si el disparo sigue de cerca al anterior (pareja, ráfaga). Hay que volver a encarar
    // y llevar las miras a la A antes del siguiente. Sin efecto en las demostraciones del tutorial.
    if (!this.demo) {
      this.driftDir = (this.driftDir ?? Math.random() * Math.PI * 2) + Math.PI / 2 + Math.random() * Math.PI;
      const m = rnd(w.drift) / 1000 * (gap < 0.6 ? 1.5 : gap < 1.2 ? 1.2 : 1);
      this.aimBy(Math.cos(this.driftDir) * m, Math.sin(this.driftDir) * m);
    }
    this.misalign(rnd(w.kickMis));
    this.kick = 1;
    this.flash.visible = true;
    this.flash.material.rotation = Math.random() * Math.PI;
    this.flashT = 0.04;
    this.flashLight.intensity = 6;
    this.flashLight.position.copy(origin);
    this.updateHUD();
  }

  spawnEffect(point, tex, size, life) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    s.position.copy(point);
    s.scale.setScalar(size * 0.4);
    this.app.scene.add(s);
    this.effects.push({ s, t: 0, life, size });
  }

  // Blancos nuevos (los pone la app) y cargador lleno
  resetTarget() {
    this.app.resetTargets();
    this.toBox();
    this.rounds = this.weapon.capacity;
    this.reloading = null;
    this.updateHUD();
  }

  // Vuelve al puesto, mirando a los blancos
  toBox() { this.pos.set(0, 0, 0); this.yaw = 0; this.pitch = -0.05; }

  // ---------------- Bucle ----------------
  update(dt, keys) {
    this.time += dt;
    const w = this.weapon;
    const aiming = this.isAiming();

    // Flechas: apuntan con o sin encarar; empiezan finas y aceleran si se mantienen
    const ax = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0);
    const ay = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
    this.arrowHold = ax || ay ? (this.arrowHold || 0) + dt : 0;
    const kk = Math.min(1, this.arrowHold / ARROW_RAMP);
    const sp = (ARROW_MIN + (ARROW_MAX - ARROW_MIN) * kk * kk) * dt / Math.max(1, this.currentZoom() * 0.85);
    this.aimBy(ax * sp, ay * sp);

    // WASD: andar por la galería, hacia donde se mira; sin pasar de la línea de blancos ni atravesar las paredes
    const fw = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const st = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    if (fw || st) {
      const v = WALK * dt / Math.hypot(fw, st) * (aiming ? 0.5 : 1);
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      this.pos.x += (-sy * fw + cy * st) * v;
      this.pos.z += (-cy * fw - sy * st) * v;
      const half = GALLERY.width / 2 - 0.4;
      this.pos.x = THREE.MathUtils.clamp(this.pos.x, -half, half);
      this.pos.z = THREE.MathUtils.clamp(this.pos.z, this.app.targets.layout.front + 1, GALLERY.backZ - 0.5); // hasta 1 m del blanco más cercano
    }

    // Miras abiertas: suben desalineadas al encarar y vuelven solas a su sitio
    if (aiming && !this.wasAiming) { this.sightAdj.x = this.sightAdj.y = 0; this.misalign(rnd(w.upMis)); }
    this.wasAiming = aiming;
    const back = Math.exp(-dt / w.settle);
    this.sightAdj.x *= back; this.sightAdj.y *= back;
    if (this.isDot()) this.sightAdj.x = this.sightAdj.y = 0;

    const adsTarget = aiming && !this.reloading ? 1 : 0;
    this.adsT += (adsTarget - this.adsT) * (1 - Math.exp(-dt * 11));
    if (Math.abs(this.adsT - adsTarget) < 0.002) this.adsT = adsTarget;

    const rk = w.recover * 14;
    this.recoilPitch *= Math.exp(-dt * rk);
    this.recoilYaw *= Math.exp(-dt * rk);
    this.kick *= Math.exp(-dt * 16);

    if (this.reloading) {
      this.reloading.t += dt;
      if (this.reloading.t >= this.reloading.dur) {
        this.rounds = w.capacity;
        this.reloading = null;
        Audio.reloadSound(1);
        this.updateHUD();
      }
    }

    // Pulso: vaivén leve y lento con el arma encarada (no en el tutorial)
    const sway = this.demo ? 0 : w.sway / 1000 * this.adsT;
    const sp1 = (Math.sin(this.time * 1.3) + 0.6 * Math.sin(this.time * 2.9 + 1.1)) * 0.6 * sway;
    const sy1 = (Math.sin(this.time * 0.9 + 0.5) + 0.5 * Math.sin(this.time * 2.3)) * 0.6 * sway;

    this.camera.position.set(this.pos.x, EYE, this.pos.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.pitch + this.recoilPitch + sp1, this.yaw + this.recoilYaw + sy1, 0);
    const fov = BASE_FOV / this.currentZoom();
    if (Math.abs(this.camera.fov - fov) > 0.01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }

    this.updateViewModel();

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

    const vmFov = 55 + (this.model.userData.vmAds - 55) * this.adsT;
    if (Math.abs(this.vmCamera.fov - vmFov) > 0.01) { this.vmCamera.fov = vmFov; this.vmCamera.updateProjectionMatrix(); }

    // Punto rojo (en el centro, donde va el disparo) y círculo del magnificador
    const dotOn = this.isDot() && this.adsT > 0.85;
    const magOn = dotOn && this.mag;
    if (dotOn !== this.dotOn || magOn !== this.magOn) {
      this.dotOn = dotOn; this.magOn = magOn;
      $('dot').classList.toggle('on', dotOn);
      $('dot').classList.toggle('big', magOn);
      $('magnifier').classList.toggle('on', magOn);
    }
    this.holder.visible = !magOn;
  }

  // Arma ante la cámara: de la cadera a la línea de mira según adsT, con retroceso, desalineación y recarga
  updateViewModel() {
    const ud = this.model.userData;
    const S = ud.sightLine;
    const rifle = this.weaponKey === 'rifle';
    const hip = rifle ? new THREE.Vector3(0.12, -0.16 - S, -0.25) : new THREE.Vector3(0.14, -0.15 - S, -0.4);
    const ads = new THREE.Vector3(0, -S, -ud.adsDist);
    const p = hip.lerp(ads, this.adsT);
    p.z += this.kick * (rifle ? 0.02 : 0.035);
    p.y += this.kick * 0.008;
    let rx = this.kick * (rifle ? 0.08 : 0.22);
    let ry = (1 - this.adsT) * 0.05;
    rx += this.sightAdj.y * SIGHT_GAIN * this.adsT;
    ry -= this.sightAdj.x * SIGHT_GAIN * this.adsT;
    if (this.reloading) {
      const c = Math.sin(Math.min(1, this.reloading.t / this.reloading.dur) * Math.PI);
      rx -= 0.5 * c; p.y -= 0.08 * c; ry += 0.3 * c;
    }
    const slide = this.model.getObjectByName('slide');
    if (slide) slide.position.z = this.rounds === 0 ? 0.03 : this.kick * 0.03;
    this.holder.position.copy(p);
    this.holder.rotation.set(rx, ry, 0);
  }

  updateHUD() {
    const w = this.weapon;
    $('ammo').innerHTML = `<b>${this.rounds}</b> / ${w.capacity}${this.reloading ? ' <span class="rl">recargando…</span>' : ''}`;
    $('wname').textContent = `${w.name} ${w.caliber}${this.isDot() ? ` · punto rojo${this.mag ? ` ×${MAGNIFIER}` : ''}` : ''}`;
    document.body.classList.toggle('dot', this.isDot());
    $('touch')?.classList.toggle('mag', this.mag);
    this.app.updateScore?.();
  }
}
