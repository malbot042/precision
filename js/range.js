// Galería de tiro cerrada: suelo, techo, paredes, iluminación y puesto de tiro.
import * as THREE from 'three';

// Dimensiones interiores (m). El tirador está en z = 0 mirando hacia -z; la diana se coloca entre 1 y 25 m (z = -1 … -25).
export const GALLERY = { width: 17, height: 2.5, backZ: 5, frontZ: -30, floorColor: '#b5aa96', wallColor: '#d8d2c8', backColor: '#cfc8bc' };

// Textura a partir de un canvas dibujado por draw(ctx, w, h), repetible
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  return t;
}

// Color liso con un poco de ruido
function uniformTex(hex, repeatX = 6, repeatY = 6) {
  const v = parseInt(hex.replace('#', ''), 16);
  const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 16;
      const c = (Math.random() - 0.5) * 4;
      d[i] = Math.max(0, Math.min(255, d[i] + n + c));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n - c));
    }
    ctx.putImageData(img, 0, 0);
  }, [repeatX, repeatY]);
}

// Construye la galería y la añade a la escena. Devuelve { group, shootables }: shootables son las mallas
// contra las que se traza el disparo (userData.hit.kind = 'hard' levanta polvo).
export function buildRange(scene, gal = GALLERY) {
  const g = new THREE.Group();
  const shootables = [];
  const W = gal.width, H = gal.height;
  const maxZ = gal.backZ, minZ = gal.frontZ;
  const L = maxZ - minZ;
  const minX = -W / 2, maxX = W / 2;
  const midZ = (minZ + maxZ) / 2;

  // Suelo
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, L),
    new THREE.MeshStandardMaterial({ map: uniformTex(gal.floorColor, Math.max(1, W / 4), Math.max(1, L / 4)), roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, midZ);
  ground.receiveShadow = true;
  ground.userData.hit = { kind: 'hard', ground: true };
  g.add(ground);
  shootables.push(ground);

  // Techo
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshStandardMaterial({ color: 0xded8ce, roughness: 0.95 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, H, midZ);
  ceil.receiveShadow = true;
  ceil.userData.hit = { kind: 'hard' };
  g.add(ceil);
  shootables.push(ceil);

  // Paredes
  const T = 0.4;
  const wallMat = color => new THREE.MeshStandardMaterial({ map: uniformTex(color, 6, 3), roughness: 0.92 });
  const addWall = (w, h, d, x, y, z, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    m.castShadow = true;
    m.userData.hit = { kind: 'hard' };
    g.add(m);
    shootables.push(m);
  };
  addWall(T, H, L + T * 2, minX - T / 2, H / 2, midZ, wallMat(gal.wallColor));
  addWall(T, H, L + T * 2, maxX + T / 2, H / 2, midZ, wallMat(gal.wallColor));
  addWall(W + T * 2, H, T, 0, H / 2, maxZ + T / 2, wallMat(gal.wallColor));
  addWall(W + T * 2, H, T, 0, H / 2, minZ - T / 2, wallMat(gal.backColor)); // fondo

  // Iluminación interior: un plafón cada 10 m
  g.add(new THREE.AmbientLight(0xffffff, 0.18));
  for (let z = Math.floor(maxZ / 10) * 10; z >= Math.ceil(minZ / 10) * 10; z -= 10) {
    const lamp = new THREE.PointLight(0xfff6e6, 18, 35, 2);
    lamp.position.set(0, H - 0.3, z);
    g.add(lamp);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshBasicMaterial({ color: 0xfff8ea }));
    panel.rotation.x = Math.PI / 2;
    panel.position.set(0, H - 0.02, z);
    g.add(panel);
  }

  // Mesa de preparación detrás del tirador
  const frame = new THREE.MeshStandardMaterial({ color: 0x6d5434, roughness: 0.9 });
  const tz = maxZ - 1.5;
  const table = new THREE.Mesh(new THREE.BoxGeometry(2, 0.05, 0.8), frame);
  table.position.set(-4, 0.9, tz);
  g.add(table);
  for (const [x, z] of [[-4.9, tz - 0.3], [-3.1, tz - 0.3], [-4.9, tz + 0.3], [-3.1, tz + 0.3]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), frame);
    leg.position.set(x, 0.45, z);
    g.add(leg);
  }

  // Puesto de tiro: cuadro amarillo de 1 m con una flecha hacia la diana
  const yellow = new THREE.MeshBasicMaterial({ color: 0xf2d230, transparent: true, opacity: 0.9 });
  for (const [w, d, x, z] of [[1, 0.06, 0, -0.5], [1, 0.06, 0, 0.5], [0.06, 1, -0.5, 0], [0.06, 1, 0.5, 0]]) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d), yellow);
    s.rotation.x = -Math.PI / 2;
    s.position.set(x, 0.012, z);
    g.add(s);
  }
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.35); shape.lineTo(0.18, 0.05); shape.lineTo(0.06, 0.05); shape.lineTo(0.06, -0.3);
  shape.lineTo(-0.06, -0.3); shape.lineTo(-0.06, 0.05); shape.lineTo(-0.18, 0.05); shape.closePath();
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(shape), yellow);
  arrow.rotation.x = -Math.PI / 2;
  arrow.position.y = 0.013;
  g.add(arrow);

  scene.add(g);
  return { group: g, shootables };
}
