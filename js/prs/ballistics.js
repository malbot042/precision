// Balística exterior del .22 LR para la modalidad PRS (sin dependencias: se puede probar con Node).
//
// Modelo punto-masa con la ley de arrastre G1:
//   a = ρ · v² · Cd_G1(Mach) · π / (8 · BC),  con BC en kg/m² (1 lb/in² = 703,07 kg/m²)
// Se integra una vez al cargar, con paso de 0,5 ms, y se guarda una tabla cada metro hasta MAX_RANGE:
//   drop[m]  caída respecto a la línea de mira, en mil (positivo = el impacto queda por debajo)
//   drift[m] deriva por cada 1 m/s de viento cruzado, en mil (fórmula de Didion: v · (t − x / v₀))
//   tof[m]   tiempo de vuelo, en segundos
// El cañón se inclina lo justo para que la bala cruce la línea de mira a la distancia de cero.

// Munición: 40 gr de velocidad estándar. BC G1 ≈ 0,13 (valor típico de fabricante para esta bala).
export const AMMO = { name: '.22 LR 40 gr SV', v0: 330, bc: 0.13 };
export const ZERO = 50;          // distancia de cero (m)
export const SIGHT_H = 0.04;     // altura del eje del visor sobre el del cañón (m)
export const MAX_RANGE = 300;    // alcance de la tabla (m)

const RHO = 1.225, G = 9.81, SOUND = 343;
// Coeficiente de arrastre G1 por número de Mach (tabla estándar, tramo subsónico y transónico)
const G1 = [
  [0.0, 0.2629], [0.2, 0.2344], [0.3, 0.2214], [0.4, 0.2104], [0.5, 0.2032], [0.6, 0.2034], [0.7, 0.2165],
  [0.75, 0.2313], [0.8, 0.2546], [0.85, 0.2901], [0.9, 0.3415], [0.95, 0.4084], [1.0, 0.4805], [1.05, 0.5427],
  [1.1, 0.5883], [1.2, 0.6440], [1.3, 0.6582], [1.5, 0.6440],
];
function cdG1(mach) {
  for (let i = 1; i < G1.length; i++) {
    if (mach <= G1[i][0]) {
      const [m0, c0] = G1[i - 1], [m1, c1] = G1[i];
      return c0 + (c1 - c0) * (mach - m0) / (m1 - m0);
    }
  }
  return G1[G1.length - 1][1];
}

// Trayectoria con el cañón inclinado `angle` (rad) sobre la línea de mira. Devuelve, por cada metro
// recorrido, la altura de la bala respecto a la línea de mira (m) y el tiempo de vuelo (s).
function trajectory(angle, { v0, bc } = AMMO) {
  const bcSI = bc * 703.07, dt = 0.0005;
  let x = 0, y = -SIGHT_H, vx = v0 * Math.cos(angle), vy = v0 * Math.sin(angle), t = 0;
  const height = [y], time = [0];
  while (x < MAX_RANGE + 1 && t < 5) {
    const v = Math.hypot(vx, vy);
    const k = RHO * v * cdG1(v / SOUND) * Math.PI / (8 * bcSI); // a = k·v, en la dirección opuesta a la velocidad
    vx -= k * vx * dt;
    vy -= (k * vy + G) * dt;
    const nx = x + vx * dt, ny = y + vy * dt;
    // guarda el valor interpolado en cada metro entero que se cruza
    for (let m = Math.floor(x) + 1; m <= nx && m <= MAX_RANGE; m++) {
      const f = (m - x) / (nx - x);
      height[m] = y + (ny - y) * f;
      time[m] = t + dt * f;
    }
    x = nx; y = ny; t += dt;
  }
  return { height, time };
}

// Ángulo de cero: el que hace que la bala cruce la línea de mira a ZERO metros (bisección)
function zeroAngle() {
  let lo = 0, hi = 0.05;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (trajectory(mid).height[ZERO] > 0) hi = mid; else lo = mid;
  }
  return (lo + hi) / 2;
}

function buildTable() {
  const angle = zeroAngle();
  const { height, time } = trajectory(angle);
  const drop = [0], drift = [0], tof = [0];
  for (let m = 1; m <= MAX_RANGE; m++) {
    drop[m] = -height[m] / m * 1000;                  // mil por debajo de la línea de mira
    drift[m] = 1 * (time[m] - m / AMMO.v0) / m * 1000; // mil por 1 m/s de viento cruzado
    tof[m] = time[m];
  }
  return { drop, drift, tof, angle };
}

export const TABLE = buildTable();

// Valores a una distancia cualquiera (m), interpolando entre metros
function at(arr, d) {
  const m = Math.max(1, Math.min(MAX_RANGE - 1.001, d));
  const i = Math.floor(m), f = m - i;
  return arr[i] + (arr[i + 1] - arr[i]) * f;
}
export const dropMil = d => at(TABLE.drop, d);
export const driftMil = (d, crossWind) => at(TABLE.drift, d) * crossWind;
export const timeOfFlight = d => at(TABLE.tof, d);
// La caída se descompone en lo que gira con el arma al inclinarla y lo que no:
//   caída = gravedad − cañón,  con  cañón = ángulo de cero − altura del visor / d   (mil)
// boreMil va en el «arriba» del visor (se inclina con la carabina); gravityMil, siempre hacia el suelo.
export const boreMil = d => (TABLE.angle - SIGHT_H / Math.max(1, d)) * 1000;
export const gravityMil = d => dropMil(d) + boreMil(d);
export const velocityAt = d => { const x = Math.max(1.5, Math.min(MAX_RANGE - 2, d)); return 1 / (at(TABLE.tof, x + 0.5) - at(TABLE.tof, x - 0.5)); };
