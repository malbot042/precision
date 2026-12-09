// Campo de tiro exterior de la modalidad PRS: cielo, hierba, calles segadas, talud de tierra al fondo,
// esterilla del puesto, carteles de distancia y banderas de viento.
// El tirador está tendido en el origen mirando hacia −z; los blancos van de 25 a 200 m.
import * as THREE from 'three';
import { canvasTex, grain } from '../range.js';

export const FIELD = { width: 160, length: 300, bermZ: -235 };

// Hierba: verde irregular con briznas. La textura cubre 8 × 8 m.
function grassTex(repeatX, repeatY, mown) {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = mown ? '#7d9a4c' : '#6b8a3e';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const v = Math.random();
      ctx.strokeStyle = v < 0.5 ? `rgba(40,70,20,${0.25 + Math.random() * 0.3})` : `rgba(170,190,100,${0.15 + Math.random() * 0.25})`;
      ctx.lineWidth = 1;
      const x = Math.random() * w, y = Math.random() * h;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (Math.random() - 0.5) * 3, y - 2 - Math.random() * 5); ctx.stroke();
    }
    grain(ctx, w, h, 12);
  }, [repeatX, repeatY]);
}

// Tierra del talud
function dirtTex(repeatX, repeatY) {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#9b7a4e';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = Math.random() < 0.5 ? `rgba(70,50,28,${Math.random() * 0.25})` : `rgba(200,170,120,${Math.random() * 0.2})`;
      ctx.beginPath(); ctx.ellipse(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 1 + Math.random() * 3, 0, 0, Math.PI * 2); ctx.fill();
    }
    grain(ctx, w, h, 16);
  }, [repeatX, repeatY]);
}

// Cúpula de cielo con degradado vertical (colores por vértice) y una calima suave en el horizonte
function sky() {
  const geo = new THREE.SphereGeometry(900, 32, 16);
  const pos = geo.attributes.position, colors = [];
  const top = new THREE.Color(0x6f9fd8), mid = new THREE.Color(0xb9d3ec), low = new THREE.Color(0xe6eef2);
  for (let i = 0; i < pos.count; i++) {
    const k = pos.getY(i) / 900; // -1 … 1
    const c = k > 0.25 ? mid.clone().lerp(top, Math.min(1, (k - 0.25) / 0.6)) : low.clone().lerp(mid, Math.max(0, k / 0.25));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
}

// Cartel con el número de metros, a ras de suelo junto a cada blanco
function distanceSign(d) {
  const tex = canvasTex(128, 64, (ctx, w, h) => {
    ctx.fillStyle = '#f4f1e8'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#222'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#1b1b1b'; ctx.font = 'bold 44px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(d), w / 2, h / 2 + 2);
  });
  const s = 0.12 + d * 0.0028; // más grande cuanto más lejos, para poder leerlo por el visor
  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.PlaneGeometry(s * 2, s), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  board.position.y = s * 0.5 + 0.08;
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.03), new THREE.MeshStandardMaterial({ color: 0x5a4630 }));
  leg.position.y = 0.05;
  g.add(board, leg);
  return g;
}

// Bandera de viento: mástil y paño que se tiende hacia donde sopla, más cuanto más fuerte.
// Devuelve { group, update(t, windX, windZ) } con el viento en m/s en los ejes del mundo.
function windFlag(color) {
  const g = new THREE.Group();
  const H = 3;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, H, 8), new THREE.MeshStandardMaterial({ color: 0xdedede, metalness: 0.5, roughness: 0.4 }));
  pole.position.y = H / 2;
  g.add(pole);
  const L = 1.1, Hf = 0.55, SEG = 10;
  const geo = new THREE.PlaneGeometry(L, Hf, SEG, 1);
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.8 }));
  const holder = new THREE.Group(); // gira hacia donde sopla el viento
  holder.position.y = H - 0.05;
  holder.add(cloth);
  g.add(holder);
  const base = Float32Array.from(geo.attributes.position.array);
  const update = (t, wx, wz) => {
    const speed = Math.hypot(wx, wz);
    holder.rotation.y = Math.atan2(-wz, wx);                 // el paño apunta a sotavento
    const lift = Math.min(1, speed / 6);                      // 0 = colgando, 1 = tendido del todo
    const droop = (1 - lift) * Math.PI / 2 * 0.92;
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x0 = base[i * 3] + L / 2, y0 = base[i * 3 + 1];  // x0: 0 en el mástil … L en la punta
      const wave = Math.sin(t * (4 + speed) - x0 * 6) * 0.06 * (0.3 + lift) * (x0 / L);
      // cae girando sobre el mástil: con poco viento el paño cuelga
      const ang = -droop * (0.6 + 0.4 * x0 / L);
      p.setXYZ(i, x0 * Math.cos(ang) - (y0 - Hf / 2) * Math.sin(ang) * 0.1, x0 * Math.sin(ang) + y0 - Hf / 2, wave);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  };
  return { group: g, update };
}

// Construye el campo y lo añade a la escena. Devuelve { group, shootables, distanceSign, setPosition, update }
export function buildField(scene) {
  const g = new THREE.Group();
  const shootables = [];
  const { width: W, length: L, bermZ } = FIELD;
  g.add(sky());

  // Suelo: hierba y una calle segada, más clara, hacia los blancos
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshStandardMaterial({ map: grassTex(W / 8, L / 8), roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -L / 2 + 20);
  ground.receiveShadow = true;
  ground.userData.hit = { kind: 'ground' };
  g.add(ground); shootables.push(ground);
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(36, 230), new THREE.MeshStandardMaterial({ map: grassTex(36 / 8, 230 / 8, true), roughness: 1 }));
  lane.rotation.x = -Math.PI / 2;
  lane.position.set(4, 0.005, -115);
  lane.receiveShadow = true;
  lane.userData.hit = { kind: 'ground' };
  g.add(lane); shootables.push(lane);

  // Talud de tierra al fondo y otros dos, más bajos, a los lados
  const dirt = new THREE.MeshStandardMaterial({ map: dirtTex(20, 2), roughness: 1 });
  const berm = (w, h, d, x, z, ry = 0) => {
    const shape = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(d / 6, h), new THREE.Vector2(-d / 6, h)]);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
    geo.translate(0, 0, -w / 2);
    geo.rotateY(Math.PI / 2);
    const m = new THREE.Mesh(geo, dirt);
    m.position.set(x, 0, z);
    m.rotation.y = ry;
    m.receiveShadow = true;
    m.userData.hit = { kind: 'ground' };
    g.add(m); shootables.push(m);
  };
  berm(120, 9, 16, 0, bermZ);
  berm(200, 3, 8, -46, -110, Math.PI / 2);
  berm(200, 3, 8, 54, -110, Math.PI / 2);

  // Logotipos del club, de CIFE y de CIAR, alternados y con hueco entre ellos, como lonas tendidas sobre la pendiente de los
  // taludes: a lo largo de toda la franja alta del talud del fondo (por encima de los blancos, para no taparlos: el acero
  // claro no se vería sobre una placa clara) y a lo largo de los dos laterales, cruzados (frente a cada uno, otro distinto).
  // Placa clara y logotipo van en una sola textura (dos planos tan juntos a 230 m pelearían por la profundidad).
  // Las placas cuentan como tierra: un disparo que las toque levanta polvo ahí.
  const LOGOS = [['img/logo-sports-center.png', 117 / 142], ['img/logo-cife.png', 287 / 128], ['img/logo-ciar.png', 206 / 272]];
  const MARGIN = 0.12; // margen de la placa alrededor del logotipo, en fracción de su alto
  const logoMats = LOGOS.map(([file, aspect]) => {
    const c = document.createElement('canvas');
    const pw = aspect + MARGIN * 2, ph = 1 + MARGIN * 2, k = 1024 / Math.max(pw, ph);
    c.width = Math.round(pw * k); c.height = Math.round(ph * k);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e9e5dc'; ctx.fillRect(0, 0, c.width, c.height);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const img = new Image();
    img.onload = () => { ctx.drawImage(img, MARGIN * k, MARGIN * k, aspect * k, k); tex.needsUpdate = true; };
    img.src = file;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
  });
  const plateSize = (i, h) => [h * (LOGOS[i][1] + MARGIN * 2), h * (1 + MARGIN * 2)];
  // Pone una fila de placas alternadas en la cara de un talud. foot: punto del pie de la cara en el centro de la fila;
  // yaw: giro de la cara (0 = mira hacia +z); rise/run: pendiente; h: alto del logotipo; s: centro de la placa medido
  // sobre la pendiente; span: largo de la fila; gap: hueco entre placas; first: logotipo con que empieza; flip: la fila
  // corre en sentido contrario (para empezar las dos filas laterales por el lado del tirador).
  const logoRow = ({ foot, yaw, rise, run, h, s, span, gap, first, off, flip = false }) => {
    const slope = Math.hypot(rise, run), tilt = Math.atan2(run, rise);
    const row = [];
    let len = -gap;
    for (let i = first; ; i = (i + 1) % LOGOS.length) {
      const [pw] = plateSize(i, h);
      if (len + gap + pw > span) break;
      row.push([i, len + gap + pw / 2]); len += gap + pw;
    }
    const grp = new THREE.Group();
    grp.position.copy(foot); grp.rotation.y = yaw;
    for (const [i, u] of row) {
      const [pw, ph] = plateSize(i, h);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), logoMats[i]);
      // separada de la tierra a lo largo de la normal de la cara (hacia arriba y hacia el campo)
      plate.position.set((flip ? -1 : 1) * (u - len / 2), s * rise / slope + off * run / slope, -s * run / slope + off * rise / slope);
      plate.rotation.x = -tilt;
      plate.userData.hit = { kind: 'ground' };
      grp.add(plate); shootables.push(plate);
    }
    g.add(grp);
    grp.updateMatrixWorld(true);
  };
  // fondo: franja alta, de punta a punta, empezando por el club a la izquierda
  logoRow({ foot: new THREE.Vector3(0, 0, bermZ + 8), yaw: 0, rise: 9, run: 16 / 2 - 16 / 6, h: 3, s: 8.2, span: 116, gap: 5, first: 0, off: 0.3 });
  // laterales, de z = −20 a −206, las dos filas contadas desde el lado del tirador; empiezan por logotipos distintos
  // para quedar cruzadas
  const sideRun = 8 / 2 - 8 / 6;
  logoRow({ foot: new THREE.Vector3(-42, 0, -113), yaw: Math.PI / 2, rise: 3, run: sideRun, h: 1.8, s: 2, span: 186, gap: 8, first: 0, off: 0.2 });
  logoRow({ foot: new THREE.Vector3(50, 0, -113), yaw: -Math.PI / 2, rise: 3, run: sideRun, h: 1.8, s: 2, span: 186, gap: 8, first: 1, off: 0.2, flip: true });

  // Arboleda lejana (conos oscuros) detrás del talud, para dar escala
  const tree = new THREE.MeshStandardMaterial({ color: 0x3d5a2e, roughness: 1 });
  for (let i = 0; i < 70; i++) {
    const h = 8 + Math.random() * 10;
    const m = new THREE.Mesh(new THREE.ConeGeometry(2 + Math.random() * 2, h, 7), tree);
    m.position.set(-140 + i * 4 + Math.random() * 3, h / 2, bermZ - 14 - Math.random() * 30);
    g.add(m);
  }

  // Puesto: esterilla de tiro
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.2), new THREE.MeshStandardMaterial({ color: 0x3b4a34, roughness: 0.95 }));
  mat.rotation.x = -Math.PI / 2;
  mat.position.set(0, 0.01, 0.6);
  g.add(mat);
  // Mesa de tiro (posición en mesa): tablero a 0,8 m, de z = +0,3 a −1,0, sobre cuatro patas
  const bench = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.8 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 1.3), wood);
  top.position.set(0, 0.775, -0.35);
  top.castShadow = top.receiveShadow = true;
  bench.add(top);
  for (const x of [-0.38, 0.38]) for (const z of [0.22, -0.92]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.75, 0.06), wood);
    leg.position.set(x, 0.375, z);
    leg.castShadow = true;
    bench.add(leg);
  }
  bench.visible = false;
  g.add(bench);

  // Banderas de viento a los lados, alternadas (distancia, ángulo en rad, color). Fuera de la franja de los blancos
  // (fijos o de etapa: ±0,16 rad con soportes y carteles) para que el mástil no tape ninguna placa; el paño va
  // a casi 3 m, por encima de la línea de mira. Con ±0,2 rad de puntería se alcanzan a ver por el visor.
  const flags = [[40, -0.185, 0xe8542f], [110, 0.185, 0xf2c230], [175, -0.185, 0xe8542f]].map(([d, a, c]) => {
    const f = windFlag(c);
    f.group.position.set(Math.tan(a) * d, 0, -d);
    g.add(f.group);
    return f;
  });

  scene.add(g);
  return {
    group: g, shootables, distanceSign,
    // puesto según la posición de tiro: esterilla tendido, mesa sentado; de pie, nada (el trípode va con la carabina)
    setPosition: key => { mat.visible = key === 'prone'; bench.visible = key === 'bench'; },
    update: (t, wx, wz) => flags.forEach((f, i) => f.update(t + i * 1.7, wx, wz)),
  };
}

export { distanceSign };
