export type RNG = () => number;

/** Small seeded random generator, so the world looks the same on every load. */
export function makeRng(seed: number): RNG {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashNoise(x: number, y: number, seed = 0): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise in 0..1, used for patches of colour and tree clusters. */
export function valueNoise(x: number, y: number, seed = 0): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const s = (t: number) => t * t * (3 - 2 * t);
  const u = s(x - x0);
  const v = s(y - y0);
  const a = hashNoise(x0, y0, seed);
  const b = hashNoise(x0 + 1, y0, seed);
  const c = hashNoise(x0, y0 + 1, seed);
  const d = hashNoise(x0 + 1, y0 + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function pick<T>(r: RNG, list: readonly T[]): T {
  return list[Math.floor(r() * list.length) % list.length];
}

export function hx(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const mixCache = new Map<string, string>();

export function mix(a: string, b: string, t: number): string {
  const key = a + b + t.toFixed(3);
  const hit = mixCache.get(key);
  if (hit) return hit;
  const x = hx(a);
  const y = hx(b);
  const r = Math.round(x[0] + (y[0] - x[0]) * t);
  const g = Math.round(x[1] + (y[1] - x[1]) * t);
  const bl = Math.round(x[2] + (y[2] - x[2]) * t);
  const out = '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
  mixCache.set(key, out);
  return out;
}

const SHADE = '#221a33';

/** Darken toward a cool purple, which reads better in pixel art than plain black. */
export function shade(c: string, t: number): string {
  return mix(c, SHADE, t);
}
