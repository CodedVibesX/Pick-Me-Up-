// Where the systems of growth meet: written by hand, one meeting at a time.

import { describe, expect, it } from 'vitest';
import { CAST } from '../src/data/cast';
import { GIFTS } from '../src/data/gifts';
import { heldBy, slotsOf } from '../src/engine/hallmarks';
import { loadGame, saveGame, step } from '../src/engine/game';
import { answerRefusal } from '../src/engine/requests';
import { lot } from '../src/engine/lots';
import { hurtChance, standingOf } from '../src/engine/stoneRun';
import { startingRanks } from '../src/engine/summon';
import { TEMPER_STEPS, canTemper } from '../src/engine/tempering';
import type { GameState, HeroState, RequestState, Role } from '../src/engine/types';
import { sameData } from './sameData';
import { away, giant, hall, makeHero, play, runClimb, setupOf } from './helpers';

const def = (id: string) => CAST.find((c) => c.id === id)!;
const firstSkill = (id: string) => def(id).skills[0].id;
const hero = (state: GameState, id: string) => state.roster.find((h) => h.id === id)!;
const roundTrip = (s: GameState) => sameData(loadGame(saveGame(s)), s);
/** A cast hero as a save holds one: the birth star of the data and the skills that hero shows on arrival. */
const cast = (id: string, extra: Partial<HeroState> = {}): HeroState =>
  makeHero(id, def(id).role as Role, def(id).star, { skillRanks: startingRanks(def(id).skills, def(id).star), ...extra });
/** A strong spare body at three stars, so a load leaves it as it is. */
const big = (id: string, role: Role = 'front'): HeroState => ({ ...giant(id, role), birthStar: 3, star: 3 });

/** A cast hero ready for the next step of tempering from the star given: level and one skill at the rank it asks. */
function ready(id: string, star = def(id).star, extra: Partial<HeroState> = {}): HeroState {
  const step = TEMPER_STEPS[star + 1];
  const skillRanks: Record<string, number> = { ...startingRanks(def(id).skills, def(id).star), [firstSkill(id)]: step ? step.rank : 1 };
  return makeHero(id, def(id).role as Role, def(id).star, { star, level: step ? step.level : 20, skillRanks, ...extra });
}

/** A game on floor 6 with plenty of everything, the training ground at its top, and the second ring bought. */
function rich(roster: HeroState[], extra: Partial<GameState> = {}): GameState {
  return hall(roster, 7, {
    highestFloor: 6, floorsKnown: [1, 2, 3, 4, 5, 6], day: 4, lastSeenDate: '2030-01-01',
    stones: { ember: 20, tide: 20, gale: 20 }, catalysts: 6, grit: 50000, keystones: 500, tier: 2,
    buildings: { dormitory: 2, training: 6, dining: 1, forge: 1, armory: 1, warehouse: 1, recovery: 1, magic: 1 },
    ...extra,
  });
}

/** Two giants and a weak hero go up floor 1. Seeds are tried until the weak one dies and the giants come home. */
function deathOf(base: (seed: number) => GameState, weakId: string, others: string[]): GameState {
  for (let seed = 1; seed < 800; seed++) {
    const before = { ...base(seed), rng: { s: seed * 7919 } };
    const after = runClimb(before, setupOf(1, [others[0], weakId, others[1]], others[0]));
    if (after.ossuary.some((d) => d.id === weakId) && after.roster.some((h) => h.id === others[0])) return after;
  }
  throw new Error('no seed gives the death');
}
const weak = (h: HeroState): HeroState => ({ ...h, stats: { strength: 1, intelligence: 1, stamina: 1, agility: 1 } });

describe('tempering and requests', () => {
  it('a hero with an open promise of rest can be tempered, and the rest is still kept at the day turn', () => {
    const request: RequestState = { id: 'pella', kind: 'rest', since: 4, promised: true };
    let s = rich([ready('pella', 3, { job: 'rest' }), big('ana')], { request, lastRequestDay: 1 });
    s = step(s, { type: 'temper', id: 'pella' });
    expect(hero(s, 'pella').star).toBe(4);
    expect(s.request).toEqual(request);
    s = step(s, { type: 'pickHallmark', id: 'pella', hallmark: hero(s, 'pella').hallmarkOffer![0] });
    s = step(s, { type: 'clearTemperCard' });
    s = away(s, 1);
    expect(s.request).toBeNull();
    expect(hero(s, 'pella').memory.some((m) => m.includes('and I got it'))).toBe(true);
  });

  it('the hero who asks is bound: the request closes at no cost to anyone', () => {
    const request: RequestState = { id: 'pella', kind: 'thing', what: 'herbs', since: 4, promised: false };
    const s = rich([ready('pella', 3), big('ana'), big('bo')], { request });
    const moods = s.roster.map((h) => h.morale);
    const after = step(s, { type: 'bind', hostId: 'ana', donorIds: ['pella'] });
    expect(after.request).toBeNull();
    expect(after.lastRequestDay).toBe(s.day);
    // Only the binding itself moves mood here: the host keeps its mood, the other loses 10, and the request costs nothing.
    expect(after.roster.map((h) => h.morale)).toEqual([moods[1], moods[2] - 10]);
  });

  it('the hero who asks dies on a climb: the request closes and nobody pays for it', () => {
    const after = deathOf(
      (seed) => rich([big('ana'), weak({ ...makeHero('weak', 'front', 3) }), big('cy', 'back')], { request: { id: 'weak', kind: 'rest', since: 4, promised: false }, rng: { s: seed } }),
      'weak', ['ana', 'cy'],
    );
    expect(after.request).toBeNull();
    expect(roundTrip(after)).toBeNull();
  });

  it('a promise to go up beside someone closes at no cost when that someone is bound, and the one who asked remembers', () => {
    const request: RequestState = { id: 'pella', kind: 'company', what: 'tobin', since: 4, promised: true };
    const s = rich([ready('pella', 3), cast('tobin'), big('ana')], { request });
    const after = step(s, { type: 'bind', hostId: 'ana', donorIds: ['tobin'] });
    expect(after.request).toBeNull();
    expect(after.lastRequestDay).toBe(s.day);
    // The same binding with no promise open: the promise costs nothing more than the binding does.
    const plain = hero(step({ ...s, request: null }, { type: 'bind', hostId: 'ana', donorIds: ['tobin'] }), 'pella');
    const pella = hero(after, 'pella');
    expect([pella.morale, pella.favour]).toEqual([plain.morale, plain.favour]);
    expect(pella.memory.at(-1)).toContain('It came to nothing, and nobody is to blame.');
    expect(roundTrip(after)).toBeNull();
  });

  it('a request to go up beside someone closes when that someone dies on a climb, before any yes', () => {
    const after = deathOf(
      (seed) => rich([big('ana'), weak({ ...makeHero('weak', 'front', 3) }), big('cy', 'back'), ready('pella', 3, { climber: false })], {
        request: { id: 'pella', kind: 'company', what: 'weak', since: 4, promised: false }, rng: { s: seed },
      }),
      'weak', ['ana', 'cy'],
    );
    expect(after.request).toBeNull();
    expect(hero(after, 'pella').memory.at(-1)).toContain('nobody is to blame');
    expect(roundTrip(after)).toBeNull();
  });

  it('a request to go up beside someone who is gone cannot be answered yes', () => {
    const request: RequestState = { id: 'pella', kind: 'company', what: 'tobin', since: 4, promised: false };
    const s = rich([ready('pella', 3), big('ana')], {
      request,
      ossuary: [{ id: 'tobin', name: 'Tobin', named: true, star: 3, birthStar: 3, cause: 'synthesis', floor: null, party: ['Ana'], order: 1 }],
    });
    expect(answerRefusal(s, true)).toBe('gone');
    expect(step(s, { type: 'answerRequest', yes: true })).toBe(s);
    // The next action that moves anything closes it, at no cost.
    const after = step(s, { type: 'setJob', id: 'ana', job: 'rest', push: false });
    expect(after.request).toBeNull();
    expect(hero(after, 'pella').morale).toBe(hero(s, 'pella').morale);
  });

  it('a promise of company that no climb settles ends at no cost on the fourth day turn after the yes', () => {
    const request: RequestState = { id: 'pella', kind: 'company', what: 'tobin', since: 1, promised: false };
    let s = rich([ready('pella', 3), cast('tobin'), big('ana')], { request, day: 3 });
    s = step(s, { type: 'answerRequest', yes: true });
    // The days count from the yes, not from the ask.
    expect(s.request).toEqual({ ...request, since: 3, promised: true });
    s = away(s, 3);
    expect(s.request?.promised).toBe(true);
    const plain = away({ ...s, request: null }, 1);
    s = away(s, 1);
    expect(s.request === null || !s.request.promised).toBe(true);
    // The same day turn with no promise open: it ends at no cost.
    expect([hero(s, 'pella').morale, hero(s, 'pella').favour]).toEqual([hero(plain, 'pella').morale, hero(plain, 'pella').favour]);
    expect(hero(s, 'pella').memory.some((m) => m.includes('nobody is to blame'))).toBe(true);
    expect(s.reports.some((r) => r.lines.some((l) => l.kind === 'promise' && l.id === 'pella' && l.outcome === 'void'))).toBe(true);
  });
});

describe('the stone run, the recovery house and requests', () => {
  /** A run on which pella is hurt going out, found by trying salts. */
  function hurtOnRun(): GameState {
    for (let salt = 1; salt < 3000; salt++) {
      const s = rich([cast('pella', { level: 1 }), big('ana')], { salt, highestFloor: 8 });
      const after = step(s, { type: 'runStart', ids: ['pella'] });
      if (after.run && after.run.hurt.includes('pella')) return after;
    }
    throw new Error('no salt hurts pella');
  }

  it('a hero hurt on a run is out until the second day turn, and is still hurt after one', () => {
    let s = step(hurtOnRun(), { type: 'runHome' });
    expect(hero(s, 'pella').hurt).toBe(true);
    expect(hero(s, 'pella').hurtUntil).toBe(s.day + 2);
    s = away(s, 1);
    expect(hero(s, 'pella').hurt).toBe(true);
    s = away(s, 1);
    expect(hero(s, 'pella').hurt).toBe(false);
  });

  it('a hero hurt on a run is mended, climbs the same day, and cannot then be given a day off for that day', () => {
    let s = step(hurtOnRun(), { type: 'runHome' });
    s = step(s, { type: 'mend', id: 'pella' });
    expect(hero(s, 'pella').hurt).toBe(false);
    expect(hero(s, 'pella').hurtUntil).toBe(0);
    expect(s.grit).toBe(50000 - 400);
    s = step(s, { type: 'enterClimb', setup: setupOf(1, ['ana', 'pella'], 'ana') });
    expect(s.climb).not.toBeNull();
    s = play(s, [{ type: 'climbSkip' }, { type: 'climbConclude' }, { type: 'clearResult' }]);
    s = { ...s, request: { id: 'pella', kind: 'rest', since: s.day, promised: false } };
    expect(answerRefusal(s, true)).toBe('out');
    expect(answerRefusal(s, false)).toBeNull();
  });

  it('a second mend the same day is refused, and a mend never buys back a death', () => {
    const s = step(step(hurtOnRun(), { type: 'runHome' }), { type: 'mend', id: 'pella' });
    expect(step(s, { type: 'mend', id: 'pella' })).toBe(s);
    expect(step(s, { type: 'mend', id: 'nobody' })).toBe(s);
  });

  it('a run left open while the page is closed loads back as it was, and rolls nothing again', () => {
    for (let salt = 1; salt < 40; salt++) {
      const s = step(rich([cast('pella'), big('ana'), cast('tobin')], { salt, highestFloor: 8 }), { type: 'runStart', ids: ['pella', 'tobin'] });
      expect(s.run).not.toBeNull();
      const loaded = loadGame(saveGame(s))!;
      expect(sameData(loaded, s)).toBeNull();
      if (!s.run!.done) expect(sameData(step(loaded, { type: 'runOn' }), step(s, { type: 'runOn' }))).toBeNull();
    }
  });
});

describe('the tempering card', () => {
  it('left open while the page is closed, it loads back as it was', () => {
    const s = step(rich([ready('pella', 3), big('ana')]), { type: 'temper', id: 'pella' });
    expect(s.temperCard).not.toBeNull();
    expect(roundTrip(s)).toBeNull();
  });

  it('the hero on the open card is bound: the card closes in the same action, and the game loads back equal', () => {
    const s = step(rich([ready('pella', 3), big('ana')]), { type: 'temper', id: 'pella' });
    const bound = step(s, { type: 'bind', hostId: 'ana', donorIds: ['pella'] });
    expect(bound).not.toBe(s);
    expect(bound.temperCard).toBeNull();
    expect(roundTrip(bound)).toBeNull();
  });

  it('the hero on the open card dies on a climb: the card closes in the same action, and the game loads back equal', () => {
    const after = deathOf((seed) => {
      const base = rich([big('ana'), weak(ready('pella', 3)), big('cy', 'back')], { rng: { s: seed } });
      return step(base, { type: 'temper', id: 'pella' });
    }, 'pella', ['ana', 'cy']);
    expect(after.temperCard).toBeNull();
    expect(roundTrip(after)).toBeNull();
  });
});

describe('gifts, ranks and tempering', () => {
  it('a liked gift that ranks a skill up to what the step asks makes the hero ready at once', () => {
    const skill = firstSkill('pella');
    // Pella likes paper in the table. One point short of rank 2.
    const s0 = rich([ready('pella', 3, { skillRanks: { [skill]: 1 }, skillProgress: { [skill]: 1 } }), big('ana')]);
    expect(canTemper(s0, hero(s0, 'pella'))).toBe(false);
    const thing = GIFTS.find((g) => g.kind === 'paper' && g.tier === 'low')!.id;
    const s = step(s0, { type: 'giveGift', id: 'pella', thing });
    expect(hero(s, 'pella').skillRanks[skill]).toBe(2);
    expect(canTemper(s, hero(s, 'pella'))).toBe(true);
  });
});

describe('binding and tempering', () => {
  it('a tempered hero bound into another goes on the wall with both stars', () => {
    let s = step(rich([ready('pella', 3), big('ana')]), { type: 'temper', id: 'pella' });
    s = play(s, [{ type: 'pickHallmark', id: 'pella', hallmark: hero(s, 'pella').hallmarkOffer![1] }, { type: 'clearTemperCard' }]);
    s = step(s, { type: 'bind', hostId: 'ana', donorIds: ['pella'] });
    const dead = s.ossuary.find((d) => d.id === 'pella')!;
    expect([dead.birthStar, dead.star]).toEqual([3, 4]);
    expect(roundTrip(s)).toBeNull();
  });

  it('a hero with an offer still open is bound as the host: the offer stays and can still be picked', () => {
    let s = step(rich([ready('pella', 3), big('ana')]), { type: 'temper', id: 'pella' });
    s = { ...s, temperCard: null };
    const offer = hero(s, 'pella').hallmarkOffer!;
    s = step(s, { type: 'bind', hostId: 'pella', donorIds: ['ana'] });
    expect(hero(s, 'pella').hallmarkOffer).toEqual(offer);
    s = step(s, { type: 'pickHallmark', id: 'pella', hallmark: offer[0] });
    expect(heldBy(hero(s, 'pella'))).toContain(offer[0]);
    expect(roundTrip(s)).toBeNull();
  });
});

describe('the top of the ladder', () => {
  it('a hero tempered to six cannot go further by any action, and the save holds six', () => {
    let s = rich([ready('wenna', 5), big('ana')]);
    s = step(s, { type: 'temper', id: 'wenna' });
    expect(hero(s, 'wenna').star).toBe(6);
    s = play(s, [{ type: 'pickHallmark', id: 'wenna', hallmark: hero(s, 'wenna').hallmarkOffer![0] }, { type: 'clearTemperCard' }]);
    const top = { ...s, roster: s.roster.map((h) => (h.id === 'wenna' ? { ...h, level: 40, skillRanks: { ...h.skillRanks, [firstSkill('wenna')]: 10 } } : h)) };
    expect(step(top, { type: 'temper', id: 'wenna' })).toBe(top);
    expect(roundTrip(top)).toBeNull();
  });

  it('every hallmark slot a hero has can be filled: a hero born at five holds two at six, their own and the pick', () => {
    let s = rich([ready('wenna', 5), big('ana')]);
    s = step(s, { type: 'temper', id: 'wenna' });
    s = play(s, [{ type: 'pickHallmark', id: 'wenna', hallmark: hero(s, 'wenna').hallmarkOffer![0] }, { type: 'clearTemperCard' }]);
    const w = hero(s, 'wenna');
    expect(heldBy(w).length).toBe(slotsOf(w));
    expect(slotsOf(w)).toBe(2);
  });
});

describe('a hallmark that eases the stone run', () => {
  /**
   * A run of Kit, who holds the hallmark that eases runs, and Pella. Salts are tried until Kit is hurt going out,
   * Pella stands, and Pella's draw for keeping going falls where the ease decides it: hurt without Kit's ease, safe with it.
   */
  function kitDown(): { s: GameState; chance: number } {
    const kit = cast('kit', { star: 4, hallmarks: ['sure_gear'], level: 8 });
    for (let salt = 1; salt < 20000; salt++) {
      const base = rich([kit, cast('pella', { level: 8 }), big('ana')], { salt, highestFloor: 8 });
      const s = step(base, { type: 'runStart', ids: ['kit', 'pella'] });
      if (!s.run || s.run.done || !s.run.hurt.includes('kit') || s.run.hurt.includes('pella')) continue;
      const pella = hero(s, 'pella');
      const chance = hurtChance(s, pella, s.run.party, 2, ['pella']);
      const eased = hurtChance(s, pella, s.run.party, 2, ['kit', 'pella']);
      const draw = lot(s.salt, 'run', s.run.day, 2, 1) * 100;
      if (eased < chance && draw >= eased && draw < chance) return { s, chance };
    }
    throw new Error('no salt fits');
  }

  it('eases the second part only while its holder still stands', () => {
    const { s, chance } = kitDown();
    const after = step(s, { type: 'runOn' });
    expect(after.run!.hurt).toContain('pella');
    // The screen shows the chance the draw is held to.
    expect(chance).toBe(hurtChance(s, hero(s, 'pella'), s.run!.party, 2, standingOf(s, s.run!).map((h) => h.id)));
  });
});
