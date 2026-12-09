// Blancos de acero de la modalidad PRS: gongs redondos colgados de un travesaño y baterías KYL
// («Know Your Limits»: placas cada vez más pequeñas). Como manda el reglamento de PRS Rimfire (3.4.2 y 3.4.4),
// todas valen un punto: en las KYL la dificultad no da más puntos.
// Cada placa cuelga de dos cadenas: al impacto se balancea (péndulo amortiguado) y queda la marca del plomo.
import * as THREE from 'three';

// Blancos del campo. d: distancia (m) · a: ángulo lateral (rad, + a la derecha) · plates: [diámetro en mil, puntos]
// Los gongs miden 2 mil (20 cm a 100 m): el mismo tamaño aparente a cualquier distancia.
export const TARGETS = [
  { id: 'g25', d: 25, a: -0.13, plates: [[2, 1]] },
  { id: 'g50', d: 50, a: -0.085, plates: [[2, 1]] },
  { id: 'k50', d: 50, a: -0.04, plates: [[2, 1], [1.5, 1], [1, 1], [0.5, 1]], kyl: true },
  { id: 'g75', d: 75, a: -0.005, plates: [[2, 1]] },
  { id: 'g100', d: 100, a: 0.035, plates: [[2, 1]] },
  { id: 'k100', d: 100, a: 0.07, plates: [[2, 1], [1.5, 1], [1, 1], [0.5, 1]], kyl: true },
  { id: 'g150', d: 150, a: 0.1, plates: [[2, 1]] },
  { id: 'g200', d: 200, a: 0.135, plates: [[2, 1]] },
];
export const PLATE_Y = 0.55; // altura del centro de las placas sobre el suelo (m)

const paint = new THREE.MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.6, metalness: 0.1 });
const paintKyl = new THREE.MeshStandardMaterial({ color: 0xf08a2c, roughness: 0.6, metalness: 0.1 });
const frameM = new THREE.MeshStandardMaterial({ color: 0x3a3c3e, roughness: 0.5, metalness: 0.6 });
const chainM = new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.4, metalness: 0.8 });
const markM = new THREE.MeshBasicMaterial({ color: 0x55575a });

// Etapa al azar (cuenta atrás): a 25, 50, 75, 100, 150 y 200 m, un grupo de 1 a 3 placas blancas de 1 a 2,5 mil
// (más grandes las lejanas), en posiciones laterales barajadas para que ningún grupo tape a otro. Como en el
// reglamento de PRS Rimfire, cada placa vale un punto (y solo la primera vez que se le da).
// Con distancias al azar (opción del menú) se le pasan otras seis distancias.
export const STAGE_DISTANCES = [25, 50, 75, 100, 150, 200];
export function randomStage(distances = STAGE_DISTANCES) {
  const slots = distances.map((_, i) => -0.14 + i * 0.056).sort(() => Math.random() - 0.5);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  return distances.map((d, i) => {
    const n = 1 + Math.floor(Math.random() * 3);
    const sizes = d >= 150 ? [1.5, 2, 2.5] : [1, 1.5, 2];
    const plates = Array.from({ length: n }, () => [pick(sizes), 1]).sort((a, b) => b[0] - a[0]);
    return { id: `s${i}`, d, a: slots[i] + (Math.random() - 0.5) * 0.02, plates, stage: true };
  });
}

// Distancias al azar (opción del menú): n metros enteros entre 25 y 200, de menor a mayor y separados al menos
// 8 m, para que los blancos no se amontonen
export function randomDistances(n) {
  for (;;) {
    const ds = Array.from({ length: n }, () => 25 + Math.floor(Math.random() * 176)).sort((a, b) => a - b);
    if (ds.every((d, i) => !i || d - ds[i - 1] >= 8)) return ds;
  }
}
// Los blancos fijos (gongs y KYL, con sus ángulos) a distancias al azar: de izquierda a derecha, cada vez más lejos
export const randomTargets = () => { const ds = randomDistances(TARGETS.length); return TARGETS.map((t, i) => ({ ...t, d: ds[i] })); };

// Un soporte con sus placas: patas, travesaño, placas colgadas de cadenas y cartel de distancia.
// Añade las placas a `plates` y lo que se puede tocar a `shootables`.
function buildStand(t, parent, plates, shootables, distanceSign) {
  const stand = new THREE.Group();
  stand.position.set(Math.tan(t.a) * t.d, 0, -t.d);
  parent.add(stand);
  const sizes = t.plates.map(([mil]) => mil * t.d / 1000); // diámetros en metros
  const gap = 0.35 * sizes[0];
  const total = sizes.reduce((s, v) => s + v, 0) + gap * (sizes.length - 1);
  const barY = PLATE_Y + sizes[0] / 2 + 0.12 * Math.max(1, t.d / 100);
  const postW = 0.03 + t.d * 0.0002;
  // patas y travesaño (metálicos, oscuros)
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(postW, barY, postW), frameM);
    post.position.set(s * (total / 2 + gap + postW), barY / 2, -0.05);
    post.castShadow = true;
    post.userData.hit = { kind: 'ground' };
    stand.add(post); shootables.push(post);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(total + gap * 2 + postW * 3, postW, postW), frameM);
  bar.position.set(0, barY, -0.05);
  stand.add(bar);

  // placas, de mayor a menor, de izquierda a derecha
  let x = -total / 2;
  t.plates.forEach(([mil, pts], i) => {
    const D = sizes[i];
    const pivot = new THREE.Group(); // gira sobre el travesaño
    pivot.position.set(x + D / 2, barY, -0.05);
    stand.add(pivot);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(D / 2, D / 2, 0.01 + D * 0.03, 40), t.kyl && i > 0 ? paintKyl : paint);
    plate.rotation.x = Math.PI / 2; // de cara al tirador
    plate.position.y = PLATE_Y - barY;
    plate.castShadow = true;
    pivot.add(plate);
    for (const s of [-1, 1]) { // cadenas
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.006 + D * 0.01, barY - PLATE_Y - D * 0.3, 0.006 + D * 0.01), chainM);
      c.position.set(s * D * 0.25, (PLATE_Y - barY) / 2 + D * 0.15, 0);
      pivot.add(c);
    }
    const info = { kind: 'steel', target: t, mil, pts, d: t.d, pivot, plate, swing: 0, vel: 0, marks: [] };
    plate.userData.hit = info;
    plates.push(info); shootables.push(plate);
    x += D + gap;
  });

  if (!distanceSign) return; // distancias al azar: sin carteles, se miden con la torreta inteligente
  const sign = distanceSign(t.d);
  sign.position.set(-(total / 2 + gap * 2 + 0.25 + t.d * 0.004), 0, 0.3);
  stand.add(sign);
}

// Crea los blancos fijos. distanceSign(d): cartel de metros (de field.js).
// Hay dos montajes: el de base (los blancos de práctica, a sus distancias o al azar) y, durante una etapa, el de
// la etapa, que tapa al de base. Devuelve { plates, shootables, hit, reset, update, setBase, setStage }; plates y
// shootables son los del montaje a la vista.
export function buildSteel(scene, distanceSign) {
  // Monta una lista de blancos (como TARGETS) en un grupo nuevo; signs: con carteles de distancia
  const build = (targets, signs) => {
    const group = new THREE.Group(), plates = [], shootables = [];
    for (const t of targets) buildStand(t, group, plates, shootables, signs ? distanceSign : null);
    scene.add(group);
    return { group, plates, shootables };
  };
  const dispose = l => {
    scene.remove(l.group);
    l.group.traverse(o => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      if (o.material.map) { o.material.map.dispose(); o.material.dispose(); } // carteles (los demás materiales son compartidos)
    });
  };
  let base = build(TARGETS, true), stage = null;
  const activate = () => {
    const l = stage || base;
    base.group.visible = !stage;
    api.plates = l.plates; api.shootables = l.shootables;
  };

  const api = {
    plates: base.plates, shootables: base.shootables,
    // Cambia los blancos de base (TARGETS o randomTargets()); signs: con carteles de distancia
    setBase(targets, signs = true) { dispose(base); base = build(targets, signs); activate(); },
    // Pone el montaje de una etapa (lista de blancos como TARGETS) o, con null, vuelve a los de base
    setStage(targets, signs = true) {
      if (stage) { dispose(stage); stage = null; }
      if (targets) stage = build(targets, signs);
      activate();
    },
    // Impacto en una placa: marca de plomo en el punto (coordenadas del mundo) y empujón al péndulo
    hit(info, worldPoint) {
      const local = info.plate.worldToLocal(worldPoint.clone());
      const D = info.mil * info.d / 1000;
      const m = new THREE.Mesh(new THREE.CircleGeometry(Math.max(0.006, D * 0.06), 12), markM);
      m.rotation.x = -Math.PI / 2; // la cara del cilindro que mira al tirador es su +y local
      m.position.set(local.x, 0.0062 + D * 0.016, local.z);
      info.plate.add(m);
      info.marks.push(m);
      // hacia atrás: unos 15° las grandes y hasta 30° las pequeñas (ω = √40 rad/s, amplitud = vel / ω)
      info.vel += Math.sqrt(40) * Math.min(0.5, 0.25 + 0.02 / Math.max(D, 0.04));
    },
    // Blancos limpios
    reset() {
      for (const p of api.plates) { for (const m of p.marks) { p.plate.remove(m); m.geometry.dispose(); } p.marks.length = 0; p.swing = p.vel = 0; p.pivot.rotation.x = 0; }
    },
    // Péndulo amortiguado de cada placa
    update(dt) {
      for (const p of api.plates) {
        if (!p.swing && !p.vel) continue;
        p.vel += (-p.swing * 40 - p.vel * 1.6) * dt;
        p.swing += p.vel * dt;
        if (Math.abs(p.swing) < 1e-4 && Math.abs(p.vel) < 1e-3) p.swing = p.vel = 0;
        p.pivot.rotation.x = p.swing;
      }
    },
  };
  return api;
}
