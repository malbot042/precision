// Pistola de precisión .22 LR y su modelo 3D procedural (vista en primera persona).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// recoil: salto del cañón (rad) · recover: velocidad de recuperación · spread: dispersión propia (mrad)
// minInterval / reload: segundos · zoom: acercamiento al apuntar · holeR: radio del agujero (m)
export const PISTOL = {
  brand: 'Pardini', model: 'SP New (precisión olímpica)', caliber: '.22 LR', sightName: 'Miras abiertas (alza y guion)',
  capacity: 5, minInterval: 0.14, recoil: 0.008, recover: 0.95, spread: 0.35, reload: 1.8, zoom: 1.25, holeR: 0.0045, loud: 0.35,
  look: { slide: 0x2a2c30, frame: 0x2a2c30, grips: 0x5a3a22, slideLen: 0.245 },
};

// true: miras de precisión totalmente negras (alza en U y poste, sin puntos de color).
// false: miras de combate como las del resto de armas cortas de Gun Shop (puntos verdes + fibra roja).
const BLACK_SIGHTS = true;

// ---------------------------------------------------------------------------
// Materiales (con metalness real: la escena lleva mapa de entorno para los reflejos)
// ---------------------------------------------------------------------------
const FINISH = {
  nitride: { metal: 0.75, rough: 0.38 },
  polymer: { metal: 0.0,  rough: 0.72 },
  rubber:  { metal: 0.0,  rough: 0.95 },
  wood:    { metal: 0.0,  rough: 0.55 },
  steel:   { metal: 0.9,  rough: 0.3 },
};
const matCache = {};
function mat(color, finish = 'nitride') {
  const key = color + finish;
  if (!matCache[key]) {
    const f = FINISH[finish];
    matCache[key] = new THREE.MeshStandardMaterial({ color, metalness: f.metal, roughness: f.rough });
  }
  return matCache[key];
}
function glow(color) { return new THREE.MeshBasicMaterial({ color, toneMapped: false }); }

// ---------------------------------------------------------------------------
// Geometría auxiliar
// ---------------------------------------------------------------------------
function add(g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  g.add(mesh);
  return mesh;
}
// caja con bordes redondeados
function rbox(g, w, h, d, m, x, y, z, r = 0.002, rx = 0) {
  const rr = Math.max(0.0002, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
  return add(g, new RoundedBoxGeometry(w, h, d, 2, rr), m, x, y, z, rx);
}
function box(g, w, h, d, m, x, y, z) {
  return add(g, new THREE.BoxGeometry(w, h, d), m, x, y, z);
}
// cilindro a lo largo del eje Z
function cylZ(g, r, len, m, x, y, z, seg = 20) {
  return add(g, new THREE.CylinderGeometry(r, r, len, seg), m, x, y, z, Math.PI / 2);
}
// Perfil lateral (pares [z, y]) extruido en X, centrado y biselado para que los cantos brillen.
function side(g, pts, width, m, x = 0, bevel = 0.0012, holes = []) {
  const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([z, y]) => new THREE.Vector2(z, y))));
  const depth = Math.max(0.0005, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 8 });
  geo.rotateY(-Math.PI / 2);
  geo.translate(depth / 2, 0, 0);
  geo.computeVertexNormals();
  return add(g, geo, m, x, 0, 0);
}

// Mano + antebrazo. (x,y,z) = centro de la mano; s: 1 derecha, -1 izquierda
function addHand(parent, x, y, z, s, size, armLen) {
  const glove = mat(0x4a4739, 'rubber');
  rbox(parent, size[0], size[1], size[2], glove, x, y, z, 0.012);
  rbox(parent, 0.016, 0.018, 0.045, glove, x - s * size[0] * 0.45, y + size[1] * 0.3, z - size[2] * 0.25, 0.006);
  const arm = new THREE.Mesh(new RoundedBoxGeometry(0.058, 0.058, armLen, 2, 0.02), mat(0x343d45, 'rubber'));
  const a = 0.8, b = s * 0.35;
  arm.position.set(x + s * 0.02 + Math.sin(b) * armLen / 2, y - 0.03 - Math.sin(a) * armLen / 2, z + Math.cos(a) * armLen / 2);
  arm.rotation.set(a, b, 0);
  parent.add(arm);
}

// Brillo de la fibra óptica
function glowSprite(color, size) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, transparent: true }));
  s.scale.setScalar(size);
  return s;
}

// Miras metálicas: alza en U + guion. Devuelve la altura de la línea de mira.
function irons(g, top, L, precision) {
  const sm = mat(0x111213, 'nitride');
  const ear = 0.0068, notch = precision ? 0.0038 : 0.0046, h = 0.0062;
  const sightLine = top + h;
  rbox(g, 0.024, 0.003, 0.009, sm, 0, top + 0.0015, -0.012, 0.0008);
  for (const s of [-1, 1]) {
    const cx = s * (notch / 2 + ear / 2);
    rbox(g, ear, h, 0.008, sm, cx, top + h / 2, -0.012, 0.0006);
    if (!precision) add(g, new THREE.CircleGeometry(0.0011, 14), glow(0x7dff6a), cx, top + h * 0.62, -0.0074);
  }
  const fz = -L + 0.014, pw = precision ? 0.0024 : 0.0032;
  rbox(g, pw, h, 0.007, sm, 0, top + h / 2, fz, 0.0004);
  rbox(g, 0.008, 0.002, 0.009, sm, 0, top + 0.001, fz, 0.0006);
  if (!precision) {
    add(g, new THREE.CylinderGeometry(0.00095, 0.00095, 0.006, 10), glow(0xff3218), 0, sightLine - 0.0013, fz, Math.PI / 2);
    const gl = glowSprite(0xff4020, 0.0026);
    gl.position.set(0, sightLine - 0.0013, fz + 0.0036);
    g.add(gl);
  }
  return sightLine;
}

// Construye el modelo. Origen: parte trasera de la corredera, cañón hacia -z.
// userData: sightLine (altura de la línea de mira), adsDist (distancia ojo-alza al apuntar),
// muzzleY/muzzleZ (boca del cañón) y vmAds (FOV de la cámara del arma al apuntar).
export function buildPistol(w = PISTOL) {
  const g = new THREE.Group();
  const lk = w.look;
  const L = lk.slideLen, H = 0.03, W = 0.0245;
  const slideM = mat(lk.slide), frameM = mat(lk.frame), gripM = mat(lk.grips, 'wood');
  const darkM = mat(0x161718);

  // --- Corredera (grupo móvil; origen = parte trasera) ---
  const slide = new THREE.Group();
  slide.name = 'slide';
  g.add(slide);
  const t = H / 2;
  side(slide, [[0, -t], [0, t - 0.004], [-0.004, t], [-L + 0.012, t], [-L, t - 0.008], [-L, -t]], W, slideM, 0, 0.0016);
  const serrM = mat(0x0b0b0b);
  for (let i = 0; i < 7; i++) box(slide, W + 0.0006, 0.018, 0.0016, serrM, 0, 0, -0.008 - i * 0.0042);
  // ventana de expulsión + capuchón del cañón
  rbox(slide, 0.004, 0.012, 0.042, darkM, W / 2 - 0.0015, 0.005, -L * 0.36, 0.001);
  rbox(slide, 0.012, 0.012, 0.038, mat(0x9a9a92, 'steel'), 0.002, 0.004, -L * 0.36, 0.002);
  // boca del cañón
  cylZ(g, 0.0068, 0.008, mat(0x7c7c76, 'steel'), 0, -0.004, -L + 0.0035, 20);
  add(g, new THREE.CircleGeometry(0.0046, 16), mat(0x050505, 'rubber'), 0, -0.004, -L - 0.0006, 0, Math.PI, 0);

  // --- Armazón con guardamonte y empuñadura ---
  const fy = -t;
  const k = L / 0.2;
  const frame = [
    [0.014, fy], [-L * 0.9, fy], [-L * 0.9, fy - 0.017], [-0.106 * k, fy - 0.017],
    [-0.11 * k, fy - 0.03], [-0.104 * k, fy - 0.051], [-0.095 * k, fy - 0.054], [-0.052, fy - 0.054],
    [-0.042, fy - 0.046], [-0.018, fy - 0.122], [0.03, fy - 0.122], [0.012, fy - 0.03],
    [0.024, fy - 0.014], [0.024, fy - 0.004],
  ];
  const guardHole = [[-0.098 * k, fy - 0.022], [-0.054, fy - 0.022], [-0.05, fy - 0.046], [-0.093 * k, fy - 0.046], [-0.1 * k, fy - 0.032]];
  side(g, frame, 0.024, frameM, 0, 0.0018, [guardHole]);
  for (let i = 0; i < 3; i++) box(g, 0.023, 0.0025, 0.004, darkM, 0, fy - 0.017, -L * 0.62 - i * 0.01);
  // cachas de madera
  for (const s of [-1, 1]) side(g, [[-0.034, fy - 0.035], [-0.016, fy - 0.112], [0.024, fy - 0.112], [0.008, fy - 0.035]], 0.003, gripM, s * 0.0125, 0.0008);
  // disparador y retenida
  side(g, [[-0.07, fy - 0.02], [-0.064, fy - 0.02], [-0.062, fy - 0.04], [-0.067, fy - 0.043]], 0.005, mat(0x8a8a8a, 'steel'), 0, 0.0008);
  rbox(g, 0.004, 0.006, 0.026, darkM, -0.0135, fy - 0.004, -L * 0.42, 0.0015);
  // base del cargador
  rbox(g, 0.03, 0.009, 0.052, mat(0x151515, 'polymer'), 0, fy - 0.127, 0.005, 0.003);

  addHand(g, 0.006, -0.085, -0.004, 1, [0.052, 0.085, 0.07], 0.42);
  addHand(g, -0.026, -0.09, -0.012, -1, [0.034, 0.075, 0.075], 0.42);

  const sightLine = irons(slide, t, L, BLACK_SIGHTS);
  g.userData = { sightLine, adsDist: 0.5, muzzleZ: -L - 0.01, muzzleY: -0.004, vmAds: 20 };
  return g;
}
