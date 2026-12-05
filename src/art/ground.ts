import { Px, Pt } from './px';
import { PAL } from './palette';
import { makeRng, mix, pick, valueNoise } from '../util';
import { MAP_N, OX, OY, WORLD_H, WORLD_W } from '../world/iso';
import { Terrain, WorldMap, inPlay } from '../world/map';

/** A long soft shadow thrown toward the lower right, as if the sun were low on the left. */
export interface ShadowSpec {
  x: number;
  y: number;
  len: number;
  wid: number;
}

export interface Baked {
  px: Px;
  x: number;
  y: number;
}

/**
 * Paint the whole ground as one picture: terrain, small details, shadows,
 * and the far forest that nothing ever walks behind.
 */
export function paintGround(map: WorldMap, shadows: ShadowSpec[], baked: Baked[]): HTMLCanvasElement {
  const N = MAP_N;
  const P = new Px(WORLD_W, WORLD_H);
  const r = makeRng(9001);
  const at = (u: number, v: number): Pt => [OX + (u - v) * 16, OY + (u + v) * 8];
  const T = (i: number, j: number): Terrain | null => (i < 0 || j < 0 || i >= N || j >= N ? null : map.terrain[j * N + i]);
  const spot = (i: number, j: number): [number, number] => {
    const p = at(i + r(), j + r());
    return [Math.floor(p[0]), Math.floor(p[1])];
  };

  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const t = map.terrain[j * N + i];
      let c: string;
      if (t === 'grass') {
        const patch = valueNoise(i * 0.33, j * 0.33, 5) > 0.55;
        c = inPlay(i, j) ? (patch ? PAL.grassB : PAL.grassA) : patch ? PAL.forestA : PAL.forestB;
      } else if (t === 'dirt') {
        c = valueNoise(i * 0.5, j * 0.5, 9) > 0.6 ? mix(PAL.dirt, PAL.dirtLight, 0.14) : PAL.dirt;
      } else if (t === 'sand') {
        c = PAL.sand;
      } else {
        const inner = T(i + 1, j) === 'water' && T(i - 1, j) === 'water' && T(i, j + 1) === 'water' && T(i, j - 1) === 'water';
        c = inner ? mix(PAL.water, PAL.waterDeep, 0.6) : PAL.water;
      }
      P.poly([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], c, { part: t });
    }
  }

  // Speckle each tile so large areas do not look flat.
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const t = map.terrain[j * N + i];
      if (t === 'grass') {
        for (let n = 0; n < 7; n++) {
          const [x, y] = spot(i, j);
          P.set(x, y, n % 2 ? PAL.grassLight : PAL.grassDark, { part: 'grass', on: 'grass' });
        }
        if (r() < 0.5) {
          const [x, y] = spot(i, j);
          P.set(x, y, PAL.grassDeep, { part: 'grass', on: 'grass' });
          P.set(x + 1, y - 1, PAL.grassDeep, { part: 'grass', on: 'grass' });
          P.set(x + 2, y, PAL.grassDeep, { part: 'grass', on: 'grass' });
        }
      } else if (t === 'dirt') {
        for (let n = 0; n < 5; n++) {
          const [x, y] = spot(i, j);
          P.set(x, y, n % 2 ? PAL.dirtLight : PAL.dirtDark, { part: 'dirt', on: 'dirt' });
        }
        if (r() < 0.25) {
          const [x, y] = spot(i, j);
          P.set(x, y, PAL.pebble, { part: 'dirt', on: 'dirt' });
          P.set(x + 1, y, PAL.pebbleLight, { part: 'dirt', on: 'dirt' });
        }
      } else if (t === 'sand') {
        for (let n = 0; n < 4; n++) {
          const [x, y] = spot(i, j);
          P.set(x, y, PAL.sandDark, { part: 'sand', on: 'sand' });
        }
      } else {
        for (let n = 0; n < 2; n++) {
          const [x, y] = spot(i, j);
          P.rect(x, y, 3, 1, PAL.waterLight, { part: 'water', on: 'water' });
        }
        const [x, y] = spot(i, j);
        P.rect(x, y, 2, 1, PAL.waterDeep, { part: 'water', on: 'water' });
      }
    }
  }

  // Banks on the far edges of water, foam on the near edges.
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      if (T(i, j) !== 'water') continue;
      const top = at(i, j);
      const right = at(i + 1, j);
      const left = at(i, j + 1);
      const land = (t: Terrain | null) => t !== null && t !== 'water';
      if (land(T(i, j - 1))) {
        for (let t = 0; t < 16; t++) {
          const x = Math.round(top[0] + t);
          const y = Math.round(top[1] + t / 2);
          P.set(x, y, PAL.bank, { part: 'bank' });
          P.set(x, y + 1, PAL.bankDark, { part: 'bank' });
          P.set(x, y + 2, PAL.waterDeep, { part: 'water', on: 'water' });
        }
      }
      if (land(T(i - 1, j))) {
        for (let t = 0; t < 16; t++) {
          const x = Math.round(left[0] + t);
          const y = Math.round(left[1] - t / 2);
          P.set(x, y, PAL.bank, { part: 'bank' });
          P.set(x, y + 1, PAL.bankDark, { part: 'bank' });
          P.set(x, y + 2, PAL.waterDeep, { part: 'water', on: 'water' });
        }
      }
      if (land(T(i + 1, j))) {
        for (let t = 1; t < 16; t++) {
          if (r() < 0.45) continue;
          P.set(Math.round(right[0] - t) - 1, Math.round(right[1] + t / 2) - 1, PAL.foam, { part: 'water', on: 'water' });
        }
      }
      if (land(T(i, j + 1))) {
        for (let t = 1; t < 16; t++) {
          if (r() < 0.45) continue;
          P.set(Math.round(left[0] + t) + 1, Math.round(left[1] + t / 2) - 1, PAL.foam, { part: 'water', on: 'water' });
        }
      }
    }
  }

  // Grass creeping over the edges of paths and sand, so borders are not straight lines.
  const sides: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      if (T(i, j) !== 'grass') continue;
      for (const [di, dj] of sides) {
        const nt = T(i + di, j + dj);
        if (nt !== 'dirt' && nt !== 'sand') continue;
        let a: Pt;
        let b: Pt;
        if (di === 1) {
          a = at(i + 1, j);
          b = at(i + 1, j + 1);
        } else if (dj === 1) {
          a = at(i, j + 1);
          b = at(i + 1, j + 1);
        } else if (di === -1) {
          a = at(i, j);
          b = at(i, j + 1);
        } else {
          a = at(i, j);
          b = at(i + 1, j);
        }
        const sx = di - dj;
        const sy = (di + dj) * 0.5;
        for (let k = 0; k < 9; k++) {
          if (r() < 0.45) continue;
          const t = r();
          const px = a[0] + (b[0] - a[0]) * t;
          const py = a[1] + (b[1] - a[1]) * t;
          const depth = 1 + Math.floor(r() * 2.4);
          for (let q = 0; q <= depth; q++) {
            P.set(Math.round(px + sx * q), Math.round(py + sy * q), q === depth ? PAL.grassDark : PAL.grassA, { part: 'grass' });
          }
        }
      }
    }
  }

  // Small flat details.
  const petals = ['#ffffff', '#f6d55c', '#f29bb4', '#9cc7f2'];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const t = T(i, j);
      if (t === 'grass') {
        const roll = r();
        if (roll < 0.12) {
          const count = 1 + Math.floor(r() * 3);
          const colour = pick(r, petals);
          for (let n = 0; n < count; n++) {
            const [x, y] = spot(i, j);
            P.set(x, y, colour, { part: 'grass', on: 'grass' });
            P.set(x, y + 1, PAL.grassDeep, { part: 'grass', on: 'grass' });
          }
        } else if (roll < 0.14 && inPlay(i, j)) {
          const [x, y] = spot(i, j);
          P.rect(x - 1, y - 1, 3, 2, '#c8463c', { part: 'decal' });
          P.set(x, y - 1, '#f4efe2', { part: 'decal' });
          P.rect(x, y + 1, 1, 2, '#e9dfc9', { part: 'decal' });
        }
      } else if (t === 'water') {
        const edge = T(i + 1, j) !== 'water' || T(i - 1, j) !== 'water' || T(i, j + 1) !== 'water' || T(i, j - 1) !== 'water';
        if (!edge && r() < 0.22) {
          const [x, y] = spot(i, j);
          P.ellipse(x, y, 2.3, 1.4, '#5fa84a', { part: 'decal' });
          P.set(x - 1, y - 1, '#8fd06a', { part: 'decal' });
          if (r() < 0.45) P.set(x, y - 1, '#f29bb4', { part: 'decal' });
        } else if (edge && r() < 0.35) {
          const [x, y] = spot(i, j);
          for (let n = 0; n < 3; n++) {
            const rx = x + n * 2 - 2;
            const tall = 3 + Math.floor(r() * 3);
            P.rect(rx, y - tall, 1, tall, '#7c8f3f', { part: 'decal' });
            P.set(rx, y - tall - 1, '#6b4a2e', { part: 'decal' });
          }
        }
      }
    }
  }

  // Long shadows, applied once per pixel so overlaps do not get darker.
  const mask = new Uint8Array(WORLD_W * WORLD_H);
  const angle = 0.36;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  for (const s of shadows) {
    const cx = s.x + ca * s.len * 0.8;
    const cy = s.y + sa * s.len * 0.8;
    const reach = Math.ceil(s.len + s.wid) + 1;
    for (let y = Math.floor(cy - reach); y <= cy + reach; y++) {
      if (y < 0 || y >= WORLD_H) continue;
      for (let x = Math.floor(cx - reach); x <= cx + reach; x++) {
        if (x < 0 || x >= WORLD_W) continue;
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        const u = dx * ca + dy * sa;
        const v = -dx * sa + dy * ca;
        if ((u * u) / (s.len * s.len) + (v * v) / (s.wid * s.wid) <= 1) mask[y * WORLD_W + x] = 1;
      }
    }
  }
  for (let k = 0; k < mask.length; k++) {
    const c = P.col[k];
    if (mask[k] && c) P.col[k] = mix(c, PAL.shadow, 0.28);
  }

  for (const b of baked) P.blit(b.px, b.x, b.y);
  return P.toCanvas();
}
