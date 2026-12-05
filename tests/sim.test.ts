import { describe, expect, it } from 'vitest';
import { CAST } from '../src/art/characters';
import { Site, Village } from '../src/sim/village';
import { Tile, WorldMap, generateMap, inPlay, workTiles } from '../src/world/map';
import { findPath } from '../src/world/path';

const STEP = 0.05;

interface Run {
  village: Village;
  log: string[];
  says: number;
  hits: number;
  seconds: number;
}

/** Run the village with a fixed time step, so every run is the same. */
function run(maxSeconds: number, each?: (village: Village, map: WorldMap, t: number) => void): Run {
  const map = generateMap();
  const out: Run = { village: null as unknown as Village, log: [], says: 0, hits: 0, seconds: 0 };
  let t = 0;
  const village = new Village(map, CAST, {
    say: (v, text) => {
      out.says++;
      out.log.push(`${t.toFixed(2)} say ${v.id} ${text}`);
    },
    stage: (site) => out.log.push(`${t.toFixed(2)} stage ${site.def.id} ${site.stage}`),
    hit: () => {
      out.hits++;
    },
  });
  out.village = village;
  while (t < maxSeconds && village.activeSite()) {
    village.update(STEP);
    t += STEP;
    each?.(village, map, t);
  }
  out.seconds = t;
  return out;
}

const blockedAt = (map: WorldMap, t: Tile) => map.blocked[t.y * map.n + t.x] === 1;

describe('the map', () => {
  it('is the same every time it is generated', () => {
    const a = generateMap();
    const b = generateMap();
    expect(a.terrain).toEqual(b.terrain);
    expect(a.props).toEqual(b.props);
    expect(Array.from(a.blocked)).toEqual(Array.from(b.blocked));
  });

  it('blocks every tile under a building plot', () => {
    const map = generateMap();
    for (const s of map.sites) {
      for (let j = s.y0; j < s.y0 + s.d; j++) {
        for (let i = s.x0; i < s.x0 + s.w; i++) expect(blockedAt(map, { x: i, y: j })).toBe(true);
      }
    }
  });

  it('gives villagers free tiles to start on, fetch timber from and work at', () => {
    const map = generateMap();
    expect(map.spawn.length).toBeGreaterThanOrEqual(4);
    expect(map.pileAccess.length).toBeGreaterThan(0);
    for (const t of [...map.spawn, ...map.pileAccess, ...map.spots]) {
      expect(inPlay(t.x, t.y)).toBe(true);
      expect(blockedAt(map, t)).toBe(false);
    }
    for (const s of map.sites) {
      const free = workTiles(s).filter((w) => !blockedAt(map, w.tile));
      expect(free.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('connects the start, the timber pile and every work tile', () => {
    const map = generateMap();
    const pile = map.pileAccess[0];
    for (const start of map.spawn) expect(findPath(map.blocked, map.n, start, pile)).not.toBeNull();
    for (const s of map.sites) {
      for (const w of workTiles(s)) {
        if (blockedAt(map, w.tile)) continue;
        expect(findPath(map.blocked, map.n, pile, w.tile)).not.toBeNull();
      }
    }
  });
});

describe('route finding', () => {
  const grid = (rows: string[]) => {
    const n = rows.length;
    const blocked = new Uint8Array(n * n);
    rows.forEach((row, y) => [...row].forEach((c, x) => (blocked[y * n + x] = c === '#' ? 1 : 0)));
    return { n, blocked };
  };

  it('walks straight when nothing is in the way', () => {
    const { n, blocked } = grid(['.....', '.....', '.....', '.....', '.....']);
    const path = findPath(blocked, n, { x: 0, y: 2 }, { x: 4, y: 2 });
    expect(path).toHaveLength(4);
    expect(path?.[3]).toEqual({ x: 4, y: 2 });
  });

  it('goes around a wall by the shortest way and never through it', () => {
    const { n, blocked } = grid(['.....', '.###.', '.....', '.....', '.....']);
    const path = findPath(blocked, n, { x: 2, y: 0 }, { x: 2, y: 2 });
    expect(path).not.toBeNull();
    expect(path).toHaveLength(6);
    let prev = { x: 2, y: 0 };
    for (const step of path ?? []) {
      expect(blocked[step.y * n + step.x]).toBe(0);
      expect(Math.abs(step.x - prev.x) + Math.abs(step.y - prev.y)).toBe(1);
      prev = step;
    }
  });

  it('returns nothing when the goal is walled in or is a wall', () => {
    const { n, blocked } = grid(['.....', '.###.', '.#.#.', '.###.', '.....']);
    expect(findPath(blocked, n, { x: 0, y: 0 }, { x: 2, y: 2 })).toBeNull();
    expect(findPath(blocked, n, { x: 0, y: 0 }, { x: 1, y: 1 })).toBeNull();
  });

  it('returns an empty route when already there', () => {
    const { n, blocked } = grid(['...', '...', '...']);
    expect(findPath(blocked, n, { x: 1, y: 1 }, { x: 1, y: 1 })).toEqual([]);
  });
});

describe('a building site', () => {
  const map = generateMap();

  it('moves through its stages as work is added', () => {
    const site = new Site(map.sites[0], map);
    const total = site.need.reduce((a, b) => a + b, 0);
    expect(site.progress).toBe(0);
    let stageUps = 0;
    for (let n = 0; n < total; n++) {
      expect(site.done).toBe(false);
      if (site.addWork(1)) stageUps++;
    }
    expect(stageUps).toBe(site.need.length);
    expect(site.done).toBe(true);
    expect(site.progress).toBe(1);
    expect(site.addWork(1)).toBe(false);
  });

  it('never gives the same work tile to two villagers', () => {
    const site = new Site(map.sites[0], map);
    const a = site.reserve(1, 16, 16);
    const b = site.reserve(2, 16, 16);
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(a).not.toBe(b);
    site.release(1);
    expect(site.reserve(3, 16, 16)).toBe(a);
  });
});

describe('the village', () => {
  it('finishes both buildings, in order, within four minutes', () => {
    const stages: number[][] = [];
    const result = run(240, (village) => {
      const [hut, shed] = village.sites;
      if (!hut.done) expect(shed.stage === 0 && shed.work === 0).toBe(true);
      stages.push(village.sites.map((s) => s.stage));
    });
    expect(result.village.sites.map((s) => s.done)).toEqual([true, true]);
    expect(result.seconds).toBeLessThan(240);
    for (let n = 1; n < stages.length; n++) {
      for (let s = 0; s < 2; s++) {
        const step = stages[n][s] - stages[n - 1][s];
        expect(step === 0 || step === 1).toBe(true);
      }
    }
  });

  it('keeps everyone on walkable ground the whole time', () => {
    run(240, (village, map) => {
      for (const v of village.villagers) expect(blockedAt(map, v.tile)).toBe(false);
    });
  });

  it('has people hammer and talk along the way', () => {
    const result = run(240);
    expect(result.hits).toBeGreaterThan(20);
    expect(result.says).toBeGreaterThanOrEqual(4);
  });

  it('only builders carry timber, and nobody is left holding any', () => {
    const result = run(240, (village) => {
      for (const v of village.villagers) if (v.role === 'keeper') expect(v.carrying).toBe(false);
    });
    for (let n = 0; n < 400; n++) result.village.update(STEP);
    expect(result.village.villagers.some((v) => v.carrying)).toBe(false);
  });

  it('plays out the same way on every run', () => {
    const a = run(240);
    const b = run(240);
    expect(a.log.length).toBeGreaterThan(8);
    expect(a.log).toEqual(b.log);
  });
});
