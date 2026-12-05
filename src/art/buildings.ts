import { Px, Pt } from './px';
import { PAL } from './palette';
import { makeRng, shade } from '../util';

export interface BuildingSpec {
  kind: 'hut' | 'shed';
  /** Footprint in tiles. */
  w: number;
  d: number;
  /** Heights in art pixels. */
  wallH: number;
  roofH: number;
  wallL: string;
  wallR: string;
  roof: string;
  roofDark: string;
  roofLight: string;
  roofEdge: string;
  door: string;
  chimney: boolean;
  window: boolean;
  planks: boolean;
}

export const HUT: BuildingSpec = {
  kind: 'hut', w: 4, d: 4, wallH: 16, roofH: 12,
  wallL: '#efe2c4', wallR: '#cdbd9c',
  roof: '#b5533c', roofDark: '#8a3d31', roofLight: '#d0694a', roofEdge: '#6e2f29',
  door: '#7a4f2a', chimney: true, window: true, planks: false,
};

export const SHED: BuildingSpec = {
  kind: 'shed', w: 3, d: 3, wallH: 12, roofH: 8,
  wallL: '#b98a55', wallR: '#96693f',
  roof: '#5f7f96', roofDark: '#46627a', roofLight: '#7a9db3', roofEdge: '#34495c',
  door: '#5c3d22', chimney: false, window: false, planks: true,
};

/** Stage 0 is a marked plot, 4 is the finished building. */
export const STAGE_COUNT = 5;
export const FOUNDATION = 3;
const MARGIN = 16;

export interface BuildingArt {
  spec: BuildingSpec;
  stages: HTMLCanvasElement[];
  shadows: (HTMLCanvasElement | null)[];
  /** Where the footprint's far corner sits inside each stage image. */
  ox: number;
  oy: number;
  width: number;
  height: number;
  shadowOx: number;
  shadowOy: number;
  /** Where chimney smoke starts, relative to the footprint's far corner. */
  smoke: Pt | null;
}

export function makeBuilding(spec: BuildingSpec): BuildingArt {
  const width = (spec.w + spec.d) * 16 + MARGIN * 2;
  const oy = spec.wallH + spec.roofH + 14;
  const height = oy + (spec.w + spec.d) * 8 + 6;
  const ox = spec.d * 16 + MARGIN;
  const stages: HTMLCanvasElement[] = [];
  const shadows: (HTMLCanvasElement | null)[] = [];
  for (let s = 0; s < STAGE_COUNT; s++) {
    stages.push(drawStage(spec, s, width, height, ox, oy).toCanvas());
    const sh = drawShadow(spec, s);
    shadows.push(sh ? sh.toCanvas() : null);
  }
  const top = spec.wallH + spec.roofH + 6;
  return {
    spec, stages, shadows, ox, oy, width, height,
    shadowOx: spec.d * 16 + MARGIN,
    shadowOy: 6,
    smoke: spec.chimney ? [(0.87 - 0.72) * 16, (0.87 + 0.72) * 8 - top] : null,
  };
}

function drawShadow(spec: BuildingSpec, stage: number): Px | null {
  const tall = [0, FOUNDATION, spec.wallH * 0.7, spec.wallH, spec.wallH + spec.roofH * 0.6][stage];
  if (tall <= 0) return null;
  const { w, d } = spec;
  const ox = d * 16 + MARGIN;
  const oy = 6;
  const P = new Px((w + d) * 16 + MARGIN * 2 + 48, (w + d) * 8 + 40);
  const steps = Math.max(1, Math.ceil(tall / 2));
  for (let s = 0; s <= steps; s++) {
    const k = (s / steps) * tall;
    const dx = k * 1.1;
    const dy = k * 0.42;
    P.poly(
      [
        [ox + dx, oy + dy],
        [ox + w * 16 + dx, oy + w * 8 + dy],
        [ox + (w - d) * 16 + dx, oy + (w + d) * 8 + dy],
        [ox - d * 16 + dx, oy + d * 8 + dy],
      ],
      PAL.shadow,
    );
  }
  return P;
}

function drawStage(spec: BuildingSpec, stage: number, W: number, H: number, ox: number, oy: number): Px {
  const P = new Px(W, H);
  const { w, d, wallH: Hh, roofH: Rr } = spec;
  const F = FOUNDATION;
  const beam = PAL.wood;
  const beamLight = PAL.woodLight;
  const beamDark = PAL.woodDark;

  /** Building space (tiles across, tiles deep, pixels up) to image pixels. */
  const pt = (x: number, y: number, z: number): Pt => [ox + (x - y) * 16, oy + (x + y) * 8 - z];
  const quad = (a: Pt, b: Pt, c: Pt, e: Pt, col: string, part: string) => P.poly([a, b, c, e], col, { part });
  const ln = (a: Pt, b: Pt, col: string, thick = 1, on?: string, dash = 0) =>
    P.line(a[0], a[1], b[0], b[1], col, thick, { part: on ?? 'beam', on }, dash);
  const upright = (x: number, y: number, z0: number, z1: number, col: string, edge: string) => {
    const a = pt(x, y, z1);
    const b = pt(x, y, z0);
    P.rect(a[0] - 1, a[1], 2, b[1] - a[1], col, { part: 'beam' });
    P.rect(a[0], a[1], 1, b[1] - a[1], edge, { part: 'beam' });
  };
  const post = (x: number, y: number, lit = true) =>
    upright(x, y, F, Hh, lit ? beam : beamDark, lit ? beamDark : shade(beamDark, 0.2));

  if (stage === 0) {
    const corners: [number, number][] = [[0, 0], [w, 0], [w, d], [0, d]];
    for (let n = 0; n < 4; n++) {
      const a = corners[n];
      const b = corners[(n + 1) % 4];
      ln(pt(a[0], a[1], 4), pt(b[0], b[1], 4), '#efe6cf', 1, undefined, 2);
    }
    for (const c of corners) {
      const p = pt(c[0], c[1], 0);
      P.rect(p[0] - 1, p[1] - 6, 2, 6, '#8a6238', { part: 'stake' });
      P.rect(p[0] - 1, p[1] - 7, 2, 1, '#e05a4a', { part: 'stake' });
    }
    return P;
  }

  const slab = () => {
    quad(pt(0, 0, F), pt(w, 0, F), pt(w, d, F), pt(0, d, F), PAL.stoneLight, 'slab');
    quad(pt(0, d, 0), pt(w, d, 0), pt(w, d, F), pt(0, d, F), PAL.stone, 'slabL');
    quad(pt(w, 0, 0), pt(w, d, 0), pt(w, d, F), pt(w, 0, F), PAL.stoneDark, 'slabR');
    const r = makeRng(77 + w * 7 + d);
    for (let n = 0; n < w * d * 5; n++) {
      const p = pt(r() * w, r() * d, F);
      P.set(Math.floor(p[0]), Math.floor(p[1]), PAL.stone, { part: 'slab', on: 'slab' });
    }
    for (let x = 0.5; x < w; x += 0.5) {
      const p = pt(x, d, 1);
      P.set(Math.round(p[0]), Math.round(p[1]), PAL.stoneDark, { part: 'slabL', on: 'slabL' });
    }
  };

  const xs: number[] = [];
  for (let x = 0; x <= w; x++) xs.push(x);
  const backRafters = () => {
    for (const x of xs) ln(pt(x, 0, Hh), pt(x, d / 2, Hh + Rr), beamDark);
  };
  const frontRafters = () => {
    ln(pt(0, d / 2, Hh + Rr), pt(w, d / 2, Hh + Rr), beamLight, 2);
    for (const x of xs) ln(pt(x, d, Hh), pt(x, d / 2, Hh + Rr), beam);
  };

  if (stage === 1) {
    slab();
    return P;
  }

  if (stage === 2) {
    slab();
    post(0, 0, false);
    ln(pt(0, 0, Hh), pt(w, 0, Hh), beamDark, 2);
    ln(pt(0, 0, Hh), pt(0, d, Hh), beamDark, 2);
    upright(0, d / 2, Hh, Hh + Rr, beamDark, shade(beamDark, 0.2));
    backRafters();
    post(w, 0, false);
    post(0, d);
    post(w / 2, d);
    post(w, d / 2, false);
    ln(pt(0, d, Hh), pt(w, d, Hh), beam, 2);
    ln(pt(w, 0, Hh), pt(w, d, Hh), beamDark, 2);
    ln(pt(0, d, F + 1), pt(w * 0.5, d, Hh - 1), beam);
    ln(pt(w, d * 0.5, Hh - 1), pt(w, d, F + 1), beamDark);
    post(w, d);
    upright(w, d / 2, Hh, Hh + Rr, beamDark, shade(beamDark, 0.2));
    frontRafters();
    return P;
  }

  const walls = (finished: boolean) => {
    quad(pt(0, d, F), pt(w, d, F), pt(w, d, Hh), pt(0, d, Hh), spec.wallL, 'wallL');
    quad(pt(w, 0, F), pt(w, d, F), pt(w, d, Hh), pt(w, 0, Hh), spec.wallR, 'wallR');
    if (spec.planks) {
      for (let x = 0.25; x < w; x += 0.25) ln(pt(x, d, F), pt(x, d, Hh), shade(spec.wallL, 0.14), 1, 'wallL');
      for (let y = 0.25; y < d; y += 0.25) ln(pt(w, y, F), pt(w, y, Hh), shade(spec.wallR, 0.14), 1, 'wallR');
    }
    const hole = '#2b211d';
    const doorH = Math.min(11, Hh - F - 2);
    const da = spec.planks ? w * 0.3 : w * 0.38;
    const db = spec.planks ? w * 0.7 : w * 0.62;
    quad(pt(da, d, F), pt(db, d, F), pt(db, d, F + doorH), pt(da, d, F + doorH), finished ? spec.door : hole, 'door');
    if (finished) {
      ln(pt(da, d, F + doorH), pt(db, d, F + doorH), beamDark);
      if (spec.planks) {
        const a = pt((da + db) / 2, d, F + doorH);
        const b = pt((da + db) / 2, d, F);
        P.rect(a[0], a[1], 1, b[1] - a[1], shade(spec.door, 0.3), { part: 'door', on: 'door' });
      }
      const knob = pt(db - 0.12, d, F + doorH * 0.45);
      P.set(Math.round(knob[0]), Math.round(knob[1]), '#e8c15a', { part: 'door' });
    }
    if (spec.window) {
      const wa = d * 0.3;
      const wb = d * 0.64;
      const z0 = F + 5;
      const z1 = F + 10;
      quad(pt(w, wa, z0), pt(w, wb, z0), pt(w, wb, z1), pt(w, wa, z1), finished ? '#f4cf6e' : hole, 'win');
      if (finished) {
        ln(pt(w, (wa + wb) / 2, z1), pt(w, (wa + wb) / 2, z0), beamDark, 1, 'win');
        ln(pt(w, wa, (z0 + z1) / 2), pt(w, wb, (z0 + z1) / 2), beamDark, 1, 'win');
      }
    }
    ln(pt(0, d, Hh), pt(w, d, Hh), beam, 2);
    ln(pt(w, 0, Hh), pt(w, d, Hh), beamDark, 2);
    ln(pt(0, d, F + 2), pt(w, d, F + 2), beam, 2);
    ln(pt(w, 0, F + 2), pt(w, d, F + 2), beamDark, 2);
    if (!spec.planks) {
      ln(pt(0.1, d, F + 3), pt(da - 0.15, d, Hh - 2), beam, 1, 'wallL');
      ln(pt(w, 0.12, F + 3), pt(w, d * 0.24, Hh - 2), beamDark, 1, 'wallR');
      post(da, d);
      post(db, d);
    }
    post(0, d);
    post(w, 0, false);
    post(w, d);
  };

  if (stage === 3) {
    slab();
    quad(pt(0, 0, F), pt(w, 0, F), pt(w, 0, Hh), pt(0, 0, Hh), shade(spec.wallR, 0.38), 'in');
    quad(pt(0, 0, F), pt(0, d, F), pt(0, d, Hh), pt(0, 0, Hh), shade(spec.wallL, 0.46), 'in');
    backRafters();
    walls(false);
    frontRafters();
    P.outline((n) => shade(n, 0.6));
    return P;
  }

  // Stage 4: the finished building.
  slab();
  walls(true);
  P.poly([pt(w, 0, Hh), pt(w, d, Hh), pt(w, d / 2, Hh + Rr)], spec.wallR, { part: 'wallR' });
  if (spec.planks) {
    for (let y = 0.25; y < d; y += 0.25) {
      const rise = Rr * (1 - Math.abs(y - d / 2) / (d / 2));
      ln(pt(w, y, Hh), pt(w, y, Hh + rise), shade(spec.wallR, 0.14), 1, 'wallR');
    }
  } else {
    upright(w, d / 2, Hh, Hh + Rr, beamDark, shade(beamDark, 0.2));
  }
  ln(pt(w, 0, Hh), pt(w, d, Hh), beamDark, 2);

  const e = 0.16;
  quad(pt(-e, -e, Hh - 1), pt(w + e, -e, Hh - 1), pt(w + e, d / 2, Hh + Rr), pt(-e, d / 2, Hh + Rr), spec.roofDark, 'roofB');
  if (spec.chimney) {
    const x0 = 0.6;
    const x1 = 1.15;
    const y0 = 0.45;
    const y1 = 1.0;
    const z0 = Hh + Rr * 0.3;
    const z1 = Hh + Rr + 5;
    quad(pt(x0, y1, z0), pt(x1, y1, z0), pt(x1, y1, z1), pt(x0, y1, z1), PAL.stone, 'chim');
    quad(pt(x1, y0, z0), pt(x1, y1, z0), pt(x1, y1, z1), pt(x1, y0, z1), PAL.stoneDark, 'chim');
    quad(pt(x0, y0, z1), pt(x1, y0, z1), pt(x1, y1, z1), pt(x0, y1, z1), '#3a3531', 'chim');
  }
  quad(pt(-e, d + e, Hh - 1), pt(w + e, d + e, Hh - 1), pt(w + e, d / 2, Hh + Rr), pt(-e, d / 2, Hh + Rr), spec.roof, 'roofF');
  const rows = Math.max(3, Math.round((Rr + d * 4) / 3.2));
  for (let k = 1; k < rows; k++) {
    const t = k / rows;
    const yy = d / 2 + (d / 2 + e) * t;
    const zz = Hh + Rr - (Rr + 1) * t;
    ln(pt(-e, yy, zz), pt(w + e, yy, zz), spec.roofDark, 1, 'roofF');
  }
  const r = makeRng(5 + w);
  for (let n = 0; n < w * d * 6; n++) {
    const t = r();
    const yy = d / 2 + (d / 2 + e) * t;
    const zz = Hh + Rr - (Rr + 1) * t;
    const p = pt(-e + r() * (w + 2 * e), yy, zz);
    P.set(Math.round(p[0]), Math.round(p[1]), r() < 0.5 ? spec.roofLight : shade(spec.roof, 0.12), { part: 'roofF', on: 'roofF' });
  }
  ln(pt(-e, d / 2, Hh + Rr), pt(w + e, d / 2, Hh + Rr), spec.roofLight);
  const eaveL = pt(-e, d + e, Hh - 1);
  const eaveR = pt(w + e, d + e, Hh - 1);
  const ridgeR = pt(w + e, d / 2, Hh + Rr);
  const backR = pt(w + e, -e, Hh - 1);
  P.line(eaveL[0], eaveL[1], eaveR[0], eaveR[1], spec.roofEdge, 2, { part: 'edge' });
  P.line(eaveR[0], eaveR[1], ridgeR[0], ridgeR[1], spec.roofEdge, 2, { part: 'edge' });
  P.line(ridgeR[0], ridgeR[1], backR[0], backR[1], spec.roofEdge, 1, { part: 'edge' });
  P.outline((n) => shade(n, 0.6));
  return P;
}
