// Utilidades que comparten las dos modalidades (pistola en index.html y PRS en prs.html).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const $ = id => document.getElementById(id);

// localStorage con tolerancia a fallos (modo privado, cuota…)
export const load = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };
export const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };

// Renderer WebGL con sombras y tono fílmico, metido en el elemento #game. autoClear apagado: cada
// modalidad borra y dibuja sus escenas por capas (escenario y, encima, el arma).
export function createRenderer() {
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.autoClear = false;
  $('game').appendChild(r.domElement);
  return r;
}

// Mapa de entorno neutro para los reflejos del metal del arma
export const envMapFor = renderer => new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

// Aviso breve bajo el tablero (#toast)
let toastT = 0;
export function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('on'), 1400);
}

// Textura radial para sprites (polvo de los impactos, fogonazo)
export function makeSpriteTex(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner); g.addColorStop(1, outer);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Registra el service worker (sin conexión). Solo existe en HTTPS o localhost.
export function registerSW() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* sin service worker se sigue jugando en línea */ });
}
