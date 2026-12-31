/**
 * Deterministic PRNG (Mulberry32) so particle layouts and exports are reproducible.
 */
export function createSeededRandom(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic 2D hash in [0, 1].
 */
export function hash2D(x: number, y: number, seed = 42): number {
  let h = Math.imul(Math.floor(x * 374761393), 668265263);
  h = (h ^ Math.imul(Math.floor(y * 2246822519), 3266489917)) | 0;
  h = (h ^ Math.imul(seed | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Smooth 2D value noise in [0, 1].
 */
export function valueNoise2D(x: number, y: number, seed = 42): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const a = hash2D(xi, yi, seed);
  const b = hash2D(xi + 1, yi, seed);
  const c = hash2D(xi, yi + 1, seed);
  const d = hash2D(xi + 1, yi + 1, seed);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/**
 * Multi-octave fractal noise in [0, 1].
 */
export function fbm2D(x: number, y: number, seed = 42, octaves = 3): number {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amplitude * valueNoise2D(x * frequency, y * frequency, seed + i * 97);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.0;
  }
  return norm > 0 ? value / norm : 0;
}

/**
 * Deterministic 3D hash in [-1, 1].
 */
export function hash3D(x: number, y: number, z: number, seed = 42): number {
  let h = Math.imul(Math.floor(x) | 0, 374761393);
  h = (h + Math.imul(Math.floor(y) | 0, 668265263)) | 0;
  h = (h + Math.imul(Math.floor(z) | 0, 2147483647)) | 0;
  h = (h ^ Math.imul(seed | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (((h ^ (h >>> 16)) >>> 0) / 4294967296) * 2 - 1;
}
