// Skills that grow: ranks to 10 on two slopes, the cap the training ground sets, the rank table of skills with
// no number, the second effect of a seasoned skill, and growth by use after a first clear.
// Fights are set up at the combat level after startClimb, the way tests/adv-skills.test.ts does.

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SEASONED_LINES, SKILL_PLAY, fillLine } from '../src/data/skills';
import { MOVES, concludeClimb, rollDeathCheck, saveChance, startClimb, stepClimb } from '../src/engine/combat';
import { floorByNumber } from '../src/engine/floors';
import { loadGame, saveGame } from '../src/engine/game';
import { BASE_RANK_CAP, MAX_RANK, daysToNextRank, gainProgress, rankCap, topRank, trainingTarget } from '../src/engine/progress';
import {
  GROWTH_FLOOR, NO_NUMBER, SEASONED, afterClimbSkills, braceAt, holdTurns, knotKeep, rankWeight, saveBonus, watchRounds,
} from '../src/engine/skillGrowth';
import type { ClimbOutcome, ClimbSetup, ClimbState, GameState, HeroState, Stats } from '../src/engine/types';
import { away, giant, hall, makeHero, runClimb, setupOf } from './helpers';

// Fights here run on floor 1 against enemies that never break, so the round limit is set to thirty for this file.
// A test seam, not a rule change: no rule under test reads the limit.
const FLOOR_ONE = floorByNumber(1)!;
const KEEP_LIMIT = FLOOR_ONE.maxRounds;
beforeAll(() => {
  FLOOR_ONE.maxRounds = 30;
});
afterAll(() => {
  FLOOR_ONE.maxRounds = KEEP_LIMIT;
});

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const statsOf = (s: Partial<Stats> = {}): Stats => ({ strength: 10, intelligence: 10, stamina: 10, agility: 10, ...s });
const hero = (s: GameState, id: string) => s.roster.find((h) => h.id === id)!;
const at = (c: ClimbState, id: string) => c.heroes.findIndex((h) => h.id === id);

/** A climb on floor 1. Growth is awake when floor 6 is cleared, so `awake` sets the highest floor to 6, or else to 0. */
function begin(roster: HeroState[], slots: string[], seed: number, awake = true, extra: Partial<ClimbSetup> = {}): ClimbState {
  const leader = slots.find((id) => id && roster.find((h) => h.id === id)?.named)!;
  return startClimb(hall(roster, seed, { highestFloor: awake ? GROWTH_FLOOR : 0 }), setupOf(1, slots, leader, extra));
}

function craft(c: ClimbState, change: (x: ClimbState) => void): ClimbState {
  const x = clone(c);
  change(x);
  return x;
}

/** Enemies that never break and heroes with deep health. */
function hardy(c: ClimbState): ClimbState {
  return craft(c, (x) => {
    for (const e of x.enemies) {
      e.hp = 1_000_000;
      e.maxHp = 1_000_000;
    }
    for (const h of x.heroes) {
      h.hp = 10_000;
      h.maxHp = 10_000;
    }
  });
}

/** Only the first enemy is left alive. */
function one(c: ClimbState): ClimbState {
  return craft(c, (x) => x.enemies.forEach((e, i) => (e.alive = i === 0)));
}

function rounds(c: ClimbState, n: number): ClimbState {
  let x = c;
  for (let i = 0; i < n && !x.done; i++) x = stepClimb(x);
  return x;
}

/** Steps until a log line with this text appears, and gives the climb at the end of that round. */
function until(c: ClimbState, text: (x: ClimbState) => boolean, max = 30): ClimbState {
  let x = c;
  for (let i = 0; i < max && !x.done; i++) {
    x = stepClimb(x);
    if (text(x)) return x;
  }
  throw new Error('It never happened.');
}

/** While a medic's plain Strike has no weight, a medic picks only from their own skills. A test seam, as in adv-skills. */
function forced<T>(body: () => T): T {
  const basic = MOVES.medic[0];
  const keep = basic.weight;
  basic.weight = 0;
  try {
    return body();
  } finally {
    basic.weight = keep;
  }
}

const lines = (c: ClimbState) => c.log.map((l) => l.text);
const hasLine = (c: ClimbState, text: string) => lines(c).some((t) => t === text);
const used = (c: ClimbState, id: string, skillId: string) => c.heroes[at(c, id)].skills!.find((s) => s.id === skillId)!.used > 0;

// ----- ranks on two slopes ---------------------------------------------------------

describe('ranks to 10 on two slopes', () => {
  it('adds a tenth for each rank to 5 and a twentieth for each rank past it', () => {
    const want = [1, 1.1, 1.2, 1.3, 1.4, 1.45, 1.5, 1.55, 1.6, 1.65];
    for (let rank = 1; rank <= 10; rank++) expect(rankWeight(rank), `rank ${rank}`).toBeCloseTo(want[rank - 1], 10);
    // Ranks up to 5 are exactly what the fight has always used.
    for (let rank = 1; rank <= 5; rank++) expect(rankWeight(rank)).toBe(1 + 0.1 * (rank - 1));
    expect(MAX_RANK).toBe(10);
  });

  it('sizes a sure strike in a real fight by both slopes, with or without growth awake', () => {
    // Mave's Ripple Gig: 2.4 power, twenty strength, against a Drip's defence of 2.
    const strikes = (rank: number, awake: boolean) =>
      forced(() => {
        const mave = makeHero('mave', 'medic', 3, { stats: statsOf({ strength: 20, stamina: 400, agility: 50 }), skillRanks: { mave_ripple_gig: rank } });
        const c = rounds(hardy(one(begin([mave], ['mave'], 1, awake))), 3);
        return new Set(c.log.filter((l) => l.kind === 'skill' && l.actor === 'mave' && /for (\d+)\.$/.test(l.text)).map((l) => Number(/for (\d+)\.$/.exec(l.text)![1])));
      });
    // 20 x 2.4 x weight, less 2, rounded.
    const expected = (rank: number) => Math.round(20 * 2.4 * rankWeight(rank) - 2);
    for (const rank of [1, 4, 5, 6, 8, 10]) {
      expect(strikes(rank, true), `rank ${rank}`).toEqual(new Set([expected(rank)]));
      expect(strikes(rank, false), `rank ${rank} asleep`).toEqual(new Set([expected(rank)]));
    }
    expect(expected(5)).toBe(65);
    expect(expected(6)).toBe(68);
    expect(expected(10)).toBe(77);
  });
});

// ----- the cap -----------------------------------------------------------------------

describe('the cap the training ground sets', () => {
  it('is 5 at level 1 and one more for each level, to 10 at level 6', () => {
    for (let level = 1; level <= 6; level++) {
      const s = hall([], 1, { highestFloor: 6, buildings: { ...hall([], 1).buildings, training: level } });
      expect(rankCap(s), `level ${level}`).toBe(4 + level);
      // Before floor 6 is cleared the cap holds at 5 whatever the level.
      expect(rankCap({ ...s, highestFloor: 5 }), `level ${level} before floor 6`).toBe(5);
      // A skill in the fight trains to the cap, with or without a number. One not in the fight stays at 1,
      // and so does one whose rank gives nothing.
      expect(topRank('kit_dark_shot', rankCap(s))).toBe(4 + level);
      expect(topRank('joss_lifeline', rankCap(s))).toBe(4 + level);
      expect(topRank('fergus_hold_the_door', rankCap(s))).toBe(4 + level);
      expect(topRank('wenna_taste_the_drip', rankCap(s))).toBe(1);
      expect(topRank('no_such_skill', rankCap(s))).toBe(1);
    }
    expect(BASE_RANK_CAP).toBe(5);
    expect(topRank('kit_dark_shot')).toBe(5);
  });

  it('lets the track train a skill to the cap of this game and no further', () => {
    const kit = makeHero('kit', 'back', 3, { job: 'training', skillRanks: { kit_dark_shot: 5 } });
    const base = hall([kit], 1, { highestFloor: 2 });
    // Kill line: trainDay passing 5 in place of rankCap(state).
    expect(trainingTarget(hero(base, 'kit'), rankCap(base))).toBeNull();
    let s = away(base, 12);
    expect(hero(s, 'kit').skillRanks.kit_dark_shot).toBe(5);
    // Level 2 before floor 6 still holds the cap at 5.
    s = away({ ...base, buildings: { ...base.buildings, training: 2 } }, 10);
    expect(hero(s, 'kit').skillRanks.kit_dark_shot).toBe(5);
    const raised = { ...base, highestFloor: 6, buildings: { ...base.buildings, training: 2 } };
    s = away(raised, 10);
    expect(hero(s, 'kit').skillRanks.kit_dark_shot).toBe(6);
    s = away(s, 20);
    expect(hero(s, 'kit').skillRanks.kit_dark_shot).toBe(6);
    expect(hero(s, 'kit').skillProgress.kit_dark_shot).toBe(0);
  });

  it('turns progress into rank in one place, and never past the cap, however much is paid', () => {
    const kit = makeHero('kit', 'back', 3, { skillRanks: { kit_dark_shot: 1 } });
    // So the track, the stone run and a gift, which all pay through gainProgress, can never pass it.
    for (const cap of [5, 6, 7, 8, 9, 10]) {
      const paid = gainProgress(kit, 10_000, cap);
      expect(paid.hero.skillRanks.kit_dark_shot, `cap ${cap}`).toBe(cap);
      expect(paid.rank).toBe(cap);
      expect(paid.hero.skillProgress.kit_dark_shot).toBe(0);
      const more = gainProgress(paid.hero, 5, cap);
      expect(more.skillId).toBeNull();
      expect(more.hero).toBe(paid.hero);
      // A named skill at the cap takes nothing either.
      expect(gainProgress(paid.hero, 5, cap, 'kit_dark_shot').skillId).toBeNull();
    }
    // A named skill takes the progress, not the one the track would pick.
    const two = makeHero('noemi', 'medic', 3, { skillRanks: { noemi_strap_and_stick: 1, noemi_lift_the_weight: 3 } });
    expect(trainingTarget(two, 5)).toBe('noemi_strap_and_stick');
    const lift = gainProgress(two, 1, 5, 'noemi_lift_the_weight');
    expect(lift).toEqual({ hero: { ...two, skillProgress: { noemi_lift_the_weight: 1 } }, skillId: 'noemi_lift_the_weight' });
    // A passive, a skill whose rank gives nothing, a hidden one and one the hero does not have take nothing.
    const joss = makeHero('joss', 'scout', 2, { skillRanks: { joss_lifeline: 1, joss_sure_knot: 1 } });
    expect(gainProgress(joss, 1, 5, 'joss_sure_knot').skillId).toBeNull();
    const wenna = makeHero('wenna', 'caster', 5, { skillRanks: { wenna_salt_poultice: 1, wenna_taste_the_drip: 1 } });
    expect(gainProgress(wenna, 1, 5, 'wenna_taste_the_drip').skillId).toBeNull();
    const fergus = makeHero('fergus', 'front', 4, { skillRanks: { fergus_gate_shove: 1, fergus_hold_the_door: 1 } });
    expect(gainProgress(fergus, 1, 5, 'fergus_next_watch').skillId).toBeNull();
    expect(gainProgress(fergus, 1, 5, 'kit_dark_shot').skillId).toBeNull();
    // Days to the next rank stay two times the rank, to the top.
    for (let rank = 1; rank < 10; rank++) expect(daysToNextRank(rank)).toBe(2 * rank);
  });
});

// ----- the table of skills with no number ------------------------------------------------

describe('what a skill with no number gains from rank', () => {
  it('follows one small table', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(watchRounds)).toEqual([2, 2, 2, 3, 3, 3, 3, 4, 4, 4]);
    expect([1, 2, 3, 6, 7, 10].map((r) => Math.round(braceAt(r) * 100))).toEqual([35, 37, 39, 45, 45, 45]);
    expect([1, 2, 5, 10].map(saveBonus)).toEqual([0, 2, 8, 18]);
    expect([1, 2, 4].map((r) => knotKeep(r, 200))).toEqual([1, 7, 19]);
    expect(knotKeep(10, 5)).toBe(2);
    expect([1, 4, 5, 10].map((r) => holdTurns(2, r))).toEqual([2, 2, 3, 3]);
    expect(braceAt(1)).toBe(0.35);
    expect(NO_NUMBER.brace.most).toBe(45);
  });

  it('a watch of rank 4 lasts one more round in a real fight, and only once growth is awake', () => {
    const left = (rank: number, awake: boolean) => {
      const fergus = makeHero('fergus', 'medic', 4, { stats: statsOf({ stamina: 400 }), skillRanks: { fergus_gate_shove: 1, fergus_next_watch: rank } });
      const c0 = craft(hardy(begin([makeHero('ana', 'front'), fergus], ['ana', '', 'fergus'], 3, awake)), (x) => (x.heroes[at(x, 'ana')].hp = 5000));
      const c = forced(() => until(c0, (x) => used(x, 'fergus', 'fergus_next_watch')));
      return c.scratch.watchLeft;
    };
    // The round of the watch has ended, so one round is gone from what it was given.
    expect(left(1, true)).toBe(1);
    expect(left(3, true)).toBe(1);
    expect(left(4, true)).toBe(2);
    expect(left(8, true)).toBe(3);
    expect(left(8, false)).toBe(1);
  });

  it('a brace of a higher rank is laid sooner: under 41 in 100 at rank 4, where rank 1 waits for 35', () => {
    const laid = (rank: number, awake: boolean) => {
      const everard = makeHero('everard', 'back', 4, { skillRanks: { everard_true_eye: 1, everard_measured_press: 1, everard_ruled_brace: rank } });
      const c0 = craft(hardy(begin([makeHero('ana', 'front'), everard], ['ana', '', 'everard'], 2, awake)), (x) => (x.heroes[at(x, 'ana')].hp = 4000));
      return used(rounds(c0, 1), 'everard', 'everard_ruled_brace');
    };
    // Ana stands at 40 in 100 of her health, and a little under once the Press has struck.
    expect(laid(1, true)).toBe(false);
    expect(laid(3, true)).toBe(false);
    expect(laid(4, true)).toBe(true);
    expect(laid(10, true)).toBe(true);
    expect(laid(10, false)).toBe(false);
  });

  it('a save of rank 3 adds 4 to each roll of the one it reached, and the death check reads it', () => {
    const reached = (rank: number, awake: boolean) => {
      const joss = makeHero('joss', 'back', 2, { skillRanks: { joss_lifeline: rank } });
      // Ana is on her last point in front of a single Drip.
      const c0 = craft(hardy(one(begin([makeHero('ana', 'front'), joss], ['ana', '', 'joss'], 4, awake))), (x) => (x.heroes[at(x, 'ana')].hp = 1));
      return until(c0, (x) => x.heroes[at(x, 'ana')].downed);
    };
    const c3 = reached(3, true);
    expect(used(c3, 'joss', 'joss_lifeline')).toBe(true);
    expect(c3.scratch[`h${at(c3, 'ana')}_savePlus`]).toBe(4);
    expect(reached(1, true).scratch[`h${at(c3, 'ana')}_savePlus`]).toBeUndefined();
    expect(reached(3, false).scratch[`h${at(c3, 'ana')}_savePlus`]).toBeUndefined();

    // The death check counts the points. Forty is used so that the rolls come out differently.
    const done = craft(c3, (x) => {
      x.done = true;
      x.scratch[`h${at(x, 'ana')}_savePlus`] = 40;
    });
    const state = hall([makeHero('ana', 'front'), makeHero('joss', 'back', 2)], 4);
    const out = concludeClimb(state, done);
    const chance = saveChance({ medicStanding: true, bond: 0, tactic: 'steady', plus: 40 });
    expect(chance).toBe(95);
    expect(out.checks[0]).toEqual(rollDeathCheck('ana', chance, done.rng)[0]);
    const plain = concludeClimb(state, craft(done, (x) => delete x.scratch[`h${at(x, 'ana')}_savePlus`]));
    expect(plain.checks[0]).toEqual(rollDeathCheck('ana', 60, done.rng)[0]);
  });

  it('a knot of rank 3 keeps the one it holds at 1 health plus 6 in 100 of their health', () => {
    const kept = (rank: number, awake: boolean) => {
      // The fight reads whatever rank the save holds. A knot that can be trained is a signature or a kit skill.
      const joss = makeHero('joss', 'back', 2, { skillRanks: { joss_lifeline: 1, joss_sure_knot: rank } });
      const c0 = craft(hardy(one(begin([makeHero('ana', 'front'), joss], ['ana', '', 'joss'], 5, awake))), (x) => (x.heroes[at(x, 'ana')].hp = 1));
      const c = until(c0, (x) => used(x, 'joss', 'joss_sure_knot'));
      return c.heroes[at(c, 'ana')].hp;
    };
    expect(kept(1, true)).toBe(1);
    expect(kept(3, true)).toBe(601);
    expect(kept(3, false)).toBe(1);
  });

  it('a hold of rank 5 takes one more turn', () => {
    const stag = (rank: number, awake: boolean) => {
      const wenna = makeHero('wenna', 'caster', 5, { skillRanks: { wenna_salt_poultice: 1, wenna_long_night: rank } });
      const c0 = craft(hardy(one(begin([makeHero('ana', 'front'), wenna], ['ana', '', 'wenna'], 6, awake))), (x) => (x.heroes[at(x, 'ana')].hp = 4000));
      const c = rounds(c0, 1);
      expect(used(c, 'wenna', 'wenna_long_night')).toBe(true);
      return c.scratch.e0_stag;
    };
    expect(stag(5, true) - stag(4, true)).toBe(1);
    expect(stag(4, true)).toBe(stag(1, true));
    expect(stag(5, false)).toBe(stag(1, true));
  });
});

// ----- seasoned ----------------------------------------------------------------------

describe('a seasoned skill', () => {
  /** A forced medic with one own skill of this rank, on floor 1 against one Drip, until the skill has been used. */
  function season(id: string, skillId: string, rank: number, awake = true, seed = 1, tweak?: (x: ClimbState) => void) {
    const h = makeHero(id, 'medic', 3, { stats: statsOf({ strength: 20, intelligence: 20, stamina: 400, agility: 50 }), skillRanks: { [skillId]: rank } });
    const c0 = craft(hardy(one(begin([makeHero('ana', 'front'), makeHero('bo', 'back'), h], ['ana', '', 'bo', id], seed, awake))), (x) => tweak?.(x));
    return forced(() => until(c0, (x) => used(x, id, skillId)));
  }
  const drip = 'the Drip';

  it('strike: leaves the target open, and the next blow on it this round lands a tenth harder', () => {
    // Mave's Ripple Gig cannot miss. The Drip is not known on a fresh save, so the log calls it a shape.
    const c6 = season('mave', 'mave_ripple_gig', 6);
    const opened = fillLine(SEASONED_LINES.strike, { name: 'Mave', target: 'a shape' });
    expect(hasLine(c6, opened)).toBe(true);
    expect(hasLine(season('mave', 'mave_ripple_gig', 5), opened)).toBe(false);
    expect(hasLine(season('mave', 'mave_ripple_gig', 6, false), opened)).toBe(false);
    // The opening lasts only the round it was made in.
    expect(c6.scratch.e0_open ?? 0).toBe(0);

    // The next blow on an open shape: Ana's Strike of 20 x 1.8 less 2 is 34, and 37 with the opening.
    const blows = (open: boolean) => {
      const ana = makeHero('ana', 'front', 1, { stats: statsOf({ strength: 20, stamina: 400, agility: 50 }) });
      const c0 = craft(hardy(one(begin([ana], ['ana'], 2))), (x) => {
        if (open) x.scratch.e0_open = 1;
      });
      const c = until(c0, (x) => x.log.some((l) => l.actor === 'ana' && /for \d+\.$/.test(l.text)));
      const first = c.log.find((l) => l.actor === 'ana' && /for \d+\.$/.test(l.text))!;
      return { n: Number(/for (\d+)\.$/.exec(first.text)![1]), left: c.scratch.e0_open ?? 0 };
    };
    // A Strike or a Heavy Blow, whichever was picked.
    expect([34, 46]).toContain(blows(false).n);
    expect([37, 51]).toContain(blows(true).n);
    expect(blows(true).left).toBe(0);
    expect(SEASONED.strike).toBe(0.1);
  });

  it('stagger: takes one more turn from a shape that is not a keeper, and none more from a keeper', () => {
    const stag = (rank: number, keeper: boolean) => {
      const c = season('tobin', 'tobin_set_wedge', rank, true, 3, (x) => {
        if (keeper) x.enemies[0].key = 'capstone_1';
      });
      return { n: c.scratch.e0_stag, slow: lines(c).some((t) => t.endsWith('is slow to come back from it.')) };
    };
    expect(stag(6, false).n - stag(5, false).n).toBe(1);
    expect(stag(6, false).slow).toBe(true);
    expect(stag(5, false).slow).toBe(false);
    expect(stag(6, true).n).toBe(stag(5, true).n);
    expect(stag(6, true).slow).toBe(false);
  });

  it('stagger with no power: a seasoned hold takes one more turn again from a shape that is not a keeper', () => {
    const stag = (rank: number) => {
      const wenna = makeHero('wenna', 'caster', 5, { skillRanks: { wenna_salt_poultice: 1, wenna_long_night: rank } });
      const c0 = craft(hardy(one(begin([makeHero('ana', 'front'), wenna], ['ana', '', 'wenna'], 6))), (x) => (x.heroes[at(x, 'ana')].hp = 4000));
      const c = rounds(c0, 1);
      return { n: c.scratch.e0_stag, slow: lines(c).some((t) => t.endsWith('is slow to come back from it.')) };
    };
    expect(stag(6).n - stag(5).n).toBe(1);
    expect(stag(6).slow).toBe(true);
    expect(stag(5).slow).toBe(false);
  });

  it('mark: the mark lasts one more round', () => {
    const c6 = season('vida', 'vida_read_the_hands', 6, true, 2);
    const c5 = season('vida', 'vida_read_the_hands', 5, true, 2);
    expect(c6.scratch.e0_mark - c5.scratch.e0_mark).toBe(1);
    expect(lines(c6).some((t) => t.startsWith('The mark on '))).toBe(true);
    expect(lines(c5).some((t) => t.startsWith('The mark on '))).toBe(false);
  });

  it('heal: the next most hurt ally gets a quarter of the heal too', () => {
    const hurt = (x: ClimbState) => {
      x.heroes[at(x, 'ana')].hp = 3000;
      x.heroes[at(x, 'bo')].hp = 6000;
    };
    // Hesper is a medic who heals with Warm Broth or Mend. Twenty intelligence times 1.5 at rank 1.
    const c6 = season('hesper', 'hesper_warm_broth', 6, true, 1, hurt);
    const extra = c6.log.find((l) => l.text.startsWith('Hesper has enough left over for '));
    expect(extra).toBeDefined();
    const main = c6.log.find((l) => l.actor === 'hesper' && l.text.startsWith('Hesper cleans and dresses'))!;
    const given = Number(/(\d+) back\.$/.exec(main.text)![1]);
    expect(extra!.text).toBe(`Hesper has enough left over for ${extra!.target === 'bo' ? 'Bo' : 'Ana'}. ${Math.round(given * SEASONED.heal)} back.`);
    expect(hasLine(season('hesper', 'hesper_warm_broth', 5, true, 1, hurt), extra!.text)).toBe(false);
    expect(season('hesper', 'hesper_warm_broth', 5, true, 1, hurt).log.some((l) => l.text.startsWith('Hesper has enough left over'))).toBe(false);
  });

  it('guard: says so, and the back row takes half the cut too', () => {
    const c6 = season('ambrose', 'ambrose_form_the_line', 6);
    expect(hasLine(c6, SEASONED_LINES.guard)).toBe(true);
    expect(c6.scratch.guardBack).toBe(1);
    const c5 = season('ambrose', 'ambrose_form_the_line', 5);
    expect(hasLine(c5, SEASONED_LINES.guard)).toBe(false);
    expect(c5.scratch.guardBack).toBeUndefined();

    // A Sounder strikes the back row. With a guard of 0.2 in front, half of it covers the back row too.
    const hit = (back: boolean) => {
      const c0 = craft(hardy(begin([makeHero('ana', 'front'), makeHero('bo', 'back')], ['ana', '', 'bo'], 1)), (x) => {
        x.enemies.forEach((e) => (e.alive = e.key.startsWith('sounders')));
        Object.assign(x.scratch, { guardLeft: 5, guardCut: 0.2 });
        if (back) x.scratch.guardBack = 1;
      });
      const c = until(c0, (y) => y.log.some((l) => l.kind === 'hurt' && l.actor === 'bo'));
      return c.log.filter((l) => l.kind === 'hurt' && l.actor === 'bo').map((l) => Number(/for (\d+)\.$/.exec(l.text)![1]))[0];
    };
    expect(hit(true)).toBe(Math.round(hit(false) * (1 - 0.2 * SEASONED.guard)));
    expect(hit(true)).toBeLessThan(hit(false));
  });

  it('watch: says so, and the watcher takes a tenth less while watching', () => {
    const watch = (rank: number) => season('fergus', 'fergus_next_watch', rank, true, 3, (x) => (x.heroes[at(x, 'ana')].hp = 2000));
    const c6 = watch(6);
    expect(hasLine(c6, 'Fergus sets their feet.')).toBe(true);
    expect(c6.scratch.watchEase).toBe(1);
    expect(hasLine(watch(5), 'Fergus sets their feet.')).toBe(false);

    // A Drip's blow on the watcher, with a tenth off while the watch is seasoned.
    const hit = (ease: boolean) => {
      const c0 = craft(hardy(one(begin([makeHero('ana', 'front'), makeHero('bo', 'back')], ['ana', '', 'bo'], 1))), (x) => {
        Object.assign(x.scratch, { watchBy: at(x, 'ana'), watchFor: at(x, 'bo'), watchLeft: 30 });
        if (ease) x.scratch.watchEase = 1;
      });
      const c = until(c0, (y) => y.log.some((l) => l.kind === 'hurt' && l.actor === 'ana'));
      return c.log.filter((l) => l.kind === 'hurt' && l.actor === 'ana').map((l) => Number(/for (\d+)\.$/.exec(l.text)![1]))[0];
    };
    expect(hit(true)).toBe(Math.round(hit(false) * (1 - SEASONED.watch)));
    expect(hit(true)).toBeLessThan(hit(false));
  });

  it('draws the climb\'s dice exactly as often as one that is not seasoned', () => {
    // Every seasoned effect is a number, never a roll. Two climbs at rank 5 and 6 differ only in their numbers,
    // so with enemies that never break they take the same turns and draw the same dice.
    for (const [id, skillId] of [['mave', 'mave_ripple_gig'], ['vida', 'vida_read_the_hands'], ['ambrose', 'ambrose_form_the_line']]) {
      const run = (rank: number) => forced(() => rounds(hardy(one(begin([makeHero(id, 'medic', 3, { skillRanks: { [skillId]: rank } })], [id], 9))), 8));
      expect(run(6).rng, skillId).toEqual(run(5).rng);
    }
  });
});

// ----- old climbs and old saves ----------------------------------------------------------

describe('a climb saved before this build, and old saves', () => {
  it('a climb with no growth number plays as it always has, with every table and seasoned effect asleep', () => {
    const roster = [
      makeHero('mave', 'front', 3, { skillRanks: { mave_ripple_gig: 8 } }),
      makeHero('fergus', 'front', 4, { skillRanks: { fergus_gate_shove: 7, fergus_next_watch: 9 } }),
      makeHero('hesper', 'medic', 3, { skillRanks: { hesper_warm_broth: 9 } }),
    ];
    const slots = ['mave', 'fergus', 'hesper'];
    const awake = begin(roster, slots, 11, true);
    expect(awake.scratch.growth).toBe(1);
    expect(begin(roster, slots, 11, false).scratch.growth).toBeUndefined();
    const old = craft(awake, (x) => delete x.scratch.growth);
    const a = rounds(old, 30);
    const b = rounds(begin(roster, slots, 11, false), 30);
    expect(a.log).toEqual(b.log);
    expect(a.rng).toEqual(b.rng);
    const seasonedWords = ['is left open for a moment.', 'is slow to come back from it.', 'will hold a while longer.', 'has enough left over for', 'The back row keeps close behind them.', 'sets their feet.'];
    expect(lines(a).some((t) => seasonedWords.some((w) => t.includes(w)))).toBe(false);
    // The same climb awake does say its seasoned lines.
    const c = rounds(awake, 30);
    expect(lines(c).some((t) => t === 'Fergus sets their feet.' || t.endsWith('is left open for a moment.'))).toBe(true);
  });

  const fixtures = readdirSync('tests/fixtures').filter((f) => /^old-save-.*\.json$/.test(f));
  for (const name of fixtures) {
    it(`${name} loads with every rank and point of progress as it was saved`, () => {
      const text = readFileSync(path.join('tests/fixtures', name), 'utf8');
      const raw = JSON.parse(text) as GameState;
      const g = loadGame(text)!;
      for (const h of raw.roster) {
        const now = g.roster.find((x) => x.id === h.id)!;
        // A load may add a skill the data gained since, never change one the save held.
        for (const [id, rank] of Object.entries(h.skillRanks)) expect(now.skillRanks[id], `${h.id} ${id}`).toBe(rank);
        expect(now.skillProgress).toEqual(h.skillProgress);
      }
      expect(loadGame(saveGame(g))).toEqual(g);
    });
  }
});

// ----- growth by use ----------------------------------------------------------------------

describe('growth by use', () => {
  const kit = () => makeHero('kit', 'back', 3, { skillRanks: { kit_dark_shot: 1 } });
  const noemi = () => makeHero('noemi', 'medic', 3, { skillRanks: { noemi_strap_and_stick: 2, noemi_lift_the_weight: 1 }, skillProgress: { noemi_lift_the_weight: 1 } });
  const outcomeOf = (o: Partial<ClimbOutcome>): ClimbOutcome => ({
    floor: 7, cleared: true, retreated: false, standing: ['kit', 'noemi'], checks: [], mvp: 'kit', xp: {}, grit: 0, keystones: 0,
    calledBack: false, outOfTime: false, shown: [], revealsFloor: true, hiddenFlag: null, firstClear: true, bonus: 0,
    revealsSecond: false, reachedSecond: false, showsFloor: null, repeat: false,
    used: [{ heroId: 'kit', skillId: 'kit_dark_shot' }, { heroId: 'noemi', skillId: 'noemi_lift_the_weight' }],
    ...o,
  });
  const after = (o: Partial<ClimbOutcome>, roster = [kit(), noemi()], extra: Partial<GameState> = {}) =>
    afterClimbSkills(hall(roster, 1, { highestFloor: o.floor ?? 7, ...extra }), outcomeOf(o));

  it('pays one point on that very skill to each hero who came home, with the rank where one is reached', () => {
    const { state, grew } = after({});
    expect(grew).toEqual([{ heroId: 'kit', skillId: 'kit_dark_shot' }, { heroId: 'noemi', skillId: 'noemi_lift_the_weight', rank: 2 }]);
    expect(hero(state, 'kit').skillProgress).toEqual({ kit_dark_shot: 1 });
    // Lift the Weight is not the skill the track would pick: Strap and Stick is lower. Use pays the skill used.
    expect(hero(state, 'noemi').skillRanks).toEqual({ noemi_strap_and_stick: 2, noemi_lift_the_weight: 2 });
    expect(hero(state, 'noemi').skillProgress).toEqual({ noemi_lift_the_weight: 0 });
    // No dice.
    expect(state.rng).toEqual(hall([], 1).rng);
  });

  it('pays only on a first clear, of a floor above 6, that cleared it', () => {
    expect(after({ floor: 6 }).grew).toEqual([]);
    expect(after({ floor: 5 }).grew).toEqual([]);
    expect(after({ firstClear: false, repeat: true }).grew).toEqual([]);
    expect(after({ cleared: false, firstClear: false }).grew).toEqual([]);
    expect(after({ cleared: false, firstClear: false, retreated: true }).grew).toEqual([]);
    expect(after({ floor: 7 }).grew).toHaveLength(2);
    expect(after({ floor: 20 }).grew).toHaveLength(2);
    // Nothing paid gives back the same game.
    const s = hall([kit(), noemi()], 1, { highestFloor: 6 });
    expect(afterClimbSkills(s, outcomeOf({ floor: 6 })).state).toBe(s);
  });

  it('pays only those who came home: on their feet or carried, never the dead', () => {
    const carried = after({ standing: ['noemi'], checks: [{ id: 'kit', saves: [true, true, true], survived: true }] });
    expect(carried.grew.map((g) => g.heroId)).toEqual(['kit', 'noemi']);
    // The dead have left the roster by the time growth is paid.
    const dead = after({ standing: ['noemi'], checks: [{ id: 'kit', saves: [false, false, false], survived: false }] }, [noemi()]);
    expect(dead.grew.map((g) => g.heroId)).toEqual(['noemi']);
    // A hero listed as used but not home is passed over even if still on the roster.
    expect(after({ standing: ['noemi'] }).grew.map((g) => g.heroId)).toEqual(['noemi']);
  });

  it('pays at most one point a skill a climb, and never past the cap, a passive, or a skill the hero lacks', () => {
    const twice = after({ used: [{ heroId: 'kit', skillId: 'kit_dark_shot' }, { heroId: 'kit', skillId: 'kit_dark_shot' }] });
    expect(twice.grew).toEqual([{ heroId: 'kit', skillId: 'kit_dark_shot' }]);
    expect(hero(twice.state, 'kit').skillProgress.kit_dark_shot).toBe(1);
    const top = makeHero('kit', 'back', 3, { skillRanks: { kit_dark_shot: 5 } });
    expect(after({ used: [{ heroId: 'kit', skillId: 'kit_dark_shot' }] }, [top]).grew).toEqual([]);
    // With the training ground at level 2 the cap is 6, and the same skill grows.
    const raised = after({ used: [{ heroId: 'kit', skillId: 'kit_dark_shot' }] }, [top], { buildings: { ...hall([], 1).buildings, training: 2 } });
    expect(raised.grew).toEqual([{ heroId: 'kit', skillId: 'kit_dark_shot' }]);
    const joss = makeHero('joss', 'back', 2, { skillRanks: { joss_lifeline: 1, joss_sure_knot: 1 } });
    expect(after({ standing: ['joss'], used: [{ heroId: 'joss', skillId: 'joss_sure_knot' }, { heroId: 'joss', skillId: 'kit_dark_shot' }] }, [joss]).grew).toEqual([]);
  });

  it('puts what grew on the result card of a real climb, and changes nothing on a climb below floor 7', () => {
    // Giants with skills clear floor 7 for the first time. Each skill they used on it gains a point.
    const party = ['kit', 'mave', 'vida'].map((id) => ({ ...giant(id, 'back'), star: 3, skillRanks: { [id === 'kit' ? 'kit_dark_shot' : id === 'mave' ? 'mave_ripple_gig' : 'vida_read_the_hands']: 1 } }));
    let found = false;
    for (let seed = 1; seed <= 6 && !found; seed++) {
      const s0 = hall(party, seed, { highestFloor: 6 });
      const s = runClimb(s0, setupOf(7, ['', '', 'kit', 'mave', 'vida'], 'kit'));
      const card = s.lastResult!.outcome;
      if (!card.firstClear) continue;
      found = true;
      const usedIds = (card.used ?? []).map((u) => u.skillId);
      expect(usedIds.length).toBeGreaterThan(0);
      expect((card.grew ?? []).map((g) => g.skillId).sort()).toEqual([...usedIds].sort());
      for (const g of card.grew ?? []) expect(hero(s, g.heroId).skillProgress[g.skillId] ?? 0).toBeGreaterThan(0);
    }
    expect(found).toBe(true);
    // The same party on floor 6, a first clear too, grows nothing.
    const s6 = runClimb(hall(party, 1, { highestFloor: 5 }), setupOf(6, ['kit', '', 'mave', 'vida'], 'kit'));
    expect(s6.lastResult!.outcome.grew).toBeUndefined();
    for (const id of ['kit', 'mave', 'vida']) expect(hero(s6, id).skillProgress).toEqual({});
  });

  it('keeps every line of the fight log it adds in the data file, and the skill names it uses as they are', () => {
    for (const line of Object.values(SEASONED_LINES)) expect(line).not.toMatch(/[–—]|\w-\w/);
    // Every kind that has a seasoned effect has a line, and nothing else does.
    expect(Object.keys(SEASONED_LINES).sort()).toEqual(Object.keys(SEASONED).sort());
    expect(SKILL_PLAY.kit_dark_shot).toBeDefined();
  });
});
