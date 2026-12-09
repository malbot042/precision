// Carabina de cerrojo del .22 LR con visor y bípode (modelo procedural, vista en primera persona) con bípode y trípode.
// Origen: eje del cañón a la altura de la recámara; el cañón va hacia −z.
import * as THREE from 'three';
import { mat, add, rbox, cylZ, side } from '../weapon.js';

// Datos de la carabina. capacity: cargador · bolt: segundos para accionar el cerrojo entre disparos
// reload: segundos de recarga · spread: dispersión propia (mil, desviación típica) · mag: aumentos del visor
export const RIFLE = {
  caliber: '.22 LR',
  capacity: 10, bolt: 0.9, reload: 2.4, spread: 0.12, loud: 0.3,
  mag: { min: 4, max: 16, step: 2 },
  turret: { click: 0.1, elevMax: 12, windMax: 5 }, // clics de 0,1 mil
};

export function buildRifle() {
  const g = new THREE.Group();
  const stockM = mat(0x3c4434, 'polymer'), metal = mat(0x1d1f22), dark = mat(0x0f1011), steel = mat(0x8c8c86, 'steel');

  // Culata y guardamanos de una pieza (perfil lateral extruido)
  side(g, [
    [0.36, -0.03], [0.36, -0.14], [0.2, -0.12], [0.12, -0.075], [0.06, -0.085], [0.03, -0.06],
    [-0.38, -0.05], [-0.4, -0.03], [-0.38, -0.012], [0.02, -0.012], [0.12, -0.02], [0.22, -0.03],
  ], 0.05, stockM, 0, 0.004);
  rbox(g, 0.054, 0.012, 0.03, mat(0x111111, 'rubber'), 0, -0.085, 0.365, 0.004); // cantonera
  // cajón de mecanismos, cañón y boca
  cylZ(g, 0.016, 0.2, metal, 0, 0, -0.09);
  cylZ(g, 0.0115, 0.44, metal, 0, 0, -0.41);
  cylZ(g, 0.013, 0.03, dark, 0, 0, -0.62);
  // cerrojo: palanca a la derecha con bola
  const bolt = new THREE.Group();
  bolt.name = 'bolt';
  bolt.position.set(0.016, 0.004, 0.0);
  add(bolt, new THREE.CylinderGeometry(0.004, 0.004, 0.045, 10), steel, 0.02, -0.008, 0, 0, 0, Math.PI / 2 - 0.4);
  add(bolt, new THREE.SphereGeometry(0.008, 12, 8), steel, 0.04, -0.017, 0);
  g.add(bolt);
  // gatillo y guardamonte
  rbox(g, 0.008, 0.03, 0.004, steel, 0, -0.07, 0.02, 0.001);
  rbox(g, 0.012, 0.004, 0.06, metal, 0, -0.088, 0.02, 0.001);
  // cargador
  rbox(g, 0.02, 0.04, 0.035, mat(0x151515, 'polymer'), 0, -0.07, -0.06, 0.003);

  // Visor: tubo de 30 mm, campana del ocular, campana del objetivo, torretas y anillas
  const S = 0.058; // altura del eje del visor sobre el del cañón (m)
  cylZ(g, 0.015, 0.34, metal, 0, S, -0.1, 28);
  add(g, new THREE.CylinderGeometry(0.019, 0.016, 0.06, 28), metal, 0, S, 0.1, -Math.PI / 2);   // ocular
  add(g, new THREE.CylinderGeometry(0.016, 0.026, 0.05, 28), metal, 0, S, -0.29, -Math.PI / 2); // campana del objetivo
  cylZ(g, 0.026, 0.07, metal, 0, S, -0.35, 28);
  add(g, new THREE.CircleGeometry(0.023, 24), mat(0x10233a, 'steel'), 0, S, -0.386, 0, Math.PI, 0); // lente
  add(g, new THREE.CylinderGeometry(0.017, 0.017, 0.03, 24), metal, 0, S + 0.026, -0.09);             // torreta de elevación
  add(g, new THREE.CylinderGeometry(0.016, 0.016, 0.026, 24), metal, 0.025, S, -0.09, 0, 0, Math.PI / 2); // de deriva
  add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.022, 20), metal, -0.023, S, -0.09, 0, 0, Math.PI / 2); // paralaje
  for (const z of [0.0, -0.18]) rbox(g, 0.036, 0.05, 0.018, dark, 0, S / 2, z, 0.003); // anillas
  // bípode abierto hacia delante, apoyado en el suelo o en la mesa (tendido y en mesa)
  const bipod = new THREE.Group();
  bipod.name = 'bipod';
  for (const s of [-1, 1]) add(bipod, new THREE.CylinderGeometry(0.006, 0.005, 0.2, 10), dark, s * 0.035, -0.12, -0.36, 0.25, 0, s * 0.25);
  rbox(bipod, 0.05, 0.02, 0.03, dark, 0, -0.04, -0.34, 0.004);
  g.add(bipod);
  // trípode (de pie): cuna bajo el guardamanos, rótula, columna y tres patas hasta el suelo
  const tripod = new THREE.Group();
  tripod.name = 'tripod';
  tripod.visible = false;
  const tz = -0.2;
  rbox(tripod, 0.07, 0.014, 0.11, dark, 0, -0.06, tz, 0.003);               // cuna
  for (const s of [-1, 1]) rbox(tripod, 0.008, 0.03, 0.1, dark, s * 0.032, -0.045, tz, 0.002); // mordazas
  add(tripod, new THREE.SphereGeometry(0.03, 16, 12), metal, 0, -0.095, tz); // rótula
  add(tripod, new THREE.CylinderGeometry(0.018, 0.018, 0.16, 14), metal, 0, -0.19, tz); // columna
  add(tripod, new THREE.CylinderGeometry(0.04, 0.04, 0.03, 16), dark, 0, -0.28, tz);    // corona de las patas
  for (let i = 0; i < 3; i++) {
    // una pata hacia delante y dos hacia atrás, a los lados del tirador; abiertas `spread` rad
    const a = i * Math.PI * 2 / 3 - Math.PI / 2, dx = Math.cos(a), dz = Math.sin(a), spread = 0.36, len = 1.5;
    const leg = new THREE.Group();
    leg.position.set(0, -0.28, tz);
    leg.rotation.set(-dz * spread, 0, dx * spread);
    add(leg, new THREE.CylinderGeometry(0.014, 0.01, len, 10), stockM, 0, -len / 2, 0);
    add(leg, new THREE.CylinderGeometry(0.017, 0.017, 0.05, 10), dark, 0, -len * 0.45, 0); // cierre de la pata
    tripod.add(leg);
  }
  g.add(tripod);

  g.userData = { sightLine: S, muzzleZ: -0.64 };
  return g;
}
