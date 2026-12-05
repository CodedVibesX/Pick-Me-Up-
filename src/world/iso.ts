/**
 * The diagonal ("isometric") layout. The world is a square grid of tiles that is
 * drawn rotated 45 degrees and squashed, so each tile is a 32x16 diamond.
 *
 * Grid x runs down-right on screen, grid y runs down-left.
 */
export const MAP_N = 34;
export const TW = 32;
export const TH = 16;

/** Space above the map for tall things at the far edge. */
export const PAD_TOP = 72;
export const PAD_BOTTOM = 24;

export const OX = MAP_N * (TW / 2);
export const OY = PAD_TOP;

export const WORLD_W = MAP_N * TW;
export const WORLD_H = MAP_N * TH + PAD_TOP + PAD_BOTTOM;

/** Grid position (fractions allowed) to art pixels. */
export function toScreen(gx: number, gy: number): { x: number; y: number } {
  return { x: OX + (gx - gy) * (TW / 2), y: OY + (gx + gy) * (TH / 2) };
}

/** Centre of a whole tile, in art pixels. */
export function tileCentre(i: number, j: number): { x: number; y: number } {
  return toScreen(i + 0.5, j + 0.5);
}
