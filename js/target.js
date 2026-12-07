// Diana de precisión olímpica 25 m (ISSF): tarjeta de 55 x 55 cm con anillos 1-10 (el 1 mide 50 cm y deja 2,5 cm de margen).
import * as THREE from 'three';

// step: ancho de cada anillo (m). blackTo: el negro llega hasta el anillo 7.
export const CARD = { w: 0.55, h: 0.55, rings: 10, step: 0.025, blackTo: 7, card: '#f2eee6' };

function ringToRadius(ring) { return (11 - ring) * CARD.step; } // anillo 10 => 1 paso, anillo 1 => 10 pasos
export const BLACK_RADIUS = ringToRadius(CARD.blackTo); // radio del círculo negro (m)

// Puntuación de un impacto en coordenadas locales de la tarjeta (origen: borde inferior central).
// Devuelve null (fuera de la tarjeta), 0 (en la cartulina, fuera de los anillos) o el anillo 1-10.
// El agujero puntúa el anillo superior si toca su línea.
export function ringAt(x, y, holeR = 0.0045) {
  if (Math.abs(x) > CARD.w / 2 || y < 0 || y > CARD.h) return null;
  const dist = Math.hypot(x, y - CARD.h / 2);
  for (let ring = 10; ring >= 1; ring--) {
    if (dist - holeR <= ringToRadius(ring)) return ring;
  }
  return 0;
}

// Rectángulo de la tarjeta con origen en el centro del borde inferior y UV de 0 a 1
function cardGeometry() {
  const p = CARD;
  const shape = new THREE.Shape();
  shape.moveTo(-p.w / 2, 0);
  shape.lineTo(p.w / 2, 0);
  shape.lineTo(p.w / 2, p.h);
  shape.lineTo(-p.w / 2, p.h);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + p.w / 2) / p.w, pos.getY(i) / p.h);
  return geo;
}

// Logotipos de las esquinas de la tarjeta, cruzados: cada uno ocupa dos esquinas opuestas, así en ningún lado
// (izquierdo, derecho, alto o bajo) se repite el mismo. [archivo, tamaño relativo al hueco, esquinas como (sx, sy): -1 izquierda/abajo, 1 derecha/arriba]
const CORNER = 0.085; // lado del hueco de cada esquina (m): lo que cabe fuera del anillo 1.
// El de CIFE, apaisado, va a 1,5 veces: pegado a la esquina sigue sin tocar el anillo 1 (queda a 5 mm)
const LOGOS = [
  ['img/logo-sports-center.png', 1, [[-1, 1], [1, -1]]],
  ['img/logo-cife.png', 1.5, [[1, 1], [-1, -1]]],
].map(([src, scale, corners]) => { const img = new Image(); img.src = src; return { img, scale, corners }; });

// Dibuja los logotipos en el canvas de la tarjeta (cuando cada imagen termina de cargar) y refresca la textura
function drawLogos(ctx, cw, ch, tex) {
  const pad = 0.006 / CARD.w * cw;
  for (const { img, scale, corners } of LOGOS) {
    const box = CORNER * scale / CARD.w * cw;
    const draw = () => {
      const k = Math.min(box / img.naturalWidth, box / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.imageSmoothingQuality = 'high';
      for (const [sx, sy] of corners) {
        const x = sx < 0 ? pad : cw - pad - w; // pegado a su esquina
        const y = sy > 0 ? pad : ch - pad - h;
        ctx.drawImage(img, x, y, w, h);
      }
      ctx.restore();
      tex.needsUpdate = true;
    };
    if (img.complete && img.naturalWidth) draw(); else img.addEventListener('load', draw, { once: true });
  }
}

// Textura de la diana dibujada en un canvas: cartulina, círculo negro, anillos, números y logotipos en las esquinas
function cardTexture() {
  const p = CARD;
  const cw = 1024, px = cw / 512, ch = Math.round(cw * (p.h / p.w));
  const c = document.createElement('canvas');
  c.width = cw; c.height = ch;
  const ctx = c.getContext('2d');
  const tx = x => (x + p.w / 2) / p.w * cw;
  const ty = y => (1 - y / p.h) * ch;
  ctx.fillStyle = p.card;
  ctx.fillRect(0, 0, cw, ch);
  for (let i = 0; i < 3000; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.03})`;
    ctx.fillRect(Math.random() * cw, Math.random() * ch, 2 * px, 2 * px);
  }
  const cx = tx(0), cy = ty(p.h / 2);
  const rpx = ring => (ringToRadius(ring) / p.w) * cw;
  // zona negra
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(cx, cy, rpx(p.blackTo), 0, Math.PI * 2); ctx.fill();
  // anillos
  for (let ring = 1; ring <= p.rings; ring++) {
    ctx.beginPath(); ctx.arc(cx, cy, rpx(ring), 0, Math.PI * 2);
    ctx.strokeStyle = ring > p.blackTo ? '#f2eee6' : '#222'; // claras dentro del negro (8-10), oscuras sobre el blanco
    ctx.lineWidth = (ring === 10 ? 1.5 : 2) * px;
    ctx.stroke();
  }
  // números
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let ring = 1; ring <= 8; ring++) {
    const rMid = (rpx(ring) + rpx(Math.min(10, ring + 1))) / 2;
    ctx.fillStyle = ring <= 6 ? '#222' : '#f2eee6';
    ctx.font = `bold ${Math.max(10, Math.round(cw * 0.03))}px sans-serif`;
    for (const ang of [-Math.PI / 2, Math.PI / 2, 0, Math.PI]) {
      ctx.fillText(String(ring), cx + Math.cos(ang) * rMid, cy + Math.sin(ang) * rMid);
    }
  }
  ctx.fillStyle = '#f2eee6';
  ctx.font = `bold ${Math.max(9, Math.round(cw * 0.024))}px sans-serif`;
  const r9 = (rpx(9) + rpx(10)) / 2;
  for (const ang of [-Math.PI / 2, Math.PI / 2, 0, Math.PI]) ctx.fillText('9', cx + Math.cos(ang) * r9, cy + Math.sin(ang) * r9);
  ctx.font = `bold ${Math.max(8, Math.round(cw * 0.02))}px sans-serif`;
  ctx.fillText('10', cx, cy);
  ctx.strokeStyle = '#999'; ctx.lineWidth = 2 * px;
  ctx.strokeRect(px, px, cw - 2 * px, ch - 2 * px);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  drawLogos(ctx, cw, ch, t);
  return t;
}

const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.9 });
const holeMats = {};
// Material de los agujeros, compartido por color
function holeMat(color) {
  if (!holeMats[color]) holeMats[color] = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
  return holeMats[color];
}

// Crea la diana sobre su soporte de estacas. obj: { x, z, height } (height = borde inferior de la tarjeta).
// Devuelve { group, state }; state guarda la tarjeta, sus mallas (para el trazado del disparo) y los agujeros.
export function createTarget(obj) {
  const p = CARD;
  const group = new THREE.Group();
  const state = { obj, meshes: [], holes: [] };
  const h = obj.height ?? 0.9;

  // estacas y base, enteras por detrás de la tarjeta (la tarjeta está en z = 0 y el tirador en +z)
  const postH = h + p.h / 2 + 0.05;
  const postX = Math.min(p.w / 2 - 0.015, p.w * 0.4);
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.025, postH, 0.025), woodMat);
  p1.position.set(-postX, postH / 2, -0.015); p1.castShadow = true;
  const p2 = p1.clone(); p2.position.x = postX;
  const base = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.3, p.w + 0.08), 0.05, 0.25), woodMat);
  base.position.set(0, 0.025, -0.13); base.castShadow = true;
  group.add(p1, p2, base);
  for (const m of [p1, p2, base]) { m.userData.hit = { kind: 'hard' }; state.meshes.push(m); }

  const paper = new THREE.Mesh(cardGeometry(), new THREE.MeshStandardMaterial({ map: cardTexture(), side: THREE.DoubleSide, roughness: 0.95 }));
  paper.position.y = h;
  paper.castShadow = true;
  paper.receiveShadow = true;
  paper.userData.hit = { kind: 'paper', state };
  group.add(paper);
  state.paper = paper;
  state.meshes.push(paper);

  group.position.set(obj.x, 0, obj.z);
  return { group, state };
}

// Registra un impacto en la tarjeta (punto en coordenadas de mundo). Devuelve null | 0 | anillo 1-10.
// Dibuja el agujero por las dos caras de la tarjeta.
export function hitTarget(state, worldPoint, holeR = 0.0045) {
  const local = state.paper.worldToLocal(worldPoint.clone());
  const ring = ringAt(local.x, local.y, holeR);
  if (ring == null) return null;
  const onBlack = ring >= CARD.blackTo;
  for (const side of [1, -1]) {
    // en el negro el agujero se ve claro por delante; marrón por detrás
    const color = (side > 0 && onBlack) ? 0xf5f2ea : (side > 0 ? 0x1a120a : 0x3a2a18);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(holeR, 12), holeMat(color));
    hole.position.set(local.x, local.y, 0.0008 * side);
    if (side < 0) hole.rotation.y = Math.PI;
    state.paper.add(hole);
    state.holes.push(hole);
  }
  return ring;
}

// Tarjeta nueva: quita todos los agujeros
export function resetTarget(state) {
  for (const h of state.holes) { h.parent?.remove(h); h.geometry.dispose(); }
  state.holes.length = 0;
}
