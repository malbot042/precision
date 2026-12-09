// Blancos IPSC de la modalidad IPSC (ipsc.html): tarjetas de cartón, no-shoots, placa, popper, bidón y móvil.
//
// Todos van en un grupo (`array`) que se coloca a la distancia elegida (z = −d); en él, de izquierda a derecha:
//   t1      tarjeta IPSC
//   t2/ns2  tarjeta IPSC con un no-shoot delante que tapa más o menos su mitad derecha
//   b1/bns/b2  batería T-NS-T en vertical: tarjeta abajo, no-shoot en medio (delante) y tarjeta arriba, solapadas
//   plate   placa metálica redonda de 20 cm
//   popper  popper IPSC, amarillo: al caer suelta el móvil
//   mover   tarjeta móvil colgada como un péndulo detrás de un bidón azul que la tapa en reposo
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

// Puntuación IPSC con factor menor (el del .22): A 5, C 3, D 1; metal abatido 5; Miss y no-shoot −10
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
const whitePaint = new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.6, metalness: 0.1 });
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

// Posición de cada blanco en el grupo (m)
const X = { t1: -3.2, t2: -1.9, bat: -0.6, plate: 0.5, popper: 1.4, drum: 3.0 };
const DRUM = { r: 0.29, h: 0.88, front: 0.55 }; // el bidón va 0,55 m por delante de la línea de blancos
const MOVER = { pivotY: 1.98, cardY: 0.1, amp: 0.55, damp: 0.22, life: 14 }; // péndulo: altura del eje y del borde inferior de la tarjeta, amplitud (rad), amortiguación (1/s) y duración (s)

// Construye todos los blancos. Devuelve { group, shootables, targets, update(dt), reset(), place(d), releaseMover() }.
export function buildIpscArray(scene) {
  const group = new THREE.Group();
  const shootables = [];
  const targets = [];
  const paper = (...a) => { const s = makePaper(group, shootables, ...a); targets.push(s); return s; };

  // 1. Tarjeta IPSC
  paper('t1', 'Tarjeta 1', 'paper', X.t1, 0.95, 0);
  addStakes(group, shootables, X.t1, 1.1);
  // 2. Tarjeta con no-shoot delante, que tapa más o menos su mitad derecha
  paper('t2', 'Tarjeta 2', 'paper', X.t2, 0.95, 0);
  paper('ns2', 'No-shoot 2', 'noshoot', X.t2 + 0.21, 0.98, 0.02);
  addStakes(group, shootables, X.t2, 1.1);
  addStakes(group, shootables, X.t2 + 0.21, 1.1, -0.03);
  // 3. Batería T-NS-T en vertical
  paper('b1', 'Batería abajo', 'paper', X.bat, 0.3, 0);
  paper('bns', 'No-shoot batería', 'noshoot', X.bat, 0.75, 0.02);
  paper('b2', 'Batería arriba', 'paper', X.bat, 1.2, 0);
  addStakes(group, shootables, X.bat, 1.45);

  // 4. Placa redonda de 20 cm sobre un poste; cae hacia atrás
  const steel = (id, name, x, build) => {
    const pivot = new THREE.Group();
    const state = { id, name, kind: 'steel', pivot, hits: [], holes: [], down: false, anim: null };
    const face = build(pivot, state);
    face.castShadow = true;
    face.userData.hit = { kind: 'steel', state };
    state.face = face;
    shootables.push(face);
    pivot.position.x = x;
    group.add(pivot);
    targets.push(state);
    return state;
  };
  steel('plate', 'Placa', X.plate, (pivot, st) => {
    const post = hard(new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.05, 0.04), steelDark), shootables);
    post.position.set(X.plate, 0.525, -0.05);
    group.add(post);
    pivot.position.y = 1.05;
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 32), whitePaint);
    face.rotation.x = Math.PI / 2;
    face.position.y = 0.1;
    st.frontZ = 0.006;
    pivot.add(face);
    return face;
  });
  // 5. Popper IPSC (85 cm) sobre una base alta de 35 cm, amarillo
  steel('popper', 'Popper', X.popper, (pivot, st) => {
    const base = hard(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, 0.35), steelDark), shootables);
    base.position.set(X.popper, 0.175, -0.05);
    group.add(base);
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

  // 6. Bidón azul y, detrás, la tarjeta móvil colgada de un pórtico
  const drum = hard(new THREE.Mesh(new THREE.CylinderGeometry(DRUM.r, DRUM.r, DRUM.h, 32), drumMat), shootables);
  drum.position.set(X.drum, DRUM.h / 2, DRUM.front);
  group.add(drum);
  for (const y of [0.22, 0.66]) { // aros del bidón
    const ring = new THREE.Mesh(new THREE.TorusGeometry(DRUM.r + 0.004, 0.012, 8, 32), drumMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(X.drum, y, DRUM.front);
    group.add(ring);
  }
  const gantry = new THREE.Group(); // pórtico: dos postes y travesaño; se mueve con el péndulo (ver place)
  group.add(gantry);
  for (const s of [-1, 1]) {
    const p = hard(new THREE.Mesh(new THREE.BoxGeometry(0.05, MOVER.pivotY + 0.05, 0.05), steelDark), shootables);
    p.position.set(s * 1.05, (MOVER.pivotY + 0.05) / 2, -0.12);
    gantry.add(p);
  }
  const bar = hard(new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.05, 0.05), steelDark), shootables);
  bar.position.set(0, MOVER.pivotY + 0.025, -0.12);
  gantry.add(bar);
  const swing = new THREE.Group(); // eje del péndulo
  swing.position.y = MOVER.pivotY;
  gantry.add(swing);
  const armLen = MOVER.pivotY - (MOVER.cardY + CARD.h);
  const arm = hard(new THREE.Mesh(new THREE.BoxGeometry(0.02, armLen, 0.02), steelDark), shootables);
  arm.position.set(0, -armLen / 2, -0.02);
  swing.add(arm);
  const mover = makePaper(swing, shootables, 'mover', 'Móvil', 'paper', 0, MOVER.cardY - MOVER.pivotY, 0, { disappearing: true });
  targets.push(mover);
  const mv = { t: 0, active: false };

  scene.add(group);

  // Coloca el grupo a d metros. El móvil se desplaza un poco hacia fuera para que, visto desde el puesto, quede
  // entero detrás del bidón a cualquier distancia (el bidón está más cerca: la perspectiva lo separa).
  function place(d) {
    group.position.z = -d;
    gantry.position.x = X.drum * d / (d - DRUM.front);
    group.updateMatrixWorld(true);
  }
  // El popper, al caer, suelta el péndulo: sale de detrás del bidón, oscila y vuelve a quedar oculto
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
      const w = Math.sqrt(9.81 / (MOVER.pivotY - MOVER.cardY - CARD.h / 2));
      swing.rotation.z = MOVER.amp * Math.exp(-MOVER.damp * mv.t) * Math.sin(w * mv.t);
      if (mv.t > MOVER.life) { mv.active = false; swing.rotation.z = 0; }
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
    mv.t = 0; mv.active = false; swing.rotation.z = 0;
  }

  return { group, shootables, targets, mover, moverState: mv, place, releaseMover, update, reset };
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
