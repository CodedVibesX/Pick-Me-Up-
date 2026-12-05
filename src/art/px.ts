import { hx } from '../util';

export type Pt = [number, number];

export interface DrawOpts {
  /** Tag written with the pixel, so later passes can tell hair from skin and so on. */
  part?: string;
  /** Only draw over pixels that already carry this tag. */
  on?: string;
  /** Skip the four corner pixels of a rectangle. */
  cut?: boolean;
}

/**
 * A small pixel canvas with hard edges. All stand-in art is drawn through this,
 * so nothing is ever anti-aliased.
 */
export class Px {
  readonly w: number;
  readonly h: number;
  col: (string | null)[];
  part: string[];

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.col = new Array<string | null>(w * h).fill(null);
    this.part = new Array<string>(w * h).fill('');
  }

  get(x: number, y: number): string | null {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.col[y * this.w + x];
  }

  partAt(x: number, y: number): string {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return '';
    return this.part[y * this.w + x];
  }

  set(x: number, y: number, c: string, o?: DrawOpts): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const k = y * this.w + x;
    if (o?.on !== undefined && this.part[k] !== o.on) return;
    this.col[k] = c;
    this.part[k] = o?.part ?? 'x';
  }

  rect(x: number, y: number, w: number, h: number, c: string, o?: DrawOpts): void {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = Math.round(x + w);
    const y1 = Math.round(y + h);
    for (let j = y0; j < y1; j++) {
      for (let i = x0; i < x1; i++) {
        if (o?.cut && (i === x0 || i === x1 - 1) && (j === y0 || j === y1 - 1)) continue;
        this.set(i, j, c, o);
      }
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: string, o?: DrawOpts): void {
    for (let j = Math.floor(cy - ry) - 1; j <= cy + ry + 1; j++) {
      for (let i = Math.floor(cx - rx) - 1; i <= cx + rx + 1; i++) {
        const dx = (i + 0.5 - cx) / rx;
        const dy = (j + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(i, j, c, o);
      }
    }
  }

  /** Filled polygon, sampled at pixel centres so neighbouring shapes tile without gaps. */
  poly(pts: Pt[], c: string, o?: DrawOpts): void {
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    const y0 = Math.max(0, Math.floor(minY));
    const y1 = Math.min(this.h - 1, Math.ceil(maxY));
    const xs: number[] = [];
    for (let y = y0; y <= y1; y++) {
      const yc = y + 0.5;
      xs.length = 0;
      for (let n = 0; n < pts.length; n++) {
        const a = pts[n];
        const b = pts[(n + 1) % pts.length];
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) {
          xs.push(a[0] + ((yc - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let n = 0; n + 1 < xs.length; n += 2) {
        const xa = Math.ceil(xs[n] - 0.5);
        const xb = Math.ceil(xs[n + 1] - 0.5) - 1;
        for (let x = xa; x <= xb; x++) this.set(x, y, c, o);
      }
    }
  }

  /** Straight line. `thick` grows downward; `dash` makes gaps every `dash` pixels. */
  line(x0: number, y0: number, x1: number, y1: number, c: string, thick = 1, o?: DrawOpts, dash = 0): void {
    let ax = Math.round(x0);
    let ay = Math.round(y0);
    const bx = Math.round(x1);
    const by = Math.round(y1);
    const dx = Math.abs(bx - ax);
    const dy = -Math.abs(by - ay);
    const sx = ax < bx ? 1 : -1;
    const sy = ay < by ? 1 : -1;
    let err = dx + dy;
    let n = 0;
    for (;;) {
      if (!dash || Math.floor(n / dash) % 2 === 0) {
        for (let t = 0; t < thick; t++) this.set(ax, ay + t, c, o);
      }
      if (ax === bx && ay === by) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        ax += sx;
      }
      if (e2 <= dx) {
        err += dx;
        ay += sy;
      }
      n++;
    }
  }

  /** Add a one-pixel outline around everything drawn so far. */
  outline(colourOf: (neighbour: string) => string): void {
    const add: [number, string][] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const k = y * this.w + x;
        if (this.col[k]) continue;
        const n = this.get(x - 1, y) ?? this.get(x + 1, y) ?? this.get(x, y - 1) ?? this.get(x, y + 1);
        if (n) add.push([k, colourOf(n)]);
      }
    }
    for (const [k, c] of add) {
      this.col[k] = c;
      this.part[k] = 'outline';
    }
  }

  /** Copy another pixel canvas onto this one, skipping its empty pixels. */
  blit(src: Px, dx: number, dy: number): void {
    for (let y = 0; y < src.h; y++) {
      const ty = y + dy;
      if (ty < 0 || ty >= this.h) continue;
      for (let x = 0; x < src.w; x++) {
        const c = src.col[y * src.w + x];
        if (!c) continue;
        const tx = x + dx;
        if (tx < 0 || tx >= this.w) continue;
        const k = ty * this.w + tx;
        this.col[k] = c;
        this.part[k] = src.part[y * src.w + x];
      }
    }
  }

  toCanvas(): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(this.w, this.h);
    const d = img.data;
    const cache = new Map<string, [number, number, number]>();
    for (let k = 0; k < this.col.length; k++) {
      const c = this.col[k];
      if (!c) continue;
      let rgb = cache.get(c);
      if (!rgb) {
        rgb = hx(c);
        cache.set(c, rgb);
      }
      d[k * 4] = rgb[0];
      d[k * 4 + 1] = rgb[1];
      d[k * 4 + 2] = rgb[2];
      d[k * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }
}
