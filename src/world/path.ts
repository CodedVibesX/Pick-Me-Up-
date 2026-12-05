import { Tile } from './map';

const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/**
 * Shortest walkable route between two tiles, moving only along the grid's
 * four directions (which look like the four diagonals on screen).
 * Returns the tiles to step through, not including the starting tile.
 */
export function findPath(blocked: Uint8Array, n: number, from: Tile, to: Tile): Tile[] | null {
  if (from.x === to.x && from.y === to.y) return [];
  const start = from.y * n + from.x;
  const goal = to.y * n + to.x;
  if (blocked[goal]) return null;

  const size = n * n;
  const cost = new Float32Array(size).fill(Infinity);
  const score = new Float32Array(size).fill(Infinity);
  const came = new Int32Array(size).fill(-1);
  const closed = new Uint8Array(size);
  const open: number[] = [start];
  const guess = (k: number) => Math.abs((k % n) - to.x) + Math.abs(((k / n) | 0) - to.y);
  cost[start] = 0;
  score[start] = guess(start);

  while (open.length) {
    let best = 0;
    for (let k = 1; k < open.length; k++) if (score[open[k]] < score[open[best]]) best = k;
    const cur = open[best];
    open[best] = open[open.length - 1];
    open.pop();
    if (cur === goal) {
      const out: Tile[] = [];
      for (let k = cur; k !== start; k = came[k]) out.push({ x: k % n, y: (k / n) | 0 });
      return out.reverse();
    }
    if (closed[cur]) continue;
    closed[cur] = 1;
    const cx = cur % n;
    const cy = (cur / n) | 0;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
      const nk = ny * n + nx;
      if (blocked[nk] || closed[nk]) continue;
      const next = cost[cur] + 1;
      if (next < cost[nk]) {
        cost[nk] = next;
        came[nk] = cur;
        score[nk] = next + guess(nk);
        open.push(nk);
      }
    }
  }
  return null;
}
