// Galería de tiro cerrada: suelo, techo, paredes, iluminación y puesto de tiro.
import * as THREE from 'three';

// Dimensiones interiores (m). El tirador está en z = 0 mirando hacia -z; la diana se coloca entre 1 y 25 m (z = -1 … -25).
export const GALLERY = { width: 17, height: 2.5, backZ: 5, frontZ: -30 };

// Textura a partir de un canvas dibujado por draw(ctx, w, h), repetible
export function canvasTex(w, h, draw, repeat) {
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

// Ruido fino sobre lo ya dibujado, para que las superficies no queden planas
export function grain(ctx, w, h, amount) {
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

// Suelo: losas grises de hormigón a matajunta, de tonos desiguales. La textura cubre 4 × 4 m (losas de 1 × 0,5 m).
function floorTex(repeatX, repeatY) {
  return canvasTex(512, 512, (ctx, w, h) => {
    const rows = 8, rh = h / rows, sw = w / 4;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * sw / 2 + (Math.random() - 0.5) * sw * 0.3;
      for (let c = -1; c < 5; c++) {
        const v = 120 + Math.random() * 22;
        ctx.fillStyle = `rgb(${v + 4},${v + 1},${v - 4})`;
        ctx.fillRect(off + c * sw, r * rh, sw, rh);
        ctx.fillStyle = 'rgba(40,38,36,0.55)'; // juntas
        ctx.fillRect(off + c * sw, r * rh, 1.5, rh);
      }
      ctx.fillStyle = 'rgba(40,38,36,0.55)';
      ctx.fillRect(0, r * rh, w, 1.5);
    }
    grain(ctx, w, h, 14);
  }, [repeatX, repeatY]);
}

// Paredes: paneles oscuros acanalados en vertical, con el baño de luz de un foco por tramo. Un tramo = 2,5 m de pared.
function wallTex(repeatX) {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4a4b4e';
    ctx.fillRect(0, 0, w, h);
    const ribs = 16, rw = w / ribs;
    for (let i = 0; i < ribs; i++) { // cada canal: un lado en sombra y un filo claro
      const g = ctx.createLinearGradient(i * rw, 0, (i + 1) * rw, 0);
      g.addColorStop(0, 'rgba(0,0,0,0.38)'); g.addColorStop(0.45, 'rgba(0,0,0,0)');
      g.addColorStop(0.8, 'rgba(255,255,255,0.07)'); g.addColorStop(1, 'rgba(0,0,0,0.3)');
      ctx.fillStyle = g;
      ctx.fillRect(i * rw, 0, rw, h);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; // junta horizontal entre paneles y zócalo
    ctx.fillRect(0, h * 0.62, w, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, h * 0.94, w, h * 0.06);
    const cone = ctx.createRadialGradient(w / 2, -h * 0.1, 0, w / 2, h * 0.1, h * 0.95); // foco desde arriba
    cone.addColorStop(0, 'rgba(255,244,225,0.26)'); cone.addColorStop(0.5, 'rgba(255,244,225,0.08)'); cone.addColorStop(1, 'rgba(255,244,225,0)');
    ctx.save();
    ctx.beginPath(); ctx.moveTo(w * 0.42, 0); ctx.lineTo(w * 0.58, 0); ctx.lineTo(w * 0.95, h); ctx.lineTo(w * 0.05, h); ctx.closePath(); ctx.clip();
    ctx.fillStyle = cone; ctx.fillRect(0, 0, w, h);
    ctx.restore();
    grain(ctx, w, h, 10);
  }, [repeatX, 1]);
}

// Techo: casi negro, con lamas transversales (bafles). La textura cubre 2 × 2 m.
function ceilTex(repeatX, repeatY) {
  return canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#26272a';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      const g = ctx.createLinearGradient(0, y, 0, y + 16);
      g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(0.5, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, w, 16);
    }
    grain(ctx, w, h, 8);
  }, [repeatX, repeatY]);
}

// Fondo: talud de arena clara parabalas (clara para que las miras negras se recorten bien), algo más oscuro arriba (queda bajo la visera), con un larguero claro en lo alto
// y un murete oscuro en la base. Una sola imagen para toda la pared.
function bermTex() {
  return canvasTex(2048, 288, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#b59868'); g.addColorStop(0.3, '#d3b784'); g.addColorStop(1, '#e0c898');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { // terrones y manchas
      const r = 1 + Math.random() * 7, light = Math.random() < 0.5;
      ctx.fillStyle = light ? `rgba(245,228,190,${Math.random() * 0.14})` : `rgba(120,90,45,${Math.random() * 0.10})`;
      ctx.beginPath(); ctx.ellipse(Math.random() * w, Math.random() * h, r * 2, r, 0, 0, Math.PI * 2); ctx.fill();
    }
    grain(ctx, w, h, 14);
    ctx.fillStyle = '#b9b9b6'; ctx.fillRect(0, 0, w, h * 0.045);          // larguero
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, h * 0.045, w, 4); // su sombra
    ctx.fillStyle = '#3a3836'; ctx.fillRect(0, h * 0.93, w, h * 0.07);    // murete
  });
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
    new THREE.MeshStandardMaterial({ map: floorTex(W / 4, L / 4), roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, midZ);
  ground.receiveShadow = true;
  ground.userData.hit = { kind: 'hard', ground: true };
  g.add(ground);
  shootables.push(ground);

  // Techo
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshStandardMaterial({ map: ceilTex(W / 2, L / 2), roughness: 0.95 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, H, midZ);
  ceil.receiveShadow = true;
  ceil.userData.hit = { kind: 'hard' };
  g.add(ceil);
  shootables.push(ceil);

  // Paredes
  const T = 0.4;
  const wallMat = map => new THREE.MeshStandardMaterial({ map, roughness: 0.92 });
  const addWall = (w, h, d, x, y, z, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    m.castShadow = true;
    m.userData.hit = { kind: 'hard' };
    g.add(m);
    shootables.push(m);
  };
  addWall(T, H, L + T * 2, minX - T / 2, H / 2, midZ, wallMat(wallTex(L / 2.5)));
  addWall(T, H, L + T * 2, maxX + T / 2, H / 2, midZ, wallMat(wallTex(L / 2.5)));
  addWall(W + T * 2, H, T, 0, H / 2, maxZ + T / 2, wallMat(wallTex(W / 2.5)));
  addWall(W + T * 2, H, T, 0, H / 2, minZ - T / 2, wallMat(bermTex())); // fondo

  // Iluminación interior: solo luz ambiente pareja (más la general de main.js). Sin plafones ni focos en el techo,
  // que sobre el techo oscuro dejaban manchas de luz.
  g.add(new THREE.AmbientLight(0xfff6e6, 0.75));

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

  // Logotipos en la pared del fondo, a los lados de la diana. Van sobre una placa clara y sin brillo propio (los ilumina
  // la galería) para que se lean sin distraer; no entran en shootables: la bala los atraviesa y da en la pared.
  // Cada uno: archivo, ancho/alto de la imagen, alto en metros y lado (-1 izquierda, 1 derecha).
  const GAP = 1.8; // del eje de la diana al borde interior de cada placa (m): el mismo hueco a los dos lados
  const loader = new THREE.TextureLoader();
  for (const [file, aspect, h, side] of [['img/logo-sports-center.png', 117 / 142, 1.3, -1], ['img/logo-cife.png', 287 / 128, 1.05, 1]]) {
    const tex = loader.load(file);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const w = h * aspect;
    // placa clara detrás, para que el logotipo contraste con la tierra del fondo
    const M = 0.12; // margen de la placa alrededor del logotipo (m)
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(w + M * 2, h + M * 2), new THREE.MeshStandardMaterial({ color: 0xe9e5dc, roughness: 0.95 }));
    plate.position.set(side * (GAP + M + w / 2), 1.55, minZ + 0.01);
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.95 }));
    logo.position.copy(plate.position).z += 0.005;
    g.add(plate, logo);
  }
  // CIAR a los dos lados, por fuera de los anteriores, a la misma distancia del eje
  {
    const tex = loader.load('img/logo-ciar.png');
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const h = 1.15, w = h * 206 / 272, M = 0.12, INNER = 5.2; // INNER: del eje al borde interior de la placa (m)
    for (const side of [-1, 1]) {
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(w + M * 2, h + M * 2), new THREE.MeshStandardMaterial({ color: 0xe9e5dc, roughness: 0.95 }));
      plate.position.set(side * (INNER + M + w / 2), 1.55, minZ + 0.01);
      const logo = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.95 }));
      logo.position.copy(plate.position).z += 0.005;
      g.add(plate, logo);
    }
  }

  scene.add(g);
  return { group: g, shootables };
}
