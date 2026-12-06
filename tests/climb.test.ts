// A climb as the game sees it: sent, saved, resumed, ended and read.
// These tests go through step(), the same door the screens use.

import { describe, expect, it } from 'vitest';
import { applyClimb, concludeClimb, skipClimb, startClimb, stepClimb } from '../src/engine/combat';
import { floorByNumber } from '../src/engine/floors';
import { DORM_CAP, WARDEN_SAID, beds, bind, climbRefusal, climberBunks, dormUpgrade, firstTalkFlag, loadGame, newGame, saveGame, step } from '../src/engine/game';
import { baseStats } from '../src/engine/leveling';
import { seedRng } from '../src/engine/rng';
import type { Action, ClimbSetup, ClimbState, DeadRecord, GameState, HeroState, Order, Role } from '../src/engine/types';

// ----- helpers ---------------------------------------------------------------

function makeHero(id: string, role: Role, star = 1, extra: Partial<HeroState> = {}): HeroState {
  return {
    id, name: id[0].toUpperCase() + id.slice(1), named: true, birthStar: star, star, level: 1, xp: 0,
    stats: baseStats(star, role), role, morale: 70, bond: 0, fracture: 0, climber: true,
    scars: 0, survivedClimbs: 0, skillRanks: {}, job: 'none', memory: [], sawEditedVision: false,
    ...extra,
  };
}

/** A game already in the Hall, with twelve beds and so six climber bunks. */
function hall(roster: HeroState[], seed: number, extra: Partial<GameState> = {}): GameState {
  return { ...newGame(seed), phase: 'hall', dormLevel: 2, roster, everOwned: roster.filter((h) => h.named).map((h) => h.id), ...extra };
}

function setupOf(floor: number, slots: string[], leader: string, extra: Partial<ClimbSetup> = {}): ClimbSetup {
  return { floor, slots: [...slots, '', '', '', '', ''].slice(0, 5) as ClimbSetup['slots'], leader, tactic: 'steady', scout: false, ...extra };
}

const play = (state: GameState, actions: Action[]): GameState => actions.reduce((s, a) => step(s, a), state);

/** Sends a party, lets the fight run to its end and reads the card. */
const runClimb = (state: GameState, setup: ClimbSetup): GameState => play(state, [{ type: 'enterClimb', setup }, { type: 'climbSkip' }, { type: 'climbConclude' }]);

const trio = () => [makeHero('ana', 'front'), makeHero('bo', 'back'), makeHero('cy', 'medic')];
const trioSlots = ['ana', '', 'bo', 'cy', ''];

/** Takes one point from every hit and deals one. Only the floor's own rule can end a fight for this hero. */
const wall = (id: string, role: Role = 'front') => makeHero(id, role, 1, { stats: { strength: 1, intelligence: 1, stamina: 200, agility: 10 } });
/** Breaks most things in one blow and takes one point from every hit. */
const giant = (id: string, role: Role = 'front') => makeHero(id, role, 1, { stats: { strength: 90, intelligence: 90, stamina: 200, agility: 30 } });
const giants = () => [giant('ana'), giant('bo'), giant('cy', 'back'), giant('dee', 'back'), giant('eli', 'back')];
const fiveSlots = ['ana', 'bo', 'cy', 'dee', 'eli'];

const endText = (c: ClimbState) => c.log[c.log.length - 1].text;

/** A fight on one floor, run to its end at the combat level. */
function finish(floor: number, roster: HeroState[], seed: number, order?: Order): ClimbState {
  let c = startClimb(hall(roster, seed, { highestFloor: floor - 1 }), setupOf(floor, roster.map((h) => h.id), roster[0].id));
  if (order) c = stepClimb(c, order);
  return skipClimb(c);
}

/** The same fight with enemies that cannot be worn down. */
function sturdy(c: ClimbState, round: number, scratch: Record<string, number> = {}): ClimbState {
  const copy: ClimbState = JSON.parse(JSON.stringify(c));
  for (const e of copy.enemies) {
    e.hp = 1_000_000;
    e.maxHp = 1_000_000;
  }
  copy.round = round;
  Object.assign(copy.scratch, scratch);
  return copy;
}

/** A game in which Ana went up floor 1 alone and died, with Bo and Cy at home. */
function afterADeath(extra: Partial<GameState> = {}): GameState {
  for (let seed = 1; seed < 300; seed++) {
    const told = runClimb(hall(trio(), seed, extra), setupOf(1, ['ana'], 'ana'));
    if (told.ossuary.length === 1) return told;
  }
  throw new Error('no seed kills Ana');
}

// ----- the climb is part of the save -----------------------------------------

describe('a climb lives in the saved game', () => {
  it('stores the fight, moves the dice, and plays on the same after a save and a load', () => {
    const s0 = hall(trio(), 41);
    const s1 = step(s0, { type: 'enterClimb', setup: setupOf(1, trioSlots, 'ana') });
    expect(s1.climb).not.toBeNull();
    expect(s1.climb!.round).toBe(0);
    expect(s1.rng).not.toEqual(s0.rng);

    const s3 = play(s1, [{ type: 'climbRound' }, { type: 'climbRound', order: { type: 'cover', ally: 'bo' } }]);
    expect(s3.climb!.round).toBe(2);
    expect(s3.climb!.ordersLeft).toBe(2);
    expect(s3.climb!.done).toBe(false);

    const loaded = loadGame(saveGame(s3))!;
    expect(loaded).toEqual(s3);
    const toTheEnd: Action[] = [{ type: 'climbSkip' }, { type: 'climbConclude' }];
    expect(play(loaded, toTheEnd)).toEqual(play(s3, toTheEnd));
  });

  it('a reload cannot undo a death', () => {
    let checked = false;
    for (let seed = 1; seed < 200 && !checked; seed++) {
      const entered = step(hall([makeHero('ana', 'front'), makeHero('bo', 'back')], seed), { type: 'enterClimb', setup: setupOf(1, ['ana'], 'ana') });
      const ended = step(entered, { type: 'climbSkip' });
      const told = step(ended, { type: 'climbConclude' });
      if (told.ossuary.length === 0) continue;
      checked = true;
      // Closing the page at any point leaves the same save, and the same save ends the same way.
      for (const point of [entered, step(entered, { type: 'climbRound' }), ended]) {
        const again = play(loadGame(saveGame(point))!, [{ type: 'climbSkip' }, { type: 'climbConclude' }]);
        expect(again.ossuary).toEqual(told.ossuary);
        expect(again.roster.map((h) => h.id)).toEqual(['bo']);
      }
    }
    expect(checked).toBe(true);
  });

  it('holds everything else still while a climb is under way', () => {
    const roster = [...trio(), makeHero('dee', 'front', 1, { climber: false })];
    const s1 = step(hall(roster, 5, { highestFloor: 3 }), { type: 'enterClimb', setup: setupOf(4, trioSlots, 'ana') });
    expect(s1.climb).not.toBeNull();
    expect(step(s1, { type: 'enterClimb', setup: setupOf(4, trioSlots, 'ana') })).toBe(s1);
    expect(step(s1, { type: 'setClimber', id: 'dee', climber: true })).toBe(s1);
    expect(step(s1, { type: 'bind', hostId: 'ana', donorIds: ['dee'] })).toBe(s1);
    expect(climbRefusal(s1, setupOf(4, trioSlots, 'ana'))).toBe('A climb is already under way.');
    // The card cannot be read before the fight is over.
    expect(step(s1, { type: 'climbConclude' })).toBe(s1);
  });

  it('reads the card once and then lets it go', () => {
    const told = runClimb(hall(trio(), 9), setupOf(1, trioSlots, 'ana'));
    expect(told.climb).toBeNull();
    expect(told.lastResult!.outcome.floor).toBe(1);
    expect(told.lastResult!.party).toEqual([
      { id: 'ana', name: 'Ana', star: 1, named: true },
      { id: 'bo', name: 'Bo', star: 1, named: true },
      { id: 'cy', name: 'Cy', star: 1, named: true },
    ]);
    const read = step(told, { type: 'clearResult' });
    expect(read.lastResult).toBeNull();
    expect(step(read, { type: 'clearResult' })).toBe(read);
  });

  it('gives an older save the fields it lacks', () => {
    const old = JSON.parse(saveGame(hall(trio(), 3)));
    delete old.climb;
    delete old.lastResult;
    const loaded = loadGame(JSON.stringify(old))!;
    expect(loaded.climb).toBeNull();
    expect(loaded.lastResult).toBeNull();
    expect(loaded.roster).toHaveLength(3);
  });

  it('will not skip a floor', () => {
    const s = hall(trio(), 3);
    expect(climbRefusal(s, setupOf(2, trioSlots, 'ana'))).toBe('Nobody has cleared the floor below that one.');
    expect(step(s, { type: 'enterClimb', setup: setupOf(2, trioSlots, 'ana') })).toBe(s);
    expect(climbRefusal(s, setupOf(1, trioSlots, 'ana'))).toBeNull();
  });
});

// ----- turning back ----------------------------------------------------------

describe('turning back', () => {
  it('is refused before the first round', () => {
    const s1 = step(hall(trio(), 12), { type: 'enterClimb', setup: setupOf(1, trioSlots, 'ana') });
    expect(step(s1, { type: 'climbRound', order: { type: 'retreat' } })).toBe(s1);
  });

  it('pays nothing and teaches nothing when no round was fought', () => {
    const state = hall(trio(), 12);
    const fled = stepClimb(startClimb(state, setupOf(1, trioSlots, 'ana')), { type: 'retreat' });
    expect(fled.done).toBe(true);
    expect(fled.round).toBe(0);
    const out = concludeClimb(state, fled);
    expect(out.mvp).toBeNull();
    expect(out.revealsFloor).toBe(false);
    expect(Object.values(out.xp)).toEqual([0, 0, 0]);
    const after = applyClimb(state, out, ['Ana', 'Bo', 'Cy']);
    expect(after.floorsKnown).toEqual([]);
    for (const h of after.roster) {
      expect(h.xp).toBe(0);
      expect(h.morale).toBe(70);
      expect(h.survivedClimbs).toBe(0);
    }
  });

  it('after a round it brings the floor home and nothing else', () => {
    const s0 = hall(trio(), 12);
    const back = play(s0, [
      { type: 'enterClimb', setup: setupOf(1, trioSlots, 'ana') },
      { type: 'climbRound' },
      { type: 'climbRound', order: { type: 'retreat' } },
      { type: 'climbConclude' },
    ]);
    const out = back.lastResult!.outcome;
    expect(out.retreated).toBe(true);
    expect(out.cleared).toBe(false);
    expect(out.mvp).not.toBeNull();
    expect(back.floorsKnown).toEqual([1]);
    expect(back.highestFloor).toBe(0);
    expect(back.grit).toBe(s0.grit);
    expect(back.keystones).toBe(s0.keystones);
    for (const h of back.roster) {
      expect(h.level).toBe(1);
      expect(h.xp).toBe(0);
      expect(h.survivedClimbs).toBe(0);
      expect(h.bond).toBe(0);
      // Being named the best of a floor that was not cleared lifts nobody's mood.
      expect(h.morale).toBeLessThanOrEqual(70);
    }
  });

  it('a floor that outlasts the party pays nothing either', () => {
    const state = hall([wall('ana')], 1);
    const c = finish(1, [wall('ana')], 1);
    expect(c.cleared).toBe(false);
    expect(c.retreated).toBe(false);
    expect(c.round).toBe(30);
    expect(endText(c)).toBe('The Press does not tire. The party has to fall back.');
    const out = concludeClimb(state, c);
    expect(out.revealsFloor).toBe(true);
    expect(out.xp.ana).toBe(0);
    expect(out.grit).toBe(0);
  });
});

// ----- scout runs ------------------------------------------------------------

describe('scout runs', () => {
  it('come home by themselves after two rounds, skipped or watched', () => {
    let checked = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s1 = step(hall(trio(), seed), { type: 'enterClimb', setup: setupOf(1, trioSlots, 'ana', { scout: true }) });
      const s3 = play(s1, [{ type: 'climbRound' }, { type: 'climbRound' }]);
      if (s3.climb!.done) continue;
      checked += 1;
      const s4 = step(s3, { type: 'climbRound' });
      expect(s4.climb!.done).toBe(true);
      expect(s4.climb!.retreated).toBe(true);
      expect(s4.climb!.round).toBe(2);
      const skipped = step(s1, { type: 'climbSkip' });
      expect(skipped.climb!.retreated).toBe(true);
      expect(skipped.climb!.round).toBe(2);
      expect(skipped.climb!.heroes).toEqual(s4.climb!.heroes);
    }
    expect(checked).toBeGreaterThan(10);
  });

  it('stay when the Master gives another order instead', () => {
    const s1 = step(hall(trio(), 2), { type: 'enterClimb', setup: setupOf(1, trioSlots, 'ana', { scout: true }) });
    const s3 = play(s1, [{ type: 'climbRound' }, { type: 'climbRound' }]);
    expect(s3.climb!.done).toBe(false);
    const stayed = step(s3, { type: 'climbRound', order: { type: 'cover', ally: 'bo' } });
    expect(stayed.climb!.round).toBe(3);
    expect(stayed.climb!.retreated).toBe(false);
  });
});

// ----- ranks -----------------------------------------------------------------

describe('ranks on the island', () => {
  it('keeps a named trainee on the Plinth and lets a spare hand go', () => {
    const spare = makeHero('spare-0001', 'front', 1, { named: false, climber: false, name: 'Odo the carter' });
    const s = hall([makeHero('ana', 'front'), makeHero('tia', 'back', 1, { climber: false }), spare], 2);
    expect(climbRefusal(s, setupOf(1, ['ana', '', 'tia'], 'ana'))).toBe('Tia is a trainee. Only climbers go through the Leak.');
    expect(step(s, { type: 'enterClimb', setup: setupOf(1, ['ana', '', 'tia'], 'ana') })).toBe(s);
    expect(climbRefusal(s, setupOf(1, ['ana', 'spare-0001'], 'ana'))).toBeNull();
    const promoted = step(s, { type: 'setClimber', id: 'tia', climber: true });
    expect(climbRefusal(promoted, setupOf(1, ['ana', '', 'tia'], 'ana'))).toBeNull();
  });

  it('has one climber bunk for every two beds', () => {
    const people = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((x) => makeHero('h' + x, 'front', 1, { climber: false }));
    const spare = makeHero('spare-0001', 'back', 1, { named: false, climber: false });
    let s = hall([...people, spare], 1);
    expect(climberBunks(s)).toEqual({ total: 6, used: 0 });
    for (const h of people.slice(0, 6)) s = step(s, { type: 'setClimber', id: h.id, climber: true });
    expect(climberBunks(s)).toEqual({ total: 6, used: 6 });
    // The seventh has to wait, and a spare hand is never given a bunk.
    expect(step(s, { type: 'setClimber', id: 'hg', climber: true })).toBe(s);
    expect(step(s, { type: 'setClimber', id: 'spare-0001', climber: true })).toBe(s);
    const freed = step(s, { type: 'setClimber', id: 'ha', climber: false });
    expect(climberBunks(freed).used).toBe(5);
    expect(step(freed, { type: 'setClimber', id: 'hg', climber: true }).roster.find((h) => h.id === 'hg')!.climber).toBe(true);
    // Eight beds give four bunks.
    expect(climberBunks({ ...s, dormLevel: 1 }).total).toBe(4);
  });

  it('hands over the first hero as a climber and everyone under three stars as a trainee', () => {
    let low = 0;
    let high = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const s = play(newGame(seed), [{ type: 'begin' }, { type: 'pickTutorial', id: 'tobin' }, { type: 'pull', banner: 'standard', count: 10 }]);
      expect(s.roster[0].id).toBe('tobin');
      expect(s.roster[0].climber).toBe(true);
      for (const h of s.roster.slice(1)) {
        if (!h.named) {
          expect(h.climber).toBe(false);
          continue;
        }
        expect(h.climber).toBe(h.star >= 3);
        if (h.star >= 3) high += 1;
        else low += 1;
      }
    }
    expect(low).toBeGreaterThan(0);
    expect(high).toBeGreaterThan(0);
  });

  it('gives a three star arrival no climber rank when every bunk is taken', () => {
    const six = ['a', 'b', 'c', 'd', 'e', 'f'].map((x) => makeHero('h' + x, 'front'));
    const full = step(hall(six, 3, { keystones: 1000 }), { type: 'pull', banner: 'premium', count: 1 });
    const arrival = full.roster[full.roster.length - 1];
    expect(arrival.named).toBe(true);
    expect(arrival.star).toBeGreaterThanOrEqual(3);
    expect(arrival.climber).toBe(false);
    const roomy = step(hall(six.slice(0, 5), 3, { keystones: 1000 }), { type: 'pull', banner: 'premium', count: 1 });
    expect(roomy.roster[roomy.roster.length - 1].climber).toBe(true);
  });

  it('refuses a binding into a host at five stress', () => {
    const s = hall([makeHero('ana', 'front', 1, { fracture: 5 }), makeHero('bo', 'back')], 1, { highestFloor: 3 });
    expect(bind(s, 'ana', ['bo'])).toBe(s);
    expect(step(s, { type: 'bind', hostId: 'ana', donorIds: ['bo'] })).toBe(s);
  });
});

// ----- the dormitory ---------------------------------------------------------

describe('the dormitory', () => {
  it('sells the next level for Grit through level 5 and for Keystones after that', () => {
    const s = hall(trio(), 1, { grit: 5000, keystones: 100 });
    expect(dormUpgrade(s)).toEqual({ level: 3, beds: 16, cost: 1500, currency: 'grit' });
    const up = step(s, { type: 'upgradeDormitory' });
    expect(up.dormLevel).toBe(3);
    expect(up.buildings.dormitory).toBe(3);
    expect(up.grit).toBe(3500);
    expect(up.keystones).toBe(100);
    expect(beds(up).total).toBe(16);
    expect(climberBunks(up).total).toBe(8);

    // Too poor by one: refused, and nothing is spent.
    const poor = { ...s, grit: 1499 };
    expect(step(poor, { type: 'upgradeDormitory' })).toBe(poor);

    const five = { ...s, dormLevel: 5 };
    expect(dormUpgrade(five)).toEqual({ level: 6, beds: 36, cost: 60, currency: 'keystones' });
    const six = step(five, { type: 'upgradeDormitory' });
    expect(six.dormLevel).toBe(6);
    expect(six.keystones).toBe(40);
    expect(six.grit).toBe(5000);

    // Nothing is sold before the Hall is open.
    const early = { ...s, phase: 'firstTen' as const };
    expect(step(early, { type: 'upgradeDormitory' })).toBe(early);

    const top = { ...s, dormLevel: DORM_CAP, grit: 1e9, keystones: 1e9 };
    expect(dormUpgrade(top)).toBeNull();
    expect(step(top, { type: 'upgradeDormitory' })).toBe(top);
  });

  it('lets a full dormitory summon again', () => {
    const settled = play(newGame(7), [{ type: 'begin' }, { type: 'pickTutorial', id: 'tobin' }, { type: 'pull', banner: 'standard', count: 10 }, { type: 'answerOffer', accept: false }]);
    const full = step({ ...settled, grit: 10000 }, { type: 'pull', banner: 'standard', count: 1 });
    expect(beds(full)).toEqual({ total: 12, used: 12 });
    // No bed: the pull is refused and costs nothing.
    expect(step(full, { type: 'pull', banner: 'standard', count: 1 })).toBe(full);
    const bigger = step(full, { type: 'upgradeDormitory' });
    expect(beds(bigger)).toEqual({ total: 16, used: 12 });
    const pulled = step(bigger, { type: 'pull', banner: 'standard', count: 1 });
    expect(pulled.roster).toHaveLength(13);
  });
});

// ----- what a climb leaves behind --------------------------------------------

describe('what a climb leaves behind', () => {
  it('tells every named hero who died, whether they climbed or not', () => {
    const told = afterADeath();
    expect(told.ossuary[0]).toMatchObject({ id: 'ana', cause: 'floor', floor: 1, party: ['Ana'] });
    for (const id of ['bo', 'cy']) expect(told.roster.find((h) => h.id === id)!.memory).toEqual(['Ana is dead. Floor 1.']);
    // Nobody came back, so nothing is known and there is no one to name.
    expect(told.floorsKnown).toEqual([]);
    expect(told.lastResult!.outcome.mvp).toBeNull();
  });

  it('has the warden say his sentence on the first card with a death, and never again', () => {
    const first = afterADeath();
    expect(first.lastResult!.wardenAside).toBe(true);
    expect(first.flags).toContain(WARDEN_SAID);

    let second: GameState | null = null;
    for (let seed = 1; seed < 300 && !second; seed++) {
      const next = runClimb({ ...step(first, { type: 'clearResult' }), rng: seedRng(seed) }, setupOf(1, ['bo'], 'bo'));
      if (next.ossuary.length === 2) second = next;
    }
    expect(second!.lastResult!.wardenAside).toBe(false);

    // If he already said it at his pavilion, the card does not repeat it.
    expect(afterADeath({ flags: [WARDEN_SAID] }).lastResult!.wardenAside).toBe(false);

    // A card with no death has nothing for him to say.
    const clean = runClimb(hall(giants(), 4), setupOf(1, fiveSlots, 'ana'));
    expect(clean.ossuary).toHaveLength(0);
    expect(clean.lastResult!.wardenAside).toBe(false);
    expect(clean.flags).not.toContain(WARDEN_SAID);
  });

  it('raises the bond of the best of a first clear, once', () => {
    const won = runClimb(hall(giants(), 4), setupOf(1, fiveSlots, 'ana'));
    expect(won.lastResult!.outcome.cleared).toBe(true);
    expect(won.lastResult!.outcome.firstClear).toBe(true);
    const best = won.lastResult!.outcome.mvp!;
    expect(won.roster.find((h) => h.id === best)!.bond).toBe(1);
    expect(won.roster.filter((h) => h.id !== best).every((h) => h.bond === 0)).toBe(true);
    // Clearing the same floor again raises nobody.
    const again = runClimb(step(won, { type: 'clearResult' }), setupOf(1, fiveSlots, 'ana'));
    expect(again.lastResult!.outcome.cleared).toBe(true);
    expect(again.lastResult!.outcome.firstClear).toBe(false);
    expect(again.roster.reduce((n, h) => n + h.bond, 0)).toBe(1);
  });
});

// ----- talk ------------------------------------------------------------------

describe('talk', () => {
  it('raises the bond on the first real talk and never again', () => {
    const spare = makeHero('spare-0001', 'front', 1, { named: false, climber: false });
    const s = hall([makeHero('ana', 'front'), spare], 1);
    const once = step(s, { type: 'firstTalk', id: 'ana' });
    expect(once.roster[0].bond).toBe(1);
    expect(once.flags).toContain(firstTalkFlag('ana'));
    expect(step(once, { type: 'firstTalk', id: 'ana' })).toBe(once);
    expect(play(s, [{ type: 'firstTalk', id: 'ana' }, { type: 'firstTalk', id: 'ana' }]).roster[0].bond).toBe(1);
    expect(step(s, { type: 'firstTalk', id: 'nobody' })).toBe(s);
    expect(step(s, { type: 'firstTalk', id: 'spare-0001' })).toBe(s);
  });
});

// ----- how each kind of floor ends -------------------------------------------

describe('how each kind of floor ends', () => {
  it('explore ends when the third point is marked', () => {
    const alone = finish(2, [wall('ana')], 1);
    expect(alone.cleared).toBe(true);
    expect(alone.round).toBe(9);
    expect(endText(alone)).toBe('All three weak points are marked. The stair is walked.');
    expect(alone.log.filter((l) => l.kind === 'objective' && l.text.includes('marks a weak point')).map((l) => l.round)).toEqual([3, 6, 9]);
    // The hidden goal wants two people standing at the third point.
    expect(concludeClimb(hall([wall('ana')], 1, { highestFloor: 1 }), alone).hiddenFlag).toBeNull();
    const pair = [wall('ana'), wall('bo')];
    const both = finish(2, pair, 1);
    expect(concludeClimb(hall(pair, 1, { highestFloor: 1 }), both).hiddenFlag).toBe('floor2.hidden.surveyStake');
    expect(both.log.some((l) => l.text === floorByNumber(2)!.hidden.seen)).toBe(true);
    // Breaking everything that can be broken also walks the stair.
    const quick = finish(2, giants(), 1);
    expect(quick.cleared).toBe(true);
    expect(endText(quick)).toBe('Floor 2 is clear.');
    expect(quick.scratch.points).toBe(3);
  });

  it('defend is lost when the post breaks and won when it stands at the end of the count', () => {
    const lost = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((seed) => finish(3, [wall('ana')], seed)).filter((c) => !c.cleared);
    expect(lost.length).toBeGreaterThan(0);
    for (const c of lost) {
      expect(c.scratch.ward).toBe(0);
      expect(endText(c)).toBe('The brace post breaks. The floor is lost.');
    }

    let met = 0;
    let missed = 0;
    for (let seed = 1; seed <= 30; seed++) {
      for (const startWard of [81, 160]) {
        const state = hall([wall('ana')], seed, { highestFloor: 2 });
        const c = stepClimb(sturdy(startClimb(state, setupOf(3, ['ana'], 'ana')), 7, { ward: startWard }));
        expect(c.done).toBe(true);
        expect(c.round).toBe(8);
        if (!c.cleared) {
          expect(c.scratch.ward).toBe(0);
          continue;
        }
        expect(endText(c)).toBe('The brace post still stands. The Press falls back.');
        const hidden = concludeClimb(state, c).hiddenFlag;
        if (c.scratch.ward > 80) {
          met += 1;
          expect(hidden).toBe('floor3.hidden.carvedNames');
        } else {
          missed += 1;
          expect(hidden).toBeNull();
        }
      }
    }
    expect(met).toBeGreaterThan(0);
    expect(missed).toBeGreaterThan(0);
  });

  it('escort is won when the surveyor arrives, and the hidden goal wants him unhurt', () => {
    let unhurt = 0;
    let hurt = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const state = hall([wall('ana')], seed, { highestFloor: 3 });
      const c = stepClimb(sturdy(startClimb(state, setupOf(4, ['ana'], 'ana')), 5));
      expect(c.cleared).toBe(true);
      expect(c.round).toBe(6);
      expect(endText(c)).toBe('The surveyor reaches the far side.');
      const hidden = concludeClimb(state, c).hiddenFlag;
      if (c.scratch.ward === c.scratch.wardMax) {
        unhurt += 1;
        expect(hidden).toBe('floor4.hidden.surveySlate');
      } else {
        hurt += 1;
        expect(hidden).toBeNull();
      }
    }
    expect(unhurt).toBeGreaterThan(0);
    expect(hurt).toBeGreaterThan(0);

    // A surveyor one blow from death does not make it across.
    const state = hall([wall('ana')], 1, { highestFloor: 3 });
    const doomed = skipClimb(sturdy(startClimb(state, setupOf(4, ['ana'], 'ana')), 0, { ward: 5 }));
    expect(doomed.cleared).toBe(false);
    expect(endText(doomed)).toBe('The surveyor is gone. The floor is lost.');
  });

  it('survive runs the whole count even when everything that can die is dead', () => {
    const held = finish(5, [wall('ana')], 1);
    expect(held.cleared).toBe(true);
    expect(held.round).toBe(8);
    expect(endText(held)).toBe('The party has held for 8 rounds. The water drops.');
    expect(concludeClimb(hall([wall('ana')], 1, { highestFloor: 4 }), held).hiddenFlag).toBe('floor5.hidden.heardItSettle');

    const strong = finish(5, giants(), 1);
    expect(strong.cleared).toBe(true);
    expect(strong.round).toBe(8);
    expect(strong.enemies.filter((e) => e.key.startsWith('weighmen')).every((e) => !e.alive)).toBe(true);

    // If someone goes down on the way, the floor still clears and the hidden goal is missed.
    const frail = makeHero('bo', 'back', 1, { stats: { strength: 10, intelligence: 10, stamina: 5, agility: 10 } });
    const pair = [wall('ana'), frail];
    const costly = finish(5, pair, 1);
    expect(costly.cleared).toBe(true);
    expect(costly.heroes.find((h) => h.id === 'bo')!.downed).toBe(true);
    expect(concludeClimb(hall(pair, 1, { highestFloor: 4 }), costly).hiddenFlag).toBeNull();
  });

  it('seize takes the landing, then holds it for five rounds', () => {
    const state = hall([wall('ana')], 1, { highestFloor: 5 });
    const held = skipClimb(sturdy(startClimb(state, setupOf(6, ['ana'], 'ana')), 0, { landing: 1 }));
    expect(held.cleared).toBe(true);
    expect(held.round).toBe(5);
    expect(endText(held)).toBe('The landing is theirs.');
    expect(held.log.filter((l) => l.text.startsWith('The landing is held.')).map((l) => l.text)).toEqual([1, 2, 3, 4, 5].map((n) => `The landing is held. ${n} of 5.`));

    // The landing is taken once half of what can be broken is broken.
    const taken = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((seed) => finish(6, giants(), seed));
    for (const c of taken) expect(c.cleared).toBe(true);
    expect(taken.some((c) => c.log.some((l) => l.text === 'The party takes the landing.'))).toBe(true);

    // The hidden goal wants the Cover order used.
    const state6 = hall(giants(), 1, { highestFloor: 5 });
    expect(concludeClimb(state6, finish(6, giants(), 1)).hiddenFlag).toBeNull();
    expect(concludeClimb(state6, finish(6, giants(), 1, { type: 'cover', ally: 'cy' })).hiddenFlag).toBe('floor6.hidden.quarryTally');

    // One fresh one star alone is driven off.
    const alone = finish(6, [makeHero('ana', 'front')], 1);
    expect(alone.cleared).toBe(false);
    expect(endText(alone)).toBe('Nobody is left standing.');
  });
});

// ----- small rules inside a fight --------------------------------------------

describe('inside a fight', () => {
  it('slackwater holds whoever it drags down', () => {
    let seen = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const c = finish(2, [wall('ana'), wall('bo')], seed);
      const drag = c.log.findIndex((l) => l.kind === 'hurt' && l.text.includes('drags down'));
      if (drag < 0) continue;
      seen += 1;
      const held = c.log[drag].actor!;
      const name = c.heroes.find((h) => h.id === held)!.name;
      // The next thing that hero does is nothing.
      const next = c.log.slice(drag + 1).find((l) => l.actor === held && (l.kind === 'strike' || l.kind === 'skill' || l.text.includes('is held under')));
      expect(next!.text).toBe(`${name} is held under and cannot act.`);
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('cover puts a front row body between the Press and the one covered', () => {
    let stepped = 0;
    for (let seed = 1; seed <= 40; seed++) {
      let c = stepClimb(startClimb(hall(trio(), seed), setupOf(1, trioSlots, 'ana')), { type: 'cover', ally: 'bo' });
      c = stepClimb(stepClimb(c));
      const anaDown = c.log.findIndex((l) => l.kind === 'down' && l.actor === 'ana');
      c.log.forEach((l, i) => {
        if (l.round < 1 || l.round > 3) return;
        if (l.text.includes('steps in front of Bo')) stepped += 1;
        // While Ana stands, nothing lands on Bo.
        if (l.kind === 'hurt' && l.actor === 'bo') expect(anaDown >= 0 && anaDown < i).toBe(true);
      });
    }
    expect(stepped).toBeGreaterThan(0);
  });

  it('a medic mends, and never past full health', () => {
    let mends = 0;
    for (let seed = 1; seed <= 20; seed++) {
      let c = startClimb(hall(trio(), seed), setupOf(1, trioSlots, 'ana'));
      while (!c.done) {
        c = stepClimb(c);
        for (const h of c.heroes) expect(h.hp).toBeLessThanOrEqual(h.maxHp);
      }
      mends += c.log.filter((l) => l.kind === 'skill' && l.actor === 'cy' && l.text.includes(' mends ')).length;
    }
    expect(mends).toBeGreaterThan(0);
  });

  it('floor 5 shows the outline of someone lost on the floors below', () => {
    const lost: DeadRecord = { id: 'gone', name: 'Gone', named: true, star: 1, birthStar: 1, cause: 'floor', floor: 3, party: ['Gone'], order: 1 };
    const bound: DeadRecord = { ...lost, cause: 'synthesis', floor: null };
    const opening = (ossuary: DeadRecord[]) => startClimb(hall(giants(), 1, { highestFloor: 4, ossuary }), setupOf(5, fiveSlots, 'ana')).log.map((l) => l.text);
    expect(opening([lost])).toContain('One figure in the water has the outline of Gone.');
    expect(opening([])).toContain('The figures in the water have no faces.');
    // Someone who died by binding never stood on a floor, so the water has no outline for them.
    expect(opening([bound])).toContain('The figures in the water have no faces.');
  });
});
