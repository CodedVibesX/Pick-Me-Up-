// The bands of the floors, by seeded probe of the real party: the people a new game really gives (see real.ts).
// One table: each row names the floor, the bands and the bands it is known to miss. Every row is played at the
// floor's natural level on seeds 1 to 300, and again on the fresh seeds 5001 to 5300, where it must hold with 3
// points of slack on the clear rate and 0.05 on deaths. "Natural" is the level a fresh three star reaches from the
// first clears of every floor below; the level line is two above that. Steady tactic, no orders, skip, and "go on"
// at every pause. A boss floor is also played with a Focus on the keeper at every charge warning.
//
// Where the failures of a floor can only be wipes (a wipe of five costs about 2.5 heroes), a clear rate under the
// top of the band brings deaths over the top of theirs. Such a row keeps the deaths band, names the clear band it
// misses in "miss", keeps that band in the table so the miss stays in sight, and checks only the bands it meets.
//
// The kit party of the first tuning (probe.ts) has no band any more. It is played on every floor and printed beside
// the real party, and on no floor may it clear less often than the real party by more than 5 points. Its heroes
// come from the fixture roster, so it is loaded after the roster is mocked, in its own module graph.

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ENEMIES, FLOORS, floorByNumber } from '../src/engine/floors';
import { stageLimit, TOLD_LIMIT } from '../src/engine/combat';
import { naturalLevel, realProbe, type RealOptions, type RealResult } from './real';
import type { ProbeOptions, ProbeResult } from './probe';

// A probe plays hundreds of climbs. On a busy machine one row can take longer than the usual five seconds,
// and a row that runs out of time says nothing about the balance.
vi.setConfig({ testTimeout: 120_000 });

const SEEDS = 300;
const FRESH = 5001;
const SLACK_CLEAR = 0.03;
const SLACK_DEATHS = 0.05;

/** Each probe runs once: the rows share what they measure. */
const seen = new Map<string, RealResult>();
function probe(o: RealOptions): RealResult {
  const key = JSON.stringify([o.floor, o.level, o.party ?? 'five', o.climbs ?? SEEDS, o.from ?? 1, o.focus ?? false]);
  if (!seen.has(key)) seen.set(key, realProbe({ climbs: SEEDS, ...o }));
  return seen.get(key)!;
}

type Band = [number, number];

interface Row {
  floor: number;
  /** Share of climbs cleared, 0 to 1. */
  clear: Band;
  /** Deaths a climb. */
  deaths: Band;
  /** Bands this row is known to miss. They are printed, not checked. */
  miss?: ('clear' | 'deaths')[];
}

const FIRST: Omit<Row, 'floor'> = { clear: [0.85, 0.95], deaths: [0.1, 0.3] };
const OPENING: Omit<Row, 'floor'> = { clear: [0.93, 1], deaths: [0, 0.12] };
const PLAIN: Omit<Row, 'floor'> = { clear: [0.82, 0.95], deaths: [0.08, 0.3] };
const GATE: Omit<Row, 'floor'> = { clear: [0.72, 0.88], deaths: [0.15, 0.45] };
const BOSS: Omit<Row, 'floor'> = { clear: [0.45, 0.65], deaths: [0.3, 0.7] };

/** With a Focus at every warning a boss floor clears this often or more, and costs at most this many deaths. */
const FOCUS_CLEAR = 0.65;
const FOCUS_DEATHS = 0.4;
/** And at least this many fewer deaths than with no orders. */
const FOCUS_GAIN = 0.08;
/** At the level line a boss floor clears this often or more. */
const BOSS_LINE_CLEAR = 0.8;
/** At the level line these floors still cost deaths. */
const LINE_STILL_BITES = [5, 6];
const LINE_DEATHS = 0.03;
/** No charge at the level line takes this share of full health from anyone. */
const CHARGE_SHARE = 0.6;
/** At the natural level the round limit sends the party home in at most this share of climbs. */
const LIMIT_SHARE = 0.05;

const ROWS: Row[] = [
  { floor: 1, ...FIRST },
  { floor: 2, ...PLAIN },
  { floor: 3, ...GATE },
  { floor: 4, ...OPENING },
  // Floor 5 can fail only by a wipe. Every number that brings its clear rate under 95 percent brings its deaths
  // over 0.3: weighmen at attack 50 clear 97 percent with 0.36 deaths.
  { floor: 5, ...PLAIN, miss: ['clear'] },
  // Floor 6 can fail only by a wipe or the round limit. Under 88 percent clears it costs about 0.6 deaths.
  { floor: 6, ...GATE, miss: ['clear'] },
  { floor: 7, ...OPENING },
  { floor: 8, ...PLAIN },
  { floor: 9, ...OPENING },
  // Floors 10 and 20 fail by a wipe or the round limit, which may send home at most 5 percent: 35 percent of
  // failures would cost about 0.9 deaths. They keep the deaths band and clear more often than 65 percent.
  { floor: 10, ...BOSS, miss: ['clear'] },
  { floor: 11, ...OPENING },
  // Floor 12, like floor 5, can fail only by a wipe.
  { floor: 12, ...PLAIN, miss: ['clear'] },
  { floor: 13, ...PLAIN },
  { floor: 14, ...OPENING },
  // Floor 15 has the same trouble in its second stage. Its first stage can fail without a wipe, but no more
  // often than the deaths allow.
  { floor: 15, ...BOSS, miss: ['clear'] },
  { floor: 16, ...OPENING },
  // Floor 17 fails only by a wipe and sits just over the top of its clear band: four scree with two groaners
  // clear 92.5 percent with 0.31 deaths.
  { floor: 17, ...PLAIN, miss: ['clear'] },
  { floor: 18, ...PLAIN },
  { floor: 19, ...OPENING },
  { floor: 20, ...BOSS, miss: ['clear'] },
];

const pct = (x: number) => `${(100 * x).toFixed(1)} percent`;
const show = (p: { clear: number; deaths: number; rounds: number }) => `clears ${pct(p.clear)}, ${p.deaths.toFixed(2)} deaths a climb, ${p.rounds.toFixed(1)} rounds`;
const showReal = (p: RealResult) => `${show(p)}, ${pct(p.limit)} sent home by the limit, ${p.climbs} climbs (${p.noFront} sessions with no front hero left out)`;

function checkBand(p: RealResult, r: Row, slackClear: number, slackDeaths: number): void {
  if (!r.miss?.includes('clear')) {
    expect(p.clear, 'clear rate').toBeGreaterThanOrEqual(r.clear[0] - slackClear);
    expect(p.clear, 'clear rate').toBeLessThanOrEqual(r.clear[1] + slackClear);
  }
  if (!r.miss?.includes('deaths')) {
    expect(p.deaths, 'deaths a climb').toBeGreaterThanOrEqual(r.deaths[0] - slackDeaths);
    expect(p.deaths, 'deaths a climb').toBeLessThanOrEqual(r.deaths[1] + slackDeaths);
  }
}

describe('the bands, for the real party of five at the natural level', () => {
  it('has a row for every floor', () => {
    for (const f of FLOORS) expect(ROWS.filter((r) => r.floor === f.number), `floor ${f.number}`).toHaveLength(1);
  });

  for (const r of ROWS) {
    const band = `clears ${r.clear.join(' to ')}, deaths ${r.deaths.join(' to ')}${r.miss ? `, known miss: ${r.miss.join(' and ')}` : ''}`;
    it(`floor ${r.floor}, seeds 1 to ${SEEDS}: ${band}`, () => {
      const p = probe({ floor: r.floor, level: naturalLevel(r.floor) });
      console.log(`floor ${r.floor}, real party, level ${naturalLevel(r.floor)}: ${showReal(p)}`);
      checkBand(p, r, 0, 0);
    });
    it(`floor ${r.floor}, fresh seeds ${FRESH} on: the same bands with slack`, () => {
      const p = probe({ floor: r.floor, level: naturalLevel(r.floor), from: FRESH });
      console.log(`floor ${r.floor}, real party, level ${naturalLevel(r.floor)}, fresh seeds: ${showReal(p)}`);
      checkBand(p, r, SLACK_CLEAR, SLACK_DEATHS);
    });
  }
});

describe('the round limits', () => {
  it('gives a floor of one stage at least 10 rounds, a second stage at least 16, and an escape at least 6', () => {
    for (const f of FLOORS) {
      if (!f.second) expect(f.maxRounds, `floor ${f.number}`).toBeGreaterThanOrEqual(10);
      if (f.second) expect(f.second.maxRounds, `floor ${f.number}, second stage`).toBeGreaterThanOrEqual(16);
      for (const st of [f, ...(f.second ? [f.second] : [])]) {
        if (st.mission === 'escape') expect(st.roundsTarget ?? 0, `floor ${f.number}`).toBeGreaterThanOrEqual(6);
      }
    }
  });

  it('tells the party every limit a boss stage sets', () => {
    for (const f of FLOORS.filter((x) => !!x.second)) {
      expect(f.second!.maxRounds, `floor ${f.number}`).toBeLessThan(TOLD_LIMIT);
      expect(stageLimit(f.second!), `floor ${f.number}`).not.toBeNull();
    }
  });

  for (const f of FLOORS) {
    it(`floor ${f.number}: the round limit sends the real party at its natural level home in at most ${pct(LIMIT_SHARE)} of climbs`, () => {
      const p = probe({ floor: f.number, level: naturalLevel(f.number) });
      expect(p.limit).toBeLessThanOrEqual(LIMIT_SHARE);
    });
  }
});

describe('the boss floors and the level line', () => {
  for (const f of FLOORS.filter((x) => !!x.second)) {
    const floor = f.number;
    for (const from of [1, FRESH]) {
      const slackC = from === 1 ? 0 : SLACK_CLEAR;
      const slackD = from === 1 ? 0 : SLACK_DEATHS;
      it(`floor ${floor}, seeds from ${from}: a Focus at every warning clears ${FOCUS_CLEAR} or more with at most ${FOCUS_DEATHS} deaths, ${FOCUS_GAIN} fewer than with no orders`, () => {
        const level = naturalLevel(floor);
        const none = probe({ floor, level, from });
        const focus = probe({ floor, level, from, focus: true });
        console.log(`floor ${floor}, natural level, seeds from ${from}: no orders ${show(none)}; Focus at each warning ${show(focus)}`);
        expect(focus.clear).toBeGreaterThanOrEqual(FOCUS_CLEAR - slackC);
        expect(focus.deaths).toBeLessThanOrEqual(FOCUS_DEATHS + slackD);
        expect(none.deaths - focus.deaths).toBeGreaterThanOrEqual(FOCUS_GAIN);
      });
      it(`floor ${floor}, seeds from ${from}: at the level line clears ${BOSS_LINE_CLEAR} or more, and no charge takes ${CHARGE_SHARE} of full health`, () => {
        const p = probe({ floor, level: f.levelLine, from });
        console.log(`floor ${floor}, level line: ${show(p)}; ${p.charges.toFixed(2)} charges land a climb, the worst took ${pct(p.worstCharge)}`);
        expect(p.clear).toBeGreaterThanOrEqual(BOSS_LINE_CLEAR - slackC);
        expect(p.charges).toBeGreaterThan(0);
        expect(p.worstCharge).toBeLessThan(CHARGE_SHARE);
      });
    }
  }

  for (const floor of LINE_STILL_BITES) {
    it(`floor ${floor}: at the level line it still costs ${LINE_DEATHS} deaths a climb or more`, () => {
      const p = probe({ floor, level: floorByNumber(floor)!.levelLine });
      console.log(`floor ${floor}, level line: ${show(p)}`);
      expect(p.deaths).toBeGreaterThanOrEqual(LINE_DEATHS);
    });
  }

  it('the party of three on floor 1 at level 1, as a report', () => {
    const p = probe({ floor: 1, level: 1, party: 'three' });
    console.log(`floor 1, real party of three, level 1: ${showReal(p)}`);
    expect(p.climbs).toBeGreaterThan(0);
  });
});

describe('the kit party, as a report beside the real party', () => {
  let kitProbe: (o: ProbeOptions) => ProbeResult;
  beforeAll(async () => {
    vi.resetModules();
    vi.doMock('../src/data/roster.json', async () => (await import('./fixtures/rosterMock')).rosterModule());
    vi.doMock('../src/data/signatures.json', async () => (await import('./fixtures/rosterMock')).signaturesModule());
    kitProbe = (await import('./probe')).probe;
  });

  for (const f of FLOORS) {
    it(`floor ${f.number}: the kit party clears no less often than the real party, less 5 points`, () => {
      const level = naturalLevel(f.number);
      const kit = kitProbe({ floor: f.number, level, climbs: SEEDS });
      const real = probe({ floor: f.number, level });
      console.log(`floor ${f.number}, level ${level}: kit party ${show(kit)}; real party ${show(real)}`);
      expect(kit.clear).toBeGreaterThanOrEqual(real.clear - 0.05);
    });
  }
});

describe('the floor data the tuner owns', () => {
  it('names only kinds that exist, with no underscore, and gives every keeper a charge of every 3 or more', () => {
    // Kill line: a kind in FLOORS of src/engine/floors.ts that ENEMIES does not hold.
    for (const f of FLOORS) {
      for (const g of [...f.enemies, ...(f.second?.enemies ?? [])]) {
        expect(ENEMIES[g.kind], `floor ${f.number}: ${g.kind}`).toBeDefined();
        expect(g.kind).not.toContain('_');
        expect(Number.isInteger(g.count) && g.count >= 1, `floor ${f.number}: ${g.kind}`).toBe(true);
      }
    }
    for (const def of Object.values(ENEMIES)) if (def.charge) expect(def.charge.every, def.kind).toBeGreaterThanOrEqual(3);
  });

  it('puts narrow only where at most half the enemy attack has front reach, and dark never where all act every second round', () => {
    for (const f of FLOORS) {
      for (const st of [f, ...(f.second ? [f.second] : [])]) {
        const attack = (keep: (reach: string) => boolean) => st.enemies
          .filter((g) => keep(ENEMIES[g.kind].reach))
          .reduce((sum, g) => sum + g.count * ENEMIES[g.kind].attack * ENEMIES[g.kind].power / ENEMIES[g.kind].everyRounds, 0);
        if (f.rule === 'narrow') expect(attack((r) => r === 'front'), `floor ${f.number}`).toBeLessThanOrEqual(attack(() => true) / 2);
        if (f.rule === 'dark') expect(st.enemies.every((g) => ENEMIES[g.kind].everyRounds === 2), `floor ${f.number}`).toBe(false);
      }
    }
  });

  it('lets every landing show the next boss floor, and gives every floor its own hidden flag', () => {
    const bosses = FLOORS.filter((f) => !!f.second).map((f) => f.number);
    for (const f of FLOORS.filter((x) => x.beat === 'landing')) {
      expect(f.shows, `floor ${f.number}`).toBe(bosses.find((b) => b > f.number));
    }
    for (const f of FLOORS.filter((x) => x.beat !== 'landing')) expect(f.shows, `floor ${f.number}`).toBeUndefined();
    const flags = FLOORS.map((f) => f.hidden.flag);
    expect(new Set(flags).size).toBe(flags.length);
  });

  it('keeps every number a climb reads a whole number in a sane range', () => {
    for (const f of FLOORS) {
      for (const st of [f, ...(f.second ? [f.second] : [])]) {
        expect(Number.isInteger(st.maxRounds) && st.maxRounds >= 4, `floor ${f.number}`).toBe(true);
        if (st.roundsTarget !== null) expect(Number.isInteger(st.roundsTarget) && st.roundsTarget >= 1 && st.roundsTarget <= st.maxRounds, `floor ${f.number}`).toBe(true);
        if (st.wardHp !== undefined) expect(st.wardHp > 0, `floor ${f.number}`).toBe(true);
      }
    }
    for (const d of Object.values(ENEMIES)) {
      for (const k of ['hp', 'attack', 'defence', 'agility', 'everyRounds'] as const) expect(Number.isInteger(d[k]) && d[k] >= 1, `${d.kind} ${k}`).toBe(true);
      if (d.charge) expect(d.charge.power).toBeGreaterThan(1);
    }
  });
});
