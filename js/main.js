// Galería de precisión 25 m — punto de entrada: render, opciones, entrada (ratón, teclado y táctil) y HUD.
//
// Estados de la aplicación:
//   - menú (paused = true): se ven las opciones; Esc o «Practicar» pasan a la práctica.
//   - práctica (paused = false): el tirador responde a la entrada; `viewing` muestra la diana de cerca.
//   - tutorial (tutorial.active): la entrada queda bloqueada y el tutorial mueve el arma.
// Todas las acciones del tirador pasan por act(código de tecla), que comparten teclado y botonera.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildRange } from './range.js';
import { createTarget, CARD } from './target.js';
import { Shooter } from './shooter.js';
import { Tutorial } from './tutorial.js';
import * as Audio from './audio.js';

const $ = id => document.getElementById(id);
const DISTANCES = [1, 5, 10, 15, 20, 25]; // distancias a las que se puede colocar la tarjeta (m)
const HOLDS = { six: 'pie de negro', center: 'centro' };
const CENTER_HEIGHT = 1.6;                    // altura del centro de la diana (m)
const CARD_HEIGHT = CENTER_HEIGHT - CARD.h / 2; // altura del borde inferior de la tarjeta (m)
const SETTINGS_KEY = 'precision.settings';
// localStorage con tolerancia a fallos (modo privado, cuota…)
const load = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };

class App {
  constructor() {
    this.keys = new Set();
    this.locked = false;
    this.viewing = false; // vista de cerca de la diana
    this.last = null;     // valor del último disparo
    this.shots = [];      // casillero: valor de cada disparo desde la última diana nueva (null = fuera de la tarjeta)
    this.settings = Object.assign({ distance: 25, hold: 'six', voice: true }, load(SETTINGS_KEY, {}));
    if (!DISTANCES.includes(this.settings.distance)) this.settings.distance = 25;
    if (!HOLDS[this.settings.hold]) this.settings.hold = 'six';
    this.cardCenterY = CARD_HEIGHT + CARD.h / 2;

    // Render
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.autoClear = false;
    $('game').appendChild(r.domElement);

    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd8d2c8);
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.03, 1500);
    // mapa de entorno: reflejos realistas en el metal del arma
    this.envMap = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = this.envMap;
    scene.environmentIntensity = 0.12;
    // luz base suave; la galería aporta su iluminación interior
    scene.add(new THREE.HemisphereLight(0xf2eee8, 0x9a8f7a, 0.55));
    const sun = new THREE.DirectionalLight(0xfff1dc, 0.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 40, bottom: -40, near: 1, far: 160 });
    sun.shadow.bias = -0.0005;
    sun.position.set(25, 45, 8);
    sun.target.position.set(0, 0, -12);
    scene.add(sun, sun.target);

    // Galería y diana
    const range = buildRange(scene);
    const { group, state } = createTarget({ x: 0, z: -this.settings.distance, height: CARD_HEIGHT });
    scene.add(group);
    this.targetGroup = group;
    this.target = state;
    this.shootables = [...range.shootables, ...state.meshes];

    // Cámara para ver la diana de cerca
    this.viewCam = new THREE.PerspectiveCamera(40, 1, 0.03, 100);

    this.shooter = new Shooter(this);
    this.shooter.vmScene.environment = this.envMap;
    this.shooter.vmScene.environmentIntensity = 0.9;

    this.tutorial = new Tutorial(this);

    this.bindInput();
    this.bindOptions();
    this.setDistance(this.settings.distance);
    this.onResize();
    addEventListener('resize', () => this.onResize());
    this.timer = new THREE.Timer();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ---------------- Opciones ----------------
  // El tirador no se mueve: es la tarjeta la que se acerca o se aleja.
  setDistance(d) {
    this.settings.distance = d;
    this.targetGroup.position.z = -d;
    this.targetGroup.updateMatrixWorld(true);
    this.placeViewCam();
    this.shooter.resetTarget(); // tarjeta nueva y casillero a cero
    this.optionsChanged();
  }
  // Cámara de «ver la diana»: a la distancia justa para que la tarjeta quepa entera, también en vertical
  placeViewCam() {
    const t = Math.tan(THREE.MathUtils.degToRad(this.viewCam.fov / 2));
    // en apaisado la tarjeta ocupa el alto: se deja sitio arriba para el marcador y el casillero
    const wide = this.viewCam.aspect >= 1;
    const back = (CARD.w / 2 + 0.04) / (t * (wide ? 0.85 : this.viewCam.aspect));
    const y = this.cardCenterY + (wide ? 0.11 * back * t : 0);
    this.viewCam.position.set(0, y, -this.settings.distance + back);
    this.viewCam.lookAt(0, y, -this.settings.distance);
  }
  // Acerca (-1) o aleja (+1) la tarjeta un paso de DISTANCES
  stepDistance(dir) {
    const i = DISTANCES.indexOf(this.settings.distance) + dir;
    if (i < 0 || i >= DISTANCES.length) return;
    this.setDistance(DISTANCES[i]);
    this.toast(`Tarjeta a ${DISTANCES[i]} m`);
  }
  // Centrado del arma ('six' = pie de negro, 'center') y voz del tutorial
  setHold(h) { this.settings.hold = h; this.optionsChanged(); }
  setVoice(on) { this.settings.voice = on; if (!on && 'speechSynthesis' in window) speechSynthesis.cancel(); this.optionsChanged(); }
  // Guarda las opciones y las refleja en el tablero y en los botones del menú
  optionsChanged() {
    save(SETTINGS_KEY, this.settings);
    const { distance, hold } = this.settings;
    $('b-dist').textContent = `${distance} m`;
    $('b-hold').textContent = `A ${HOLDS[hold]}`;
    document.querySelectorAll('#opt-dist button').forEach(b => b.classList.toggle('active', +b.dataset.d === distance));
    document.querySelectorAll('#opt-hold button').forEach(b => b.classList.toggle('active', b.dataset.h === hold));
    document.querySelectorAll('#opt-voice button').forEach(b => b.classList.toggle('active', (b.dataset.v === '1') === !!this.settings.voice));
    $('tut-audio').checked = !!this.settings.voice;
    $('hold-note').textContent = hold === 'six'
      ? 'El círculo negro, entero, sobre la punta del guion, dejando ver una línea fina de blanco.'
      : 'Lleva la punta del guion al centro de la diana.';
  }
  // Crea los botones de opciones del menú
  bindOptions() {
    $('opt-dist').innerHTML = DISTANCES.map(d => `<button data-d="${d}">${d} m</button>`).join('');
    $('opt-hold').innerHTML = Object.entries(HOLDS).map(([k, v]) => `<button data-h="${k}">A ${v}</button>`).join('');
    document.querySelectorAll('#opt-dist button').forEach(b => b.onclick = () => this.setDistance(+b.dataset.d));
    document.querySelectorAll('#opt-hold button').forEach(b => b.onclick = () => this.setHold(b.dataset.h));
    document.querySelectorAll('#opt-voice button').forEach(b => b.onclick = () => this.setVoice(b.dataset.v === '1'));
  }

  // ---------------- HUD ----------------
  // Aviso breve bajo el tablero
  toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => el.classList.remove('on'), 1400);
  }
  // Tras cada disparo. ring: null (fuera de la tarjeta), 0 (en la cartulina, sin puntuar) o 1-10.
  shotFired(ring) {
    this.last = ring;
    this.shots.push(ring);
    if (ring == null) return;
    const el = $('hitpop');
    el.innerHTML = `<span class="${ring >= 9 ? 'zA' : ring >= 7 ? 'zC' : ring >= 1 ? 'zD' : 'zH'}">${ring}</span>`;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  }

  // Tablero: disparos, último y total, y el casillero en filas de 10 disparos con la suma de cada fila.
  // Se ven la fila en curso y la anterior (en móvil vertical, solo la fila en curso).
  updateScore() {
    const shots = this.shots;
    const cls = v => v == null ? 'zM' : v >= 9 ? 'zA' : v >= 7 ? 'zC' : v >= 1 ? 'zD' : 'zH';
    const sum = a => a.reduce((s, v) => s + (v || 0), 0);
    $('b-shots').textContent = shots.length;
    $('b-total').textContent = sum(shots);
    const last = $('b-last');
    last.textContent = shots.length ? this.last ?? '✕' : '–';
    last.className = shots.length ? cls(this.last) : '';
    const cur = Math.max(0, Math.ceil(shots.length / 10) - 1); // fila en curso (la última con algún disparo)
    const row = (r, prev) => {
      const part = shots.slice(r * 10, r * 10 + 10);
      const cells = Array.from({ length: 10 }, (_, i) => i < part.length ? `<span class="${cls(part[i])}">${part[i] ?? '✕'}</span>` : '<span></span>').join('');
      return `<div class="row${prev ? ' prev' : ''}"><i>${r + 1}</i>${cells}<b>${part.length ? sum(part) : ''}</b></div>`;
    };
    $('tally').innerHTML = (cur > 0 ? row(cur - 1, true) : '') + row(cur, false);
  }

  // ---------------- Entrada ----------------
  // Del menú a la práctica; en escritorio intenta capturar el ratón
  play() {
    Audio.initAudio();
    this.paused = false;
    $('menu').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('hint').classList.toggle('hidden', this.touch || !!document.pointerLockElement);
    if (!this.touch) this.renderer.domElement.requestPointerLock?.()?.catch?.(() => {});
    this.syncTouch();
  }
  // De la práctica al menú
  pause() {
    this.paused = true;
    this.keys.clear();
    this.viewing = false;
    this.shooter.adsHold = false;
    $('hud').classList.add('hidden');
    $('menu').classList.remove('hidden');
    $('btn-play').textContent = 'Seguir practicando';
  }

  // Ratón (captura de puntero), rueda y teclado
  bindInput() {
    const canvas = this.renderer.domElement;
    const sh = this.shooter;
    this.paused = true;
    $('btn-play').onclick = () => this.play();
    $('btn-tutorial').onclick = () => this.tutorial.start();
    $('warn-tutorial').onclick = e => { e.preventDefault(); this.tutorial.start(); }; // enlace del aviso del menú

    canvas.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      $('hint').classList.toggle('hidden', this.locked);
      if (!this.locked && !this.paused) { this.pause(); this.escT = performance.now(); } // Esc libera el ratón → menú
    });
    canvas.addEventListener('mousedown', e => {
      if (this.paused || this.touch) return;
      Audio.initAudio();
      if (!this.locked) { canvas.requestPointerLock?.()?.catch?.(() => {}); return; }
      if (this.viewing) return;
      if (e.button === 0) sh.fire();
      if (e.button === 2) { sh.adsHold = true; this.syncTouch(); }
    });
    addEventListener('mouseup', e => { if (e.button === 2) { sh.adsHold = false; this.syncTouch(); } });
    addEventListener('mousemove', e => { if (!this.paused && this.locked && !this.viewing) sh.look(e.movementX, e.movementY); });

    // Rueda: alejar (arriba) o acercar (abajo) la tarjeta
    canvas.addEventListener('wheel', e => { e.preventDefault(); if (!this.paused) this.stepDistance(e.deltaY < 0 ? 1 : -1); }, { passive: false });

    addEventListener('keydown', e => {
      if (this.tutorial.active) { this.tutorial.onKey(e); return; }
      if (this.paused) {
        // Esc con el menú abierto lo cierra y sigue la práctica (salvo que sea la misma pulsación que lo abrió)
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

  // Acciones del tirador, por código de tecla (las usan el teclado y los botones táctiles)
  act(code) {
    const sh = this.shooter;
    if (this.paused) return;
    if (code === 'KeyV') { this.viewing = !this.viewing; sh.ads = false; this.syncTouch(); return; }
    if (code === 'Escape') { this.pause(); this.escT = performance.now(); return; }
    if (this.viewing) return;
    switch (code) {
      case 'KeyF': sh.fire(); break;
      case 'KeyR': sh.startReload(); break;
      case 'KeyZ': sh.ads = !sh.ads; break;
      case 'KeyQ': this.stepDistance(-1); break;
      case 'KeyE': this.stepDistance(1); break;
      case 'KeyT': sh.resetTarget(); this.toast('Diana nueva: casillero a cero'); break;
    }
    this.syncTouch();
  }

  // ---------------- Pantalla táctil ----------------
  // Sin ratón ni teclado: gestos con los dedos sobre la pantalla y botones que hacen de teclas.
  setTouch(on) {
    this.touch = on;
    document.body.classList.toggle('touch', on);
    if (on) $('hint').classList.add('hidden');
  }
  // Refleja en la botonera el estado de encare y de «ver la diana»
  syncTouch() {
    $('touch').classList.toggle('aiming', this.shooter.isAiming() && !this.viewing); // también habilita el botón de disparo
    $('touch').classList.toggle('viewing', this.viewing);
    $('hud').classList.toggle('viewing', this.viewing); // de cerca se quita la leyenda de teclas
  }
  // Gestos sobre el lienzo y pulsaciones de la botonera
  bindTouch() {
    const canvas = this.renderer.domElement;
    const sh = this.shooter;
    this.setTouch(matchMedia('(pointer: coarse)').matches);
    addEventListener('touchstart', () => { if (!this.touch) this.setTouch(true); }, { passive: true });

    // Gestos sobre la pantalla, según el orden en que se apoyan los dedos:
    //   1.er dedo, arrastrar: mueve el arma (solo con el arma encarada)
    //   2.º dedo, arrastrar: alinea alza y guion (solo con el arma encarada)
    //   3.er dedo, toque corto: dispara
    const fingers = new Map(); // identifier → { role, x, y, t0, moved }
    canvas.addEventListener('touchstart', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        fingers.set(t.identifier, { role: Math.min(2, fingers.size), x: t.clientX, y: t.clientY, t0: performance.now(), moved: 0 });
      }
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
        if (f.role === 0) {
          sh.look(dx * 0.12, dy * 0.12);
        } else if (f.role === 1 && sh.isAiming()) {
          sh.adjustSights(dx * 0.00001, -dy * 0.00001);
        }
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

    // Botones: data-act = acción de una pulsación
    document.querySelectorAll('#touch [data-act]').forEach(b => b.addEventListener('pointerdown', e => {
      e.preventDefault();
      Audio.initAudio();
      this.act(b.dataset.act);
    }));
    $('touch').addEventListener('contextmenu', e => e.preventDefault());
  }

  // Ajusta render y cámaras al tamaño de la ventana
  onResize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h);
    for (const c of [this.camera, this.viewCam, this.shooter.vmCamera]) { c.aspect = w / h; c.updateProjectionMatrix(); }
    this.placeViewCam();
  }

  // Bucle de render: primero la galería y, encima, el arma (escena aparte, sin profundidad compartida)
  frame() {
    this.timer.update();
    const dt = Math.min(0.05, this.timer.getDelta());
    if (this.tutorial.active) this.tutorial.update(dt);
    this.shooter.update(dt, this.paused || this.viewing ? new Set() : this.keys);
    this.renderer.clear();
    if (this.viewing) {
      this.renderer.render(this.scene, this.viewCam);
    } else {
      this.renderer.render(this.scene, this.camera);
      this.renderer.clearDepth();
      this.renderer.render(this.shooter.vmScene, this.shooter.vmCamera);
    }
  }
}

window.app = new App(); // expuesto a propósito: sirve para depurar y para las pruebas desde la consola

// Sin conexión: el service worker guarda la aplicación en caché (ver sw.js). Solo existe en HTTPS o localhost.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* sin service worker se sigue jugando en línea */ });
