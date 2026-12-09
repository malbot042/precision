// Modalidad IPSC (ipsc.html) — punto de entrada: render, opciones, entrada, tablero, casillero, temporizador y resultado.
//
// Estados: menú (paused), práctica y tutorial, como en la pistola. Todas las acciones pasan por act(código de tecla).
// Temporizador (X): en espera (pitido al azar entre 1,5 y 3,5 s), en marcha (tiempo de cada disparo) y terminado
// (al pulsar X otra vez o 2 s después de completar los blancos): el tiempo es el del último disparo, como en un
// temporizador de tiro, y sale el resultado IPSC con el Hit Factor.
import * as THREE from 'three';
import { buildRange } from '../range.js';
import { buildIpscArray, scoreArray, POINTS } from './targets.js';
import { IpscShooter } from './shooter.js';
import { WEAPONS, SIGHTS } from './weapons.js';
import { IpscTutorial } from './steps.js';
import * as Audio from '../audio.js';
import { $, load, save, createRenderer, envMapFor, toast, registerSW } from '../common.js';

const DISTANCES = [5, 10, 15, 20, 25];
const SETTINGS_KEY = 'ipsc.settings';
// Texto y clase de color de cada resultado de disparo
// O: disparo que no da en nada que puntúe; no es un Miss (los Miss solo se cuentan al terminar, por blanco)
const LABEL = { A: 'A', C: 'C', D: 'D', NS: 'NS', S: 'Metal', s: 'Metal', O: '·' };
const CLS = { A: 'zA', C: 'zC', D: 'zD', NS: 'zNS', S: 'zS', s: 'zH', O: 'zH' };
const f2 = v => v.toFixed(2).replace('.', ',');

class IpscApp {
  constructor() {
    this.keys = new Set();
    this.locked = false;
    this.shots = [];  // { code, codes, split } desde los últimos blancos nuevos
    this.settings = Object.assign({ weapon: 'pistol', sight: 'iron', distance: 10, voice: true }, load(SETTINGS_KEY, {}));
    if (!WEAPONS[this.settings.weapon]) this.settings.weapon = 'pistol';
    if (!SIGHTS[this.settings.sight]) this.settings.sight = 'iron';
    if (!DISTANCES.includes(this.settings.distance)) this.settings.distance = 10;
    this.timer = { state: 'idle', el: 0, wait: 0, last: 0, quiet: 0 };

    const r = this.renderer = createRenderer();
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd8d2c8);
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.03, 200);
    this.envMap = envMapFor(r);
    scene.environment = this.envMap;
    scene.environmentIntensity = 0.12;
    scene.add(new THREE.HemisphereLight(0xf2eee8, 0x9a8f7a, 0.55));
    const sun = new THREE.DirectionalLight(0xfff1dc, 0.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 40, bottom: -40, near: 1, far: 160 });
    sun.shadow.bias = -0.0005;
    sun.position.set(25, 45, 8);
    sun.target.position.set(0, 0, -12);
    scene.add(sun, sun.target);

    const range = buildRange(scene);
    this.targets = buildIpscArray(scene);
    this.shootables = [...range.shootables, ...this.targets.shootables];

    this.shooter = new IpscShooter(this);
    this.shooter.vmScene.environment = this.envMap;
    this.shooter.vmScene.environmentIntensity = 0.9;
    this.tutorial = new IpscTutorial(this);

    this.bindInput();
    this.bindOptions();
    this.setDistance(this.settings.distance);
    this.onResize();
    addEventListener('resize', () => this.onResize());
    this.clock = new THREE.Timer();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ---------------- Opciones ----------------
  setDistance(d) {
    this.settings.distance = d;
    this.targets.place(d);
    this.shooter.resetTarget();
    this.optionsChanged();
  }
  stepDistance(dir) {
    const i = DISTANCES.indexOf(this.settings.distance) + dir;
    if (i < 0 || i >= DISTANCES.length) return;
    this.setDistance(DISTANCES[i]);
    this.toast(`Blancos a ${DISTANCES[i]} m`);
  }
  setLoadout(weapon, sight) {
    this.settings.weapon = weapon; this.settings.sight = sight;
    this.shooter.setLoadout(weapon, sight);
    this.optionsChanged();
  }
  // C: pasa al siguiente modelo de arma (pistola o mini rifle, con miras abiertas o punto rojo)
  cycleLoadout() {
    const order = [['pistol', 'iron'], ['pistol', 'dot'], ['rifle', 'iron'], ['rifle', 'dot']];
    const i = order.findIndex(([w, s]) => w === this.settings.weapon && s === this.settings.sight);
    this.setLoadout(...order[(i + 1) % order.length]);
    this.toast($('wname').textContent);
  }
  setVoice(on) { this.settings.voice = on; if (!on && 'speechSynthesis' in window) speechSynthesis.cancel(); this.optionsChanged(); }
  optionsChanged() {
    save(SETTINGS_KEY, this.settings);
    const { distance, weapon, sight } = this.settings;
    $('b-dist').textContent = this.targets.layout.random ? 'Al azar' : `${distance} m`;
    $('b-weap').textContent = `${WEAPONS[weapon].name}${sight === 'dot' ? ' · punto rojo' : ''}`;
    const mark = (sel, attr, val) => document.querySelectorAll(`${sel} button`).forEach(b => b.classList.toggle('active', b.dataset[attr] === String(val)));
    mark('#opt-dist', 'd', distance);
    mark('#opt-weapon', 'w', weapon);
    mark('#opt-sight', 's', sight);
    document.querySelectorAll('#opt-voice button').forEach(b => b.classList.toggle('active', (b.dataset.v === '1') === !!this.settings.voice));
    $('tut-audio').checked = !!this.settings.voice;
    $('sight-note').textContent = sight === 'dot'
      ? 'El punto rojo va donde irá el disparo: pon el punto en el blanco y dispara. Con M pones o quitas el magnificador de 3 aumentos.'
      : 'Alinea el guion en la ranura del alza y ponlo en el blanco. Tras cada disparo las miras saltan y vuelven solas: si disparas antes, el tiro se va.';
  }
  bindOptions() {
    $('opt-dist').innerHTML = DISTANCES.map(d => `<button data-d="${d}">${d} m</button>`).join('');
    $('opt-weapon').innerHTML = Object.entries(WEAPONS).map(([k, w]) => `<button data-w="${k}">${w.name}</button>`).join('');
    $('opt-sight').innerHTML = Object.entries(SIGHTS).map(([k, v]) => `<button data-s="${k}">${v}</button>`).join('');
    document.querySelectorAll('#opt-dist button').forEach(b => b.onclick = () => this.setDistance(+b.dataset.d));
    document.querySelectorAll('#opt-weapon button').forEach(b => b.onclick = () => this.setLoadout(b.dataset.w, this.settings.sight));
    document.querySelectorAll('#opt-sight button').forEach(b => b.onclick = () => this.setLoadout(this.settings.weapon, b.dataset.s));
    document.querySelectorAll('#opt-voice button').forEach(b => b.onclick = () => this.setVoice(b.dataset.v === '1'));
  }

  // ---------------- Disparos y tablero ----------------
  toast(msg) { toast(msg); }

  // Tras cada disparo: lo tocado (lista de códigos, vacía = sin impacto) y el tiempo con el temporizador en marcha
  shotFired(codes) {
    const t = this.timer;
    const code = codes[0] || 'O';
    let split = null;
    if (t.state === 'running') { split = t.el - t.last; t.last = t.el; t.lastShot = t.el; }
    this.shots.push({ code, codes, split });
    const el = $('hitpop');
    // con el temporizador en marcha no se canta el impacto: solo el tiempo (la zona se ve al terminar)
    if (this.blind()) el.innerHTML = `<small>${f2(split ?? 0)} s</small>`;
    else el.innerHTML = codes.length
      ? codes.map(c => `<span class="${CLS[c]}">${c === 's' ? 'Metal ya caído' : c === 'S' ? 'Metal' : LABEL[c]}</span>`).join(' + ')
      : '<span class="zH">Mike</span>';
    if (split != null && !this.blind()) el.innerHTML += ` <small>${f2(split)} s</small>`;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    this.updateScore();
  }

  // Tablero: distancia y arma, disparos, último, puntos (sin los Miss, que solo cuentan al final), tiempo y Hit Factor;
  // cuentas A C D M NS (M: los Miss del resultado, solo al terminar); casillero con la letra y el tiempo de cada disparo.
  // Serie en marcha: no se cantan los impactos (ni último, ni cuentas, ni zonas del casillero); sí los puntos y los tiempos
  blind() { return this.timer.state === 'running' || this.timer.state === 'standby'; }
  updateScore() {
    const shots = this.shots, blind = this.blind();
    const l = scoreArray(this.targets.targets);
    const pts = Math.max(0, l.A * POINTS.A + l.C * POINTS.C + l.D * POINTS.D + l.steel * POINTS.S + l.NS * POINTS.NS); // los Miss por blanco, solo al terminar
    $('b-shots').textContent = shots.length;
    $('b-total').textContent = this.timer.state === 'done' ? this.result.points : pts;
    this.livePts = pts;
    const last = $('b-last'), lc = shots.length ? shots[shots.length - 1].code : null;
    last.textContent = !lc ? '–' : blind ? '?' : lc === 'S' || lc === 's' ? '●' : LABEL[lc];
    last.className = lc && !blind ? CLS[lc] : '';
    const count = c => shots.filter(s => s.codes.includes(c)).length;
    for (const c of ['A', 'C', 'D', 'NS']) $(`n-${c}`).textContent = blind ? '–' : count(c);
    $('n-M').textContent = this.timer.state === 'done' ? this.result.M : '–';
    const cur = Math.max(0, Math.ceil(shots.length / 10) - 1);
    const row = (r, prev) => {
      const part = shots.slice(r * 10, r * 10 + 10);
      const cells = Array.from({ length: 10 }, (_, i) => {
        const s = part[i];
        if (!s) return '<span></span>';
        if (blind) return `<span class="zH">?${s.split != null ? `<small>${f2(s.split)}</small>` : ''}</span>`;
        const txt = s.code === 'S' || s.code === 's' ? '●' : LABEL[s.code];
        return `<span class="${CLS[s.code]}">${txt}${s.split != null ? `<small>${f2(s.split)}</small>` : ''}</span>`;
      }).join('');
      return `<div class="row${prev ? ' prev' : ''}"><i>${r + 1}</i>${cells}</div>`;
    };
    $('tally').innerHTML = (cur > 0 ? row(cur - 1, true) : '') + row(cur, false);
    $('tally').classList.toggle('timed', shots.some(s => s.split != null));
    this.renderTime();
  }

  // ---------------- Temporizador ----------------
  // X: con el temporizador parado o terminado, blancos nuevos repartidos al azar y espera; en espera o en marcha, lo para.
  toggleTimer() {
    const t = this.timer;
    if (t.state === 'standby' || t.state === 'running') { this.endTimer(); return; }
    this.shooter.resetTarget();
    this.targets.randomize(); // cada serie, los seis elementos repartidos al azar por la galería
    this.optionsChanged();
    Object.assign(t, { state: 'standby', el: 0, last: 0, lastShot: null, quiet: 0, wait: 1.5 + Math.random() * 2 });
    this.toast('¿Preparado? Espera el pitido');
    this.renderTime();
    this.syncTouch();
  }
  // Termina la serie: el tiempo es el del último disparo; sin disparos, vuelve a parado
  endTimer() {
    const t = this.timer;
    if (t.state !== 'running' || t.lastShot == null) {
      t.state = 'idle';
      this.renderTime(); this.syncTouch();
      return;
    }
    t.state = 'done';
    t.final = t.lastShot;
    this.showResult();
    this.updateScore();
    this.syncTouch();
  }
  updateTimer(dt) {
    const t = this.timer;
    if (this.paused) return; // con el menú abierto no corre
    if (t.state === 'standby') {
      t.wait -= dt;
      if (t.wait <= 0) { t.state = 'running'; t.el = 0; Audio.timerBeep(true); this.syncTouch(); }
    } else if (t.state === 'running') {
      t.el += dt;
      // termina solo 2 s después de completar los blancos
      const done = this.complete();
      t.quiet = done ? t.quiet + dt : 0;
      if (t.quiet > 2) this.endTimer();
    }
    this.renderTime();
  }
  // Blancos completos: dos impactos en cada tarjeta (también el móvil) y los metales abatidos
  complete() {
    return this.targets.targets.every(s => s.kind === 'noshoot'
      || (s.kind === 'steel' ? s.down : s.hits.length >= 2));
  }
  renderTime() {
    const t = this.timer, cell = $('b-time').parentElement;
    const v = t.state === 'running' ? t.el : t.state === 'done' ? t.final : null;
    $('b-time').textContent = t.state === 'standby' ? '···' : v == null ? '–' : f2(v);
    // Hit Factor: puntos / tiempo, con 4 decimales; en marcha, con los puntos de momento (sin los Miss)
    const pts = t.state === 'done' ? this.result.points : this.livePts || 0;
    $('b-hf').textContent = v > 0 ? (pts / v).toFixed(4).replace('.', ',') : '–';
    $('b-hf').parentElement.classList.toggle('end', t.state === 'done');
    cell.classList.toggle('run', t.state === 'running' || t.state === 'standby');
    cell.classList.toggle('end', t.state === 'done');
  }

  // Resultado IPSC: fila por blanco, totales, tiempo y Hit Factor (puntos / tiempo)
  showResult() {
    const r = this.result = scoreArray(this.targets.targets);
    const time = this.timer.final;
    const hf = time > 0 ? r.points / time : 0;
    $('res-rows').innerHTML = r.rows.map(x => `<tr><td>${x.name}</td><td>${x.hits}</td><td>${x.pts > 0 ? '+' : ''}${x.pts}</td></tr>`).join('');
    $('res-sum').innerHTML = `<span class="zA">A ${r.A}</span><span class="zC">C ${r.C}</span><span class="zD">D ${r.D}</span><span class="zM">M ${r.M}</span><span class="zNS">NS ${r.NS}</span><span class="zS">Metal ${r.steel}</span>`;
    $('res-pts').textContent = r.points;
    $('res-time').textContent = `${f2(time)} s`;
    $('res-hf').textContent = hf.toFixed(4).replace('.', ',');
    document.documentElement.style.setProperty('--board-bottom', `${Math.round($('board').getBoundingClientRect().bottom)}px`);
    $('result').classList.remove('hidden');
  }
  hideResult() { $('result').classList.add('hidden'); }

  // Blancos nuevos, metales en pie, casillero a cero y temporizador parado
  resetTargets() {
    this.targets.reset();
    if (this.targets.layout.random) { this.targets.place(this.settings.distance); this.optionsChanged(); } // T: vuelve al montaje fijo
    this.shots = [];
    if (this.timer.state !== 'standby') this.timer.state = 'idle';
    this.hideResult();
    this.updateScore?.();
  }

  // ---------------- Entrada ----------------
  play() {
    Audio.initAudio();
    this.paused = false;
    $('menu').classList.add('hidden');
    $('hud').classList.remove('hidden');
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
    $('res-close').onclick = () => this.hideResult();

    canvas.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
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
    canvas.addEventListener('wheel', e => { e.preventDefault(); if (!this.paused) this.stepDistance(e.deltaY < 0 ? 1 : -1); }, { passive: false });

    addEventListener('keydown', e => {
      if (this.tutorial.active) { this.tutorial.onKey(e); return; }
      if (this.paused) {
        if (e.code === 'Escape' && !e.repeat && performance.now() - (this.escT || 0) > 400) this.play();
        return;
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      if (e.repeat) return;
      Audio.initAudio();
      this.act(e.code);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    this.bindTouch();
  }

  act(code) {
    const sh = this.shooter;
    if (this.paused) return;
    switch (code) {
      case 'Escape': this.pause(); this.escT = performance.now(); return;
      case 'KeyF': sh.fire(); break;
      case 'KeyR': sh.startReload(); break;
      case 'KeyZ': sh.ads = !sh.ads; break;
      case 'KeyQ': this.stepDistance(-1); break;
      case 'KeyE': this.stepDistance(1); break;
      case 'KeyX': this.toggleTimer(); break;
      case 'KeyC': this.cycleLoadout(); break;
      case 'KeyM': if (sh.toggleMag()) this.toast(sh.mag ? 'Magnificador puesto (×3)' : 'Magnificador quitado'); break;
      case 'KeyT': sh.resetTarget(); this.toast('Blancos nuevos: casillero a cero'); break;
    }
    this.syncTouch();
  }

  setTouch(on) {
    this.touch = on;
    document.body.classList.toggle('touch', on);
  }
  syncTouch() {
    const t = $('touch');
    t.classList.toggle('aiming', this.shooter.isAiming());
    t.classList.toggle('timer', this.timer.state === 'standby' || this.timer.state === 'running');
    t.classList.toggle('mag', this.shooter.mag);
  }
  // Táctil: 1.er dedo arrastra = apunta (con o sin encarar); 2.º dedo, toque corto = dispara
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
        if (!this.paused && f.role === 0) sh.look(dx * 0.35, dy * 0.35);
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
  }

  frame() {
    this.clock.update();
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.tutorial.active) this.tutorial.update(dt);
    this.updateTimer(dt);
    this.targets.update(dt);
    this.shooter.update(dt, this.paused ? new Set() : this.keys);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    if (this.shooter.holder.visible) {
      this.renderer.clearDepth();
      this.renderer.render(this.shooter.vmScene, this.shooter.vmCamera);
    }
  }
}

window.app = new IpscApp(); // expuesto a propósito: depuración y pruebas desde la consola
registerSW();
