// Modalidad PRS .22 — punto de entrada: render, campo y blancos, viento, opciones, entrada y tablero.
//
// Estados (como en la pistola):
//   - menú (paused = true): opciones; Esc o «Practicar» pasan a la práctica.
//   - práctica (paused = false): el tirador responde a la entrada.
//   - tutorial (tutorial.active): la entrada queda bloqueada y el tutorial mueve la carabina.
// Todas las acciones pasan por act(código de tecla), que comparten teclado y botonera.
import * as THREE from 'three';
import * as Audio from '../audio.js';
import { $, load, save, createRenderer, envMapFor, toast, registerSW } from '../common.js';
import { buildField } from './field.js';
import { buildSteel } from './steel.js';
import { Rifle } from './rifle.js';
import { PrsTutorial } from './steps.js';
import { dropMil, driftMil, ZERO } from './ballistics.js';

const SETTINGS_KEY = 'prs.settings';
// Viento: velocidad base (m/s), rachas (m/s) y cuánto cambia la dirección (rad)
const WINDS = {
  calm: { label: 'Sin viento', base: [0, 0], gust: 0, veer: 0, note: 'Aire en calma: solo cuenta la caída de la bala.' },
  light: { label: 'Suave', base: [1.5, 3], gust: 0.4, veer: 0.15, note: 'Brisa cruzada casi constante, de 1,5 a 3 m/s. Mira las banderas.' },
  gusty: { label: 'Variable', base: [2, 4], gust: 1.6, veer: 0.45, note: 'Viento racheado que cambia de fuerza y algo de dirección. Dispara cuando las banderas se calmen.' },
};

class PrsApp {
  constructor() {
    this.keys = new Set();
    this.locked = false;
    this.last = null;   // último disparo: { hit, d, pts }
    this.shots = [];    // casillero
    this.dopeOpen = false;
    this.settings = Object.assign({ wind: 'light', voice: true }, load(SETTINGS_KEY, {}));
    if (!WINDS[this.settings.wind]) this.settings.wind = 'light';
    this.newWind();

    const r = this.renderer = createRenderer();
    const scene = this.scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xdfe8ee, 250, 900);
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.05, 2000);
    this.envMap = envMapFor(r);
    scene.environment = this.envMap;
    scene.environmentIntensity = 0.25;
    scene.add(new THREE.HemisphereLight(0xdfeaff, 0x5d6b3a, 1.1));
    const sun = new THREE.DirectionalLight(0xfff3dd, 2.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -240, near: 1, far: 400 });
    sun.shadow.bias = -0.0005;
    sun.position.set(60, 120, 40);
    sun.target.position.set(0, 0, -100);
    scene.add(sun, sun.target);

    this.field = buildField(scene);
    this.steel = buildSteel(scene, this.field.distanceSign);
    this.shootables = [...this.field.shootables, ...this.steel.shootables];

    this.shooter = new Rifle(this);
    this.shooter.vmScene.environment = this.envMap;
    this.shooter.vmScene.environmentIntensity = 0.8;
    this.tutorial = new PrsTutorial(this);

    this.bindInput();
    this.bindOptions();
    this.optionsChanged();
    this.onResize();
    addEventListener('resize', () => this.onResize());
    this.timer = new THREE.Timer();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ---------------- Viento ----------------
  // Viento nuevo según la opción: fuerza base, de izquierda o derecha y algo sesgado
  newWind() {
    const w = WINDS[this.settings.wind];
    this.windBase = w.base[0] + Math.random() * (w.base[1] - w.base[0]);
    this.windDir = (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.9; // hacia dónde sopla (rad, 0 = +x)
    this.windSeed = Math.random() * 100;
    this.windX = this.windZ = 0;
    this.windOverride = null; // el tutorial puede fijar el viento
  }
  updateWind(t) {
    const w = WINDS[this.settings.wind], s = t + this.windSeed;
    let speed, dir;
    if (this.windOverride) ({ speed, dir } = this.windOverride);
    else {
      speed = Math.max(0, this.windBase + w.gust * (Math.sin(s * 0.21) + 0.6 * Math.sin(s * 0.53 + 1.1) + 0.3 * Math.sin(s * 1.7)));
      dir = this.windDir + w.veer * Math.sin(s * 0.07 + 0.4);
    }
    this.windSpeed = speed;
    this.windX = speed * Math.cos(dir);
    this.windZ = speed * Math.sin(dir);
  }

  // ---------------- Opciones ----------------
  setWind(k) { this.settings.wind = k; this.newWind(); this.optionsChanged(); }
  setVoice(on) { this.settings.voice = on; if (!on && 'speechSynthesis' in window) speechSynthesis.cancel(); this.optionsChanged(); }
  optionsChanged() {
    save(SETTINGS_KEY, this.settings);
    document.querySelectorAll('#opt-wind button').forEach(b => b.classList.toggle('active', b.dataset.w === this.settings.wind));
    document.querySelectorAll('#opt-voice button').forEach(b => b.classList.toggle('active', (b.dataset.v === '1') === !!this.settings.voice));
    $('tut-audio').checked = !!this.settings.voice;
    $('wind-note').textContent = WINDS[this.settings.wind].note;
  }
  bindOptions() {
    $('opt-wind').innerHTML = Object.entries(WINDS).map(([k, v]) => `<button data-w="${k}">${v.label}</button>`).join('');
    document.querySelectorAll('#opt-wind button').forEach(b => b.onclick = () => this.setWind(b.dataset.w));
    document.querySelectorAll('#opt-voice button').forEach(b => b.onclick = () => this.setVoice(b.dataset.v === '1'));
  }

  // ---------------- HUD ----------------
  toast(msg) { toast(msg); }

  // Llega una bala: { hit, d, pts, mil }
  shotResolved(r) {
    this.last = r;
    this.shots.push(r);
    const el = $('hitpop');
    el.innerHTML = r.hit ? `<span class="zA">¡Acero! ${r.d} m${r.pts > 1 ? ` · ${r.pts} puntos` : ''}</span>` : `<span class="zM">Fallo${r.d ? ` · ${r.d} m` : ''}</span>`;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    this.updateScore();
  }

  // Tablero y casillero: cada casilla son los puntos del disparo (✕ = fallo), en filas de 10 con su suma
  updateScore() {
    const shots = this.shots;
    const pts = a => a.reduce((s, r) => s + (r.hit ? r.pts : 0), 0);
    $('b-shots').textContent = shots.length;
    $('b-hits').textContent = shots.filter(r => r.hit).length;
    $('b-total').textContent = pts(shots);
    const last = $('b-last');
    last.innerHTML = this.last ? `${this.last.d ?? '–'}<small> m</small>` : '–';
    last.className = this.last ? (this.last.hit ? 'zA' : 'zM') : '';
    const cur = Math.max(0, Math.ceil(shots.length / 10) - 1);
    const row = (r, prev) => {
      const part = shots.slice(r * 10, r * 10 + 10);
      const cells = Array.from({ length: 10 }, (_, i) => {
        const s = part[i];
        return s ? `<span class="${s.hit ? 'zA' : 'zM'}" title="${s.d ?? '–'} m">${s.hit ? s.pts : '✕'}</span>` : '<span></span>';
      }).join('');
      return `<div class="row${prev ? ' prev' : ''}"><i>${r + 1}</i>${cells}<b>${part.length ? pts(part) : ''}</b></div>`;
    };
    $('tally').innerHTML = (cur > 0 ? row(cur - 1, true) : '') + row(cur, false);
  }

  // Tabla de tiro: elevación para cada distancia con el cero a 50 m, y deriva por cada m/s de viento cruzado
  renderDope() {
    const f = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(1).replace('.', ',');
    const rows = [25, 50, 75, 100, 125, 150, 175, 200].map(d => `<tr><td>${d}</td><td>${f(dropMil(d))}</td><td>${f(driftMil(d, 1))}</td></tr>`).join('');
    const cross = this.windX;
    const wind = this.settings.wind === 'calm' && !this.windOverride ? 'Sin viento.'
      : `Viento ahora: <b>${this.windSpeed.toFixed(1).replace('.', ',')} m/s</b>, cruzado <b>${Math.abs(cross).toFixed(1).replace('.', ',')} m/s</b> ${cross > 0.05 ? 'hacia la derecha' : cross < -0.05 ? 'hacia la izquierda' : ''}.`;
    $('dope').innerHTML = `<h4>Tabla de tiro · cero a ${ZERO} m</h4>
      <table><tr><th>m</th><th>Elev. (mil)</th><th>Viento 1 m/s</th></tr>${rows}</table>
      <p>Marca la elevación en la torreta, o súbete esos mil con la retícula. El viento empuja la bala hacia donde sopla: corrige hacia el otro lado.<br>${wind}</p>`;
  }
  toggleDope(on = !this.dopeOpen) {
    this.dopeOpen = on;
    if (on) this.renderDope();
    $('dope').classList.toggle('hidden', !on);
    this.syncTouch();
  }

  // ---------------- Entrada ----------------
  play() {
    Audio.initAudio();
    this.paused = false;
    $('menu').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('hint').classList.toggle('hidden', this.touch || !!document.pointerLockElement);
    if (!this.touch) this.renderer.domElement.requestPointerLock?.()?.catch?.(() => {});
    this.syncTouch();
  }
  pause() {
    this.paused = true;
    this.keys.clear();
    this.shooter.adsHold = false;
    $('hud').classList.add('hidden');
    $('menu').classList.remove('hidden');
    $('btn-play').textContent = 'Seguir practicando';
  }

  bindInput() {
    const canvas = this.renderer.domElement;
    const sh = this.shooter;
    this.paused = true;
    $('btn-play').onclick = () => this.play();
    $('btn-tutorial').onclick = () => this.tutorial.start();
    $('warn-tutorial').onclick = e => { e.preventDefault(); this.tutorial.start(); };

    canvas.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      $('hint').classList.toggle('hidden', this.locked);
      if (!this.locked && !this.paused) { this.pause(); this.escT = performance.now(); }
    });
    canvas.addEventListener('mousedown', e => {
      if (this.paused || this.touch) return;
      Audio.initAudio();
      if (!this.locked) { canvas.requestPointerLock?.()?.catch?.(() => {}); return; }
      if (e.button === 0) sh.fire();
      if (e.button === 2) { sh.adsHold = true; this.syncTouch(); }
    });
    addEventListener('mouseup', e => { if (e.button === 2) { sh.adsHold = false; this.syncTouch(); } });
    addEventListener('mousemove', e => { if (!this.paused && this.locked) sh.look(e.movementX, e.movementY); });
    // Rueda: aumentos del visor
    canvas.addEventListener('wheel', e => { e.preventDefault(); if (!this.paused) sh.stepZoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });

    addEventListener('keydown', e => {
      if (this.tutorial.active) { this.tutorial.onKey(e); return; }
      if (this.paused) {
        if (e.code === 'Escape' && !e.repeat && performance.now() - (this.escT || 0) > 400) this.play();
        return;
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      // las torretas admiten la repetición de la tecla mantenida (clic a clic)
      if (e.repeat && !['KeyI', 'KeyK', 'KeyJ', 'KeyL'].includes(e.code)) return;
      Audio.initAudio();
      this.act(e.code);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    this.bindTouch();
  }

  // Acciones del tirador, por código de tecla (teclado y botonera)
  act(code) {
    const sh = this.shooter;
    if (this.paused) return;
    switch (code) {
      case 'Escape': this.pause(); this.escT = performance.now(); return;
      case 'KeyF': sh.fire(); break;
      case 'KeyR': sh.startReload(); break;
      case 'KeyZ': sh.ads = !sh.ads; break;
      case 'KeyQ': sh.stepZoom(-1); break;
      case 'KeyE': sh.stepZoom(1); break;
      case 'KeyI': sh.dial(1, 0); break;
      case 'KeyK': sh.dial(-1, 0); break;
      case 'KeyJ': sh.dial(0, -1); break;
      case 'KeyL': sh.dial(0, 1); break;
      case 'KeyC': this.toggleDope(); break;
      case 'KeyT': sh.resetTarget(); this.toast('Blancos limpios: casillero a cero'); break;
    }
    this.syncTouch();
  }

  // ---------------- Pantalla táctil ----------------
  setTouch(on) {
    this.touch = on;
    document.body.classList.toggle('touch', on);
    if (on) $('hint').classList.add('hidden');
  }
  syncTouch() {
    $('touch').classList.toggle('aiming', this.shooter.isAiming());
    $('touch').classList.toggle('dope', this.dopeOpen);
  }
  // Gestos: 1.er dedo arrastra = apunta (mirando por el visor); un toque corto con otro dedo = dispara
  bindTouch() {
    const canvas = this.renderer.domElement;
    const sh = this.shooter;
    this.setTouch(matchMedia('(pointer: coarse)').matches);
    addEventListener('touchstart', () => { if (!this.touch) this.setTouch(true); }, { passive: true });
    const fingers = new Map();
    canvas.addEventListener('touchstart', e => {
      e.preventDefault();
      for (const t of e.changedTouches) fingers.set(t.identifier, { role: Math.min(1, fingers.size), x: t.clientX, y: t.clientY, t0: performance.now(), moved: 0 });
    }, { passive: false });
    canvas.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        const f = fingers.get(t.identifier);
        if (!f) continue;
        const dx = t.clientX - f.x, dy = t.clientY - f.y;
        f.x = t.clientX; f.y = t.clientY;
        f.moved += Math.abs(dx) + Math.abs(dy);
        if (!this.paused && f.role === 0) sh.look(dx * 0.5, dy * 0.5); // medio píxel de imagen por píxel de dedo: más fino
      }
    }, { passive: false });
    const end = e => {
      for (const t of e.changedTouches) {
        const f = fingers.get(t.identifier);
        if (!f) continue;
        fingers.delete(t.identifier);
        if (e.type === 'touchend' && f.role === 1 && f.moved < 14 && performance.now() - f.t0 < 350) { Audio.initAudio(); this.act('KeyF'); }
      }
    };
    canvas.addEventListener('touchend', end);
    canvas.addEventListener('touchcancel', end);
    document.querySelectorAll('#touch [data-act]').forEach(b => b.addEventListener('pointerdown', e => {
      e.preventDefault();
      Audio.initAudio();
      this.act(b.dataset.act);
    }));
    $('touch').addEventListener('contextmenu', e => e.preventDefault());
  }

  onResize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h);
    for (const c of [this.camera, this.shooter.vmCamera]) { c.aspect = w / h; c.updateProjectionMatrix(); }
    this.shooter.drawScope();
  }

  // Bucle: campo y, encima, la carabina (salvo mirando por el visor, donde la retícula la pinta #scope)
  frame() {
    this.timer.update();
    const dt = Math.min(0.05, this.timer.getDelta());
    this.updateWind(this.shooter.time);
    this.field.update(this.shooter.time, this.windX, this.windZ);
    if (this.dopeOpen && (this.dopeT = (this.dopeT || 0) + dt) > 0.5) { this.dopeT = 0; this.renderDope(); }
    if (this.tutorial.active) this.tutorial.update(dt);
    this.shooter.update(dt, this.paused ? new Set() : this.keys);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    if (!this.shooter.scoped()) {
      this.renderer.clearDepth();
      this.renderer.render(this.shooter.vmScene, this.shooter.vmCamera);
    }
  }
}

window.app = new PrsApp(); // expuesto a propósito: depuración y pruebas desde la consola
registerSW();
