import { Px } from './px';
import { mix, shade } from '../util';

/** How one stand-in villager looks. Swap these for real designs later. */
export interface Look {
  name: string;
  skin: string;
  hair: string;
  style: 'short' | 'long' | 'bun' | 'spiky';
  top: string;
  pants: string;
  boots: string;
  accent: string;
}

interface Pose {
  /** 1 = turned toward screen-right, -1 = toward screen-left. */
  f: 1 | -1;
  /** True when walking away from the camera, so we see the back of the head. */
  back: boolean;
  walk: boolean;
  ph: number;
  /** 0 = no tool, 1 = hammer raised, 2 = hammer down. */
  hammer: 0 | 1 | 2;
}

export const CELL_W = 24;
export const CELL_H = 30;
export const FOOT_X = 12;
export const FOOT_Y = 28;
export const WALK_FRAMES = 8;

/** Sheet columns: 0 standing, 1-8 walking, 9 hammer up, 10 hammer down. */
export const COL_IDLE = 0;
export const COL_WALK = 1;
export const COL_HAMMER_UP = 1 + WALK_FRAMES;
export const COL_HAMMER_DOWN = 2 + WALK_FRAMES;
export const COLS = 3 + WALK_FRAMES;

/** Sheet rows, one per direction of travel on the diagonal grid. */
export const ROW_SE = 0;
export const ROW_SW = 1;
export const ROW_NE = 2;
export const ROW_NW = 3;
export const ROWS = 4;

const EYE = '#2a2030';
const TOOL_HANDLE = '#7a5230';
const TOOL_HEAD = '#aab3bd';

export const CAST: Look[] = [
  { name: 'Bram', skin: '#f3c9a5', hair: '#6b432e', style: 'short', top: '#3d7ab8', pants: '#3f4458', boots: '#2e2622', accent: '#f0c64a' },
  { name: 'Odile', skin: '#c58d62', hair: '#2c2434', style: 'long', top: '#c9534c', pants: '#5a4636', boots: '#2e2622', accent: '#f5e6c8' },
  { name: 'Pim', skin: '#f7dfc8', hair: '#e2a93f', style: 'bun', top: '#e0a030', pants: '#6b5a8e', boots: '#3a2c28', accent: '#ffffff' },
  { name: 'Sorrel', skin: '#8a5a3c', hair: '#e9e6ef', style: 'spiky', top: '#7a5aa8', pants: '#2f3a4a', boots: '#221c1a', accent: '#f08a4b' },
];

function drawVillager(look: Look, pose: Pose): Px {
  const P = new Px(CELL_W, CELL_H);
  const R = (x: number, y: number, w: number, h: number, c: string, part: string, on?: string, cut = false) =>
    P.rect(x + FOOT_X, y + FOOT_Y, w, h, c, { part, on, cut });
  const E = (cx: number, cy: number, rx: number, ry: number, c: string, part: string, on?: string) =>
    P.ellipse(cx + FOOT_X, cy + FOOT_Y, rx, ry, c, { part, on });

  const { f, back, walk } = pose;
  const s = walk ? Math.sin(pose.ph) : 0;
  const c = walk ? Math.cos(pose.ph) : 0;
  const bob = walk ? -Math.round(Math.abs(s) * 0.98) : 0;
  const hip = -4 + bob;

  if (look.style === 'long' && !back) R(-6 - f, -14 + bob, 12, 10, shade(look.hair, 0.2), 'hairb', undefined, true);

  // Legs: the far one is drawn first and a little darker.
  const swing = [0, 0];
  const lift = [0, 0];
  if (walk) {
    swing[0] = Math.round(s);
    swing[1] = -swing[0];
    lift[0] = c * f > 0.3 ? 1 : 0;
    lift[1] = -c * f > 0.3 ? 1 : 0;
  }
  const order = f > 0 ? [1, 0] : [0, 1];
  const gap = walk ? 0 : 1;
  const nearX = -1 - f * gap;
  const farX = -1 + f * gap;
  const legX = f > 0 ? [nearX, farX] : [farX, nearX];
  order.forEach((i, n) => {
    const far = n === 0;
    const x = legX[i] + swing[i];
    const footY = -2 - lift[i];
    R(x, hip, 2, footY - hip, far ? shade(look.pants, 0.2) : look.pants, far ? 'far' : 'pants');
    R(f > 0 ? x : x - 1, footY, 3, 2, far ? shade(look.boots, 0.2) : look.boots, far ? 'far' : 'boots');
  });

  // Arms and body.
  const armX = [-5, 3];
  const armSwing = [0, 0];
  if (walk) {
    armSwing[0] = -Math.round(s);
    armSwing[1] = -armSwing[0];
  }
  const arm = (i: number, far: boolean) => {
    const x = armX[i] + armSwing[i] + (i === 0 ? 1 : -1);
    const y = -9 + bob;
    R(x, y, 2, 3, far ? shade(look.top, 0.22) : shade(look.top, 0.07), far ? 'far' : 'top');
    R(x, y + 3, 2, 1, far ? shade(look.skin, 0.16) : look.skin, far ? 'far' : 'hand');
  };
  arm(order[0], true);
  R(-3, -9 + bob, 6, 5, look.top, 'top');
  R(-3, -5 + bob, 6, 1, look.accent, 'belt', 'top');
  if (!pose.hammer) arm(order[1], false);

  // Head and hair.
  const top = -19.5 + bob;
  E(-f, -14.5 + bob, 5.6, 5, look.hair, 'hair');
  if (look.style === 'bun') E(-2 * f, top - 1.4, 2, 2, look.hair, 'hair');
  if (look.style === 'spiky') {
    for (const m of [-1, 0, 1]) E(m * 3.5 - f, top + 1 - (m === 0 ? 0.6 : 0), 1.8, 2, look.hair, 'hair');
  }
  E(0, -13.5 + bob, 5, 4.5, look.skin, 'skin');
  if (back) {
    E(0, -14.5 + bob, 5.4, 4.4, look.hair, 'hairf');
    if (look.style === 'long') R(-5, -13 + bob, 10, 8, look.hair, 'hairf', undefined, true);
  } else {
    E(0, -16.5 + bob, 5.2, 2.4, look.hair, 'hairf');
    R(f > 0 ? -6 : 4, -16 + bob, 2, look.style === 'long' ? 5 : 3, look.hair, 'hairf');
    R(f < 0 ? -3 : 2, -13 + bob, 1, 2, EYE, 'eye', 'skin');
    R(-1 + f, -11 + bob, 2, 1, shade(look.skin, 0.42), 'mouth', 'skin');
  }
  R(-3, -18 + bob, 2, 1, mix(look.hair, '#ffffff', 0.32), 'shine', 'hairf');

  // The working arm is drawn last so the tool sits in front of everything.
  if (pose.hammer) {
    const i = order[1];
    const x = armX[i] + (i === 0 ? 1 : -1);
    if (pose.hammer === 1) {
      const ux = x + (i === 0 ? -1 : 1);
      const handleX = f > 0 ? ux : ux + 1;
      R(ux, -12, 2, 3, shade(look.top, 0.07), 'top');
      R(ux, -13, 2, 1, look.skin, 'hand');
      R(handleX, -16, 1, 3, TOOL_HANDLE, 'tool');
      R(handleX - 1, -18, 3, 2, TOOL_HEAD, 'tool');
    } else {
      const x2 = f > 0 ? x + 1 : x - 2;
      R(x2, -8, 3, 2, shade(look.top, 0.07), 'top');
      R(f > 0 ? x2 + 3 : x2 - 1, -8, 1, 2, look.skin, 'hand');
      R(f > 0 ? x2 + 4 : x2 - 3, -8, 2, 1, TOOL_HANDLE, 'tool');
      R(f > 0 ? x2 + 6 : x2 - 5, -9, 2, 3, TOOL_HEAD, 'tool');
    }
  }

  finish(P);
  return P;
}

/** Simple shading rules plus a coloured outline. */
function finish(P: Px): void {
  const w = P.w;
  const h = P.h;
  const src = P.col.slice();
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? null : src[y * w + x]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      const col = src[k];
      if (!col) continue;
      const p = P.part[k];
      let d = 0;
      if (p === 'skin' && P.partAt(x, y - 1) === 'hairf') d = 0.16;
      else if (p === 'top' && P.partAt(x, y - 1) === 'skin') d = 0.22;
      else if ((p === 'hair' || p === 'hairf' || p === 'hairb' || p === 'top' || p === 'pants') && !at(x + 1, y)) d = 0.2;
      else if ((p === 'hair' || p === 'hairb') && !at(x, y + 1)) d = 0.2;
      if (d) P.col[k] = shade(col, d);
    }
  }
  P.outline((n) => shade(n, 0.62));
}

/** One sprite sheet per villager: four directions by eleven poses. */
export function buildVillagerSheet(look: Look): HTMLCanvasElement {
  const sheet = document.createElement('canvas');
  sheet.width = COLS * CELL_W;
  sheet.height = ROWS * CELL_H;
  const ctx = sheet.getContext('2d')!;
  const rows: { f: 1 | -1; back: boolean }[] = [
    { f: 1, back: false },
    { f: -1, back: false },
    { f: 1, back: true },
    { f: -1, back: true },
  ];
  rows.forEach((r, ri) => {
    for (let ci = 0; ci < COLS; ci++) {
      const walk = ci >= COL_WALK && ci < COL_WALK + WALK_FRAMES;
      const pose: Pose = {
        f: r.f,
        back: r.back,
        walk,
        ph: walk ? ((ci - COL_WALK) / WALK_FRAMES) * Math.PI * 2 : 0,
        hammer: ci === COL_HAMMER_UP ? 1 : ci === COL_HAMMER_DOWN ? 2 : 0,
      };
      ctx.drawImage(drawVillager(look, pose).toCanvas(), ci * CELL_W, ri * CELL_H);
    }
  });
  return sheet;
}
