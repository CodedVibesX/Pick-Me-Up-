// The buildings: the training ground's levels, the second ring, catalysts from the measurers' hall and the Guild,
// and the recovery house. Every price and refusal, the lots of a catalyst press, the report lines and the repair.

import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BUILDING_RULES,
  CATALYST_ODDS,
  bedsBonus,
  buildingsOnDay,
  catalystOffer,
  mendOffer,
  outFor,
  pressWorks,
  repairBuildings,
  ringOffer,
  sureCatalystOffer,
  trainingOffer,
} from '../src/engine/buildings';
import { TRACK_FLOOR, beds, jobRefusal, loadGame, newGame, saveGame, step } from '../src/engine/game';
import { passDay } from '../src/engine/island';
import { lot } from '../src/engine/lots';
import { rankCap, trackPlaces } from '../src/engine/progress';
import { bedsFree, climberBunks } from '../src/engine/summon';
import type { Action, GameState, Role } from '../src/engine/types';
import { giant, hall, makeHero, play, setupOf } from './helpers';

const R = BUILDING_RULES;

/** A sturdy three star, so that a load does not raise anyone's star. */
const strong = (id: string, role: Role) => ({ ...giant(id, role), star: 3, birthStar: 3 });

/** A game in the Hall with a front, a caster and a medic, rich enough for anything, at this floor. */
function rich(floor: number, extra: Partial<GameState> = {}): GameState {
  const roster = [strong('ana', 'front'), strong('zed', 'caster'), strong('mo', 'medic')];
  return hall(roster, 3, { highestFloor: floor, grit: 100000, keystones: 1000, ...extra });
}

const upgrade: Action = { type: 'upgradeBuilding', building: 'training' };
const press: Action = { type: 'makeCatalyst', sure: false };
const sure: Action = { type: 'makeCatalyst', sure: true };

/** A salt whose first press at the measurers' hall works, or fails. */
function saltWhere(works: boolean): number {
  for (let salt = 1; salt < 1000; salt++) if (lot(salt, 'catalyst', 0) < CATALYST_ODDS === works) return salt;
  throw new Error('no salt');
}

describe('the training ground', () => {
  it('sells levels 2 to 5 for Grit and level 6 for Keystones, at the prices the design names', () => {
    let s = rich(10, { tier: 2 });
    const paid: [number, number][] = [];
    for (let level = 2; level <= 6; level++) {
      const offer = trainingOffer(s)!;
      expect(offer.level).toBe(level);
      const next = step(s, upgrade);
      paid.push([s.grit - next.grit, s.keystones - next.keystones]);
      expect(next.buildings.training).toBe(level);
      s = next;
    }
    expect(paid).toEqual([[1500, 0], [3000, 0], [5000, 0], [8000, 0], [0, 200]]);
    expect(trainingOffer(s)).toBeNull();
    expect(step(s, upgrade)).toBe(s);
  });

  it('is shut until the track opens, on floor 2', () => {
    expect(R.trainingFloor).toBe(TRACK_FLOOR);
    const s = rich(1);
    expect(trainingOffer(s)!.why).toBe('shut');
    expect(step(s, upgrade)).toBe(s);
    expect(step(rich(2), upgrade).buildings.training).toBe(2);
  });

  it('is refused when the price cannot be paid', () => {
    const s = rich(2, { grit: 1499 });
    expect(trainingOffer(s)!.why).toBe('purse');
    expect(step(s, upgrade)).toBe(s);
    expect(step({ ...s, grit: 1500 }, upgrade).grit).toBe(0);
    const top = rich(10, { tier: 2, keystones: 199, buildings: { ...newGame(1).buildings, training: 5 } });
    expect(trainingOffer(top)!.why).toBe('purse');
    expect(step(top, upgrade)).toBe(top);
  });

  it('needs the second ring for levels above 3', () => {
    const s = rich(10, { buildings: { ...newGame(1).buildings, training: 3 } });
    expect(trainingOffer(s)).toMatchObject({ level: 4, why: 'ring' });
    expect(step(s, upgrade)).toBe(s);
    const ringed = step(s, { type: 'buyRing' });
    expect(step(ringed, upgrade).buildings.training).toBe(4);
  });

  it('raises only the training ground: any other building name does nothing', () => {
    const s = rich(10, { tier: 2 });
    for (const building of ['dormitory', 'magic', 'recovery', 'dining', 'forge', 'Training', '']) {
      expect(step(s, { type: 'upgradeBuilding', building }), building).toBe(s);
    }
  });

  it('sells nothing before the Hall is open', () => {
    const s = { ...rich(10, { tier: 2 }), phase: 'offer' as const };
    for (const a of [upgrade, { type: 'buyRing' } as Action, press, sure, { type: 'mend', id: 'ana' } as Action]) expect(step(s, a), a.type).toBe(s);
  });

  it('raises the top rank and the places at the track with its level', () => {
    let s = rich(2, { roster: ['a', 'b', 'c', 'd'].map((id) => makeHero(id, 'front', 3, { job: 'none' })) });
    expect([rankCap(s), trackPlaces(s)]).toEqual([5, 3]);
    expect(trainingOffer(s)).toMatchObject({ rankCap: 6, places: 4 });
    s = play(s, ['a', 'b', 'c'].map((id) => ({ type: 'setJob', id, job: 'training' }) as Action));
    expect(jobRefusal(s, 'd', 'training')).toBe('The track has 3 places and all are taken.');
    s = step(s, upgrade);
    // Before floor 6 the top rank holds at 5. The place comes at once.
    expect([rankCap(s), trackPlaces(s)]).toEqual([5, 4]);
    expect(rankCap({ ...s, highestFloor: 6 })).toBe(6);
    expect(jobRefusal(s, 'd', 'training')).toBeNull();
    expect(step(s, { type: 'setJob', id: 'd', job: 'training' }).roster.filter((h) => h.job === 'training')).toHaveLength(4);
  });
});

describe('the second ring', () => {
  const ring: Action = { type: 'buyRing' };

  it('is on offer once floor 10 is cleared, for 12000 Grit, once', () => {
    const early = rich(9);
    expect(ringOffer(early).why).toBe('shut');
    expect(step(early, ring)).toBe(early);
    const s = rich(10);
    const bought = step(s, ring);
    expect(s.grit - bought.grit).toBe(12000);
    expect(bought.tier).toBe(2);
    expect(ringOffer(bought).why).toBe('owned');
    expect(step(bought, ring)).toBe(bought);
  });

  it('is refused when the Grit is short', () => {
    const s = rich(10, { grit: 11999 });
    expect(ringOffer(s).why).toBe('purse');
    expect(step(s, ring)).toBe(s);
  });

  it('gives 12 more beds in the one pool, and climber bunks stay one for every two beds', () => {
    const s = rich(10);
    expect(bedsBonus(s)).toBe(0);
    const bought = step(s, ring);
    expect(bedsBonus(bought)).toBe(12);
    expect(beds(bought).total).toBe(beds(s).total + 12);
    expect(bedsFree(bought)).toBe(bedsFree(s) + 12);
    expect(climberBunks(bought).total).toBe(Math.floor(beds(bought).total / 2));
    expect(climberBunks(s).total).toBe(Math.floor(beds(s).total / 2));
  });

  it('gives a bed to a pull that had none', () => {
    const full = rich(10, { roster: Array.from({ length: 12 }, (_, i) => makeHero('h' + i, 'front', 3)) });
    expect(bedsFree(full)).toBe(0);
    const pull: Action = { type: 'pull', banner: 'standard', count: 1 };
    expect(step(full, pull)).toBe(full);
    const bought = step(full, ring);
    expect(step(bought, pull).roster).toHaveLength(13);
  });
});

describe('catalysts', () => {
  it('a press at the hall costs 1000 Grit and works when its lot is under 8 in 10', () => {
    for (const works of [true, false]) {
      const s = rich(5, { salt: saltWhere(works) });
      const next = step(s, press);
      expect(s.grit - next.grit).toBe(1000);
      expect(next.presses).toBe(1);
      expect(next.catalysts).toBe(works ? 1 : 0);
      expect(pressWorks(s, 0)).toBe(works);
    }
  });

  it('a failed press takes the Grit and gives nothing else', () => {
    const s = rich(5, { salt: saltWhere(false), catalysts: 2 });
    const next = step(s, press);
    expect(next).toEqual({ ...s, grit: s.grit - 1000, presses: 1 });
  });

  it('the same save gives the same result for the same press, and loading it again rolls nothing', () => {
    let s = rich(5);
    for (let i = 0; i < 20; i++) {
      const a = step(s, press);
      const b = step(loadGame(saveGame(s))!, press);
      expect(b).toEqual(a);
      expect(a.catalysts - s.catalysts).toBe(lot(s.salt, 'catalyst', s.presses) < CATALYST_ODDS ? 1 : 0);
      s = a;
    }
    expect(s.presses).toBe(20);
  });

  it('works about 8 times in 10 over many seeded games', () => {
    let worked = 0;
    const games = 4000;
    for (let seed = 1; seed <= games; seed++) worked += step(rich(5, { salt: seed * 7919 }), press).catalysts;
    expect(worked / games).toBeGreaterThan(0.77);
    expect(worked / games).toBeLessThan(0.83);
    expect(CATALYST_ODDS).toBe(0.8);
  });

  it('never touches the shared dice', () => {
    let s = rich(10, { tier: 1 });
    s = { ...s, roster: s.roster.map((h) => (h.id === 'ana' ? { ...h, hurt: true } : h)) };
    for (const a of [press, press, sure, upgrade, { type: 'buyRing' } as Action, { type: 'mend', id: 'ana' } as Action]) {
      const next = step(s, a);
      expect(next, a.type).not.toBe(s);
      expect(next.rng, a.type).toEqual(s.rng);
      s = next;
    }
  });

  it('the Grit press needs a living named measurer', () => {
    const noCaster = hall([strong('ana', 'front')], 3, { grit: 5000 });
    expect(catalystOffer(noCaster).why).toBe('noCaster');
    expect(step(noCaster, press)).toBe(noCaster);
    // A spare hand who happens to cast opens nothing, and nor does a measurer who has died.
    const spare = { ...noCaster, roster: [...noCaster.roster, { ...makeHero('x', 'caster'), named: false }] };
    expect(step(spare, press)).toBe(spare);
    const dead = { ...noCaster, ossuary: [{ id: 'zed', name: 'Zed', named: true, star: 3, birthStar: 3, cause: 'floor' as const, floor: 3, party: [], order: 1 }] };
    expect(step(dead, press)).toBe(dead);
  });

  it('the Grit press is refused when the Grit is short', () => {
    const s = rich(5, { grit: 999 });
    expect(catalystOffer(s).why).toBe('purse');
    expect(step(s, press)).toBe(s);
  });

  it('the Grit press is shut until floor 5 is cleared, even with a living measurer and Grit enough', () => {
    expect(R.pressFloor).toBe(5);
    for (let floor = 0; floor < 5; floor++) {
      const s = rich(floor);
      expect(catalystOffer(s)).toEqual({ cost: 1000, odds: CATALYST_ODDS, why: 'shut' });
      expect(step(s, press)).toBe(s);
    }
    // No measurer is still the reason given first.
    expect(catalystOffer(hall([strong('ana', 'front')], 3, { grit: 5000, highestFloor: 2 })).why).toBe('noCaster');
    const open = rich(5);
    expect(catalystOffer(open).why).toBeNull();
    expect(step(open, press).presses).toBe(1);
  });

  it("a new game cannot spend its Grit at the measurers' hall on day 1, whoever the first ten bring", () => {
    let measurers = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = play(newGame(seed), [{ type: 'begin' }, { type: 'pickTutorial', id: 'tobin' }, { type: 'pull', banner: 'standard', count: 10 }, { type: 'answerOffer', accept: false }]);
      expect(s.phase).toBe('hall');
      expect(s.highestFloor).toBe(0);
      // A game whose first ten bring a measurer, with the Grit for a press, is the one this guards.
      if (s.roster.some((h) => h.named && h.role === 'caster') && s.grit >= R.catalystGrit) measurers += 1;
      expect(catalystOffer(s).why === 'shut' || catalystOffer(s).why === 'noCaster').toBe(true);
      expect(step(s, press)).toBe(s);
    }
    expect(measurers).toBeGreaterThan(0);
  });

  it('a sure one costs 60 Keystones, always works, and needs no measurer, from floor 5', () => {
    const noCaster = hall([strong('ana', 'front')], 3, { keystones: 100, highestFloor: 5 });
    expect(sureCatalystOffer(noCaster)).toEqual({ cost: 60, currency: 'keystones', can: true, why: null });
    const next = step(noCaster, sure);
    expect(next).toEqual({ ...noCaster, keystones: 40, catalysts: 1 });
    expect(step(next, sure)).toBe(next);
    expect(sureCatalystOffer(next).why).toBe('purse');
    const early = { ...noCaster, highestFloor: 4 };
    expect(sureCatalystOffer(early)).toMatchObject({ can: false, why: 'shut' });
    expect(step(early, sure)).toBe(early);
  });
});

describe('the recovery house', () => {
  const hurtGame = (extra: Partial<GameState> = {}, until = 0): GameState => {
    const s = rich(8, extra);
    return { ...s, roster: s.roster.map((h) => (h.id === 'ana' ? { ...h, hurt: true, hurtUntil: until } : h)) };
  };
  const mend = (id: string): Action => ({ type: 'mend', id });

  it('mends one hurt hero at once for 400 Grit, and the hero can start a climb', () => {
    const s = hurtGame();
    expect(() => step(s, { type: 'enterClimb', setup: setupOf(1, ['ana'], 'ana') })).not.toThrow();
    expect(step(s, { type: 'enterClimb', setup: setupOf(1, ['ana'], 'ana') }).climb).toBeNull();
    const next = step(s, mend('ana'));
    const ana = next.roster.find((h) => h.id === 'ana')!;
    expect([ana.hurt, ana.hurtUntil, next.mendDay, s.grit - next.grit]).toEqual([false, 0, s.day, 400]);
    expect(step(next, { type: 'enterClimb', setup: setupOf(1, ['ana'], 'ana') }).climb).not.toBeNull();
  });

  it('clears a hurt from a run of two days at once', () => {
    const s = hurtGame({}, 3);
    expect(outFor(s, s.roster[0])).toBe(2);
    const ana = step(s, mend('ana')).roster[0];
    expect([ana.hurt, ana.hurtUntil]).toEqual([false, 0]);
  });

  it('mends the hurt only: not mood, Stress, grief or a refusal', () => {
    const s0 = hurtGame();
    const s = { ...s0, roster: s0.roster.map((h) => (h.id === 'ana' ? { ...h, morale: 12, fracture: 3, refusing: [{ why: 'grief' as const, of: ['Bo'] }, { why: 'low' as const }] } : h)) } as GameState;
    const before = s.roster[0];
    const after = step(s, mend('ana')).roster[0];
    expect(after).toEqual({ ...before, hurt: false, hurtUntil: 0 });
  });

  it('mends only a hurt hero, only once an island day, and only for the price', () => {
    const s = hurtGame();
    expect(mendOffer(s, 'zed').why).toBe('notHurt');
    expect(step(s, mend('zed'))).toBe(s);
    expect(mendOffer(s, 'nobody').why).toBe('gone');
    expect(step(s, mend('nobody'))).toBe(s);
    const poor = { ...s, grit: 399 };
    expect(mendOffer(poor, 'ana').why).toBe('purse');
    expect(step(poor, mend('ana'))).toBe(poor);
    // Two hurt: one mend today, the other waits for the next day.
    const two = { ...s, roster: s.roster.map((h) => (h.id === 'mo' ? { ...h, hurt: true } : h)) };
    const once = step(two, mend('ana'));
    expect(mendOffer(once, 'mo').why).toBe('spent');
    expect(step(once, mend('mo'))).toBe(once);
    const tomorrow = { ...once, day: once.day + 1 };
    expect(step(tomorrow, mend('mo')).roster.find((h) => h.id === 'mo')!.hurt).toBe(false);
  });

  it('is shut until floor 8 is cleared', () => {
    const s = { ...hurtGame(), highestFloor: 7 };
    expect(mendOffer(s, 'ana').why).toBe('shut');
    expect(step(s, mend('ana'))).toBe(s);
  });

  it('a mended hero has a normal next day: the day it was hurt is not lost again', () => {
    const s = hurtGame({ lastSeenDate: '2030-01-01' });
    const rested = { ...s, roster: s.roster.map((h) => (h.id === 'ana' ? { ...h, job: 'rest' as const, morale: 50 } : h)) };
    const mended = step(rested, mend('ana'));
    const next = step(mended, { type: 'returnTo', today: '2030-01-02' });
    expect(next.roster[0].morale).toBeGreaterThan(50);
  });
});

describe('the hall report', () => {
  it('says once that the recovery house opens, and once that the ring is on offer, on the clear that passes their floor', () => {
    const at = (floor: number) => rich(floor);
    const lines = (from: number, to: number, cause: 'clear' | 'away' = 'clear') => buildingsOnDay(at(to), at(from), cause).lines;
    expect(lines(7, 8)).toEqual([{ kind: 'opens', what: 'recovery' }]);
    expect(lines(9, 10)).toEqual([{ kind: 'opens', what: 'ring' }]);
    expect(lines(8, 8)).toEqual([]);
    expect(lines(8, 9)).toEqual([]);
    expect(lines(10, 11)).toEqual([]);
    expect(lines(7, 8, 'away')).toEqual([]);
    // Through the real day turn, once.
    const turned = passDay(at(8), 'clear', at(7));
    const said = turned.reports.at(-1)!.lines.filter((l) => l.kind === 'opens');
    expect(said).toEqual([{ kind: 'opens', what: 'recovery' }]);
    const again = passDay(turned, 'clear', turned);
    expect(again.reports.at(-1)!.lines.filter((l) => l.kind === 'opens')).toEqual([]);
  });
});

describe('the repair', () => {
  const load = (g: GameState) => loadGame(saveGame(g))!;

  it('keeps every building level a whole number from 1 to its top, and the training ground at 3 without the ring', () => {
    const b = newGame(1).buildings;
    expect(load({ ...rich(10), buildings: { ...b, training: 5 } }).buildings.training).toBe(3);
    expect(load({ ...rich(10), tier: 2, buildings: { ...b, training: 5 } }).buildings.training).toBe(5);
    expect(load({ ...rich(10), tier: 2, buildings: { ...b, training: 9 } }).buildings.training).toBe(6);
    expect(load({ ...rich(10), buildings: { ...b, training: 2.7, forge: 0, dormitory: 40 } }).buildings).toMatchObject({ training: 2, forge: 1, dormitory: 15 });
  });

  it('keeps the tier at 1 or 2', () => {
    for (const [tier, want] of [[0, 1], [1, 1], [1.5, 1], [2, 2], [3, 2], [7, 2]]) expect(load({ ...rich(10), tier }).tier, String(tier)).toBe(want);
  });

  it('gives the same game on a second load, after every repair', () => {
    for (const g of [{ ...rich(10), tier: 5, buildings: { ...newGame(1).buildings, training: 9.5 } }, rich(3)]) {
      const once = load(g);
      expect(load(once)).toEqual(once);
    }
  });

  it('leaves a fresh game as it is', () => {
    const g = newGame(4);
    expect(repairBuildings(g)).toBe(g);
    expect(load(g)).toEqual(g);
  });

  it('loads every old fixture save, which then round trips after a building action', () => {
    const files = readdirSync('tests/fixtures').filter((f) => /^old-save-.*\.json$/.test(f));
    expect(files.length).toBeGreaterThan(2);
    for (const f of files) {
      const g = loadGame(readFileSync(`tests/fixtures/${f}`, 'utf8'));
      expect(g, f).not.toBeNull();
      expect(load(g!), f).toEqual(g);
      expect([g!.tier, g!.presses, g!.catalysts, g!.mendDay], f).toEqual([1, 0, 0, 0]);
      for (const a of [upgrade, press, sure, { type: 'buyRing' } as Action]) {
        const next = step({ ...g!, grit: 100000, keystones: 1000 }, a);
        expect(load(next), f + ' ' + a.type).toEqual(next);
      }
    }
  });

  it('round trips after every building action, the state after each press equal on load', () => {
    let s = rich(10);
    s = { ...s, roster: s.roster.map((h) => (h.id === 'ana' ? { ...h, hurt: true, hurtUntil: 4 } : h)) };
    for (const a of [upgrade, upgrade, { type: 'buyRing' } as Action, upgrade, press, press, sure, { type: 'mend', id: 'ana' } as Action]) {
      const next = step(s, a);
      expect(next, a.type).not.toBe(s);
      expect(load(next), a.type).toEqual(next);
      s = next;
    }
    expect(s.buildings.training).toBe(4);
  });
});

describe('the numbers', () => {
  it('are kept in one place, with the prices the design names', () => {
    expect(R.trainingPrices).toEqual({ 2: { cost: 1500, currency: 'grit' }, 3: { cost: 3000, currency: 'grit' }, 4: { cost: 5000, currency: 'grit' }, 5: { cost: 8000, currency: 'grit' }, 6: { cost: 200, currency: 'keystones' } });
    expect([R.ringFloor, R.ringGrit, R.ringBeds, R.sureFloor, R.sureKeystones, R.catalystGrit, R.recoveryFloor, R.mendGrit, R.capBeforeRing, R.trainingCap]).toEqual([10, 12000, 12, 5, 60, 1000, 8, 400, 3, 6]);
  });
});
