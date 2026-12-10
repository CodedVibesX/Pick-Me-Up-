// Tempering: the steps, the refusals, the first tempering, the card, pride, the lit door, the lean, and saves.

import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({ offer: [] as string[], calls: [] as { id: string; star: number; heroStar: number }[] }));
vi.mock('../src/engine/hallmarks', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/engine/hallmarks')>();
  return {
    ...real,
    drawOffer: (_state: unknown, hero: { id: string; star: number }, star: number) => {
      fake.calls.push({ id: hero.id, star, heroStar: hero.star });
      return [...fake.offer];
    },
  };
});

import { COUNT_WORDS, PRIDE_MEMORY, TEMPER_LINE_ANY, TEMPER_LINES, TEMPER_MEMORY, temperLineFor } from '../src/data/temperLines';
import { LEANS } from '../src/data/leans';
import { loadGame, saveGame, step } from '../src/engine/game';
import { leanOf, roleTops } from '../src/engine/lean';
import { GROWTH_LEAN, gainXp, growStats, maxHpOf } from '../src/engine/leveling';
import { lot } from '../src/engine/lots';
import {
  bestRank,
  canTemper,
  isLit,
  LIT_FLAG,
  PRIDE_COST,
  prideTargets,
  repairTempering,
  TEMPER_STEPS,
  temperAct,
  temperNeeds,
  temperOnDay,
  WARDEN_TEMPER_FLAG,
} from '../src/engine/tempering';
import type { ClimbState, GameState, HeroState, Role, RunState, Stats } from '../src/engine/types';
import { TEMPER_WORDS } from '../src/ui/Tempering';
import { away, hall, makeHero, play } from './helpers';

beforeEach(() => {
  fake.offer = [];
  fake.calls = [];
});

/** Tobin, a three star front trainee who meets the first step, and Ambrose, a three star front climber. */
function ready(extra: Partial<GameState> = {}, tobin: Partial<HeroState> = {}): GameState {
  const roster = [
    makeHero('tobin', 'front', 3, { level: 5, climber: false, skillRanks: { tobin_set_wedge: 2 }, ...tobin }),
    makeHero('ambrose', 'front', 3, { level: 2, skillRanks: { ambrose_form_the_line: 1, ambrose_dry_feet: 1 } }),
    makeHero('kit', 'back', 3, { level: 2, skillRanks: { kit_dark_shot: 1, kit_spring_hand: 1 } }),
  ];
  return hall(roster, 11, { stones: { ember: 1, tide: 1, gale: 1 }, catalysts: 1, ...extra });
}

const hero = (s: GameState, id: string) => s.roster.find((h) => h.id === id)!;

/** A game where Tobin stands at this star and meets every need of the next step. */
function atStep(to: number, extra: Partial<GameState> = {}): GameState {
  const st = TEMPER_STEPS[to];
  return ready(
    { stones: { ember: st.stones, tide: st.stones, gale: st.stones }, catalysts: st.catalysts, ...extra },
    { star: to - 1, level: st.level, skillRanks: { tobin_set_wedge: st.rank } },
  );
}

describe('the steps of tempering', () => {
  it('are the table of the design, in one exported place', () => {
    expect(TEMPER_STEPS).toEqual({
      4: { level: 5, rank: 2, stones: 1, catalysts: 1, rise: 1 },
      5: { level: 10, rank: 4, stones: 2, catalysts: 1, rise: 1 },
      6: { level: 16, rank: 6, stones: 4, catalysts: 1, rise: 2 },
    });
  });

  for (const to of [4, 5, 6]) {
    it(`to ${to} stars: all met does it, and takes the stones and the catalyst`, () => {
      const s = atStep(to, { stones: { ember: 9, tide: 8, gale: 7 }, catalysts: 3 });
      const before = hero(s, 'tobin');
      expect(canTemper(s, before)).toBe(true);
      const after = step(s, { type: 'temper', id: 'tobin' });
      const t = hero(after, 'tobin');
      const st = TEMPER_STEPS[to];
      expect(t.star).toBe(to);
      expect(t.birthStar).toBe(3);
      expect(t.level).toBe(before.level);
      expect(t.stats).toEqual({
        strength: before.stats.strength + st.rise,
        intelligence: before.stats.intelligence + st.rise,
        stamina: before.stats.stamina + st.rise,
        agility: before.stats.agility + st.rise,
      });
      expect(maxHpOf(t)).toBe(maxHpOf(before) + 3 * st.rise);
      expect(after.stones).toEqual({ ember: 9 - st.stones, tide: 8 - st.stones, gale: 7 - st.stones });
      expect(after.catalysts).toBe(3 - st.catalysts);
      expect(after.temperCard).toMatchObject({ id: 'tobin', from: to - 1, to, rose: st.rise });
    });

    it(`to ${to} stars: each need alone missing refuses it`, () => {
      const st = TEMPER_STEPS[to];
      const cases: [string, GameState][] = [
        ['level', atStep(to)],
        ['rank', atStep(to)],
        ['ember', atStep(to, { stones: { ember: st.stones - 1, tide: st.stones, gale: st.stones } })],
        ['tide', atStep(to, { stones: { ember: st.stones, tide: st.stones - 1, gale: st.stones } })],
        ['gale', atStep(to, { stones: { ember: st.stones, tide: st.stones, gale: st.stones - 1 } })],
        ['catalyst', atStep(to, { catalysts: st.catalysts - 1 })],
      ];
      cases[0][1] = { ...cases[0][1], roster: cases[0][1].roster.map((h) => (h.id === 'tobin' ? { ...h, level: st.level - 1 } : h)) };
      cases[1][1] = { ...cases[1][1], roster: cases[1][1].roster.map((h) => (h.id === 'tobin' ? { ...h, skillRanks: { tobin_set_wedge: st.rank - 1 } } : h)) };
      for (const [kind, s] of cases) {
        const n = temperNeeds(s, hero(s, 'tobin'));
        expect(n.met, kind).toBe(false);
        expect(n.needs.filter((x) => x.have < x.need).map((x) => x.kind), kind).toEqual([kind]);
        expect(canTemper(s, hero(s, 'tobin')), kind).toBe(false);
        expect(step(s, { type: 'temper', id: 'tobin' }), kind).toBe(s);
      }
    });
  }

  it('counts the best rank among shown skills only', () => {
    const t = makeHero('tobin', 'front', 3, { skillRanks: { tobin_set_wedge: 1, kit_c_old: 9 } });
    expect(bestRank(t)).toBe(1);
    expect(bestRank({ ...t, skillRanks: {} })).toBe(0);
  });

  it('gives a list of every need with what is there and what is asked', () => {
    const s = ready({ stones: { ember: 0, tide: 1, gale: 2 }, catalysts: 0 }, { level: 3, skillRanks: { tobin_set_wedge: 1 } });
    expect(temperNeeds(s, hero(s, 'tobin'))).toEqual({
      id: 'tobin', from: 3, to: 4, step: TEMPER_STEPS[4], blocker: null, met: false,
      needs: [
        { kind: 'level', have: 3, need: 5 },
        { kind: 'rank', have: 1, need: 2 },
        { kind: 'ember', have: 0, need: 1 },
        { kind: 'tide', have: 1, need: 1 },
        { kind: 'gale', have: 2, need: 1 },
        { kind: 'catalyst', have: 0, need: 1 },
      ],
    });
  });
});

describe('what refuses a tempering', () => {
  const blocked: [string, (s: GameState) => GameState][] = [
    ['climb', (s) => ({ ...s, climb: { done: false } as ClimbState })],
    ['run', (s) => ({ ...s, run: { day: 1 } as RunState })],
    ['card', (s) => ({ ...s, temperCard: { id: 'kit', from: 3, to: 4, rose: 1, offer: [], first: true, wardenAside: true } })],
    ['hurt', (s) => ({ ...s, roster: s.roster.map((h) => (h.id === 'tobin' ? { ...h, hurt: true } : h)) })],
    ['hurt', (s) => ({ ...s, day: 4, roster: s.roster.map((h) => (h.id === 'tobin' ? { ...h, hurtUntil: 5 } : h)) })],
    ['refusing', (s) => ({ ...s, roster: s.roster.map((h) => (h.id === 'tobin' ? { ...h, refusing: [{ why: 'low' as const }] } : h)) })],
    ['sheared', (s) => ({ ...s, roster: s.roster.map((h) => (h.id === 'tobin' ? { ...h, fracture: 5 } : h)) })],
    ['phase', (s) => ({ ...s, phase: 'offer' })],
  ];
  for (const [why, make] of blocked) {
    it(`refuses while ${why}`, () => {
      const s = make(ready());
      const n = temperNeeds(s, hero(s, 'tobin'));
      expect(n.met).toBe(true);
      expect(n.blocker).toBe(why);
      expect(canTemper(s, hero(s, 'tobin'))).toBe(false);
      expect(temperAct(s, { type: 'temper', id: 'tobin' })).toBe(s);
    });
  }

  it('a hurt from a run that is over by today does not refuse', () => {
    const s = ready({ day: 5 }, { hurtUntil: 5 });
    expect(canTemper(s, hero(s, 'tobin'))).toBe(true);
  });

  it('refuses a spare hand, a dead hero and nobody', () => {
    const spare = { ...makeHero('spare-0001', 'front', 3, { level: 20, skillRanks: {} }), named: false, name: 'Spare' };
    const s = ready({}, {});
    const withSpare = { ...s, roster: [...s.roster, spare] };
    expect(temperNeeds(withSpare, spare).blocker).toBe('spare');
    expect(step(withSpare, { type: 'temper', id: 'spare-0001' })).toBe(withSpare);
    const gone = { ...s, roster: s.roster.filter((h) => h.id !== 'tobin') };
    expect(temperNeeds(gone, hero(s, 'tobin')).blocker).toBe('gone');
    expect(step(gone, { type: 'temper', id: 'tobin' })).toBe(gone);
    expect(step(s, { type: 'temper', id: 'nobody' })).toBe(s);
  });

  it('a six star has no next step, and says so', () => {
    const s = ready({ stones: { ember: 99, tide: 99, gale: 99 }, catalysts: 99 }, { star: 6, level: 80, skillRanks: { tobin_set_wedge: 10 } });
    const n = temperNeeds(s, hero(s, 'tobin'));
    expect(n).toMatchObject({ from: 6, to: null, step: null, needs: [], blocker: 'top', met: false });
    expect(step(s, { type: 'temper', id: 'tobin' })).toBe(s);
  });

  it('a save takes a seven star, and nothing makes one', () => {
    const s = ready({ stones: { ember: 99, tide: 99, gale: 99 }, catalysts: 99 }, { star: 7, level: 90 });
    const back = loadGame(saveGame(s))!;
    expect(hero(back, 'tobin').star).toBe(7);
    expect(temperNeeds(back, hero(back, 'tobin')).to).toBeNull();
    expect(step(back, { type: 'temper', id: 'tobin' })).toBe(back);
    // From six nothing goes on either.
    const six = ready({ stones: { ember: 99, tide: 99, gale: 99 }, catalysts: 99 }, { star: 6, level: 80, skillRanks: { tobin_set_wedge: 10 } });
    expect(hero(step(six, { type: 'temper', id: 'tobin' }), 'tobin').star).toBe(6);
  });

  it('a stone run open keeps the whole game waiting, tempering too', () => {
    const s = { ...ready(), run: { day: 1 } as RunState };
    expect(step(s, { type: 'temper', id: 'tobin' })).toBe(s);
  });
});

describe('the first tempering, and later ones', () => {
  it('marks the hero as having been tempered and keeps one memory line', () => {
    const s = ready();
    expect(hero(s, 'tobin').sawEditedVision).toBe(false);
    const after = step(s, { type: 'temper', id: 'tobin' });
    const t = hero(after, 'tobin');
    expect(t.sawEditedVision).toBe(true);
    expect(t.memory).toEqual(['I was tempered to four notches.']);
    expect(after.temperCard!.first).toBe(true);
    // A house that has tempered someone stays lit.
    expect(after.flags).toContain(LIT_FLAG);
  });

  it('a later tempering keeps a like line with the new count, and is not a first', () => {
    let s = step(ready(), { type: 'temper', id: 'tobin' });
    s = step(s, { type: 'clearTemperCard' });
    s = {
      ...s,
      stones: { ember: 2, tide: 2, gale: 2 },
      catalysts: 1,
      roster: s.roster.map((h) => (h.id === 'tobin' ? { ...h, level: 10, skillRanks: { tobin_set_wedge: 4 } } : h)),
    };
    const after = step(s, { type: 'temper', id: 'tobin' });
    expect(hero(after, 'tobin').memory).toEqual(['I was tempered to four notches.', 'I was tempered to five notches.']);
    expect(after.temperCard!.first).toBe(false);
  });

  it('keeps a memory at most 40 lines long', () => {
    const s = ready({}, { memory: Array.from({ length: 40 }, (_, i) => 'line ' + i) });
    const t = hero(step(s, { type: 'temper', id: 'tobin' }), 'tobin');
    expect(t.memory).toHaveLength(40);
    expect(t.memory[39]).toBe('I was tempered to four notches.');
  });

  it('no word of what is seen inside, in any sentence of tempering', () => {
    const texts: string[] = [];
    const collect = (v: unknown): void => {
      if (typeof v === 'string') texts.push(v);
      else if (typeof v === 'function') {
        for (const args of [[], [3, 4], ['Ana', 4], [1, 1, 1, 1], ['Strength 1']]) {
          try {
            collect((v as (...a: unknown[]) => unknown)(...args));
          } catch {
            /* a function that needs other arguments */
          }
        }
      } else if (v && typeof v === 'object') Object.values(v).forEach(collect);
    };
    collect(TEMPER_WORDS);
    collect([TEMPER_LINE_ANY, TEMPER_MEMORY, PRIDE_MEMORY, TEMPER_LINES, COUNT_WORDS, temperLineFor('tobin', 'Tobin')]);
    expect(texts.length).toBeGreaterThan(30);
    for (const t of texts) expect(t, t).not.toMatch(/sea|crowd|vision|alone/i);
  });
});

describe('the card after a tempering', () => {
  it('the warden speaks on the first card of a game only', () => {
    let s = step(ready(), { type: 'temper', id: 'tobin' });
    expect(s.temperCard!.wardenAside).toBe(true);
    expect(s.flags).toContain(WARDEN_TEMPER_FLAG);
    s = step(s, { type: 'clearTemperCard' });
    s = { ...s, stones: { ember: 1, tide: 1, gale: 1 }, catalysts: 1, roster: s.roster.map((h) => (h.id === 'kit' ? { ...h, level: 5, skillRanks: { kit_dark_shot: 2, kit_spring_hand: 1 } } : h)) };
    s = step(s, { type: 'temper', id: 'kit' });
    expect(s.temperCard).toMatchObject({ id: 'kit', first: true, wardenAside: false });
  });

  it('holds the offer of two from the hallmarks, asked with the new star', () => {
    fake.offer = ['heavy_hand', 'thick_skin'];
    const s = step(ready(), { type: 'temper', id: 'tobin' });
    expect(fake.calls).toEqual([{ id: 'tobin', star: 4, heroStar: 4 }]);
    expect(hero(s, 'tobin').hallmarkOffer).toEqual(['heavy_hand', 'thick_skin']);
    expect(s.temperCard!.offer).toEqual(['heavy_hand', 'thick_skin']);
  });

  it('with no offer the hero gets none', () => {
    const s = step(ready(), { type: 'temper', id: 'tobin' });
    expect(hero(s, 'tobin').hallmarkOffer).toBeNull();
    expect(s.temperCard!.offer).toEqual([]);
  });

  it('cannot close while the offer is open, and closes once it is picked', () => {
    fake.offer = ['heavy_hand', 'thick_skin'];
    const s = step(ready(), { type: 'temper', id: 'tobin' });
    expect(step(s, { type: 'clearTemperCard' })).toBe(s);
    const picked = { ...s, roster: s.roster.map((h) => (h.id === 'tobin' ? { ...h, hallmarkOffer: null, hallmarks: ['heavy_hand'] } : h)) };
    expect(step(picked, { type: 'clearTemperCard' }).temperCard).toBeNull();
  });

  it('closing with no card changes nothing', () => {
    const s = ready();
    expect(step(s, { type: 'clearTemperCard' })).toBe(s);
  });

  it('an open card holds back the next tempering', () => {
    let s = step(ready({ stones: { ember: 2, tide: 2, gale: 2 }, catalysts: 2 }), { type: 'temper', id: 'tobin' });
    s = { ...s, roster: s.roster.map((h) => (h.id === 'kit' ? { ...h, level: 5, skillRanks: { kit_dark_shot: 2, kit_spring_hand: 1 } } : h)) };
    expect(temperNeeds(s, hero(s, 'kit')).blocker).toBe('card');
    expect(step(s, { type: 'temper', id: 'kit' })).toBe(s);
  });
});

describe('pride', () => {
  it('a trainee tempered past climbers of the same role costs each of them 10 mood once, with a memory line', () => {
    const fergus = makeHero('fergus', 'front', 4, { morale: 70 });
    const low = makeHero('joss', 'front', 3, { morale: 25 });
    const under = makeHero('noemi', 'front', 3, { morale: 15 });
    const trainee = makeHero('mave', 'front', 3, { morale: 70, climber: false });
    const s0 = ready();
    const s = { ...s0, roster: [...s0.roster, fergus, low, under, trainee] };
    expect(prideTargets(s, hero(s, 'tobin')).map((h) => h.id)).toEqual(['ambrose', 'joss', 'noemi']);
    const after = step(s, { type: 'temper', id: 'tobin' });
    expect(hero(after, 'ambrose').morale).toBe(70 - PRIDE_COST);
    expect(hero(after, 'ambrose').memory).toEqual(['Tobin was tempered past me.']);
    expect(hero(after, 'joss').morale).toBe(20);
    expect(hero(after, 'noemi').morale).toBe(15);
    // A climber of another role, a climber at the new star already, and another trainee are not touched.
    expect(hero(after, 'kit')).toEqual(hero(s, 'kit'));
    expect(hero(after, 'fergus')).toEqual(hero(s, 'fergus'));
    expect(hero(after, 'mave')).toEqual(hero(s, 'mave'));
    // The tempered trainee stays a trainee.
    expect(hero(after, 'tobin').climber).toBe(false);
  });

  it('a climber tempered costs nobody anything', () => {
    const s = ready({}, { climber: true });
    expect(prideTargets(s, hero(s, 'tobin'))).toEqual([]);
    const after = step(s, { type: 'temper', id: 'tobin' });
    expect(hero(after, 'ambrose')).toEqual(hero(s, 'ambrose'));
  });

  it('is never under the refusal line, so nobody is sent into refusing by it', () => {
    const s = ready();
    const s2 = { ...s, roster: s.roster.map((h) => (h.id === 'ambrose' ? { ...h, morale: 21 } : h)) };
    const after = step(s2, { type: 'temper', id: 'tobin' });
    expect(hero(after, 'ambrose').morale).toBe(20);
    expect(hero(after, 'ambrose').refusing).toEqual([]);
  });
});

describe('the lit door', () => {
  it('is dark while nobody qualifies, and a day turn adds no line', () => {
    const s = ready({ catalysts: 0 });
    expect(isLit(s)).toBe(false);
    const after = away({ ...s, lastSeenDate: '2030-01-01' });
    expect(after.flags).not.toContain(LIT_FLAG);
    expect(after.reports.flatMap((r) => r.lines).some((l) => l.kind === 'lit')).toBe(false);
  });

  it('lights once at a day turn, says so once, and stays lit after the hero no longer qualifies', () => {
    const s = { ...ready(), lastSeenDate: '2030-01-01' };
    expect(isLit(s)).toBe(true);
    let after = away(s, 3);
    expect(after.flags.filter((f) => f === LIT_FLAG)).toHaveLength(1);
    expect(after.reports.flatMap((r) => r.lines).filter((l) => l.kind === 'lit')).toHaveLength(1);
    after = { ...after, catalysts: 0 };
    expect(isLit(after)).toBe(true);
    expect(isLit({ ...after, flags: [] })).toBe(false);
  });

  it('the hook gives the line only when the flag is not set and someone qualifies', () => {
    const s = ready();
    const turned = temperOnDay(s, s, 'away');
    // The line names the hero who is ready, so the report can say who.
    expect(turned.lines).toEqual([{ kind: 'lit', id: 'tobin' }]);
    expect(turned.state.flags).toEqual([LIT_FLAG]);
    expect(temperOnDay(turned.state, s, 'clear')).toEqual({ state: turned.state, lines: [] });
  });

  it('a hero who qualifies but is hurt still lights it: the door shows what they need', () => {
    const s = ready({}, { hurt: true });
    expect(temperOnDay(s, s, 'away').lines).toEqual([{ kind: 'lit', id: 'tobin' }]);
  });
});

describe('a lean of one\'s own', () => {
  const roles: Role[] = ['front', 'back', 'medic', 'scout', 'caster'];
  const ids = Array.from({ length: 300 }, (_, i) => 'h' + i);

  it('a spare hand has none, and a named hero has two different numbers', () => {
    expect(leanOf({ ...makeHero('a', 'front'), named: false })).toBeNull();
    for (const role of roles) {
      for (const id of ids) {
        const l = leanOf(makeHero(id, role))!;
        expect(l.up).not.toBe(l.down);
        expect(roleTops(role)).not.toContain(l.down);
        expect(GROWTH_LEAN[role][l.up]).toBeLessThan(2);
      }
    }
  });

  it('is pure: the same for the same id in every game, whatever else the hero holds', () => {
    for (const id of ids.slice(0, 40)) {
      const a = leanOf(makeHero(id, 'medic'));
      const b = leanOf(makeHero(id, 'medic', 4, { level: 30, morale: 5, memory: ['x'] }));
      expect(b).toEqual(a);
    }
  });

  it('does not lean everyone the same way', () => {
    const ups = new Set(ids.map((id) => leanOf(makeHero(id, 'front'))!.up));
    const downs = new Set(ids.map((id) => leanOf(makeHero(id, 'front'))!.down));
    expect(ups.size).toBe(4);
    expect(downs.size).toBe(2);
  });

  it('a hero set by hand takes the table, and one the role cannot use falls back to the draw', () => {
    LEANS.tobin = { up: 'agility', down: 'intelligence' };
    LEANS.kit = { up: 'agility', down: 'agility' };
    try {
      expect(leanOf(makeHero('tobin', 'front'))).toEqual({ up: 'agility', down: 'intelligence' });
      const drawn = leanOf(makeHero('kit', 'back'))!;
      expect(drawn.up).not.toBe(drawn.down);
    } finally {
      delete LEANS.tobin;
      delete LEANS.kit;
    }
  });

  it('keeps the total a level adds the same on average, for every role', () => {
    const N = 20000;
    const total = (s: Stats) => s.strength + s.intelligence + s.stamina + s.agility;
    const zero: Stats = { strength: 0, intelligence: 0, stamina: 0, agility: 0 };
    for (const role of roles) {
      for (const id of ['a', 'b', 'c', 'd']) {
        const lean = leanOf(makeHero(id, role))!;
        let plain = 0;
        let leaned = 0;
        for (let i = 0; i < N; i++) {
          plain += total(growStats(zero, role, { s: i * 7919 + 1 })[0]);
          leaned += total(growStats(zero, role, { s: i * 7919 + 1 }, lean)[0]);
        }
        expect(Math.abs(plain / N - leaned / N), `${role} ${lean.up} ${lean.down}`).toBeLessThan(0.04);
      }
    }
    // Hundreds of thousands of level rises: under a full run with every file at once it needs more than the default.
  }, 60_000);

  it('shapes growth from level 6 and keeps what the last level added', () => {
    const h = makeHero('vida', 'scout', 3, { level: 5, xp: 0 });
    const [grown, , gained] = gainXp(h, 10_000, { s: 5 });
    expect(gained).toBeGreaterThan(1);
    expect(grown.lastRise).toHaveLength(4);
    expect(grown.lastRise.every((n) => n >= 0 && n <= 2)).toBe(true);
  });

  it('the lot it draws is keyed on the id alone', () => {
    expect(lot(0, 'lean', 'up', 'x')).toBe(lot(0, 'lean', 'up', 'x'));
  });
});

describe('saves and dice', () => {
  const fixtures = ['old-save-card', 'old-save-floor2-climb', 'old-save-floor5-end', 'old-save-floor5', 'old-save-floor6-cleared'];
  for (const name of fixtures) {
    it(`${name} loads with no card and round trips`, () => {
      const g = loadGame(readFileSync(`tests/fixtures/${name}.json`, 'utf8'))!;
      expect(g).not.toBeNull();
      expect(g.temperCard).toBeNull();
      expect(loadGame(saveGame(g))).toEqual(g);
    });
  }

  it('the game after a tempering loads back equal, card and offer too', () => {
    fake.offer = ['heavy_hand', 'thick_skin'];
    const s = step(ready(), { type: 'temper', id: 'tobin' });
    expect(loadGame(saveGame(s))).toEqual(s);
    const closed = step({ ...s, roster: s.roster.map((h) => (h.id === 'tobin' ? { ...h, hallmarkOffer: null } : h)) }, { type: 'clearTemperCard' });
    expect(loadGame(saveGame(closed))).toEqual(closed);
  });

  it('draws nothing from the shared dice', () => {
    const s = ready();
    const after = step(s, { type: 'temper', id: 'tobin' });
    expect(after.rng).toEqual(s.rng);
    expect(after.salt).toBe(s.salt);
  });

  it('a card whose hero is gone, or that is not sound, is closed on load', () => {
    const s = step(ready(), { type: 'temper', id: 'tobin' });
    const gone = { ...s, roster: s.roster.filter((h) => h.id !== 'tobin') };
    expect(loadGame(saveGame(gone))!.temperCard).toBeNull();
    expect(repairTempering(gone).temperCard).toBeNull();
    const odd = { ...s, temperCard: { ...s.temperCard!, to: 9 } };
    expect(repairTempering(odd).temperCard).toBeNull();
    expect(loadGame(saveGame(odd))!.temperCard).toBeNull();
    expect(repairTempering(s)).toBe(s);
    const again = loadGame(saveGame(gone))!;
    expect(loadGame(saveGame(again))).toEqual(again);
  });

  it('a page closed with the card open opens on the same card', () => {
    const s = step(ready(), { type: 'temper', id: 'tobin' });
    const back = loadGame(saveGame(s))!;
    expect(back.temperCard).toEqual(s.temperCard);
    expect(step(back, { type: 'clearTemperCard' }).temperCard).toBeNull();
  });

  it('a whole first session plays the same with tempering in', () => {
    const s = play(ready(), [{ type: 'temper', id: 'tobin' }, { type: 'clearTemperCard' }]);
    expect(s.temperCard).toBeNull();
    expect(hero(s, 'tobin').star).toBe(4);
  });
});
