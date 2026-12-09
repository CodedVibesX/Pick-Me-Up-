// Three, four and five stars only. Every named hero is one of those, spare hands stay at star 1 inside the save,
// and a save from before is brought up on load. The rules here are the ones the build contract names:
// the arrival rank, the one rule for skills that start unseen, the warden's first offer, and the bring up.

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CAST, castById } from '../src/data/cast';
import { SKILL_PLAY } from '../src/data/skills';
import { broughtUp, firstOffer, loadGame, newGame, saveGame, step } from '../src/engine/game';
import { blankHero } from '../src/engine/hero';
import { hiddenSkills } from '../src/engine/island';
import { BASE_BY_STAR, LEVEL_CAP, gainXp, xpToNext } from '../src/engine/leveling';
import { seedRng } from '../src/engine/rng';
import { grantNamed, startingRanks, startsUnseen } from '../src/engine/summon';
import type { Action, GameState, HeroState, Role, SummonResult } from '../src/engine/types';
import { readSave } from '../src/ports/saves';
import { hall, makeHero, play } from './helpers';

const hero = (state: GameState, id: string) => state.roster.find((h) => h.id === id)!;
const hasFirstLine = (skillId: string) => SKILL_PLAY[skillId]?.first !== undefined;

// ----- the one rule for skills that start unseen ------------------------------------------

describe('a skill starts unseen only for a hero born at three stars, and only when its data has a first use line', () => {
  it('reads the rule from the data, one skill at a time', () => {
    // Kill line: startsUnseen in src/engine/summon.ts.
    expect(startsUnseen(3, 'tobin_set_wedge')).toBe(true);
    expect(startsUnseen(3, 'cls_sword_a')).toBe(true);
    expect(startsUnseen(3, 'cls_p_knot')).toBe(true);
    // No first use line: shown at once.
    expect(startsUnseen(3, 'ambrose_dry_feet')).toBe(false);
    expect(startsUnseen(3, 'kit_spring_hand')).toBe(false);
    expect(startsUnseen(3, 'noemi_strap_and_stick')).toBe(false);
    expect(startsUnseen(3, 'cls_sword_B')).toBe(false);
    // Born at four or five: every skill is shown, a first use line or not.
    expect(startsUnseen(4, 'tobin_set_wedge')).toBe(false);
    expect(startsUnseen(5, 'cls_sword_a')).toBe(false);
  });

  it('gives every hero in the cast, on arrival, exactly the skills the rule shows, each at rank 1', () => {
    // Kill line: startingRanks in freshHero in src/engine/summon.ts.
    for (const def of CAST.filter((h) => !h.retired)) {
      const s = grantNamed({ ...newGame(1), phase: 'hall', dormLevel: 2 }, def.id);
      const want = Object.fromEntries(def.skills.filter((x) => def.star >= 4 || !hasFirstLine(x.id)).map((x) => [x.id, 1]));
      expect(hero(s, def.id).skillRanks, def.id).toEqual(want);
      expect(startingRanks(def.skills, def.star), def.id).toEqual(want);
    }
  });

  it('shows the written skills with no first use line at once, and keeps the others for a fight or the track', () => {
    const arrive = (id: string) => hero(grantNamed({ ...newGame(1), phase: 'hall', dormLevel: 2 }, id), id);
    expect(arrive('tobin').skillRanks).toEqual({});
    expect(arrive('ambrose').skillRanks).toEqual({ ambrose_dry_feet: 1 });
    expect(arrive('kit').skillRanks).toEqual({ kit_spring_hand: 1 });
    expect(arrive('joss').skillRanks).toEqual({});
    expect(arrive('noemi').skillRanks).toEqual({ noemi_strap_and_stick: 1, noemi_lift_the_weight: 1 });
    expect(arrive('pella').skillRanks).toEqual({ pella_slow_fall: 1, pella_dead_weight: 1 });
    expect(arrive('everard').skillRanks).toEqual({ everard_true_eye: 1, everard_measured_press: 1, everard_ruled_brace: 1 });
    // What is still unseen and works in a fight waits for the track: a first look is still there to have.
    expect(hiddenSkills(arrive('tobin'))).toEqual(['tobin_set_wedge']);
    expect(hiddenSkills(arrive('kit'))).toEqual(['kit_dark_shot']);
  });
});

// ----- the arrival rank --------------------------------------------------------------------

describe('a new arrival', () => {
  it('is a trainee at three stars, and a climber at four and five while a bunk is free', () => {
    // Kill line: the climber line in freshHero in src/engine/summon.ts.
    for (const def of CAST.filter((h) => !h.retired)) {
      const s = grantNamed({ ...newGame(1), phase: 'hall', dormLevel: 2 }, def.id);
      expect(hero(s, def.id).climber, def.id).toBe(def.star >= 4);
    }
  });

  it('is a climber when it is the first pick, three stars or not', () => {
    // Kill line: the climber line in the pickTutorial case in src/engine/game.ts.
    for (const id of ['hesper', 'tobin', 'mave']) {
      const s = play(newGame(3), [{ type: 'begin' }, { type: 'pickTutorial', id }]);
      expect(castById(id)!.star).toBe(3);
      expect(hero(s, id).climber).toBe(true);
    }
  });
});

// ----- the warden's first offer --------------------------------------------------------

const arrival = (heroId: string, star: number, named = true): SummonResult => ({
  banner: 'standard', heroId, name: heroId, named, rolledStar: star, star, fellThrough: !named, pityFired: false,
});

describe('the warden\'s first offer', () => {
  /** A game on the offer, with these arrivals in this order. Each named arrival is on the roster. */
  function onOffer(results: SummonResult[]): GameState {
    const roster = [makeHero('tobin', 'front', 3), ...results.map((r) => makeHero(r.heroId, 'back', r.named ? r.star : 1, { named: r.named, climber: false }))];
    return { ...hall(roster, 4), phase: 'offer', tutorialHero: 'tobin', lastSummon: results };
  }

  it('is the first three star arrival, in arrival order, and never a four or five star', () => {
    // Kill line: firstOffer in src/engine/game.ts.
    const s = onOffer([arrival('spare-0001', 1, false), arrival('everard', 4), arrival('mave', 3), arrival('vida', 3)]);
    expect(firstOffer(s)).toBe('mave');
    expect(firstOffer(onOffer([arrival('everard', 4), arrival('wenna', 5), arrival('spare-0001', 1, false)]))).toBeNull();
    // Accepting binds exactly that hero, and nobody else dies.
    const done = step(s, { type: 'answerOffer', accept: true });
    expect(done.ossuary.map((d) => d.id)).toEqual(['mave']);
    expect(done.flags).toContain('session1.acceptedBinding');
  });

  it('with no three star arrival, makes no offer: an accept binds nobody', () => {
    // Kill line: the null branch after firstOffer in the answerOffer case in src/engine/game.ts.
    const s = onOffer([arrival('everard', 4), arrival('spare-0001', 1, false)]);
    const done = step(s, { type: 'answerOffer', accept: true });
    expect(done.ossuary).toEqual([]);
    expect(done.flags).toContain('session1.refusedBinding');
  });

  it('skips the first pick and an arrival who is no longer on the roster', () => {
    const s = onOffer([arrival('tobin', 3), arrival('mave', 3), arrival('vida', 3)]);
    const gone = { ...s, roster: s.roster.filter((h) => h.id !== 'mave') };
    expect(firstOffer(gone)).toBe('vida');
  });
});

// ----- a first session by rule, over many seeds -----------------------------------------------

describe('a first session by rule', () => {
  const SEEDS = 300;
  const opening = (id: string): Action[] => [{ type: 'begin' }, { type: 'pickTutorial', id }, { type: 'pull', banner: 'standard', count: 10 }];

  it('makes every three star arrival but the first pick a trainee, and never offers a four star', () => {
    // Kill line: the climber line in freshHero, the standard RATES, and firstOffer.
    const tally = { named: 0, spare: 0, threes: 0, fours: 0, climbers: 0, trainees: 0, offered: 0 };
    for (let seed = 1; seed <= SEEDS; seed++) {
      const pick = (['hesper', 'tobin', 'mave'] as const)[seed % 3];
      const s = play(newGame(seed), opening(pick));
      expect(s.phase).toBe('offer');
      expect(hero(s, pick).climber).toBe(true);
      for (const r of s.lastSummon) {
        const h = hero(s, r.heroId);
        if (!r.named) {
          tally.spare += 1;
          expect(h).toMatchObject({ star: 1, birthStar: 1, climber: false });
          continue;
        }
        tally.named += 1;
        expect([3, 4]).toContain(r.star);
        if (r.star === 3) tally.threes += 1;
        else tally.fours += 1;
        expect(h.climber, `seed ${seed} ${h.id}`).toBe(r.star >= 4);
        if (h.climber) tally.climbers += 1;
        else tally.trainees += 1;
      }
      const offered = firstOffer(s);
      const firstThree = s.lastSummon.find((r) => r.named && r.star === 3);
      expect(offered, `seed ${seed}`).toBe(firstThree ? firstThree.heroId : null);
      if (offered) {
        tally.offered += 1;
        expect(castById(offered)!.star).toBe(3);
      }
    }
    // The twelve alone: nine three stars and two four stars can come from the standard call, so the ten hold
    // about eight named people and about two spare hands, and the warden nearly always has someone to offer.
    expect(tally.named + tally.spare).toBe(SEEDS * 10);
    expect(tally.named / SEEDS).toBeGreaterThan(7);
    expect(tally.trainees).toBe(tally.threes);
    expect(tally.climbers).toBe(tally.fours);
    expect(tally.fours).toBeGreaterThan(0);
    expect(tally.offered / SEEDS).toBeGreaterThan(0.95);
  });
});

// ----- the hero files ----------------------------------------------------------------------

describe('the hero files', () => {
  // No hero speaks of having one or two notches. Ambrose said two until he was raised to three stars with the rest.
  // A line the owner has yet to rewrite may be listed here for a while. Nothing is listed now.
  const WAITING_ON_OWNER: string[] = [];
  const LOW_COUNT = /\b(one|two|1|2|a single)\s+notch(es)?\b/i;

  it('name no notch count under three for a hero', () => {
    // Kill line: a hero file line that gives a named hero one or two notches.
    const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'heroes');
    const found: string[] = [];
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.md'))) {
      for (const line of readFileSync(path.join(dir, file), 'utf8').split(/\r?\n/)) {
        const m = LOW_COUNT.exec(line);
        if (!m) continue;
        const known = WAITING_ON_OWNER.find((k) => k.startsWith(file + ':') && line.includes(k.slice(file.length + 2)));
        if (!known) found.push(`${file}: ${line.trim()}`);
      }
    }
    expect(found).toEqual([]);
    expect(LOW_COUNT.test('Two notches, fit for duty.')).toBe(true);
    expect(LOW_COUNT.test('sorted by notch')).toBe(false);
  });
});

// ----- old saves: the bring up -----------------------------------------------------------

/** A hero as an older build made it: born at this star, levelled by that build's rules, its numbers and all. */
function pastHero(id: string, role: Role, star: number, levels: number, extra: Partial<HeroState> = {}): HeroState {
  let h: HeroState = { ...blankHero({ id, name: castById(id)?.name ?? id, named: true, star, role }), morale: 64, climber: true };
  let rng = seedRng(id.length * 31 + star);
  for (let i = 0; i < levels; i++) [h, rng] = gainXp(h, xpToNext(h.level, h.birthStar), rng);
  return { ...h, ...extra };
}

const spareAt = (n: number): HeroState => ({ ...blankHero({ id: 'spare-' + String(n).padStart(4, '0'), name: 'Odo the carter', named: false, star: 1, role: n % 2 ? 'front' : 'back' }), morale: 50 });

/** A game with the shape of the owner's: 4 named born at 1, 3 born at 2, 2 born at 3, and 7 spare hands. */
function ownerShaped(): GameState {
  const roster: HeroState[] = [
    pastHero('hesper', 'medic', 1, 4, { job: 'rest', bond: 2, memory: ['A line.'], scars: 1, fracture: 1 }),
    pastHero('tobin', 'front', 1, 3, { skillRanks: { tobin_set_wedge: 2 }, skillProgress: { tobin_set_wedge: 1 } }),
    pastHero('mave', 'back', 1, 2, { climber: false }),
    // Sat at the old cap of 20 with a pile of experience.
    { ...pastHero('vida', 'scout', 1, LEVEL_CAP[1]), xp: 99_999 },
    pastHero('ambrose', 'front', 2, 1, { inherited: [{ id: 'joss_sure_knot', from: 'Joss' }] }),
    pastHero('joss', 'scout', 2, 0, { refusing: [{ why: 'low' }], morale: 10 }),
    pastHero('kit', 'back', 2, 4, { skillRanks: { kit_dark_shot: 1 } }),
    pastHero('noemi', 'medic', 3, 2, { skillRanks: { noemi_strap_and_stick: 1, noemi_lift_the_weight: 1 } }),
    pastHero('pella', 'caster', 3, 1, { skillRanks: { pella_slow_fall: 1, pella_dead_weight: 1 } }),
    ...[1, 2, 3, 4, 5, 6, 7].map(spareAt),
  ];
  const lastSummon: SummonResult[] = [arrival('mave', 1), arrival('kit', 2), arrival('spare-0007', 1, false)];
  return {
    ...hall(roster, 9, { highestFloor: 6, day: 5, lastSeenDate: '2026-12-09', dormLevel: 5, buildings: { ...newGame(9).buildings, dormitory: 5 } }),
    everOwned: [...roster.filter((h) => h.named).map((h) => h.id), 'vida2'],
    lastSummon,
    ossuary: [{ id: 'vida2', name: 'Old Name', named: true, star: 1, birthStar: 1, cause: 'floor', floor: 2, party: ['Tobin Rudd'], order: 1 }],
  };
}

/** The same game as a build from before days would have saved it. */
function beforeDays(state: GameState): Record<string, unknown> {
  const old = JSON.parse(saveGame(state));
  for (const key of ['day', 'lastSeenDate', 'meal', 'reports']) delete old[key];
  for (const h of old.roster) for (const key of ['inherited', 'skillProgress', 'hurt', 'climbed', 'refusing', 'push']) delete h[key];
  return old;
}

const LOW = ['hesper', 'tobin', 'mave', 'vida', 'ambrose', 'joss', 'kit'];

describe('a save from before three stars were the floor', () => {
  it('brings the seven low named heroes up to three stars, and leaves the rest as it was', () => {
    // Kill line: broughtUp and its place in loadGame in src/engine/game.ts.
    const before = ownerShaped();
    const text = saveGame(before);
    const loaded = loadGame(text)!;
    for (const id of LOW) {
      const was = hero(before, id);
      const now = hero(loaded, id);
      const gap = BASE_BY_STAR[3] - BASE_BY_STAR[was.birthStar];
      expect(gap).toBe(was.birthStar === 1 ? 4 : 2);
      expect(now, id).toMatchObject({ star: 3, birthStar: 3, level: was.level });
      expect(now.stats, id).toEqual({
        strength: was.stats.strength + gap, intelligence: was.stats.intelligence + gap, stamina: was.stats.stamina + gap, agility: was.stats.agility + gap,
      });
      expect(now.xp, id).toBe(Math.min(was.xp, xpToNext(was.level, 3) - 1));
      // Everything else stays.
      for (const key of ['climber', 'job', 'morale', 'bond', 'memory', 'scars', 'fracture', 'inherited', 'skillProgress', 'refusing', 'role', 'name'] as const) {
        expect(now[key], `${id} ${key}`).toEqual(was[key]);
      }
    }
    // The hero who sat at the old cap keeps level 20 and cannot jump a level on the next gain.
    expect(hero(before, 'vida').level).toBe(20);
    expect(hero(loaded, 'vida').xp).toBe(xpToNext(20, 3) - 1);
    const [after] = gainXp(hero(loaded, 'vida'), 1, seedRng(1));
    expect(after.level).toBe(21);
    const [small] = gainXp(hero(loaded, 'tobin'), 1, seedRng(1));
    expect(small.level).toBe(hero(loaded, 'tobin').level);
    // Skills: the same ones shown, plus those with no first use line. Ranks earned are kept.
    expect(hero(loaded, 'hesper').skillRanks).toEqual({});
    expect(hero(loaded, 'tobin').skillRanks).toEqual({ tobin_set_wedge: 2 });
    expect(hero(loaded, 'ambrose').skillRanks).toEqual({ ambrose_dry_feet: 1 });
    expect(hero(loaded, 'kit').skillRanks).toEqual({ kit_dark_shot: 1, kit_spring_hand: 1 });
    expect(hero(loaded, 'joss').skillRanks).toEqual({});
    // The two born at three, the spare hands, the wall and the last summon are left as they are.
    for (const id of ['noemi', 'pella']) expect(hero(loaded, id)).toEqual(hero(before, id));
    for (const h of before.roster.filter((x) => !x.named)) expect(hero(loaded, h.id)).toEqual(h);
    expect(loaded.ossuary).toEqual(before.ossuary);
    expect(loaded.lastSummon).toEqual(before.lastSummon);
    expect(loaded.roster.filter((h) => h.named).every((h) => h.star >= 3 && h.birthStar >= 3)).toBe(true);
    expect(loaded.roster.filter((h) => !h.named).every((h) => h.star === 1 && h.birthStar === 1)).toBe(true);
  });

  it('gives the same text on a second load, and passes the reader of the save slots', () => {
    // Kill line: the birthStar check at the top of broughtUp, which makes a second load change nothing.
    const once = saveGame(loadGame(saveGame(ownerShaped()))!);
    expect(saveGame(loadGame(once)!)).toBe(once);
    const read = readSave(saveGame(ownerShaped()));
    expect(read.ok).toBe(true);
    if (read.ok) expect(saveGame(read.game)).toBe(once);
  });

  it('brings up a save from before days the same way, after the old skill strip', () => {
    // Kill line: the order of fromBeforeSkills, broughtUp and withDataSkills in loadGame.
    const old = beforeDays(ownerShaped());
    const loaded = loadGame(JSON.stringify(old))!;
    for (const id of LOW) expect(hero(loaded, id), id).toMatchObject({ star: 3, birthStar: 3 });
    // The old strip keeps only ranks of 2 or more for a hero born under three, then the rule adds the skills with no first use line.
    expect(hero(loaded, 'tobin').skillRanks).toEqual({ tobin_set_wedge: 2 });
    expect(hero(loaded, 'kit').skillRanks).toEqual({ kit_spring_hand: 1 });
    expect(hero(loaded, 'ambrose').skillRanks).toEqual({ ambrose_dry_feet: 1 });
    expect(hero(loaded, 'noemi').skillRanks).toEqual({ noemi_strap_and_stick: 1, noemi_lift_the_weight: 1 });
    for (const h of loaded.roster.filter((x) => !x.named)) expect(h).toMatchObject({ star: 1, birthStar: 1 });
    const text = saveGame(loaded);
    expect(saveGame(loadGame(text)!)).toBe(text);
    expect(readSave(JSON.stringify(old)).ok).toBe(true);
  });

  it('keeps the warden\'s offer in a save closed on the offer screen, though its results still say one and two stars', () => {
    // Kill line: firstOffer reads the star of the hero on the roster, not the star in the summon result.
    const old: GameState = { ...ownerShaped(), phase: 'offer', tutorialHero: 'hesper' };
    const loaded = loadGame(saveGame(old))!;
    expect(loaded.phase).toBe('offer');
    expect(loaded.lastSummon.map((r) => r.star)).toEqual([1, 2, 1]);
    expect(firstOffer(loaded)).toBe('mave');
    const done = step(loaded, { type: 'answerOffer', accept: true });
    expect(done.ossuary.map((d) => d.id)).toEqual(['vida2', 'mave']);
    expect(done.flags).toContain('session1.acceptedBinding');
  });

  it('leaves a climb under way with the numbers it started with', () => {
    // Kill line: loadGame maps the roster only; the climb is kept as it was saved.
    const s = step(ownerShaped(), { type: 'enterClimb', setup: { floor: 1, slots: ['tobin', 'hesper', 'kit', '', ''], leader: 'tobin', tactic: 'steady', scout: false } });
    expect(s.climb).not.toBeNull();
    const loaded = loadGame(saveGame(s))!;
    expect(loaded.climb).toEqual(s.climb);
    expect(hero(loaded, 'tobin').star).toBe(3);
  });

  it('acts on a named hero born under three and on nobody else', () => {
    // Kill line: the named check at the top of broughtUp.
    const spare = spareAt(1);
    expect(broughtUp(spare)).toBe(spare);
    const three = makeHero('noemi', 'medic', 3);
    expect(broughtUp(three)).toBe(three);
    const five = makeHero('wenna', 'caster', 5);
    expect(broughtUp(five)).toBe(five);
    const two = makeHero('kit', 'back', 2, { level: 3, xp: 10 });
    expect(broughtUp(two)).toMatchObject({ star: 3, birthStar: 3, level: 3, xp: 10, stats: { strength: two.stats.strength + 2 } });
  });
});
