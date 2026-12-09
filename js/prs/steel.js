// Blancos de acero de la modalidad PRS: gongs redondos colgados de un travesaño y baterías KYL
// («Know Your Limits»: placas cada vez más pequeñas que valen más puntos).
// Cada placa cuelga de dos cadenas: al impacto se balancea (péndulo amortiguado) y queda la marca del plomo.
import * as THREE from 'three';

// Blancos del campo. d: distancia (m) · a: ángulo lateral (rad, + a la derecha) · plates: [diámetro en mil, puntos]
// Los gongs miden 2 mil (20 cm a 100 m): el mismo tamaño aparente a cualquier distancia.
export const TARGETS = [
  { id: 'g25', d: 25, a: -0.13, plates: [[2, 1]] },
  { id: 'g50', d: 50, a: -0.085, plates: [[2, 1]] },
  { id: 'k50', d: 50, a: -0.04, plates: [[2, 1], [1.5, 2], [1, 3], [0.5, 4]], kyl: true },
  { id: 'g75', d: 75, a: -0.005, plates: [[2, 1]] },
  { id: 'g100', d: 100, a: 0.035, plates: [[2, 1]] },
  { id: 'k100', d: 100, a: 0.07, plates: [[2, 1], [1.5, 2], [1, 3], [0.5, 4]], kyl: true },
  { id: 'g150', d: 150, a: 0.1, plates: [[2, 1]] },
  { id: 'g200', d: 200, a: 0.135, plates: [[2, 1]] },
];
export const PLATE_Y = 0.55; // altura del centro de las placas sobre el suelo (m)

const paint = new THREE.MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.6, metalness: 0.1 });
const paintKyl = new THREE.MeshStandardMaterial({ color: 0xf08a2c, roughness: 0.6, metalness: 0.1 });
const frameM = new THREE.MeshStandardMaterial({ color: 0x3a3c3e, roughness: 0.5, metalness: 0.6 });
const chainM = new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.4, metalness: 0.8 });
const markM = new THREE.MeshBasicMaterial({ color: 0x55575a });

// Crea todos los blancos. distanceSign(d): cartel de metros (de field.js).
// Devuelve { group, plates, shootables, hit(plate, localPoint), reset(), update(dt) }
export function buildSteel(scene, distanceSign) {
  const g = new THREE.Group();
  const plates = [], shootables = [];

  for (const t of TARGETS) {
    const stand = new THREE.Group();
    stand.position.set(Math.tan(t.a) * t.d, 0, -t.d);
    g.add(stand);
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

    const sign = distanceSign(t.d);
    sign.position.set(-(total / 2 + gap * 2 + 0.25 + t.d * 0.004), 0, 0.3);
    stand.add(sign);
  }
  scene.add(g);

  return {
    group: g, plates, shootables,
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
      for (const p of plates) { for (const m of p.marks) { p.plate.remove(m); m.geometry.dispose(); } p.marks.length = 0; p.swing = p.vel = 0; p.pivot.rotation.x = 0; }
    },
    // Péndulo amortiguado de cada placa
    update(dt) {
      for (const p of plates) {
        if (!p.swing && !p.vel) continue;
        p.vel += (-p.swing * 40 - p.vel * 1.6) * dt;
        p.swing += p.vel * dt;
        if (Math.abs(p.swing) < 1e-4 && Math.abs(p.vel) < 1e-3) p.swing = p.vel = 0;
        p.pivot.rotation.x = p.swing;
      }
    },
  };
}
