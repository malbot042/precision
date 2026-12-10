// Fuego central (fuego.html) — competición simulada de pistola de fuego central del 9 mm a 25 m, según el
// reglamento ISSF (25 m pistola de fuego central), con algunos tiempos acortados (ver «Cómo se desarrolla»).
//
// La competición (this.m) es una lista de series de 5 disparos (plan), en dos fases:
//   - Precisión: diana de precisión (CARD) de frente, 5 disparos en PREC_TIME segundos.
//   - Tiro rápido: diana de tiro rápido (RAPID) que gira: 7 s de canto (AWAY) y 3 s de frente (FACE), cinco
//     veces; un disparo en cada aparición, saliendo de la posición de preparado (arma bajada).
// Cada fase puede empezar con una serie de ensayo, que no cuenta. Estados de la competición (m.state):
//   wait  esperando la orden: X (o el botón del cronómetro) da «Carguen»
//   load  «Carguen»: el tirador baja el arma y carga el cargador de 5 (LOAD_TIME s, un minuto en el reglamento)
//   fire  serie en curso: «¡Fuego!» en precisión, «Atención» y el blanco que gira en tiro rápido
//   done  competición terminada: sale el resultado
// Con el menú abierto o en el tutorial el reloj se para.
import * as THREE from 'three';
import { buildRange } from '../range.js';
import { createTarget, resetTarget, CARD, RAPID, BLACK_RADIUS } from '../target.js';
import { Shooter, EYE, HOLD_GAP } from '../shooter.js';
import { PISTOL_9 } from '../weapon.js';
import { FuegoTutorial } from './steps.js';
import * as Audio from '../audio.js';
import { $, load, save, createRenderer, envMapFor, toast, registerSW } from '../common.js';

const DIST = 25;                 // distancia de la diana (m): en competición no cambia
export const CENTER_HEIGHT = 1.6; // altura del centro de las dianas (m)
export const PREC_TIME = 300;    // segundos de cada serie de precisión (5 minutos)
export const FACE = 3, AWAY = 7; // tiro rápido: segundos de frente y de canto
const TURN = 0.3;                // segundos que tarda el blanco en girar
const LOAD_TIME = 3;             // «Carguen» acortado: tiempo para bajar el arma y cargar
const SETTINGS_KEY = 'fuego.settings', BEST_KEY = 'fuego.best';
// Duración de la competición: series por fase (el reglamento: 6 + 6, 60 disparos)
const MODES = {
  full: { n: 6, label: 'Completa', note: '6 series de precisión y 6 de tiro rápido: 60 disparos, como en competición.' },
  half: { n: 3, label: 'Media', note: '3 series de precisión y 3 de tiro rápido: 30 disparos.' },
  short: { n: 2, label: 'Corta', note: '2 series de precisión y 2 de tiro rápido: 20 disparos.' },
};
const HOLDS = { six: 'pie de negro', center: 'centro' };
const PHASE_NAME = { precision: 'Precisión', rapid: 'Tiro rápido' };
const sum = a => a.reduce((s, v) => s + (v || 0), 0);
const cls = v => v == null ? 'zM' : v >= 9 ? 'zA' : v >= 7 ? 'zC' : v >= 1 ? 'zD' : 'zH';

// Tirador de la pistola de la galería con la pistola del 9 mm y las reglas de la competición
class FuegoShooter extends Shooter {
  constructor(app) { super(app, PISTOL_9); }
  // Centrado: el elegido en precisión; en tiro rápido, siempre a centro (el negro ocupa casi toda la tarjeta)
  holdOffset() {
    if (this.app.cardPhase !== 'precision' || this.app.settings.hold !== 'six') return 0;
    return BLACK_RADIUS / Math.hypot(DIST, EYE - CENTER_HEIGHT) + HOLD_GAP;
  }
  // Solo se dispara con la serie en marcha (o en las demostraciones del tutorial)
  canFire() { return super.canFire() && this.app.canShoot(); }
  fire() {
    if (super.canFire() && !this.app.canShoot()) { this.app.toast(this.app.m.state === 'done' ? 'Competición terminada' : 'Aún no: espera la orden de fuego'); return; }
    super.fire();
  }
  // Dentro de una serie no se recarga: el cargador de 5 se llena con «Carguen»
  startReload() {
    if (this.app.m.state === 'fire' && !this.app.tutorial?.active) { this.app.toast('Durante la serie no se recarga'); return; }
    super.startReload();
  }
  // Diana nueva: las dos tarjetas sin agujeros
  resetTarget() { this.app.clearCards(); this.updateHUD(); }
}

class FuegoApp {
  constructor() {
    this.keys = new Set();
    this.locked = false;
    this.viewing = false;
    this.settings = Object.assign({ mode: 'full', sighters: true, hold: 'six', voice: true }, load(SETTINGS_KEY, {}));
    if (!MODES[this.settings.mode]) this.settings.mode = 'full';
    if (!HOLDS[this.settings.hold]) this.settings.hold = 'six';
    this.settings.distance = DIST; // lo usa el tirador (sightLever)
    this.cardCenterY = CENTER_HEIGHT;
    this.best = load(BEST_KEY, {});

    // Render (como la pistola)
    const r = this.renderer = createRenderer();
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd8d2c8);
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.03, 1500);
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

    // Galería y las dos dianas en el mismo sitio: se ve la de la fase en curso
    this.range = buildRange(scene);
    this.cards = {};
    for (const [phase, spec] of [['precision', CARD], ['rapid', RAPID]]) {
      const { group, state } = createTarget({ x: 0, z: -DIST, height: CENTER_HEIGHT - spec.h / 2 }, spec);
      scene.add(group);
      this.cards[phase] = { group, state };
    }
    this.turn = 0;      // giro del blanco: 0 de frente, 1 de canto
    this.facing = true; // hacia dónde va el giro
    this.viewCam = new THREE.PerspectiveCamera(40, 1, 0.03, 100);

    this.newMatch(true);
    this.shooter = new FuegoShooter(this);
    this.shooter.vmScene.environment = this.envMap;
    this.shooter.vmScene.environmentIntensity = 0.9;
    this.tutorial = new FuegoTutorial(this);

    this.bindInput();
    this.bindOptions();
    this.optionsChanged();
    this.refresh();
    this.onResize();
    addEventListener('resize', () => this.onResize());
    this.timer = new THREE.Timer();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ---------------- Dianas ----------------
  // Muestra la diana de una fase ('precision' o 'rapid'); solo esa recibe los disparos
  setCard(phase) {
    this.cardPhase = phase;
    for (const [p, c] of Object.entries(this.cards)) c.group.visible = p === phase;
    this.target = this.cards[phase].state;
    this.shootables = [...this.range.shootables, ...this.target.meshes];
  }
  // Gira el blanco de frente (true) o de canto (false); instant: sin animación
  setFace(on, instant = false) {
    this.facing = on;
    if (instant) this.turn = on ? 0 : 1;
  }
  clearCards() { for (const c of Object.values(this.cards)) resetTarget(c.state); }
  // Diana de la serie que toca (o de la última) y de frente, salvo en tiro rápido en marcha
  syncCard() {
    const m = this.m, s = m.plan[Math.min(m.i, m.plan.length - 1)];
    this.setCard(s.phase);
    if (m.state === 'wait' || m.state === 'done') this.setFace(true, true);
  }
  placeViewCam() {
    const t = Math.tan(THREE.MathUtils.degToRad(this.viewCam.fov / 2));
    const wide = this.viewCam.aspect >= 1;
    const back = (CARD.w / 2 + 0.04) / (t * (wide ? 0.85 : this.viewCam.aspect));
    const y = CENTER_HEIGHT + (wide ? 0.11 * back * t : 0);
    this.viewCam.position.set(0, y, -DIST + back);
    this.viewCam.lookAt(0, y, -DIST);
  }

  // ---------------- Competición ----------------
  // Competición nueva con las opciones del menú: plan de series, marcador a cero y dianas limpias
  newMatch(silent = false) {
    const n = MODES[this.settings.mode].n, plan = [];
    for (const phase of ['precision', 'rapid']) {
      if (this.settings.sighters) plan.push({ phase, sighter: true });
      for (let i = 1; i <= n; i++) plan.push({ phase, num: i, of: n });
    }
    this.m = { plan, i: 0, state: 'wait', t: 0, series: [], warned: false, done: null };
    this.last = undefined;
    if (!this.cards) return;
    this.clearCards();
    this.syncCard();
    $('result').classList.add('hidden');
    $('call').classList.remove('on');
    if (this.shooter) { this.shooter.mag = this.shooter.weapon.capacity; this.shooter.reloading = null; this.shooter.updateHUD(); }
    this.refresh();
    if (!silent) this.toast('Competición nueva');
  }
  cur() { return this.m.plan[Math.min(this.m.i, this.m.plan.length - 1)]; }
  canShoot() { return this.tutorial?.active ? true : this.m.state === 'fire'; }
  seriesName(s) { return s.sighter ? `Ensayo de ${PHASE_NAME[s.phase].toLowerCase()}` : `${PHASE_NAME[s.phase]}, serie ${s.num} de ${s.of}`; }

  // X: «Carguen» (o competición nueva, si ha terminado)
  startSeries() {
    const m = this.m;
    if (m.state === 'done') { this.newMatch(); return; }
    if (m.state !== 'wait') { this.toast('Serie en curso'); return; }
    const s = this.cur(), sh = this.shooter;
    this.viewing = false;
    this.clearCards();
    this.setCard(s.phase);
    this.setFace(s.phase === 'precision');
    m.rec = { ...s, shots: [], penalty: 0, exp: [] };
    m.state = 'load'; m.t = LOAD_TIME;
    sh.ads = false; sh.adsHold = false;
    sh.reloading = null; sh.mag = 0; sh.startReload();
    this.command('Carguen');
    this.refresh();
  }
  // Fin de la serie en curso: se guarda y pasa a la siguiente (o al resultado)
  endSeries(why) {
    const m = this.m, rec = m.rec;
    while (rec.shots.length < 5) rec.shots.push(null); // los disparos que no salen son ceros
    m.series.push(rec);
    m.rec = null;
    m.i++;
    this.setFace(true);
    const pts = this.seriesSum(rec);
    this.command('Alto', `${why}${this.seriesName(rec)}: ${pts} puntos${rec.sighter ? ' (ensayo, no cuenta)' : ''}.`);
    if (m.i >= m.plan.length) { m.state = 'done'; this.showResult(); }
    else m.state = 'wait';
    this.refresh();
  }
  seriesSum(rec) { return Math.max(0, sum(rec.shots) - rec.penalty); }
  phaseTotal(phase, list = this.m.series) { return sum(list.filter(r => r.phase === phase && !r.sighter).map(r => this.seriesSum(r))); }

  // Avanza el reloj de la competición (solo en marcha, sin menú ni tutorial)
  updateMatch(dt) {
    const m = this.m;
    if (m.state === 'load') {
      m.t -= dt;
      if (m.t <= 0) {
        m.state = 'fire';
        if (m.rec.phase === 'precision') { m.t = PREC_TIME; this.command('¡Fuego!'); Audio.timerBeep(true); }
        else { m.t = 0; this.command('Atención'); }
        this.refresh();
      }
    } else if (m.state === 'fire') {
      if (m.rec.phase === 'precision') {
        const before = Math.ceil(m.t);
        m.t -= dt;
        if (Math.ceil(m.t) !== before && m.t > 0 && m.t <= 3) Audio.timerBeep();
        if (m.t <= 0) { Audio.timerBeep(true); this.endSeries('¡Tiempo! '); return; }
      } else {
        // tiro rápido: m.t cuenta desde «Atención»; la aparición k va de AWAY + k·(FACE + AWAY) a + FACE
        m.t += dt;
        const k = Math.floor((m.t - AWAY) / (FACE + AWAY));
        const inK = m.t - AWAY - k * (FACE + AWAY);
        const face = k >= 0 && k < 5 && inK < FACE;
        if (face && !this.facing) this.exposureStart(k);
        if (!face && this.facing) this.setFace(false);
        if (m.t >= AWAY + 4 * (FACE + AWAY) + FACE + 1) { this.endSeries(''); return; }
      }
      this.renderClock();
    } else this.renderClock();
  }
  // Empieza la aparición k: el blanco gira de frente y se comprueba la posición de preparado
  exposureStart(k) {
    const m = this.m, sh = this.shooter;
    this.setFace(true);
    m.k = k;
    if (sh.isAiming() || sh.adsT > 0.3) {
      if (!m.warned) { m.warned = true; this.toast('Aviso: el arma se encara cuando el blanco gira, no antes'); }
      else { m.rec.penalty += 2; this.toast('Posición de preparado: −2 puntos en esta serie'); }
      this.refresh();
    }
  }

  // Orden del árbitro: rótulo grande, voz (si está activada) y, si hay, un aviso
  command(word, msg) {
    const el = $('call');
    el.textContent = word;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    if (msg) this.toast(msg);
    if (this.settings.voice && 'speechSynthesis' in window && !this.tutorial?.active) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(word.replace(/[¡!]/g, ''));
      u.lang = 'es-ES';
      const v = speechSynthesis.getVoices().find(x => x.lang.toLowerCase().startsWith('es'));
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    }
  }

  // ---------------- HUD ----------------
  toast(msg) { toast(msg); }
  // Tras cada disparo (ring: null fuera de la tarjeta, 0 en la cartulina o el anillo)
  shotFired(ring) {
    const m = this.m;
    let extra = false;
    if (!this.tutorial.active && m.state === 'fire') {
      const rec = m.rec;
      if (rec.phase === 'rapid') {
        // un disparo por aparición: el de más cuenta como cero
        const k = this.facing ? m.k : -1;
        if (k >= 0 && rec.exp[k]) { extra = true; ring = 0; }
        if (k >= 0) rec.exp[k] = true;
      }
      rec.shots.push(ring);
      this.last = ring;
      if (rec.shots.length >= 5 && rec.phase === 'precision') setTimeout(() => { if (this.m.rec === rec) this.endSeries(''); }, 600);
    } else this.last = ring;
    const el = $('hitpop');
    el.innerHTML = ring == null ? '<span class="zM">✕</span>' : `<span class="${cls(ring)}">${ring}${extra ? ' · disparo de más' : ''}</span>`;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  }
  updateScore() { this.refresh(); }

  // Tablero, nota de la orden en curso y casillero
  refresh() {
    if (!this.shooter) return;
    const m = this.m, s = m.rec || this.cur();
    $('b-phase').textContent = PHASE_NAME[s.phase];
    $('b-series').textContent = s.sighter ? 'Ensayo' : `${s.num}/${s.of}`;
    const rec = m.rec || (m.state === 'wait' || m.state === 'done' ? m.series[m.series.length - 1] : null);
    $('b-sum').textContent = rec ? this.seriesSum(rec) : 0;
    const total = this.phaseTotal('precision') + this.phaseTotal('rapid') + (m.rec && !m.rec.sighter ? this.seriesSum(m.rec) : 0);
    $('b-total').textContent = total;
    const last = $('b-last');
    last.textContent = this.last === undefined ? '–' : this.last ?? '✕';
    last.className = this.last === undefined ? '' : cls(this.last);
    $('f-note').innerHTML = this.noteText();
    // casillero: la serie en curso (o la última) y la anterior
    const rows = [...m.series, ...(m.rec ? [m.rec] : [])].slice(-2);
    $('tally').innerHTML = rows.map((r, i) => {
      const cells = Array.from({ length: 5 }, (_, j) => j < r.shots.length ? `<span class="${cls(r.shots[j])}">${r.shots[j] ?? '✕'}</span>` : '<span></span>').join('');
      const label = (r.phase === 'precision' ? 'P' : 'R') + (r.sighter ? 'E' : r.num);
      return `<div class="row${i < rows.length - 1 ? ' prev' : ''}${r.sighter ? ' sighter' : ''}"><i>${label}</i>${cells}<b>${this.seriesSum(r)}${r.penalty ? `<em>−${r.penalty}</em>` : ''}</b></div>`;
    }).join('');
    this.renderClock();
    this.syncTouch();
  }
  // Qué toca hacer ahora, en una línea bajo el tablero
  noteText() {
    const m = this.m, x = this.touch ? 'toca el botón del cronómetro' : 'pulsa <kbd>X</kbd>';
    if (m.state === 'done') return `Competición terminada. ${this.touch ? 'Toca el botón del cronómetro' : 'Pulsa <kbd>X</kbd>'} para empezar otra.`;
    const s = m.rec || this.cur();
    if (m.state === 'wait') return `<b>${this.seriesName(s)}</b>: ${x} para «Carguen».`;
    if (m.state === 'load') return '«Carguen»: arma bajada y cargador de 5.';
    if (s.phase === 'precision') return `<b>¡Fuego!</b> 5 disparos en 5 minutos: ${m.rec.shots.length} de 5.`;
    return 'Arma bajada hasta que el blanco gire; un disparo en cada aparición.';
  }
  // Ventanilla del tiempo: cuenta atrás de la serie o de la aparición del blanco
  renderClock() {
    const m = this.m, cell = $('b-clock').parentElement;
    let label = 'Tiempo', txt = '–', state = '';
    if (m.state === 'load') { label = 'Carguen'; txt = `${Math.ceil(m.t)}<small> s</small>`; state = 'load'; }
    else if (m.state === 'fire' && m.rec.phase === 'precision') {
      txt = `${Math.max(0, Math.ceil(m.t))}<small> s</small>`; state = m.t <= 30 ? 'low' : 'run';
    } else if (m.state === 'fire') {
      const per = FACE + AWAY, t = m.t;
      if (this.facing) { label = 'De frente'; txt = `${Math.max(0, Math.ceil(FACE - (t - AWAY - m.k * per)))}<small> s</small>`; state = 'face'; }
      else {
        const k = t < AWAY ? 0 : Math.floor((t - AWAY) / per) + 1;
        label = k < 5 ? 'De canto' : 'Alto';
        txt = k < 5 ? `${Math.max(0, Math.ceil(AWAY + k * per - t))}<small> s</small>` : '–';
        state = 'away';
      }
    }
    if (txt !== this.clockTxt || label !== this.clockLabel) {
      this.clockTxt = txt; this.clockLabel = label;
      $('b-clock').innerHTML = txt;
      $('b-clock-l').textContent = label;
    }
    cell.className = `clock ${state}`;
  }
  // Resultado al terminar: series de cada fase, totales y mejor marca
  showResult() {
    const m = this.m, mode = this.settings.mode, max = MODES[mode].n * 2 * 50;
    const p = this.phaseTotal('precision'), r = this.phaseTotal('rapid'), total = p + r;
    const tens = m.series.filter(x => !x.sighter).reduce((n, x) => n + x.shots.filter(v => v === 10).length, 0);
    const pen = m.series.filter(x => !x.sighter).reduce((n, x) => n + x.penalty, 0);
    const prev = this.best[mode];
    if (prev == null || total > prev) { this.best[mode] = total; save(BEST_KEY, this.best); }
    const line = phase => m.series.filter(x => x.phase === phase && !x.sighter).map(x => this.seriesSum(x)).join(' · ');
    $('result').innerHTML = `
      <div class="rhead"><b>Resultado · ${MODES[mode].label}</b><button id="res-close" aria-label="Cerrar">×</button></div>
      <table><tr><th>Fase</th><th>Series</th><th>Puntos</th></tr>
        <tr><td>Precisión</td><td>${line('precision')}</td><td>${p}</td></tr>
        <tr><td>Tiro rápido</td><td>${line('rapid')}</td><td>${r}</td></tr></table>
      <div class="rtot"><div><small>Total</small><b>${total}</b><i>de ${max}</i></div><div><small>Dieces</small><b>${tens}</b></div><div><small>Mejor</small><b>${Math.max(total, prev ?? 0)}</b>${prev == null || total > prev ? '<i>¡nueva!</i>' : ''}</div></div>
      ${pen ? `<p class="rnote">Penalización por la posición de preparado: −${pen}.</p>` : ''}
      <p class="rnote">${this.touch ? 'Toca el botón del cronómetro' : 'Pulsa X'} para otra competición.</p>`;
    $('res-close').onclick = () => $('result').classList.add('hidden');
    document.documentElement.style.setProperty('--board-bottom', `${Math.round($('board').getBoundingClientRect().bottom)}px`);
    $('result').classList.remove('hidden');
  }

  // ---------------- Opciones ----------------
  setVoice(on) { this.settings.voice = on; if (!on && 'speechSynthesis' in window) speechSynthesis.cancel(); this.optionsChanged(); }
  optionsChanged() {
    const st = this.settings;
    save(SETTINGS_KEY, { mode: st.mode, sighters: st.sighters, hold: st.hold, voice: st.voice });
    document.querySelectorAll('#opt-series button').forEach(b => b.classList.toggle('active', b.dataset.m === st.mode));
    document.querySelectorAll('#opt-sight button').forEach(b => b.classList.toggle('active', (b.dataset.v === '1') === !!st.sighters));
    document.querySelectorAll('#opt-hold button').forEach(b => b.classList.toggle('active', b.dataset.h === st.hold));
    document.querySelectorAll('#opt-voice button').forEach(b => b.classList.toggle('active', (b.dataset.v === '1') === !!st.voice));
    $('tut-audio').checked = !!st.voice;
    $('series-note').textContent = MODES[st.mode].note + (st.sighters ? ' Antes de cada fase, una serie de ensayo que no cuenta.' : '');
    $('hold-note').textContent = st.hold === 'six'
      ? 'En precisión, el negro entero sobre el guion, con una línea fina de blanco. En tiro rápido siempre se apunta al centro.'
      : 'En precisión y en tiro rápido, la punta del guion al centro de la diana.';
  }
  bindOptions() {
    $('opt-series').innerHTML = Object.entries(MODES).map(([k, v]) => `<button data-m="${k}">${v.label}</button>`).join('');
    $('opt-hold').innerHTML = Object.entries(HOLDS).map(([k, v]) => `<button data-h="${k}">A ${v}</button>`).join('');
    // cambiar la duración o el ensayo empieza una competición nueva
    const restart = () => { this.optionsChanged(); this.newMatch(true); $('btn-play').textContent = '1. Competir'; };
    document.querySelectorAll('#opt-series button').forEach(b => b.onclick = () => { this.settings.mode = b.dataset.m; restart(); });
    document.querySelectorAll('#opt-sight button').forEach(b => b.onclick = () => { this.settings.sighters = b.dataset.v === '1'; restart(); });
    document.querySelectorAll('#opt-hold button').forEach(b => b.onclick = () => { this.settings.hold = b.dataset.h; this.optionsChanged(); });
    document.querySelectorAll('#opt-voice button').forEach(b => b.onclick = () => this.setVoice(b.dataset.v === '1'));
  }

  // ---------------- Entrada (como la pistola) ----------------
  play() {
    Audio.initAudio();
    this.paused = false;
    $('menu').classList.add('hidden');
    $('hud').classList.remove('hidden');
    if (!this.touch) this.renderer.domElement.requestPointerLock?.()?.catch?.(() => {});
    this.refresh();
  }
  pause() {
    this.paused = true;
    this.keys.clear();
    this.viewing = false;
    this.shooter.adsHold = false;
    $('hud').classList.add('hidden');
    $('menu').classList.remove('hidden');
    $('btn-play').textContent = this.m.state === 'wait' && !this.m.series.length ? '1. Competir' : 'Seguir compitiendo';
  }
  bindInput() {
    const canvas = this.renderer.domElement;
    this.paused = true;
    $('btn-play').onclick = () => this.play();
    $('btn-tutorial').onclick = () => this.tutorial.start();
    $('warn-tutorial').onclick = e => { e.preventDefault(); this.tutorial.start(); };
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked && !this.paused) { this.pause(); this.escT = performance.now(); }
    });
    canvas.addEventListener('mousedown', e => {
      if (this.paused || this.touch) return;
      Audio.initAudio();
      if (!this.locked) { canvas.requestPointerLock?.()?.catch?.(() => {}); return; }
      if (this.viewing) return;
      if (e.button === 0) this.shooter.fire();
      if (e.button === 2) { this.shooter.adsHold = true; this.syncTouch(); }
    });
    addEventListener('mouseup', e => { if (e.button === 2) { this.shooter.adsHold = false; this.syncTouch(); } });
    addEventListener('mousemove', e => { if (!this.paused && this.locked && !this.viewing) this.shooter.look(e.movementX, e.movementY); });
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

  // Acciones por código de tecla (teclado y botonera)
  act(code) {
    const sh = this.shooter;
    if (this.paused) return;
    if (code === 'Escape') { this.pause(); this.escT = performance.now(); return; }
    if (code === 'KeyV') {
      if (this.m.state === 'fire' && this.m.rec.phase === 'rapid') { this.toast('En tiro rápido no hay tiempo para mirar la diana'); return; }
      this.viewing = !this.viewing; sh.ads = false; this.syncTouch(); return;
    }
    if (this.viewing) return;
    switch (code) {
      case 'KeyF': sh.fire(); break;
      case 'KeyR': sh.startReload(); break;
      case 'KeyZ': sh.ads = !sh.ads; break;
      case 'KeyX': this.startSeries(); break;
      case 'KeyT':
        // a media competición pide una segunda pulsación, para no perderla por un toque sin querer
        if ((this.m.series.length || this.m.state !== 'wait') && this.m.state !== 'done' && performance.now() - (this.tT || 0) > 2500) {
          this.tT = performance.now(); this.toast('Pulsa otra vez para abandonar y empezar otra competición'); break;
        }
        this.tT = 0; this.newMatch(); break;
    }
    this.syncTouch();
  }

  setTouch(on) { this.touch = on; document.body.classList.toggle('touch', on); }
  syncTouch() {
    $('touch').classList.toggle('aiming', this.shooter.isAiming() && !this.viewing);
    $('touch').classList.toggle('viewing', this.viewing);
    $('touch').classList.toggle('series', this.m.state === 'load' || this.m.state === 'fire');
    $('hud').classList.toggle('viewing', this.viewing);
  }
  // Gestos: 1.er dedo apunta, 2.º alinea las miras, toque corto de un 3.er dedo dispara (como la pistola)
  bindTouch() {
    const canvas = this.renderer.domElement, sh = this.shooter;
    this.setTouch(matchMedia('(pointer: coarse)').matches);
    addEventListener('touchstart', () => { if (!this.touch) { this.setTouch(true); this.refresh(); } }, { passive: true });
    const fingers = new Map();
    canvas.addEventListener('touchstart', e => {
      e.preventDefault();
      for (const t of e.changedTouches) fingers.set(t.identifier, { role: Math.min(2, fingers.size), x: t.clientX, y: t.clientY, t0: performance.now(), moved: 0 });
    }, { passive: false });
    canvas.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        const f = fingers.get(t.identifier);
        if (!f) continue;
        const dx = t.clientX - f.x, dy = t.clientY - f.y;
        f.x = t.clientX; f.y = t.clientY;
        f.moved += Math.abs(dx) + Math.abs(dy);
        if (this.paused || this.viewing) continue;
        if (f.role === 0) sh.look(dx * 0.12, dy * 0.12);
        else if (f.role === 1 && sh.isAiming()) sh.adjustSights(dx * 0.00001, -dy * 0.00001);
      }
    }, { passive: false });
    const end = e => {
      for (const t of e.changedTouches) {
        const f = fingers.get(t.identifier);
        if (!f) continue;
        fingers.delete(t.identifier);
        if (e.type === 'touchend' && f.role === 2 && f.moved < 14 && performance.now() - f.t0 < 350) { Audio.initAudio(); this.act('KeyF'); }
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
    for (const c of [this.camera, this.viewCam, this.shooter.vmCamera]) { c.aspect = w / h; c.updateProjectionMatrix(); }
    this.placeViewCam();
  }

  // Bucle: tutorial, reloj de la competición, giro del blanco, tirador y render
  frame() {
    this.timer.update();
    const dt = Math.min(0.05, this.timer.getDelta());
    if (this.tutorial.active) this.tutorial.update(dt);
    else if (!this.paused) this.updateMatch(dt);
    // giro del blanco sobre su eje vertical: de frente (0) a de canto (90°) en TURN segundos
    const goal = this.facing ? 0 : 1;
    if (this.turn !== goal) {
      this.turn = goal > this.turn ? Math.min(goal, this.turn + dt / TURN) : Math.max(goal, this.turn - dt / TURN);
      for (const c of Object.values(this.cards)) { c.group.rotation.y = this.turn * Math.PI / 2; c.group.updateMatrixWorld(true); }
    }
    this.shooter.update(dt, this.paused || this.viewing ? new Set() : this.keys);
    this.renderer.clear();
    if (this.viewing) this.renderer.render(this.scene, this.viewCam);
    else {
      this.renderer.render(this.scene, this.camera);
      this.renderer.clearDepth();
      this.renderer.render(this.shooter.vmScene, this.shooter.vmCamera);
    }
  }
}

window.app = new FuegoApp(); // expuesto a propósito: depuración y pruebas desde la consola
registerSW();
