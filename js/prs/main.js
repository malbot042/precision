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
import { buildSteel, randomStage, randomTargets, randomDistances, TARGETS } from './steel.js';
import { Rifle, POSITIONS } from './rifle.js';
import { PrsTutorial } from './steps.js';
import { dropMil, driftMil, ZERO } from './ballistics.js';

const SETTINGS_KEY = 'prs.settings';
// Distancias de los blancos: las de siempre, con cartel, o al azar entre 25 y 200 m, sin cartel
const DISTS = {
  fixed: { label: 'Fijas', note: 'Gongs a 25, 50, 75, 100, 150 y 200 m y KYL a 50 y 100 m, cada uno con su cartel.' },
  random: { label: 'Al azar', note: 'Los blancos se colocan a distancias al azar entre 25 y 200 m, sin cartel: mídelas con la torreta inteligente. T los vuelve a colocar.' },
};
const CENTER = new THREE.Vector2(0, 0);
// Viento: velocidad base (m/s), rachas (m/s) y cuánto cambia la dirección (rad)
const WINDS = {
  calm: { label: 'Sin viento', base: [0, 0], gust: 0, veer: 0, note: 'Aire en calma: solo cuenta la caída de la bala.' },
  light: { label: 'Suave', base: [1.5, 3], gust: 0.4, veer: 0.15, note: 'Brisa cruzada casi constante, de 1,5 a 3 m/s. Mira las banderas.' },
  gusty: { label: 'Variable', base: [2, 4], gust: 1.6, veer: 0.45, note: 'Viento racheado que cambia de fuerza y algo de dirección. Dispara cuando las banderas se calmen.' },
};

// Segundos de la cuenta atrás: entero de 1 a 999 (tres cifras)
const clampTimer = v => Math.min(999, Math.max(1, Math.round(Number(v)) || 120));

class PrsApp {
  constructor() {
    this.keys = new Set();
    this.locked = false;
    this.last = null;   // último disparo: { hit, d, pts }
    this.shots = [];    // casillero
    this.dopeOpen = false;
    this.settings = Object.assign({ wind: 'light', voice: true, pos: 'prone', anemo: true, timer: 120, dist: 'fixed', smart: false }, load(SETTINGS_KEY, {}));
    if (!WINDS[this.settings.wind]) this.settings.wind = 'light';
    if (!POSITIONS[this.settings.pos]) this.settings.pos = 'prone';
    this.settings.timer = clampTimer(this.settings.timer);
    if (!DISTS[this.settings.dist]) this.settings.dist = 'fixed';
    this.crono = { left: this.settings.timer, running: false, ended: false }; // cuenta atrás (X)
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
    this.stage = null;  // etapa con cuenta atrás en curso o terminada (ver startStage)
    this.refreshShootables();

    this.shooter = new Rifle(this);
    this.shooter.vmScene.environment = this.envMap;
    this.shooter.vmScene.environmentIntensity = 0.8;
    this.tutorial = new PrsTutorial(this);
    this.baseRandom = false; // los blancos de base se montan a sus distancias (buildSteel)
    this.resetBase();
    this.smartRay = new THREE.Raycaster();
    this.smartRay.far = 400;

    this.bindInput();
    this.bindOptions();
    this.optionsChanged();
    this.toggleAnemo(!!this.settings.anemo);
    this.toggleSmart(!!this.settings.smart);
    this.renderCrono();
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
  setPos(k) { this.settings.pos = k; this.optionsChanged(); }
  setDist(k) { if (k === this.settings.dist) return; this.settings.dist = k; this.optionsChanged(); this.shooter.resetTarget(); }
  setVoice(on) { this.settings.voice = on; if (!on && 'speechSynthesis' in window) speechSynthesis.cancel(); this.optionsChanged(); }
  optionsChanged() {
    save(SETTINGS_KEY, this.settings);
    document.querySelectorAll('#opt-wind button').forEach(b => b.classList.toggle('active', b.dataset.w === this.settings.wind));
    document.querySelectorAll('#opt-voice button').forEach(b => b.classList.toggle('active', (b.dataset.v === '1') === !!this.settings.voice));
    $('tut-audio').checked = !!this.settings.voice;
    $('wind-note').textContent = WINDS[this.settings.wind].note;
    document.querySelectorAll('#opt-pos button').forEach(b => b.classList.toggle('active', b.dataset.p === this.settings.pos));
    $('pos-note').textContent = POSITIONS[this.settings.pos].note;
    document.querySelectorAll('#opt-dist button').forEach(b => b.classList.toggle('active', b.dataset.d === this.settings.dist));
    $('dist-note').textContent = DISTS[this.settings.dist].note;
    if (this.shooter.pos !== POSITIONS[this.settings.pos]) { this.shooter.setPosition(this.settings.pos); this.field.setPosition(this.settings.pos); }
  }
  bindOptions() {
    $('opt-wind').innerHTML = Object.entries(WINDS).map(([k, v]) => `<button data-w="${k}">${v.label}</button>`).join('');
    document.querySelectorAll('#opt-wind button').forEach(b => b.onclick = () => this.setWind(b.dataset.w));
    $('opt-pos').innerHTML = Object.entries(POSITIONS).map(([k, v]) => `<button data-p="${k}">${v.label}</button>`).join('');
    document.querySelectorAll('#opt-pos button').forEach(b => b.onclick = () => this.setPos(b.dataset.p));
    $('opt-dist').innerHTML = Object.entries(DISTS).map(([k, v]) => `<button data-d="${k}">${v.label}</button>`).join('');
    document.querySelectorAll('#opt-dist button').forEach(b => b.onclick = () => this.setDist(b.dataset.d));
    document.querySelectorAll('#opt-voice button').forEach(b => b.onclick = () => this.setVoice(b.dataset.v === '1'));
    // cuenta atrás: solo cifras, tres como mucho; al confirmar se ajusta a 1–999 y se pone el crono a ese tiempo
    const ti = $('opt-timer');
    ti.value = this.settings.timer;
    ti.addEventListener('input', () => { const v = ti.value.replace(/\D/g, '').slice(0, 3); if (v !== ti.value) ti.value = v; });
    ti.addEventListener('change', () => {
      this.settings.timer = clampTimer(ti.value);
      ti.value = this.settings.timer;
      save(SETTINGS_KEY, this.settings);
      if (this.crono.running) this.endStage('stop'); else this.resetCrono();
    });
    ti.addEventListener('keydown', e => { if (e.key === 'Enter') ti.blur(); });
  }

  // ---------------- HUD ----------------
  toast(msg) { toast(msg); }

  // Blancos de base según la opción de distancias (al azar: colocación nueva cada vez). El tutorial usa los fijos.
  resetBase() {
    const random = this.settings.dist === 'random' && !this.tutorial.active;
    if (!random && !this.baseRandom) return;
    this.steel.setBase(random ? randomTargets() : TARGETS, !random);
    this.baseRandom = random;
    this.refreshShootables();
  }
  // Lo que puede tocar una bala: el campo y el montaje de blancos a la vista (fijo o de la etapa)
  refreshShootables() { this.shootables = [...this.field.shootables, ...this.steel.shootables]; }

  // «Impacto» en voz alta, como lo canta el árbitro en PRS (si la voz está activada y no habla el tutorial)
  sayImpact() {
    if (!this.settings.voice || this.tutorial.active || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance('Impacto');
    u.lang = 'es-ES';
    const v = speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith('es'));
    if (v) u.voice = v;
    u.rate = 1.15;
    speechSynthesis.speak(u);
  }

  // Llega una bala: { hit, d, pts, mil, plate, stage }. En una etapa cada placa vale un punto, solo la primera vez.
  shotResolved(r) {
    const st = r.stage;
    if (st) {
      st.resolved++;
      if (r.hit) { r.pts = st.hit.has(r.plate) ? 0 : 1; if (r.pts) st.hit.add(r.plate); }
    }
    if (r.hit) this.sayImpact();
    this.last = r;
    this.shots.push(r);
    const el = $('hitpop');
    el.innerHTML = r.hit ? `<span class="zA">Impacto · ${r.d} m${r.pts === 0 ? ' · ya contada' : ''}</span>` : `<span class="zM">Fallo${r.d ? ` · ${r.d} m` : ''}</span>`;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    this.updateScore();
    if (st && st === this.stage && !st.done && st.resolved >= st.max) this.endStage('shots');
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
    $('dope').innerHTML = `<h4>Tabla de tiro · cero a ${ZERO} m</h4>
      <table><tr><th>m</th><th>Elev. (mil)</th><th>Viento 1 m/s</th></tr>${rows}</table>
      <p>Marca la elevación en la torreta, o súbete esos mil con la retícula. El viento empuja la bala hacia donde sopla: corrige hacia el otro lado. El viento lo mide el anemómetro.</p>`;
  }
  // Anemómetro (V): opcional, se guarda con las opciones; solo se ve sin mirar por el visor (css/prs.css)
  // Tabla de tiro, anemómetro y nivel ocupan el mismo sitio: abrir uno cierra los otros
  closePanels(except) {
    if (except !== 'dope' && this.dopeOpen) this.toggleDope(false);
    if (except !== 'anemo' && this.settings.anemo) this.toggleAnemo(false);
    if (except !== 'level' && this.levelOpen) this.toggleLevel(false);
  }
  // Nivel (N): luz verde o roja según la inclinación del arma; oculto al empezar (lo enciende rifle.js)
  toggleLevel(on = !this.levelOpen) {
    if (on) this.closePanels('level');
    this.levelOpen = on;
    $('level').classList.toggle('hidden', !on);
    this.placeTopWheel(); // se aparta de la rueda de la elevación desde el primer momento
    this.syncTouch();
  }
  toggleAnemo(on = !this.settings.anemo) {
    if (on) this.closePanels('anemo');
    this.settings.anemo = on;
    save(SETTINGS_KEY, this.settings);
    $('anemo').classList.toggle('hidden', !on);
    if (on) this.renderAnemo();
    this.placeTopWheel();
  }
  // Lectura del anemómetro: velocidad, de dónde viene el viento (en horas del reloj, 12 = desde los blancos)
  // y componente cruzada (la que cuenta en la tabla de tiro). La flecha va hacia donde sopla, vista desde arriba
  // con los blancos hacia arriba.
  renderAnemo() {
    const wx = this.windX, wz = this.windZ, speed = Math.hypot(wx, wz);
    const f1 = v => v.toFixed(1).replace('.', ',');
    $('an-speed').textContent = f1(speed);
    const arrow = $('an-arrow');
    arrow.style.opacity = speed < 0.05 ? 0 : 1;
    arrow.setAttribute('transform', `rotate(${THREE.MathUtils.radToDeg(Math.atan2(wx, -wz)).toFixed(1)} 32 32)`);
    if (speed < 0.05) { $('an-from').textContent = 'en calma'; $('an-cross').textContent = '0,0'; return; }
    const from = Math.atan2(-wx, wz); // ángulo, en sentido horario desde el frente, del que viene el viento
    const h = ((Math.round(from / (Math.PI / 6)) % 12) + 12) % 12 || 12;
    $('an-from').textContent = `viene de las ${h}`;
    $('an-cross').textContent = `${f1(Math.abs(wx))} ${wx > 0.05 ? '→' : wx < -0.05 ? '←' : ''}`;
  }
  // ---------------- Torreta inteligente ----------------
  // B: opcional, se guarda con las opciones; solo se ve mirando por el visor (css/prs.css). Mide con un rayo la
  // distancia a lo que hay bajo la cruz y, con la tabla balística y el viento cruzado del momento, da la elevación
  // y la deriva que hay que marcar en las torretas, y cuánto falta desde lo que llevan marcado. Muestra también el
  // viento: flecha hacia donde sopla, velocidad y hora de la que viene (como el anemómetro).
  toggleSmart(on = !this.settings.smart) {
    this.settings.smart = on;
    save(SETTINGS_KEY, this.settings);
    $('smart').classList.toggle('on', on);
    if (on) this.renderSmart();
    this.placeTopWheel();
    this.syncTouch();
  }
  renderSmartWind() {
    const wx = this.windX, wz = this.windZ, speed = Math.hypot(wx, wz);
    $('sm-v').textContent = speed.toFixed(1).replace('.', ',') + ' m/s';
    const arrow = $('sm-arrow');
    arrow.style.visibility = speed < 0.05 ? 'hidden' : 'visible';
    arrow.style.transform = `rotate(${THREE.MathUtils.radToDeg(Math.atan2(wx, -wz)).toFixed(0)}deg)`;
    if (speed < 0.05) { $('sm-from').textContent = 'en calma'; return; }
    const from = Math.atan2(-wx, wz);
    const h = ((Math.round(from / (Math.PI / 6)) % 12) + 12) % 12 || 12;
    $('sm-from').textContent = `de las ${h}`;
  }
  renderSmart() {
    const rc = this.smartRay;
    this.camera.updateMatrixWorld();
    rc.setFromCamera(CENTER, this.camera);
    const h = rc.intersectObjects(this.shootables, false)[0];
    const sm = $('smart');
    this.renderSmartWind();
    sm.style.top = `${Math.round($('board').getBoundingClientRect().bottom + 6)}px`; // justo debajo del tablero
    sm.classList.toggle('steel', h?.object.userData.hit?.kind === 'steel');
    if (!h) { $('sm-d').textContent = '—'; $('sm-e').textContent = $('sm-w').textContent = '—'; $('sm-de').textContent = $('sm-dw').textContent = ''; return; }
    const sh = this.shooter, d = h.distance;
    const r1 = v => Math.round(v * 10) / 10;
    const elev = r1(dropMil(d)), wind = r1(-driftMil(d, this.windX)); // deriva: hacia el lado del que viene el viento
    const f = v => Math.abs(v).toFixed(1).replace('.', ',');
    const side = v => (v > 0 ? ' D' : v < 0 ? ' I' : '');
    // lo que falta: + sube o lleva a la derecha; en clics de 0,1 mil
    const todo = (need, now, up, down) => {
      const k = Math.round((need - now) * 10);
      return k ? `${k > 0 ? up : down} ${Math.abs(k)} clic${Math.abs(k) > 1 ? 's' : ''}` : '✓ marcada';
    };
    $('sm-d').textContent = `${Math.round(d)} m`;
    $('sm-e').textContent = (elev < 0 ? '−' : '') + f(elev);
    $('sm-w').textContent = f(wind) + side(wind);
    $('sm-de').textContent = todo(elev, sh.elev, '↑', '↓');
    $('sm-dw').textContent = todo(wind, sh.wind, '→', '←');
    $('sm-de').classList.toggle('ok', Math.round((elev - sh.elev) * 10) === 0);
    $('sm-dw').classList.toggle('ok', Math.round((wind - sh.wind) * 10) === 0);
  }

  // ---------------- Cuenta atrás ----------------
  // X arranca desde el tiempo del menú; si está en marcha, la para y vuelve al tiempo inicial.
  // Pitidos cortos en los últimos 3 s y uno largo al llegar a cero. Con el menú abierto no corre.
  toggleCrono() {
    const c = this.crono;
    if (c.running) { this.endStage('stop'); return; }
    this.startStage();
    Object.assign(c, { left: this.settings.timer, running: true, ended: false });
    Audio.timerBeep();
    this.renderCrono();
  }

  // ---------------- Etapa ----------------
  // Cada cuenta atrás es una etapa: blancos nuevos al azar (1 a 3 placas a cada distancia), cargador lleno,
  // casillero a cero y tantos disparos como placas (de 6 a 18; con más de 10 hay que recargar). Termina con la última bala, al acabarse el tiempo
  // (las balas ya en el aire cuentan) o pulsando X. El montaje se queda para seguir tirando libre hasta T.
  startStage() {
    const random = this.settings.dist === 'random';
    this.steel.setStage(randomStage(random ? randomDistances(6) : undefined), !random);
    this.refreshShootables();
    const sh = this.shooter;
    sh.rounds = sh.weapon.capacity; sh.reloading = null;
    this.stage = { shots: 0, resolved: 0, hit: new Set(), done: false, max: this.steel.plates.length };
    this.last = null; this.shots = [];
    sh.updateHUD();
    this.toast(`Etapa: ${this.stage.max} placas, ${this.stage.max} disparos, ${this.settings.timer} s. Cada placa vale un punto.`);
  }
  // Disparo en la etapa: la devuelve (para contarlo al llegar), null fuera de etapa o false si ya no quedan
  stageShot() {
    const st = this.stage;
    if (!st || st.done) return null;
    if (st.shots >= st.max) { this.toast(`Ya has hecho los ${st.max} disparos de la etapa`); return false; }
    st.shots++;
    return st;
  }
  endStage(why) {
    const st = this.stage, c = this.crono;
    if (st && !st.done) {
      st.done = true;
      const used = this.settings.timer - c.left;
      const f1 = v => v.toFixed(1).replace('.', ',');
      if (why === 'shots') this.toast(`Etapa terminada: ${st.hit.size} impactos de ${st.max} en ${f1(used)} s`);
      else if (why === 'time') this.toast(`¡Tiempo! ${st.hit.size} impactos en ${st.shots} disparos`);
      else this.toast(`Etapa parada: ${st.hit.size} impactos en ${st.shots} disparos`);
    }
    if (why === 'time') return;
    if (why === 'shots') { c.running = false; this.renderCrono(); this.syncTouch(); }
    else this.resetCrono();
  }
  // Vuelve a los blancos fijos (T, tutorial)
  clearStage() {
    if (!this.stage) return;
    if (!this.stage.done) this.endStage('stop');
    this.stage = null;
    this.steel.setStage(null);
    this.refreshShootables();
  }
  resetCrono() {
    Object.assign(this.crono, { left: this.settings.timer, running: false, ended: false });
    this.renderCrono();
    this.syncTouch();
  }
  updateCrono(dt) {
    const c = this.crono;
    if (!c.running) return;
    const before = Math.ceil(c.left);
    c.left -= dt;
    if (c.left <= 0) {
      Object.assign(c, { left: 0, running: false, ended: true });
      Audio.timerBeep(true);
      if (this.stage && !this.stage.done) this.endStage('time'); else this.toast('¡Tiempo!');
      this.syncTouch();
    } else if (Math.ceil(c.left) < before && before <= 4) Audio.timerBeep();
    this.renderCrono();
  }
  renderCrono() {
    const c = this.crono, s = Math.ceil(c.left - 1e-6);
    const txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (txt !== this.cronoTxt) { this.cronoTxt = txt; $('b-timer').textContent = txt; }
    const cell = $('b-timer').parentElement;
    cell.classList.toggle('run', c.running);
    cell.classList.toggle('low', c.running && s <= 10);
    if (c.ended !== cell.classList.contains('end')) cell.classList.toggle('end', c.ended);
  }

  toggleDope(on = !this.dopeOpen) {
    if (on) this.closePanels('dope');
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
    if (!this.touch) this.renderer.domElement.requestPointerLock?.()?.catch?.(() => {});
    this.syncTouch();
    this.syncWheels(); // las ruedas se midieron con el HUD oculto: escala en su sitio desde el primer momento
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
      if (e.repeat && !['KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(e.code)) return;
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
      case 'KeyW': sh.dial(1, 0); break;
      case 'KeyS': sh.dial(-1, 0); break;
      case 'KeyA': sh.dial(0, -1); break;
      case 'KeyD': sh.dial(0, 1); break;
      case 'KeyC': this.toggleDope(); break;
      case 'KeyV': this.toggleAnemo(); break;
      case 'KeyN': this.toggleLevel(); break;
      case 'KeyB': this.toggleSmart(); break;
      case 'KeyX': this.toggleCrono(); break;
      case 'KeyT': sh.resetTarget(); this.toast('Blancos fijos y limpios: casillero a cero'); break;
    }
    this.syncTouch();
  }

  // ---------------- Pantalla táctil ----------------
  setTouch(on) {
    this.touch = on;
    document.body.classList.toggle('touch', on);
  }
  syncTouch() {
    $('touch').classList.toggle('aiming', this.shooter.isAiming());
    $('touch').classList.toggle('dope', this.dopeOpen);
    $('touch').classList.toggle('anemo', !!this.settings.anemo);
    $('touch').classList.toggle('level', !!this.levelOpen);
    $('touch').classList.toggle('smart', !!this.settings.smart);
    $('touch').classList.toggle('crono', this.crono.running);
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
    // dos dedos girando: inclinan el arma (medio grado por grado de giro); mientras giran, no se apunta
    const pairAngle = () => { const [a, b] = [...fingers.values()]; return Math.atan2(b.y - a.y, b.x - a.x); };
    canvas.addEventListener('touchmove', e => {
      e.preventDefault();
      const pair = fingers.size === 2, a0 = pair ? pairAngle() : 0;
      for (const t of e.changedTouches) {
        const f = fingers.get(t.identifier);
        if (!f) continue;
        const dx = t.clientX - f.x, dy = t.clientY - f.y;
        f.x = t.clientX; f.y = t.clientY;
        f.moved += Math.abs(dx) + Math.abs(dy);
        if (!this.paused && f.role === 0 && !this.twisting) sh.look(dx * 0.5, dy * 0.5); // medio píxel de imagen por píxel de dedo: más fino
      }
      if (pair) {
        let d = pairAngle() - a0;
        if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
        this.twist = (this.twist || 0) + d;
        if (!this.twisting && Math.abs(this.twist) > 0.06) this.twisting = true; // umbral: unos 3,5°
        if (this.twisting && !this.paused) sh.cantBy(THREE.MathUtils.radToDeg(d) * 0.5);
        if (this.twisting) for (const f of fingers.values()) f.moved += 100; // un giro no es un toque de disparo
      }
    }, { passive: false });
    const end = e => {
      for (const t of e.changedTouches) {
        const f = fingers.get(t.identifier);
        if (!f) continue;
        fingers.delete(t.identifier);
        if (fingers.size < 2) { this.twist = 0; this.twisting = false; }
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
    this.bindWheels();
  }
  // Ruedas de las torretas (siempre a la vista, con visor o sin él, en táctil y en escritorio; no hay cruceta de flechas): la de la elevación arriba, la de la deriva arriba a la
  // derecha, vertical, como se ven los tambores del visor desde detrás. Cada rueda lleva su escala, como el tambor de una torreta: una muesca
  // blanca por clic de 0,1 mil, más larga en el medio mil, y una roja con su número en cada mil entero; se lee en la
  // marca fija del centro. Arrastrar mueve la escala con el dedo y cada WHEEL_STEP píxeles es un clic (las teclas
  // W S A D siguen igual). Hacia la derecha (elevación) o hacia arriba (deriva) suma: los números mayores vienen
  // de la izquierda o de abajo.
  bindWheels() {
    const WHEEL_STEP = 9;
    const t = this.shooter.weapon.turret;
    const wheels = this.wheels = {};
    const make = (key, el, vertical, min, max, label, onClick) => {
      const scale = el.querySelector('.scale');
      const k0 = Math.round(min * 10), k1 = Math.round(max * 10);
      let html = '';
      for (let k = k0; k <= k1; k++) {
        const pos = (vertical ? k - k0 : k1 - k) * WHEEL_STEP;
        const cls = k % 10 === 0 ? 'int' : k % 5 === 0 ? 'half' : '';
        html += `<i class="t ${cls}" style="${vertical ? 'top' : 'left'}:${pos}px"></i>`;
        if (k % 10 === 0) html += `<b class="n" style="${vertical ? 'top' : 'left'}:${pos}px">${label(k / 10)}</b>`;
      }
      scale.innerHTML = html;
      const w = wheels[key] = { el, scale, vertical, k0, k1, step: WHEEL_STEP, acc: 0 };
      let last = null;
      el.addEventListener('pointerdown', e => {
        e.preventDefault();
        Audio.initAudio();
        el.setPointerCapture(e.pointerId);
        last = vertical ? e.clientY : e.clientX;
        el.classList.add('turning');
      });
      el.addEventListener('pointermove', e => {
        if (last === null || this.paused) return;
        const p = vertical ? e.clientY : e.clientX, d = p - last;
        last = p;
        w.acc += vertical ? -d : d; // arriba / derecha = +
        while (Math.abs(w.acc) >= WHEEL_STEP) {
          const s = Math.sign(w.acc), before = this.shooter[key];
          w.acc -= s * WHEEL_STEP;
          onClick(s);
          if (this.shooter[key] === before) w.acc = 0; // tope de la torreta
        }
        this.syncWheels();
      });
      const up = () => { last = null; w.acc = 0; el.classList.remove('turning'); this.syncWheels(); };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    };
    const n = v => (v < 0 ? '−' : '') + Math.abs(v);
    make('elev', $('wh-elev'), false, -2, t.elevMax, n, s => this.shooter.dial(s, 0));
    make('wind', $('wh-wind'), true, -t.windMax, t.windMax, v => v ? `${Math.abs(v)}${v > 0 ? 'D' : 'I'}` : '0', s => this.shooter.dial(0, s));
    this.syncWheels();
  }
  // Coloca la escala de cada rueda para que el valor marcado quede en la marca del centro (más lo que se lleva
  // arrastrado sin llegar a un clic, para que la escala siga al dedo)
  syncWheels() {
    if (!this.wheels) return;
    this.placeTopWheel();
    for (const key of ['elev', 'wind']) {
      const w = this.wheels[key], k = Math.round(this.shooter[key] * 10);
      const size = w.vertical ? w.el.clientHeight : w.el.clientWidth;
      if (!size) continue; // con el HUD oculto (menú) no se puede medir: se colocan al mostrarse
      const pos = (w.vertical ? k - w.k0 : w.k1 - k) * w.step;
      const off = size / 2 - pos + (w.vertical ? -w.acc : w.acc);
      w.scale.style.transform = w.vertical ? `translateY(${off}px)` : `translateX(${off}px)`;
    }
  }

  // La rueda de la elevación, centrada justo debajo de la torreta inteligente si se ve, o del tablero (que crece con
  // el casillero); deja sitio a su etiqueta, que va encima. Si así tapara el centro de la retícula (móvil apaisado),
  // va a la derecha de la torreta inteligente, a su altura. La de la deriva va arriba a la derecha, con el mismo `top`.
  // Las ruedas mandan: los paneles pequeños de arriba a la derecha (anemómetro y nivel) se apartan de ellas y de la
  // torreta inteligente, nunca al revés.
  placeTopWheel() {
    const sm = $('smart'), on = !!sm.offsetParent, el = $('wheel-top');
    const r = (on ? sm : $('board')).getBoundingClientRect();
    const h = $('wh-elev').offsetHeight || 46, w = $('wh-elev').offsetWidth || 150;
    if (on && r.bottom + 22 + h > innerHeight / 2 - 12) {
      el.style.top = `${Math.round(r.top + 16)}px`;
      el.style.left = `${Math.round(r.right + 10 + w / 2)}px`;
    } else {
      el.style.top = `${Math.round(r.bottom + 22)}px`;
      el.style.left = '';
    }
    // la de la deriva, arriba a la derecha, alineada con la de la elevación; si así pisara la torreta inteligente
    // (en el tutorial en apaisado se aparta a la izquierda del panel), baja por debajo de ella
    const wh = $('wheels');
    wh.style.top = el.style.top;
    if (on) {
      const b = $('wh-wind').getBoundingClientRect();
      if (r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top - 22) wh.style.top = `${Math.round(r.bottom + 22)}px`;
    }
    // anemómetro o nivel abiertos (en móvil, arriba a la derecha): si los tapara la torreta inteligente o la rueda
    // (con su etiqueta, 22 px por encima), bajan hasta quedar por debajo, sin moverse de lado
    const obstacles = [$('wh-elev'), $('wh-wind')].map(e => e.getBoundingClientRect()).map(b => ({ left: b.left, right: b.right, top: b.top - 22, bottom: b.bottom }));
    if (on) obstacles.unshift(sm.getBoundingClientRect());
    for (const p of document.querySelectorAll('#hud .panel-r')) {
      p.style.top = '';
      if (p.classList.contains('hidden')) continue;
      for (const o of obstacles) {
        const b = p.getBoundingClientRect();
        if (b.width && o.left < b.right && o.right > b.left && o.top < b.bottom && o.bottom > b.top) p.style.top = `${Math.round(o.bottom + 6)}px`;
      }
    }
  }

  onResize() {
    requestAnimationFrame(() => this.syncWheels());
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
    if (this.settings.anemo && (this.anemoT = (this.anemoT || 0) + dt) > 0.25) { this.anemoT = 0; this.renderAnemo(); }
    if (this.settings.smart && this.shooter.scoped() && (this.smartT = (this.smartT || 0) + dt) > 0.1) { this.smartT = 0; this.renderSmart(); }
    if ((this.wheelT = (this.wheelT || 0) + dt) > 0.25) { this.wheelT = 0; this.syncWheels(); } // también la escala: el HUD pudo estar oculto
    if (!this.paused) this.updateCrono(dt);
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
