// Armas de la modalidad IPSC: pistola del 9 mm y mini rifle del .22 LR, con miras abiertas o con punto rojo.
//
// Datos de cada arma (unidades: s, rad, mrad, m):
//   capacity · minInterval (cadencia) · reload · recoil (salto de cañón) · recover (recuperación del salto)
//   spread: dispersión propia (mrad) · sway: vaivén del pulso (mrad) · zoom: acercamiento al encarar
//   settle: segundos que tardan las miras abiertas en volver a alinearse solas tras el disparo (constante de tiempo)
//   kickMis: desalineación de las miras abiertas tras cada disparo (mrad, mín. y máx.) · upMis: al encarar
//   drift: desplazamiento de la boca del cañón que queda tras cada disparo, en una dirección distinta cada vez
//     (mrad, mín. y máx.; ×1,5 si sigue a menos de 0,6 s del anterior, ×1,2 a menos de 1,2 s)
//   capacity 15 en la pistola: cargador de la división Production / Production Optics
//   holeR: radio del agujero (m)
import * as THREE from 'three';
import { PISTOL, buildPistol, mat, rbox, box, cylZ, add, addHand } from '../weapon.js';

export const WEAPONS = {
  pistol: { name: 'Pistola', caliber: '9 mm', capacity: 15, minInterval: 0.12, reload: 2.0, recoil: 0.02, recover: 0.9,
    spread: 0.9, sway: 0.45, zoom: 1.7, settle: 0.26, kickMis: [1.0, 1.7], upMis: [0.4, 0.8], drift: [7, 10], holeR: 0.0045, loud: 0.9 },
  rifle: { name: 'Mini rifle', caliber: '.22 LR', capacity: 25, minInterval: 0.09, reload: 2.3, recoil: 0.0045, recover: 1.4,
    spread: 0.6, sway: 0.25, zoom: 1.8, settle: 0.14, kickMis: [0.25, 0.5], upMis: [0.25, 0.5], drift: [4, 6], holeR: 0.0028, loud: 0.45 },
};
export const SIGHTS = { iron: 'Miras abiertas', dot: 'Punto rojo' };
export const MAGNIFIER = 3; // aumentos del magnificador del punto rojo

// Visor de punto rojo abierto para la pistola: base, carcasa con una ventana cuadrada y el cristal ligeramente azulado.
// (y) = altura de la base, (z) = centro. Devuelve la altura del centro de la ventana.
function pistolDot(g, y, z) {
  const body = mat(0x1b1c1e, 'polymer');
  rbox(g, 0.03, 0.004, 0.042, body, 0, y + 0.002, z, 0.001);                       // base
  const cy = y + 0.004 + 0.013, win = 0.022, t = 0.0035;
  rbox(g, win + 2 * t, t, 0.012, body, 0, cy + win / 2 + t / 2, z - 0.012, 0.001); // marco: arriba
  for (const s of [-1, 1]) rbox(g, t, win + t, 0.03, body, s * (win / 2 + t / 2), cy - t / 2 + 0.0005, z, 0.001); // lados
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(win, win), new THREE.MeshBasicMaterial({ color: 0x9fc4e8, transparent: true, opacity: 0.12, depthWrite: false }));
  glass.position.set(0, cy, z - 0.012);
  g.add(glass);
  return cy;
}

// Visor de punto rojo de tubo para el mini rifle, sobre el carril del cajón. Devuelve la altura del eje del tubo.
function rifleDot(g, y, z) {
  const body = mat(0x1b1c1e, 'nitride');
  const r = 0.015, cy = y + 0.02 + r;
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.07, 32, 1, true), body);
  tube.material = body.clone();
  tube.material.side = THREE.DoubleSide;
  tube.rotation.x = Math.PI / 2;
  tube.position.set(0, cy, z);
  g.add(tube);
  rbox(g, 0.022, 0.02, 0.03, body, 0, y + 0.01, z, 0.002); // montura
  const glass = new THREE.Mesh(new THREE.CircleGeometry(r * 0.95, 32), new THREE.MeshBasicMaterial({ color: 0x9fc4e8, transparent: true, opacity: 0.1, depthWrite: false }));
  glass.position.set(0, cy, z - 0.03);
  g.add(glass);
  return cy;
}

// Pistola del .22 con miras abiertas (la de precisión) o con un punto rojo sobre la corredera
function buildIpscPistol(sight) {
  const g = buildPistol({ ...PISTOL, look: { slide: 0x26282b, frame: 0x1f2124, grips: 0x2a2a2a, slideLen: 0.21 } });
  if (sight === 'dot') {
    const slide = g.getObjectByName('slide');
    const cy = pistolDot(slide, 0.015, -0.06);
    g.userData.sightLine = cy;
    g.userData.vmAds = 26;
    g.userData.adsDist = 0.48;
  }
  return g;
}

// Mini rifle del .22 (carabina semiautomática): cajón, cañón con guardamanos, culata, empuñadura y cargador.
// Origen: alza (o parte trasera del cajón), cañón hacia −z. Miras abiertas: diópter atrás y guion con orejas delante.
function buildRifle(sight) {
  const g = new THREE.Group();
  const black = mat(0x1d1f22, 'nitride'), poly = mat(0x23262a, 'polymer'), steel = mat(0x4a4c4f, 'steel');
  const top = 0.0; // lomo del cajón
  rbox(g, 0.034, 0.045, 0.24, black, 0, top - 0.0225, -0.1, 0.003);        // cajón
  rbox(g, 0.02, 0.006, 0.24, mat(0x141516), 0, top + 0.003, -0.1, 0.001);   // carril
  rbox(g, 0.05, 0.05, 0.26, poly, 0, top - 0.03, -0.35, 0.008);            // guardamanos
  cylZ(g, 0.008, 0.2, steel, 0, top - 0.02, -0.57);                       // cañón
  cylZ(g, 0.011, 0.03, black, 0, top - 0.02, -0.665);                     // bocacha
  rbox(g, 0.03, 0.06, 0.09, poly, 0, top - 0.065, 0.06, 0.006);            // unión de la culata
  rbox(g, 0.036, 0.09, 0.16, poly, 0, top - 0.06, 0.17, 0.01);              // culata
  rbox(g, 0.028, 0.08, 0.035, poly, 0, top - 0.08, -0.01, 0.006, 0.35);     // empuñadura
  rbox(g, 0.018, 0.09, 0.03, mat(0x111111, 'polymer'), 0, top - 0.085, -0.12, 0.003); // cargador
  add(g, new THREE.TorusGeometry(0.016, 0.0025, 6, 16, Math.PI), black, 0, top - 0.06, -0.06, 0, 0, Math.PI); // guardamonte
  let sightLine;
  if (sight === 'dot') {
    sightLine = rifleDot(g, top + 0.006, -0.06);
  } else {
    const sm = mat(0x0f1011, 'nitride');
    const h = 0.032;
    sightLine = top + h;
    // diópter: anillo sobre una torre
    rbox(g, 0.006, h - 0.009, 0.008, sm, 0, top + (h - 0.009) / 2, 0.0, 0.001).userData.sight = true;
    const ring = add(g, new THREE.TorusGeometry(0.0062, 0.0011, 10, 32), sm, 0, sightLine, 0.0);
    ring.userData.sight = true;
    // guion: poste con dos orejas protectoras, sobre su base, al final del guardamanos
    const fz = -0.47;
    rbox(g, 0.016, 0.018, 0.014, sm, 0, top - 0.005 + 0.009, fz, 0.002);
    box(g, 0.0022, h - 0.004, 0.004, sm, 0, top + 0.004 + (h - 0.004) / 2, fz);          // poste: la punta en la línea de mira
    for (const s of [-1, 1]) box(g, 0.002, h + 0.004, 0.008, sm, s * 0.007, top + (h + 0.004) / 2, fz); // orejas, algo más altas
  }
  addHand(g, 0.004, -0.085, 0.0, 1, [0.05, 0.08, 0.07], 0.4);
  addHand(g, -0.004, -0.06, -0.33, -1, [0.05, 0.05, 0.09], 0.4);
  g.userData = { sightLine, adsDist: sight === 'dot' ? 0.24 : 0.17, muzzleZ: -0.68, muzzleY: top - 0.02, vmAds: 38 };
  return g;
}

// Modelo del arma con sus miras. userData: sightLine, adsDist, muzzleY/muzzleZ, vmAds (FOV de la cámara del arma encarada)
export function buildWeapon(weapon, sight) {
  return weapon === 'rifle' ? buildRifle(sight) : buildIpscPistol(sight);
}
