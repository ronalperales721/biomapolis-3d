/**
 * Utilidades matemáticas deterministas de ruido 2D y funciones de elevación de terreno
 * para cada uno de los 4 biomas. Garantizan que árboles, edificios y rocas se apoyen
 * con exactitud sobre el relieve generado en BufferGeometry.
 */

export function createSeededRandom(seed = 12345) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hash2D(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/** Ruido suave 2D interpolado (Value Noise) en rango [0, 1] */
export function valueNoise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

/** Ruido fractal (FBM) de 3 octavas en rango [0, 1] */
export function fbm2D(x, z) {
  let value = 0;
  let amp = 0.55;
  let freq = 1.0;
  for (let i = 0; i < 3; i++) {
    value += amp * valueNoise2D(x * freq, z * freq);
    freq *= 2.05;
    amp *= 0.48;
  }
  return value / 0.96;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Factor que suaviza el relieve cerca del centro (r=11.5), el borde (r=49) y los muros (x=0, z=0) */
function biomeEdgeFactor(x, z) {
  const r = Math.hypot(x, z);
  const inner = smoothstep(11.4, 15.5, r);
  const outer = 1 - smoothstep(45.5, 49.6, r);
  const wallX = smoothstep(1.9, 5.2, Math.abs(x));
  const wallZ = smoothstep(1.9, 5.2, Math.abs(z));
  return inner * outer * wallX * wallZ;
}

/** 1. Elevación de Tundra Helada (-X, -Z): colinas suaves y depresión para el lago congelado */
export function getTundraHeight(x, z) {
  const edge = biomeEdgeFactor(x, z);
  const hills = (fbm2D(x * 0.06 + 10, z * 0.06 + 10) - 0.45) * 2.2;
  // Depresión elíptica para el lago congelado centrado en (-25, -19)
  const dx = (x + 25) / 10.5;
  const dz = (z + 19) / 7.2;
  const lakeDist = Math.hypot(dx, dz);
  const lakeCarve = (1 - smoothstep(0.62, 1.12, lakeDist)) * 0.72;
  // Suave elevación hacia el borde norte donde se ubican los témpanos
  const northRise = smoothstep(32, 46, Math.hypot(x, z)) * 1.1;
  return Math.max(-0.48, (hills + northRise) * edge - lakeCarve * smoothstep(11.5, 14, Math.hypot(x, z)));
}

/** 2. Elevación de Desierto Cálido (+X, -Z): dunas sinusoidales y hondonada del oasis */
export function getDesertHeight(x, z) {
  const edge = biomeEdgeFactor(x, z);
  const dunes =
    Math.sin(x * 0.16 + z * 0.09) * 0.85 +
    Math.cos(z * 0.18 - x * 0.07) * 0.55 +
    (fbm2D(x * 0.07 + 20, z * 0.07 + 20) - 0.5) * 1.5;

  // Planicie suave alrededor de la ciudadela (+13, -28) y la pirámide (+26, -24)
  const dCitadel = Math.hypot(x - 13, z + 28);
  const dPyramid = Math.hypot(x - 26, z + 24);
  const flatBuildings = smoothstep(4.5, 9.5, dCitadel) * smoothstep(4.8, 9.5, dPyramid);

  // Hondonada del oasis centrado en (+25, -12)
  const ox = (x - 25.5) / 7.6;
  const oz = (z + 12.2) / 5.4;
  const oasisDist = Math.hypot(ox, oz);
  const oasisCarve = (1 - smoothstep(0.55, 1.15, oasisDist)) * 0.95;

  return Math.max(-0.62, (0.35 + dunes * flatBuildings) * edge - oasisCarve);
}

/** Curva central del río selvático en función de t in [0, 1] desde la cascada (-10.5, +10.5) al borde interior (R ≈ 48 u) */
export function getJungleRiverPoint(t) {
  const x = -10.5 - 13.8 * t + 3.4 * Math.sin(t * Math.PI * 1.9);
  const z = 10.5 + 31.0 * t;
  return { x, z };
}

/** Distancia mínima aproximada al eje del río selvático */
export function distanceToJungleRiver(x, z) {
  let minD = Infinity;
  for (let i = 0; i <= 24; i++) {
    const p = getJungleRiverPoint(i / 24);
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < minD) minD = d;
  }
  return minD;
}

/** 3. Elevación de Selva Tropical (-X, +Z): terreno húmedo ondulado con cauce del río */
export function getJungleHeight(x, z) {
  const edge = biomeEdgeFactor(x, z);
  const mounds = (fbm2D(x * 0.08 + 30, z * 0.08 + 30) - 0.42) * 2.1;
  const riverDist = distanceToJungleRiver(x, z);
  const riverCarve = (1 - smoothstep(2.6, 5.8, riverDist)) * 1.05;
  return Math.max(-0.65, (0.45 + mounds) * edge - riverCarve);
}

/** 4. Elevación de Valle Seco Otoñal (+X, +Z): colinas suaves y sendero llano */
export function getAutumnHeight(x, z) {
  const edge = biomeEdgeFactor(x, z);
  const gentle = (fbm2D(x * 0.065 + 40, z * 0.065 + 40) - 0.45) * 1.75;
  // Planicie para las cabañas y el molino (+32, +13)
  const dWindmill = Math.hypot(x - 32, z - 13);
  const dCott1 = Math.hypot(x - 19, z - 15);
  const dCott2 = Math.hypot(x - 11, z - 27);
  const dCott3 = Math.hypot(x - 24, z - 29);
  const flatMask =
    smoothstep(4.0, 8.0, dWindmill) *
    smoothstep(3.5, 7.0, dCott1) *
    smoothstep(3.5, 7.0, dCott2) *
    smoothstep(3.5, 7.0, dCott3);

  return Math.max(0.0, (0.25 + gentle * flatMask) * edge);
}
