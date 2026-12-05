import { Px, Pt } from './px';
import { PAL } from './palette';
import { makeRng, shade } from '../util';

/** A drawn object plus the pixel where it touches the ground. */
export interface PropArt {
  px: Px;
  ax: number;
  ay: number;
}

const dark = (n: string) => shade(n, 0.55);

export function makeOak(seed: number, warm: boolean): PropArt {
  const r = makeRng(seed);
  const P = new Px(34, 40);
  const cx = 17;
  const leaf = warm ? PAL.leafWarm : PAL.leaf;
  const leafDark = warm ? PAL.leafWarmDark : PAL.leafDark;
  const leafLight = warm ? PAL.leafWarmLight : PAL.leafLight;
  const leafHi = warm ? PAL.leafWarmHi : PAL.leafHi;

  P.rect(cx - 2, 28, 4, 10, PAL.trunk, { part: 'trunk' });
  P.rect(cx + 1, 28, 1, 10, PAL.trunkDark, { part: 'trunk' });
  P.set(cx - 3, 37, PAL.trunk, { part: 'trunk' });
  P.set(cx + 2, 37, PAL.trunkDark, { part: 'trunk' });

  const blobs: number[][] = [[cx, 15, 11, 9.5]];
  for (let n = 0; n < 5; n++) blobs.push([cx + (r() - 0.5) * 15, 14 + (r() - 0.5) * 11, 4.5 + r() * 3, 4 + r() * 2.5]);
  for (const b of blobs) P.ellipse(b[0] + 0.5, b[1] + 1.5, b[2], b[3], leafDark, { part: 'leaf' });
  for (const b of blobs) P.ellipse(b[0] - 0.8, b[1] - 0.6, b[2] - 1.2, b[3] - 1.2, leaf, { part: 'leaf' });
  for (let n = 0; n < 6; n++) {
    P.ellipse(cx - 8 + r() * 11, 7 + r() * 9, 1.8 + r() * 2.2, 1.4 + r() * 1.4, leafLight, { part: 'leaf', on: 'leaf' });
  }
  for (let n = 0; n < 9; n++) {
    P.set(cx - 9 + Math.floor(r() * 11), 5 + Math.floor(r() * 8), leafHi, { part: 'leaf', on: 'leaf' });
  }
  for (let n = 0; n < 14; n++) {
    P.set(cx - 2 + Math.floor(r() * 12), 15 + Math.floor(r() * 9), shade(leafDark, 0.18), { part: 'leaf', on: 'leaf' });
  }
  P.outline(dark);
  return { px: P, ax: cx, ay: 38 };
}

export function makePine(seed: number): PropArt {
  const r = makeRng(seed);
  const P = new Px(24, 42);
  const cx = 12;
  P.rect(cx - 1, 34, 3, 7, PAL.trunk, { part: 'trunk' });
  P.rect(cx + 1, 34, 1, 7, PAL.trunkDark, { part: 'trunk' });
  for (let t = 3; t >= 0; t--) {
    const yTop = 3 + t * 7;
    const half = 4.5 + t * 2.1;
    const hgt = 12;
    const mid = cx + 0.5;
    P.poly([[mid, yTop], [mid + half, yTop + hgt], [mid - half, yTop + hgt]], PAL.pineDark, { part: 'leaf' });
    P.poly([[mid, yTop + 1], [mid - 1, yTop + hgt - 1], [mid - half + 1.5, yTop + hgt - 1]], PAL.pine, { part: 'leaf', on: 'leaf' });
    for (let x = Math.ceil(mid - half); x <= mid + half - 1; x++) {
      if (r() < 0.45) P.set(x, yTop + hgt, PAL.pineDark, { part: 'leaf' });
    }
    for (let n = 0; n < 3; n++) {
      const k = 0.2 + r() * 0.75;
      P.set(Math.round(mid - half * k * 0.7), Math.round(yTop + 1 + (hgt - 3) * k), PAL.pineLight, { part: 'leaf', on: 'leaf' });
    }
  }
  P.outline(dark);
  return { px: P, ax: cx, ay: 40 };
}

export function makeBush(seed: number, warm: boolean): PropArt {
  const r = makeRng(seed);
  const P = new Px(20, 15);
  const leaf = warm ? PAL.leafWarm : PAL.leaf;
  const leafDark = warm ? PAL.leafWarmDark : PAL.leafDark;
  const leafLight = warm ? PAL.leafWarmLight : PAL.leafLight;
  const blobs: number[][] = [[10, 8.5, 6, 4]];
  for (let n = 0; n < 3; n++) blobs.push([10 + (r() - 0.5) * 8, 8 + (r() - 0.5) * 3, 3 + r() * 2, 2.5 + r() * 1.5]);
  for (const b of blobs) P.ellipse(b[0] + 0.4, b[1] + 1, b[2], b[3], leafDark, { part: 'leaf' });
  for (const b of blobs) P.ellipse(b[0] - 0.6, b[1] - 0.4, b[2] - 1, b[3] - 1, leaf, { part: 'leaf' });
  for (let n = 0; n < 3; n++) P.ellipse(6 + r() * 6, 5 + r() * 3, 1.5 + r(), 1 + r() * 0.8, leafLight, { part: 'leaf', on: 'leaf' });
  if (r() < 0.6) {
    for (let n = 0; n < 4; n++) P.set(5 + Math.floor(r() * 10), 6 + Math.floor(r() * 5), '#d9483f', { part: 'leaf', on: 'leaf' });
  }
  P.outline(dark);
  return { px: P, ax: 10, ay: 13 };
}

export function makeRock(seed: number): PropArt {
  const r = makeRng(seed);
  const P = new Px(18, 13);
  P.ellipse(9, 7.5, 6.8, 4.2, PAL.stoneDark, { part: 'rock' });
  P.ellipse(8.2, 6.6, 5.8, 3.3, PAL.stone, { part: 'rock', on: 'rock' });
  P.ellipse(6.8, 5.4, 3, 1.5, PAL.stoneLight, { part: 'rock', on: 'rock' });
  for (let n = 0; n < 4; n++) P.set(4 + Math.floor(r() * 9), 4 + Math.floor(r() * 3), PAL.grassLight, { part: 'rock', on: 'rock' });
  P.outline(dark);
  return { px: P, ax: 9, ay: 11 };
}

/** A stack of logs seen end-on. Builders fetch timber from here. */
export function makeLogPile(): PropArt {
  const P = new Px(21, 18);
  const end = (cx: number, cy: number) => {
    P.ellipse(cx, cy, 2.7, 2.7, PAL.woodDark, { part: 'log' });
    P.ellipse(cx, cy, 1.8, 1.8, '#dcbc85', { part: 'log' });
    P.set(Math.floor(cx), Math.floor(cy), PAL.wood, { part: 'log' });
  };
  for (const x of [5.5, 10.5, 15.5]) end(x, 13.5);
  for (const x of [8, 13]) end(x, 9.5);
  end(10.5, 5.5);
  P.outline(dark);
  return { px: P, ax: 10, ay: 16 };
}

export function makeFire(frame: number): PropArt {
  const P = new Px(18, 22);
  for (let a = 0; a < 10; a++) {
    const t = (a / 10) * Math.PI * 2;
    P.ellipse(9 + Math.cos(t) * 6, 17.5 + Math.sin(t) * 2.6, 1.7, 1.4, a % 2 ? PAL.stone : PAL.stoneDark, { part: 'stone' });
  }
  P.ellipse(9, 17.5, 4.2, 1.8, '#3a2f2a', { part: 'ash' });
  P.line(5, 17, 12, 15, PAL.woodDark, 2, { part: 'log' });
  P.line(6, 15, 13, 17, PAL.wood, 2, { part: 'log' });
  const h = [9, 11, 8][frame % 3];
  const lean = [0, 1, -1][frame % 3];
  const flame: Pt[] = [[6, 16], [12, 16], [10.5 + lean, 16 - h * 0.55], [9 + lean * 1.5, 16 - h], [7.5 + lean, 16 - h * 0.5]];
  P.poly(flame, PAL.flame, { part: 'flame' });
  P.poly([[7.5, 16], [10.5, 16], [9.6 + lean, 16 - h * 0.6], [8.6 + lean, 16 - h * 0.35]], PAL.flameHot, { part: 'flame' });
  P.set(9 + lean * 2, 14 - h, PAL.flame, { part: 'flame' });
  return { px: P, ax: 9, ay: 19 };
}

export function makeCrate(): PropArt {
  const P = new Px(16, 17);
  P.poly([[8, 2], [14, 5], [8, 8], [2, 5]], PAL.woodLight, { part: 'box' });
  P.poly([[2, 5], [8, 8], [8, 14], [2, 11]], PAL.wood, { part: 'box' });
  P.poly([[8, 8], [14, 5], [14, 11], [8, 14]], PAL.woodDark, { part: 'box' });
  P.line(2, 8, 7, 10, PAL.woodDark, 1, { part: 'box', on: 'box' });
  P.line(8, 11, 13, 8, shade(PAL.woodDark, 0.25), 1, { part: 'box', on: 'box' });
  P.outline(dark);
  return { px: P, ax: 8, ay: 13 };
}

export function makeSparkle(): Px {
  const P = new Px(5, 3);
  P.rect(1, 1, 3, 1, PAL.waterLight);
  P.set(2, 0, '#ffffff');
  return P;
}

export function makePuff(): Px {
  const P = new Px(7, 7);
  P.ellipse(3.5, 3.5, 3, 3, '#e9e4d8');
  return P;
}

export function makeCarriedLog(): Px {
  const P = new Px(11, 6);
  P.rect(1, 1, 9, 4, PAL.wood, { cut: true });
  P.rect(2, 1, 6, 1, PAL.woodLight);
  P.rect(2, 4, 7, 1, PAL.woodDark);
  P.rect(8, 2, 2, 2, '#dcbc85');
  P.outline(dark);
  return P;
}

export function makeFootShadow(): Px {
  const P = new Px(14, 6);
  P.ellipse(7, 3, 6.5, 2.6, PAL.shadow);
  return P;
}

export function makeSpark(): Px {
  const P = new Px(3, 3);
  P.set(1, 0, '#fff2a8');
  P.set(0, 1, '#fff2a8');
  P.set(1, 1, '#ffffff');
  P.set(2, 1, '#fff2a8');
  P.set(1, 2, '#fff2a8');
  return P;
}
