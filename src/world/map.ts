import { MAP_N } from './iso';
import { clamp, makeRng, valueNoise } from '../util';

export type Terrain = 'grass' | 'dirt' | 'sand' | 'water';
export type PropKind = 'oak' | 'pine' | 'bush' | 'rock' | 'logs' | 'fire' | 'crate';

export interface Tile {
  x: number;
  y: number;
}

export interface PropDef {
  kind: PropKind;
  i: number;
  j: number;
  variant: number;
  /** Baked props are painted into the ground picture instead of being separate sprites. */
  baked: boolean;
}

export interface SiteDef {
  id: string;
  label: string;
  kind: 'hut' | 'shed';
  x0: number;
  y0: number;
  w: number;
  d: number;
}

/** Directions of travel, matching the rows of a villager sprite sheet. */
export const FACE_SE = 0;
export const FACE_SW = 1;
export const FACE_NE = 2;
export const FACE_NW = 3;

/** The walkable part of the map. Everything outside is a ring of forest. */
export const LO = 6;
export const HI = 27;

export interface WorldMap {
  n: number;
  terrain: Terrain[];
  blocked: Uint8Array;
  props: PropDef[];
  sites: SiteDef[];
  pile: Tile;
  pileAccess: Tile[];
  fire: Tile;
  spots: Tile[];
  spawn: Tile[];
}

export function inPlay(i: number, j: number): boolean {
  return i >= LO && i <= HI && j >= LO && j <= HI;
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

/** Tiles a builder can stand on to work on a site, with the way they should face. */
export function workTiles(s: SiteDef): { tile: Tile; face: number }[] {
  const out: { tile: Tile; face: number }[] = [];
  for (let j = s.y0; j < s.y0 + s.d; j++) out.push({ tile: { x: s.x0 + s.w, y: j }, face: FACE_NW });
  for (let i = s.x0; i < s.x0 + s.w; i++) out.push({ tile: { x: i, y: s.y0 + s.d }, face: FACE_NE });
  return out;
}

export function generateMap(): WorldMap {
  const N = MAP_N;
  const idx = (i: number, j: number) => j * N + i;
  const sites: SiteDef[] = [
    { id: 'hut', label: 'Hut', kind: 'hut', x0: 15, y0: 11, w: 4, d: 4 },
    { id: 'shed', label: 'Store shed', kind: 'shed', x0: 20, y0: 18, w: 3, d: 3 },
  ];

  const inPond = (i: number, j: number) => ((i + 0.5 - 10.5) / 3.3) ** 2 + ((j + 0.5 - 22.5) / 2.5) ** 2 <= 1;
  const isWater = (i: number, j: number) => inPond(i, j) || segDist(i + 0.5, j + 0.5, -1, 17.5, 8.5, 21.5) < 0.78;
  const isDirt = (i: number, j: number) => {
    const x = i + 0.5;
    const y = j + 0.5;
    const wobble = (valueNoise(i * 0.6, j * 0.6, 11) - 0.5) * 0.45;
    if (((x - 17.3) / 5.6) ** 2 + ((y - 15.6) / 4.6) ** 2 <= 1 + wobble) return true;
    for (const s of sites) {
      if (i >= s.x0 - 1 && i <= s.x0 + s.w && j >= s.y0 - 1 && j <= s.y0 + s.d) return true;
    }
    if (i >= 21 && Math.abs(y - (16.5 + Math.sin(i * 0.55) * 0.8)) < 0.95) return true;
    if (segDist(x, y, 14.5, 19, 13, 21.2) < 0.85) return true;
    return false;
  };

  const terrain: Terrain[] = new Array<Terrain>(N * N);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      terrain[idx(i, j)] = isWater(i, j) ? 'water' : isDirt(i, j) ? 'dirt' : 'grass';
    }
  }
  // A little sand where grass meets the pond.
  for (let j = 1; j < N - 1; j++) {
    for (let i = 1; i < N - 1; i++) {
      if (terrain[idx(i, j)] !== 'grass') continue;
      let touches = false;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (inPond(i + di, j + dj)) touches = true;
      if (touches && valueNoise(i * 0.9, j * 0.9, 21) > 0.35) terrain[idx(i, j)] = 'sand';
    }
  }

  const props: PropDef[] = [];
  const taken = new Uint8Array(N * N);
  const put = (kind: PropKind, i: number, j: number, variant = 0, baked = false) => {
    props.push({ kind, i, j, variant, baked });
    taken[idx(i, j)] = 1;
  };

  const pile: Tile = { x: 13, y: 14 };
  const fire: Tile = { x: 17, y: 17 };
  put('logs', pile.x, pile.y);
  put('fire', fire.x, fire.y);
  put('crate', 20, 12);
  put('crate', 21, 13);
  const rocks: [number, number][] = [[8, 19], [12, 25], [7, 23], [14, 25], [23, 9], [9, 10], [25, 22]];
  rocks.forEach(([i, j], n) => {
    if (inPlay(i, j) && terrain[idx(i, j)] === 'grass') put('rock', i, j, n);
  });

  const r = makeRng(4242);
  const near = (i: number, j: number, kinds: Terrain[]) => {
    const list: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [di, dj] of list) {
      const x = i + di;
      const y = j + dj;
      if (x < 0 || y < 0 || x >= N || y >= N) continue;
      if (kinds.includes(terrain[idx(x, y)])) return true;
    }
    return false;
  };
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      if (terrain[idx(i, j)] !== 'grass' || taken[idx(i, j)]) continue;
      const border = !inPlay(i, j);
      let p: number;
      if (border) {
        p = near(i, j, ['dirt']) ? 0.35 : 0.78;
      } else {
        const dist = Math.hypot(i + 0.5 - 17.3, (j + 0.5 - 15.6) * 1.15);
        p = clamp((dist - 6.2) * 0.085, 0, 0.4) + (valueNoise(i * 0.45, j * 0.45, 7) > 0.6 ? 0.22 : 0);
        if (near(i, j, ['dirt', 'sand'])) p *= 0.25;
        if (near(i, j, ['water'])) p *= 0.5;
      }
      if (r() >= p) continue;
      const pine = valueNoise(i * 0.22, j * 0.22, 3) > 0.55;
      const bush = !border && r() < 0.16;
      put(bush ? 'bush' : pine ? 'pine' : 'oak', i, j, Math.floor(r() * 4), border && (i < LO - 1 || j < LO - 1));
    }
  }

  const blocked = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = idx(i, j);
      if (!inPlay(i, j) || terrain[k] === 'water' || taken[k]) blocked[k] = 1;
    }
  }
  for (const s of sites) {
    for (let j = s.y0; j < s.y0 + s.d; j++) for (let i = s.x0; i < s.x0 + s.w; i++) blocked[idx(i, j)] = 1;
  }

  const free = (t: Tile) => !blocked[idx(t.x, t.y)];
  const pileAccess = [{ x: 14, y: 14 }, { x: 13, y: 15 }, { x: 14, y: 15 }].filter(free);
  const spots = [
    { x: 16, y: 17 }, { x: 18, y: 17 }, { x: 17, y: 18 }, { x: 13, y: 21 }, { x: 12, y: 20 },
    { x: 19, y: 15 }, { x: 14, y: 16 }, { x: 22, y: 16 }, { x: 16, y: 10 }, { x: 20, y: 14 },
  ].filter(free);
  const spawn = [{ x: 16, y: 16 }, { x: 18, y: 16 }, { x: 17, y: 19 }, { x: 15, y: 17 }].filter(free);

  return { n: N, terrain, blocked, props, sites, pile, pileAccess, fire, spots, spawn };
}
