// Blancos IPSC de la modalidad IPSC (ipsc.html): tarjetas de cartón, no-shoots, placa, popper, bidón y móvil.
//
// Todos van en un grupo (`array`) que se coloca a la distancia elegida (z = −d); en él, de izquierda a derecha:
//   t1      tarjeta IPSC
//   t2/ns2  diagrama 31 del IPSC Target Array Handbook (2019): tarjeta arriba y no-shoot delante que tapa su mitad
//           de abajo; de la tarjeta queda libre la parte alta
//   b2/bns/b1  diagrama 38: tarjeta arriba, no-shoot delante de ella y tarjeta abajo delante del no-shoot, solapados;
//           de la de arriba solo asoma la parte alta
//   plate   placa metálica redonda de 20 cm, amarilla
//   popper  popper IPSC, amarillo: al caer suelta el móvil
//   mover   tarjeta móvil sobre un mástil que bascula desde su base, detrás de un bidón azul: en reposo está tumbada
//           hacia atrás en el suelo, oculta por el bidón; el popper la levanta y oscila por encima del bidón
//
// Tarjeta IPSC oficial (Reglamento IPSC, apéndice B2): octógono de 45 × 57 cm, zona A de 15 × 32,5 cm, zona C de
// 30 × 45 cm, el resto D, y un borde de 0,5 cm sin puntuación. Geometría y regla de impacto tomadas de gun-shop.
// Origen de la tarjeta: borde inferior central. Unidades: metros.
import * as THREE from 'three';

const OUTLINE = [
  [-0.075, 0], [0.075, 0], [0.225, 0.19], [0.225, 0.38], [0.075, 0.57], [-0.075, 0.57], [-0.225, 0.38], [-0.225, 0.19],
];
const ZONE_C = [
  [-0.05, 0.12], [0.05, 0.12], [0.15, 0.235], [0.15, 0.38], [0.075, 0.57], [-0.075, 0.57], [-0.15, 0.38], [-0.15, 0.235],
];
const ZONE_A = [
  [-0.025, 0.22], [0.025, 0.22], [0.075, 0.295], [0.075, 0.38], [0.025, 0.545], [-0.025, 0.545], [-0.075, 0.38], [-0.075, 0.295],
];
export const CARD = { w: 0.45, h: 0.57 };
const EDGE = 0.005; // borde no puntuable

// Puntuación IPSC con factor menor (9 mm en Production; .22 en mini rifle): A 5, C 3, D 1; metal abatido 5; Miss y no-shoot −10
export const POINTS = { A: 5, C: 3, D: 1, S: 5, M: -10, NS: -10 };

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}
function distToEdge(x, y, poly) {
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j], [bx, by] = poly[i];
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return d;
}

// Impacto con el diámetro de la bala (coordenadas locales de la tarjeta):
//  - puntúa si el agujero toca el área puntuable; si toca la línea entre dos zonas, la de más valor;
//  - el área puntuable de tarjetas y no-shoots es impenetrable: la bala se queda en el primer blanco, salvo que
//    rompa la línea troquelada del borde (la toque) o caiga entera en el borde no puntuable.
// Devuelve { zone: 'A'|'C'|'D'|null, pass }.
export function scorePaperHit(x, y, holeR = 0.0028) {
  if (!pointInPoly(x, y, OUTLINE)) return { zone: null, pass: true };
  const d = distToEdge(x, y, OUTLINE);
  if (d <= EDGE - holeR) return { zone: null, pass: true };
  const touches = poly => pointInPoly(x, y, poly) || distToEdge(x, y, poly) < holeR;
  return { zone: touches(ZONE_A) ? 'A' : touches(ZONE_C) ? 'C' : 'D', pass: d < EDGE + holeR };
}

// ---------------- Texturas y materiales ----------------
const texCache = {};
// Cartón marrón (tarjeta) o blanco (no-shoot), con las zonas troqueladas en línea discontinua
function paperTexture(kind) {
  if (texCache[kind]) return texCache[kind];
  const W = CARD.w, H = CARD.h, cw = 512, ch = Math.round(512 * H / W);
  const c = document.createElement('canvas');
  c.width = cw; c.height = ch;
  const ctx = c.getContext('2d');
  const tx = x => (x + W / 2) / W * cw, ty = y => (1 - y / H) * ch;
  const path = poly => { ctx.beginPath(); poly.forEach(([x, y], i) => i ? ctx.lineTo(tx(x), ty(y)) : ctx.moveTo(tx(x), ty(y))); ctx.closePath(); };
  const ns = kind === 'noshoot';
  ctx.fillStyle = ns ? '#f4f2ec' : '#c9a36b';
  ctx.fillRect(0, 0, cw, ch);
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = ns ? `rgba(0,0,0,${Math.random() * 0.03})` : `rgba(90,60,20,${Math.random() * 0.08})`;
    ctx.fillRect(Math.random() * cw, Math.random() * ch, 2, 2);
  }
  ctx.strokeStyle = ns ? 'rgba(80,80,80,0.55)' : 'rgba(70,45,15,0.55)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 5]);
  path(ZONE_C); ctx.stroke();
  path(ZONE_A); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = ns ? 'rgba(60,60,60,0.5)' : 'rgba(70,45,15,0.6)';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('A', tx(0), ty(0.43));
  ctx.fillText('C', tx(0.112), ty(0.3));
  ctx.fillText('D', tx(0.19), ty(0.28));
  ctx.fillText('IPSC', tx(0), ty(0.025));
  if (ns) {
    ctx.fillStyle = 'rgba(40,40,40,0.35)';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('NO', tx(0), ty(0.33));
    ctx.fillText('SHOOT', tx(0), ty(0.28));
  }
  ctx.lineWidth = 3;
  ctx.strokeStyle = ns ? '#999' : '#7a5a2c';
  path(OUTLINE); ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return (texCache[kind] = t);
}

let paperGeo = null;
function paperGeometry() {
  if (paperGeo) return paperGeo;
  const geo = new THREE.ShapeGeometry(new THREE.Shape(OUTLINE.map(([x, y]) => new THREE.Vector2(x, y))));
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + CARD.w / 2) / CARD.w, pos.getY(i) / CARD.h);
  return (paperGeo = geo);
}

const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.9 });
const yellowPaint = new THREE.MeshStandardMaterial({ color: 0xf2c21b, roughness: 0.55, metalness: 0.15 });
const steelDark = new THREE.MeshStandardMaterial({ color: 0x4a4f54, roughness: 0.5, metalness: 0.6 });
const drumMat = new THREE.MeshStandardMaterial({ color: 0x1f5fb8, roughness: 0.45, metalness: 0.2 });
const holeMats = {};
const holeMat = color => holeMats[color] || (holeMats[color] = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));

// Marca de impacto en el metal: plomo gris sobre la pintura
let splatMaterial = null;
function splatMat() {
  if (splatMaterial) return splatMaterial;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  g.addColorStop(0, 'rgba(45,46,50,1)'); g.addColorStop(0.3, 'rgba(110,112,116,1)');
  g.addColorStop(0.75, 'rgba(180,181,184,0.85)'); g.addColorStop(1, 'rgba(210,210,210,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(32, 32, 30, 0, Math.PI * 2); ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (splatMaterial = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
}

// ---------------- Montaje ----------------
const hard = (m, list) => { m.userData.hit = { kind: 'hard' }; m.castShadow = true; m.receiveShadow = true; list.push(m); return m; };

// Tarjeta o no-shoot: (x, y) = centro del borde inferior, z delante (+) o detrás (−) del plano de los blancos
function makePaper(group, shootables, id, name, kind, x, y, z, extra = {}) {
  const paper = new THREE.Mesh(paperGeometry(), new THREE.MeshStandardMaterial({ map: paperTexture(kind), side: THREE.DoubleSide, roughness: 0.95 }));
  paper.position.set(x, y, z);
  paper.castShadow = true;
  paper.receiveShadow = true;
  const state = { id, name, kind, paper, hits: [], holes: [], ...extra };
  paper.userData.hit = { kind: 'paper', state };
  group.add(paper);
  shootables.push(paper);
  return state;
}
// Dos estacas de madera y su base, por detrás de una columna de tarjetas
function addStakes(group, shootables, x, top, z = -0.02) {
  for (const s of [-1, 1]) {
    const p = hard(new THREE.Mesh(new THREE.BoxGeometry(0.025, top, 0.025), woodMat), shootables);
    p.position.set(x + s * 0.1, top / 2, z);
    group.add(p);
  }
  const base = hard(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.25), woodMat), shootables);
  base.position.set(x, 0.025, z - 0.04);
  group.add(base);
}

// Montaje fijo: x de cada elemento (m), todos en la línea z = −distancia
const X = { t1: -3.2, t2: -1.9, bat: -0.6, plate: 0.5, popper: 1.4, drum: 3.0 };
// Montaje al azar (al arrancar el temporizador): distancia mínima a la marca de salida (el origen) de cada elemento
// (metales 8 m, tarjetas 5 m; el bidón lleva el móvil detrás), separación mínima entre ellos (m) y zona de la galería
const RANDOM = {
  min: { t1: 5, t2: 5, bat: 5, plate: 8, popper: 8, drum: 5 },
  gap: 2.2, gapDrum: 3, // el móvil oscila ±1,1 m a los lados del bidón
  xMax: 6.8, zMin: -27, zMax: -3, maxAngle: 0.95, minSep: 0.09, // ángulo máximo desde el frente y mínimo entre dos (rad)
};
const DRUM = { r: 0.29, h: 0.88, front: 0.55 }; // el bidón va 0,55 m por delante de la línea de blancos
// Móvil: eje a ras de suelo, mástil y tarjeta encima. Altura del eje y del borde inferior de la tarjeta (de pie,
// todo por encima del bidón, que desde el puesto llega a lo sumo a 0,87 m en el plano de la tarjeta), amplitud de la
// oscilación (rad: ±50°), pulsación (rad/s) y tiempo para levantarse (s). Tumbada en el suelo detrás del bidón, el
// bidón la tapa desde el puesto a cualquier distancia; una vez suelta oscila sin parar hasta que se reinician los blancos.
const MOVER = { pivotY: 0.04, cardY: 0.95, amp: 50 * Math.PI / 180, w: 1.8, rise: 0.6 };

// Construye todos los blancos. Devuelve { group, shootables, targets, update(dt), reset(), place(d), releaseMover() }.
export function buildIpscArray(scene) {
  const group = new THREE.Group();
  const shootables = [];
  const targets = [];
  // Cada elemento es un grupo (unit) que se coloca y orienta entero; sus piezas van en x = 0
  const units = {};
  const unit = key => { const u = new THREE.Group(); group.add(u); return (units[key] = u); };
  let cur = null;
  const paper = (...a) => { const s = makePaper(cur, shootables, ...a); targets.push(s); return s; };

  // 1. Tarjeta IPSC
  cur = unit('t1');
  paper('t1', 'Tarjeta 1', 'paper', 0, 0.95, 0);
  addStakes(cur, shootables, 0, 1.1);
  // 2. Diagrama 31: tarjeta arriba y no-shoot delante, que tapa su mitad de abajo (medidas tomadas del dibujo:
  //    el no-shoot empieza 0,25 m por debajo del borde alto de la tarjeta)
  cur = unit('t2');
  paper('t2', 'Tarjeta 2', 'paper', 0, 1.05, 0);
  paper('ns2', 'No-shoot 2', 'noshoot', 0, 1.05 + CARD.h - 0.25 - CARD.h, 0.02);
  addStakes(cur, shootables, 0, 1.4);
  // 3. Diagrama 38: tarjeta arriba (detrás), no-shoot en medio y tarjeta abajo (delante); cada cartón tapa unos
  //    0,24 m del siguiente
  cur = unit('bat');
  paper('b1', 'Batería abajo', 'paper', 0, 0.6, 0.04);
  paper('bns', 'No-shoot batería', 'noshoot', 0, 0.835, 0.02);
  paper('b2', 'Batería arriba', 'paper', 0, 1.075, 0);
  addStakes(cur, shootables, 0, 1.45);

  // 4. Placa redonda de 20 cm sobre un poste, amarilla; cae hacia atrás
  const steel = (id, name, build) => {
    cur = unit(id);
    const pivot = new THREE.Group();
    const state = { id, name, kind: 'steel', pivot, hits: [], holes: [], down: false, anim: null };
    const face = build(pivot, state);
    face.castShadow = true;
    face.userData.hit = { kind: 'steel', state };
    state.face = face;
    shootables.push(face);
    cur.add(pivot);
    targets.push(state);
    return state;
  };
  steel('plate', 'Placa', (pivot, st) => {
    const post = hard(new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.05, 0.04), steelDark), shootables);
    post.position.set(0, 0.525, -0.05);
    cur.add(post);
    pivot.position.y = 1.05;
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 32), yellowPaint);
    face.rotation.x = Math.PI / 2;
    face.position.y = 0.1;
    st.frontZ = 0.006;
    pivot.add(face);
    return face;
  });
  // 5. Popper IPSC (85 cm) sobre una base alta de 35 cm, amarillo
  steel('popper', 'Popper', (pivot, st) => {
    const base = hard(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, 0.35), steelDark), shootables);
    base.position.set(0, 0.175, -0.05);
    cur.add(base);
    pivot.position.y = 0.35;
    const shape = new THREE.Shape();
    shape.moveTo(-0.075, 0); shape.lineTo(0.075, 0); shape.lineTo(0.05, 0.52);
    shape.absarc(0, 0.665, 0.15, -Math.PI * 0.39, Math.PI * 1.39, false);
    shape.lineTo(-0.075, 0);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 24 });
    geo.translate(0, 0, -0.006);
    const face = new THREE.Mesh(geo, yellowPaint);
    st.frontZ = 0.006;
    pivot.add(face);
    return face;
  });

  // 6. Bidón azul y, detrás, la tarjeta móvil que bascula sobre su base
  cur = unit('drum');
  const drum = hard(new THREE.Mesh(new THREE.CylinderGeometry(DRUM.r, DRUM.r, DRUM.h, 32), drumMat), shootables);
  drum.position.set(0, DRUM.h / 2, 0);
  cur.add(drum);
  for (const y of [0.22, 0.66]) { // aros del bidón
    const ring = new THREE.Mesh(new THREE.TorusGeometry(DRUM.r + 0.004, 0.012, 8, 32), drumMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, y, 0);
    cur.add(ring);
  }
  const swRoot = new THREE.Group(); // base del móvil: detrás del bidón en la línea de mira (ver putDrum)
  group.add(swRoot);
  const foot = hard(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.3), steelDark), shootables);
  foot.position.set(0, 0.015, -0.06);
  swRoot.add(foot);
  for (const s of [-1, 1]) { // horquilla del eje
    const ear = hard(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.06), steelDark), shootables);
    ear.position.set(s * 0.04, 0.05, -0.03);
    swRoot.add(ear);
  }
  const face = new THREE.Group(); // eje del móvil (el conjunto mira a la marca de salida: se tumba en la línea de mira)
  face.position.y = MOVER.pivotY;
  swRoot.add(face);
  const swing = new THREE.Group(); // eje de basculación a los lados (z)
  face.add(swing);
  const fold = new THREE.Group(); // tumbado hacia atrás (x): −π/2 en reposo, 0 de pie
  fold.rotation.x = -Math.PI / 2;
  swing.add(fold);
  const armLen = MOVER.cardY + 0.15 - MOVER.pivotY; // el mástil sube hasta medio palmo dentro de la tarjeta, por detrás
  const arm = hard(new THREE.Mesh(new THREE.BoxGeometry(0.025, armLen, 0.02), steelDark), shootables);
  arm.position.set(0, armLen / 2, -0.03);
  fold.add(arm);
  const mover = makePaper(fold, shootables, 'mover', 'Móvil', 'paper', 0, MOVER.cardY - MOVER.pivotY, 0);
  targets.push(mover);
  const mv = { t: 0, active: false, up: false };

  scene.add(group);

  const layout = { random: false, front: 0 }; // front: z del elemento más cercano (para no pasar de él andando)
  const facing = (x, z) => Math.atan2(-x, -z); // giro para mirar a la marca de salida (el origen)
  // El bidón en (x, z) y la base del móvil 0,55 m más allá en la línea de mira desde la marca de salida, mirando a
  // ella: así se tumba a lo largo de la línea de mira y el bidón lo tapa entero.
  function putDrum(x, z) {
    units.drum.position.set(x, 0, z);
    const r = Math.hypot(x, z);
    swRoot.position.set(x + x / r * DRUM.front, 0, z + z / r * DRUM.front);
    swRoot.rotation.y = facing(swRoot.position.x, swRoot.position.z);
  }
  // Montaje fijo: todos en línea a d metros, de frente
  function place(d) {
    for (const k of ['t1', 't2', 'bat', 'plate', 'popper']) { units[k].position.set(X[k], 0, -d); units[k].rotation.y = 0; }
    putDrum(X.drum, -d + DRUM.front);
    Object.assign(layout, { random: false, front: -d });
    group.updateMatrixWorld(true);
  }
  // Montaje al azar por la galería, cada elemento mirando a la marca de salida: metales a 8 m o más, tarjetas a 5 m o
  // más, todos por delante (hasta ±54° del frente), separados entre sí y sin taparse unos a otros desde la salida.
  function randomize() {
    const keys = ['drum', 'plate', 'popper', 't1', 't2', 'bat']; // primero los que más sitio piden
    for (let attempt = 0; attempt < 200; attempt++) {
      const pos = {};
      let ok = true;
      for (const k of keys) {
        let found = null;
        for (let i = 0; i < 300 && !found; i++) {
          const x = (Math.random() * 2 - 1) * RANDOM.xMax;
          const z = RANDOM.zMin + Math.random() * (RANDOM.zMax - RANDOM.zMin);
          const r = Math.hypot(x, z), ang = Math.atan2(x, -z);
          if (r < RANDOM.min[k] || Math.abs(ang) > RANDOM.maxAngle) continue;
          const clash = Object.entries(pos).some(([k2, p]) => {
            const gap = k === 'drum' || k2 === 'drum' ? RANDOM.gapDrum : RANDOM.gap;
            return Math.hypot(p.x - x, p.z - z) < gap || Math.abs(p.ang - ang) < RANDOM.minSep;
          });
          if (!clash) found = { x, z, ang };
        }
        if (!found) { ok = false; break; }
        pos[k] = found;
      }
      if (!ok) continue;
      for (const k of keys) {
        const { x, z } = pos[k];
        if (k === 'drum') putDrum(x, z);
        else { units[k].position.set(x, 0, z); units[k].rotation.y = facing(x, z); }
      }
      Object.assign(layout, { random: true, front: Math.max(...keys.map(k => pos[k].z)) });
      group.updateMatrixWorld(true);
      return true;
    }
    return false;
  }
  // El popper, al caer, suelta el móvil: se levanta y oscila de lado a lado por encima del bidón, entre +50° y −50°
  function releaseMover() { if (!mv.active && mv.t === 0) mv.active = true; }

  function update(dt) {
    for (const s of targets) {
      if (!s.anim) continue;
      s.anim.t += dt;
      const k = Math.min(1, s.anim.t / s.anim.dur);
      s.pivot.rotation.x = -k * k * Math.PI / 2 * 0.97; // cae hacia atrás, acelerando
      if (k >= 1) s.anim = null;
    }
    if (mv.active) {
      mv.t += dt;
      const t = mv.t, ease = k => k * k * (3 - 2 * k);
      const up = t < MOVER.rise ? ease(t / MOVER.rise) : 1;
      fold.rotation.x = -Math.PI / 2 * (1 - up);
      swing.rotation.z = MOVER.amp * Math.sin(MOVER.w * t); // sin amortiguar: no se para hasta reiniciar
      mv.up = up > 0.99;
    }
  }

  // Tarjetas nuevas, metales en pie y el móvil en reposo
  function reset() {
    for (const s of targets) {
      s.hits.length = 0;
      for (const h of s.holes) { h.parent?.remove(h); h.geometry.dispose(); }
      s.holes.length = 0;
      if (s.kind === 'steel') { s.down = false; s.anim = null; s.pivot.rotation.x = 0; }
    }
    mv.t = 0; mv.active = false; mv.up = false; swing.rotation.z = 0; fold.rotation.x = -Math.PI / 2;
  }

  return { group, shootables, targets, units, layout, mover, moverState: mv, moverSwing: swing, place, randomize, releaseMover, update, reset };
}

// Impacto en cartón (punto de mundo): agujero por las dos caras y zona. Devuelve { zone, pass } (ver scorePaperHit).
export function hitPaper(state, worldPoint, holeR) {
  const local = state.paper.worldToLocal(worldPoint.clone());
  const res = scorePaperHit(local.x, local.y, holeR);
  if (!res.zone && !pointInPoly(local.x, local.y, OUTLINE)) return res;
  if (res.zone) state.hits.push(res.zone);
  for (const side of [1, -1]) {
    const hole = new THREE.Mesh(new THREE.CircleGeometry(holeR, 10), holeMat(side > 0 ? 0x1a120a : 0x3a2a18));
    hole.position.set(local.x, local.y, 0.0008 * side);
    if (side < 0) hole.rotation.y = Math.PI;
    state.paper.add(hole);
    state.holes.push(hole);
  }
  return res;
}

// Impacto en metal: marca de plomo (también si ya ha caído) y lo abate la primera vez. Devuelve true si cae ahora.
export function hitSteel(state, worldPoint) {
  const local = state.pivot.worldToLocal(worldPoint.clone());
  if (local.z > 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.03), splatMat());
    m.position.set(local.x, local.y, state.frontZ + 0.0006);
    m.rotation.z = Math.random() * Math.PI * 2;
    state.pivot.add(m);
    state.holes.push(m);
  }
  if (state.down) return false;
  state.down = true;
  state.hits.push('S');
  state.anim = { t: 0, dur: state.id === 'plate' ? 0.25 : 0.45 };
  return true;
}

// Resultado IPSC de los blancos (Comstock): en cada tarjeta cuentan los 2 mejores impactos y cada uno que falte es
// un Miss; un metal en pie es un Miss; cada impacto en un no-shoot resta 10 (como mucho 2 por no-shoot); el móvil,
// que desaparece, no da Miss si no se le acierta. Devuelve totales y una fila por blanco.
export function scoreArray(targets) {
  const r = { A: 0, C: 0, D: 0, M: 0, NS: 0, steel: 0, points: 0, rows: [] };
  const rank = { A: 3, C: 2, D: 1 };
  for (const t of targets) {
    if (t.kind === 'noshoot') {
      const n = Math.min(2, t.hits.length);
      r.NS += n;
      r.rows.push({ name: t.name, hits: t.hits.length ? `${t.hits.length} NS` : '—', pts: n * POINTS.NS });
    } else if (t.kind === 'steel') {
      if (t.down) r.steel++; else r.M++;
      r.rows.push({ name: t.name, hits: t.down ? 'Abatido' : 'M', pts: t.down ? POINTS.S : POINTS.M });
    } else {
      const best = [...t.hits].sort((a, b) => rank[b] - rank[a]).slice(0, 2);
      const miss = t.disappearing ? 0 : 2 - best.length;
      let p = 0;
      for (const z of best) { r[z]++; p += POINTS[z]; }
      r.M += miss;
      p += miss * POINTS.M;
      r.rows.push({ name: t.name, hits: [...best, ...Array(miss).fill('M')].join(' ') || '—', pts: p });
    }
  }
  r.points = Math.max(0, r.A * POINTS.A + r.C * POINTS.C + r.D * POINTS.D + r.steel * POINTS.S + r.M * POINTS.M + r.NS * POINTS.NS);
  return r;
}
