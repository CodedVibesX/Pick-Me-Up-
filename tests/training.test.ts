// The training track: what a day there shows, how ranks move, and what pushing costs.

import { describe, expect, it } from 'vitest';
import { climbRefusal } from '../src/engine/game';
import { MAX_RANK, STRAIN_CHANCE, STRAIN_COST, daysToNextRank, hiddenSkills, topRank, trainingTarget } from '../src/engine/island';
import type { GameState, HeroState, ReportLine } from '../src/engine/types';
import { away, giant, hall, makeHero, runClimb, setupOf, wall } from './helpers';

const hero = (state: GameState, id: string) => state.roster.find((h) => h.id === id)!;
const line = <K extends ReportLine['kind']>(state: GameState, kind: K) =>
  state.reports[state.reports.length - 1].lines.find((l) => l.kind === kind) as Extract<ReportLine, { kind: K }> | undefined;

// Tobin Rudd is in the cast, born at one star, with one skill: Set Wedge.
const tobin = (extra: Partial<HeroState> = {}) => makeHero('tobin', 'front', 1, { job: 'training', climber: false, ...extra });
// Joss Callender is in the cast, born at two stars, with one skill and one passive that both work in a fight.
const joss = (extra: Partial<HeroState> = {}) => makeHero('joss', 'scout', 2, { job: 'training', climber: false, ...extra });
// Noemi Fallow is in the cast, born at three stars, with two skills.
const noemi = (extra: Partial<HeroState> = {}) => makeHero('noemi', 'medic', 3, { job: 'training', skillRanks: { noemi_strap_and_stick: 1, noemi_lift_the_weight: 1 }, ...extra });
const track = (roster: HeroState[], seed = 1) => hall(roster, seed, { highestFloor: 2 });

describe('a day at the track', () => {
  it('first shows a skill nobody had seen, and that is the whole day', () => {
    const s0 = track([tobin()]);
    expect(hiddenSkills(hero(s0, 'tobin'))).toEqual(['tobin_set_wedge']);
    expect(trainingTarget(hero(s0, 'tobin'))).toBeNull();
    const s1 = away(s0);
    expect(hero(s1, 'tobin').skillRanks).toEqual({ tobin_set_wedge: 1 });
    expect(hero(s1, 'tobin').skillProgress).toEqual({});
    expect(line(s1, 'shown')).toEqual({ kind: 'shown', id: 'tobin', skillId: 'tobin_set_wedge' });
    expect(hiddenSkills(hero(s1, 'tobin'))).toEqual([]);
  });

  it('shows a hidden passive too, one a day, before any training starts', () => {
    let s = track([joss()]);
    expect(hiddenSkills(hero(s, 'joss'))).toEqual(['joss_lifeline', 'joss_sure_knot']);
    s = away(s);
    expect(hero(s, 'joss').skillRanks).toEqual({ joss_lifeline: 1 });
    s = away(s);
    expect(hero(s, 'joss').skillRanks).toEqual({ joss_lifeline: 1, joss_sure_knot: 1 });
    expect(hero(s, 'joss').skillProgress).toEqual({});
    // From the third day the active skill is trained. A passive holds no rank to raise.
    expect(trainingTarget(hero(s, 'joss'))).toBe('joss_lifeline');
    s = away(s);
    expect(hero(s, 'joss').skillProgress).toEqual({ joss_lifeline: 1 });
  });

  it('takes 2 days to rank 2, then 4 more to rank 3, and gives no levels', () => {
    expect([1, 2, 3, 4].map(daysToNextRank)).toEqual([2, 4, 6, 8]);
    let s = away(track([tobin()]));
    s = away(s);
    expect(hero(s, 'tobin').skillProgress).toEqual({ tobin_set_wedge: 1 });
    expect(line(s, 'trained')).toEqual({ kind: 'trained', id: 'tobin', skillId: 'tobin_set_wedge', progress: 1, need: 2 });
    s = away(s);
    expect(hero(s, 'tobin').skillRanks.tobin_set_wedge).toBe(2);
    expect(hero(s, 'tobin').skillProgress.tobin_set_wedge).toBe(0);
    expect(line(s, 'rankUp')).toEqual({ kind: 'rankUp', id: 'tobin', skillId: 'tobin_set_wedge', rank: 2 });
    s = away(s, 3);
    expect(hero(s, 'tobin').skillRanks.tobin_set_wedge).toBe(2);
    s = away(s);
    expect(hero(s, 'tobin').skillRanks.tobin_set_wedge).toBe(3);
    expect(hero(s, 'tobin')).toMatchObject({ level: 1, xp: 0 });
  });

  it('works on the lowest ranked skill, in the cast order when they are level', () => {
    let s = track([noemi()]);
    expect(trainingTarget(hero(s, 'noemi'))).toBe('noemi_strap_and_stick');
    s = away(s, 2);
    expect(hero(s, 'noemi').skillRanks).toEqual({ noemi_strap_and_stick: 2, noemi_lift_the_weight: 1 });
    expect(trainingTarget(hero(s, 'noemi'))).toBe('noemi_lift_the_weight');
  });

  it('works on the lowest ranked of two skills that both grow', () => {
    // Everard Coyle is in the cast, born at four stars. True Eye and Measured Press both grow with rank.
    const everard = makeHero('everard', 'caster', 4, { job: 'training', skillRanks: { everard_true_eye: 2, everard_measured_press: 1, everard_ruled_brace: 2 } });
    let s = track([everard]);
    // Kill line: if the track picked the highest ranked skill, it would work on True Eye here.
    expect(trainingTarget(hero(s, 'everard'))).toBe('everard_measured_press');
    s = away(s, 2);
    expect(hero(s, 'everard').skillRanks).toEqual({ everard_true_eye: 2, everard_measured_press: 2, everard_ruled_brace: 2 });
    // Level again, so the cast's own order decides: True Eye comes first.
    expect(trainingTarget(hero(s, 'everard'))).toBe('everard_true_eye');
  });

  it('stops at the top rank, and then there is nothing to strain over', () => {
    expect(MAX_RANK).toBe(5);
    const top = track([noemi({ skillRanks: { noemi_strap_and_stick: 5, noemi_lift_the_weight: 5 }, push: true })]);
    expect(trainingTarget(hero(top, 'noemi'))).toBeNull();
    const s = away(top, 5);
    expect(hero(s, 'noemi').skillRanks).toEqual({ noemi_strap_and_stick: 5, noemi_lift_the_weight: 5 });
    expect(hero(s, 'noemi').hurt).toBe(false);
    expect(s.rng).toEqual(top.rng);
  });

  it('stops at rank 2 for a skill with no number to grow', () => {
    // Lifeline reaches a fallen ally. There is nothing in it for a rank to make bigger, so more days would be days wasted.
    for (const id of ['joss_lifeline', 'noemi_strap_and_stick', 'everard_ruled_brace', 'fergus_next_watch', 'wenna_long_night']) expect(topRank(id), id).toBe(2);
    // A strike, a heal, a guard, a mark and a stagger with a blow in it all grow with rank.
    for (const id of ['kit_dark_shot', 'hesper_warm_broth', 'ambrose_form_the_line', 'everard_true_eye', 'tobin_set_wedge']) expect(topRank(id), id).toBe(MAX_RANK);

    let s = away(track([joss({ skillRanks: { joss_lifeline: 1, joss_sure_knot: 1 } })]), 2);
    expect(hero(s, 'joss').skillRanks.joss_lifeline).toBe(2);
    expect(line(s, 'rankUp')).toEqual({ kind: 'rankUp', id: 'joss', skillId: 'joss_lifeline', rank: 2 });
    expect(trainingTarget(hero(s, 'joss'))).toBeNull();
    // Kill line: if topRank gave every skill the usual top, four more days would bring rank 3.
    s = away(s, 6);
    expect(hero(s, 'joss').skillRanks).toEqual({ joss_lifeline: 2, joss_sure_knot: 1 });
    expect(hero(s, 'joss').skillProgress.joss_lifeline).toBe(0);
    expect(line(s, 'trained')).toBeUndefined();
    expect(line(s, 'rankUp')).toBeUndefined();

    // Noemi: Strap and Stick stops at 2, and every day after that goes to Lift the Weight.
    let n = away(track([noemi()]), 4);
    expect(hero(n, 'noemi').skillRanks).toEqual({ noemi_strap_and_stick: 2, noemi_lift_the_weight: 2 });
    expect(trainingTarget(hero(n, 'noemi'))).toBe('noemi_lift_the_weight');
    n = away(n, 4);
    expect(hero(n, 'noemi').skillRanks).toEqual({ noemi_strap_and_stick: 2, noemi_lift_the_weight: 3 });
  });

  it('never trains a skill the fight does not use', () => {
    // Slow Fall is written and not in the fight yet. Pella Gault is in the cast, born at three stars.
    expect(topRank('pella_slow_fall')).toBe(1);
    const pella = makeHero('pella', 'caster', 3, { job: 'training', skillRanks: { pella_slow_fall: 1, pella_dead_weight: 1 } });
    let s = track([pella]);
    // Kill line: if topRank let it be trained, Slow Fall comes first in the cast and would take the first two days.
    expect(trainingTarget(hero(s, 'pella'))).toBe('pella_dead_weight');
    s = away(s, 2);
    expect(hero(s, 'pella').skillRanks).toEqual({ pella_slow_fall: 1, pella_dead_weight: 2 });
    expect(hero(s, 'pella').skillProgress.pella_slow_fall).toBeUndefined();
  });

  it('does nothing on a day the hero climbed', () => {
    const strong = [giant('ana'), giant('bo'), giant('cy', 'back'), giant('dee', 'back')];
    // Tobin climbs among giants and is made as sturdy as they are, so the floor cannot take him.
    const s0 = hall([...strong, tobin({ climber: true, skillRanks: { tobin_set_wedge: 1 }, stats: { strength: 90, intelligence: 90, stamina: 200, agility: 30 } })], 4, { highestFloor: 2 });
    const won = runClimb(s0, setupOf(3, ['ana', 'tobin', 'cy', 'dee', 'bo'], 'ana'));
    expect(won.lastResult!.outcome.firstClear).toBe(true);
    expect(won.day).toBe(2);
    expect(hero(won, 'tobin').skillProgress).toEqual({});
  });

  it('does nothing for someone who is not at the track', () => {
    const s = away(track([tobin({ job: 'rest', skillRanks: { tobin_set_wedge: 1 } })]), 3);
    expect(hero(s, 'tobin').skillRanks).toEqual({ tobin_set_wedge: 1 });
    expect(hero(s, 'tobin').skillProgress).toEqual({});
  });
});

describe('pushing', () => {
  it('learns twice as fast and carries the extra over', () => {
    const start = track([tobin({ skillRanks: { tobin_set_wedge: 1 }, skillProgress: { tobin_set_wedge: 1 }, push: true })]);
    let s: GameState | null = null;
    for (let seed = 1; seed < 50 && !s; seed++) {
      const next = away({ ...start, rng: { s: seed } });
      if (!hero(next, 'tobin').hurt) s = next;
    }
    // 1 + 2 = 3 days against a need of 2: rank 2, with 1 day already toward rank 3.
    expect(hero(s!, 'tobin').skillRanks.tobin_set_wedge).toBe(2);
    expect(hero(s!, 'tobin').skillProgress.tobin_set_wedge).toBe(1);
  });

  it('strains about one pushed day in ten, and never an easy day', () => {
    expect(STRAIN_CHANCE).toBe(0.1);
    let strains = 0;
    const runs = 1000;
    for (let seed = 1; seed <= runs; seed++) {
      // Bo is there so that someone can still lead: a save where nobody can is freed at once, hurt and all.
      const pushed = away(track([tobin({ skillRanks: { tobin_set_wedge: 1 }, push: true }), wall('bo')], seed));
      if (hero(pushed, 'tobin').hurt) strains += 1;
      const before = track([tobin({ skillRanks: { tobin_set_wedge: 1 } }), wall('bo')], seed);
      const easy = away(before);
      expect(hero(easy, 'tobin').hurt).toBe(false);
      // An easy day rolls no dice at all.
      expect(easy.rng).toEqual(before.rng);
    }
    expect(strains / runs).toBeGreaterThan(0.07);
    expect(strains / runs).toBeLessThan(0.13);
  });

  it('a strain loses the day, costs 5, and keeps the hero off the Prop until the next day', () => {
    expect(STRAIN_COST).toBe(5);
    let s: GameState | null = null;
    for (let seed = 1; seed < 500 && !s; seed++) {
      const next = away(track([tobin({ climber: true, skillRanks: { tobin_set_wedge: 1 }, push: true }), wall('bo')], seed));
      if (hero(next, 'tobin').hurt) s = next;
    }
    const t = hero(s!, 'tobin');
    expect(t.morale).toBe(65);
    expect(t.skillProgress).toEqual({});
    expect(t.memory[t.memory.length - 1]).toBe('Pushed too hard at the track. Day 1.');
    expect(line(s!, 'strained')).toEqual({ kind: 'strained', id: 'tobin' });
    expect(climbRefusal(s!, setupOf(3, ['tobin'], 'tobin'))).toBe('Tobin is hurt and cannot go up today.');
    // The next day mends it, and that day is lost too: no progress and no new strain.
    const mended = away(s!);
    expect(hero(mended, 'tobin').hurt).toBe(false);
    expect(hero(mended, 'tobin').skillProgress).toEqual({});
    expect(hero(mended, 'tobin').morale).toBe(65);
    expect(climbRefusal(mended, setupOf(3, ['tobin'], 'tobin'))).toBeNull();
  });
});
