// A second pair of eyes on the Binding House, on saves made before the island pack, and on the date rules.
// Written against the spec, design v2 sections 7 and 11, by someone who did not write the engine.
// Everything goes through step(), the door the screens use, except where only a lower function can reach.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { castById } from '../src/data/cast';
import { SKILL_PLAY } from '../src/data/skills';
import { OLD_TIES, hasOldTie } from '../src/data/ties';
import { LOW_MOOD, nativePassives, pairKey, passivesOf } from '../src/engine/bonds';
import { BINDING_FLOOR, PASS_ON_CHANCE, bindPreview, bindRefusal, climbRefusal, isDead, jobRefusal, loadGame, newGame, saveGame, step } from '../src/engine/game';
import { LEVEL_CAP, gainXp, xpToNext } from '../src/engine/leveling';
import { nextFloat, nextInt, seedRng } from '../src/engine/rng';
import { poolLeft } from '../src/engine/summon';
import type { Action, GameState, HeroState, Inherited, RngState, Role } from '../src/engine/types';
import { giant, hall, makeHero, play, setupOf, wall } from './helpers';

// ----- helpers ---------------------------------------------------------------

// Only a passive that does something in a fight can be passed on, and the cast has one such passive so far.
// The made up passives in this file are given something to do for the length of the file, so the rules about
// several passives at once can be reached.
const MADE_UP = ['old_a', 'old_b', 'old_c', 'carried_x', 'p_two', 'p_three', 'both_have', 'only_donor', 'first', 'second', 'pa', 'pb', 'pc', 'o1', 'o2', 'o3'];
beforeAll(() => {
  for (const id of MADE_UP) SKILL_PLAY[id] = { effect: { kind: 'knot' }, line: '{name} holds.' };
});
afterAll(() => {
  for (const id of MADE_UP) delete SKILL_PLAY[id];
});

const hero = (state: GameState, id: string) => state.roster.find((h) => h.id === id)!;
/** A game in the Hall with the Binding House open. */
const house = (roster: HeroState[], seed = 1, extra: Partial<GameState> = {}) => hall(roster, seed, { highestFloor: BINDING_FLOOR, ...extra });
const bindAct = (hostId: string, donorIds: string[]): Action => ({ type: 'bind', hostId, donorIds });
/** A nameless spare hand. */
const spare = (n: number, extra: Partial<HeroState> = {}) => makeHero('spare-' + String(n).padStart(4, '0'), 'front', 1, { named: false, climber: false, name: 'Spare ' + n, morale: 50, ...extra });
const taken = (...ids: string[]): Inherited[] => ids.map((id) => ({ id, from: 'Someone' }));
const joss = (extra: Partial<HeroState> = {}) => makeHero('joss', 'scout', 2, extra);

/** The spec's experience rule, written out again here so the test does not lean on the engine's own helper. */
function specXp(host: HeroState, donors: HeroState[]): number {
  let total = 0;
  for (const d of donors) total += 40 * d.star * d.level * (host.star - d.star >= 2 ? 0.5 : 1);
  return Math.round(total / donors.length);
}

/** The dice moved on by this many plain rolls. */
function rolled(rng: RngState, times: number): RngState {
  let r = rng;
  for (let i = 0; i < times; i++) r = nextFloat(r)[1];
  return r;
}

/** The donor list for a host's bind, from spare hands first. */
const donorsOf = (state: GameState, ids: string[]) => ids.map((id) => hero(state, id));

// ----- the Binding House: when it says no ---------------------------------------

describe('the Binding House says no, and then changes nothing at all', () => {
  const roster = () => [
    makeHero('host', 'front'),
    makeHero('worn', 'front', 1, { fracture: 5 }),
    makeHero('a', 'back'),
    makeHero('b', 'back'),
    makeHero('c', 'back'),
    makeHero('d', 'back'),
    spare(1),
  ];

  it('names every reason in plain words, and step hands back the very same game for each', () => {
    const s = house(roster());
    const cases: [string, string[], string][] = [
      ['ghost', ['a'], 'Nobody by that name lives here.'],
      ['host', [], 'A binding takes one to three people.'],
      ['host', ['a', 'b', 'c', 'd'], 'A binding takes one to three people.'],
      ['host', ['a', 'a'], 'Each person can be picked once.'],
      ['host', ['a', 'host'], 'Each person can be picked once.'],
      ['host', ['a', 'ghost'], 'Nobody by that name lives here.'],
      ['worn', ['a'], 'Worn can take no more.'],
    ];
    for (const [hostId, donorIds, why] of cases) {
      expect(bindRefusal(s, hostId, donorIds)).toBe(why);
      expect(bindPreview(s, hostId, donorIds)).toBeNull();
      // Kill line: if act() for 'bind' built a new object on a refusal, toBe would fail here.
      expect(step(s, bindAct(hostId, donorIds))).toBe(s);
    }
    // The good one, for contrast.
    expect(bindRefusal(s, 'host', ['a', 'spare-0001'])).toBeNull();
  });

  it('refuses a host or a donor who is already on the wall', () => {
    const s0 = house(roster());
    const s1 = step(s0, bindAct('host', ['a']));
    expect(isDead(s1, 'a')).toBe(true);
    expect(bindRefusal(s1, 'a', ['b'])).toBe('Nobody by that name lives here.');
    expect(bindRefusal(s1, 'host', ['a'])).toBe('Nobody by that name lives here.');
    expect(bindRefusal(s1, 'host', ['b', 'a'])).toBe('Nobody by that name lives here.');
    expect(step(s1, bindAct('host', ['a']))).toBe(s1);
    expect(step(s1, bindAct('a', ['b']))).toBe(s1);
  });

  it('is sealed under floor 3, whatever the binding, and opens at floor 3', () => {
    for (const floor of [0, 1, 2]) {
      const s = hall(roster(), 2, { highestFloor: floor });
      expect(step(s, bindAct('host', ['a']))).toBe(s);
      expect(step(s, bindAct('host', ['a', 'b', 'spare-0001']))).toBe(s);
    }
    const open = hall(roster(), 2, { highestFloor: 3 });
    expect(step(open, bindAct('host', ['a'])).roster.map((h) => h.id)).not.toContain('a');
    const later = hall(roster(), 2, { highestFloor: 6 });
    expect(step(later, bindAct('host', ['a'])).roster.map((h) => h.id)).not.toContain('a');
  });

  it('refuses during a climb before any other reason, and binds nobody while it lasts', () => {
    const s0 = house([wall('lead'), ...roster()], 3);
    const climbing = step(s0, { type: 'enterClimb', setup: setupOf(1, ['lead'], 'lead') });
    expect(climbing.climb).not.toBeNull();
    // Even a binding that would be refused for another reason gives the climb as the reason.
    for (const [hostId, donorIds] of [['host', ['a']], ['ghost', ['a']], ['worn', ['a']], ['host', []]] as [string, string[]][]) {
      expect(bindRefusal(climbing, hostId, donorIds)).toBe('Nobody is bound while a climb is under way.');
      expect(bindPreview(climbing, hostId, donorIds)).toBeNull();
      expect(step(climbing, bindAct(hostId, donorIds))).toBe(climbing);
    }
    // After the fight it opens again.
    const after = play(climbing, [{ type: 'climbSkip' }, { type: 'climbConclude' }]);
    expect(after.climb).toBeNull();
    expect(bindRefusal(after, 'host', ['a'])).toBeNull();
  });

  it('refuses a named host at 5 Stress, and lets a host at 4 take the fifth', () => {
    const s0 = house([makeHero('host', 'front', 1, { fracture: 4 }), makeHero('a', 'back'), makeHero('b', 'back')]);
    const s1 = step(s0, bindAct('host', ['a']));
    expect(hero(s1, 'host').fracture).toBe(5);
    expect(bindRefusal(s1, 'host', ['b'])).toBe('Host can take no more.');
    expect(step(s1, bindAct('host', ['b']))).toBe(s1);
  });
});

// ----- the preview against what then happens ----------------------------------

describe('the preview tells the truth', () => {
  /** Random but seeded shapes of binding: hosts named and spare, of every star, near a cap or not, at every Stress under 5. */
  function shape(seed: number): { state: GameState; hostId: string; donorIds: string[] } {
    let r = seedRng(seed * 7919 + 13);
    const roll = (lo: number, hi: number) => {
      let v: number;
      [v, r] = nextInt(r, lo, hi);
      return v;
    };
    const roles: Role[] = ['front', 'back', 'medic', 'scout', 'caster'];
    // The host: a plain named hero, a cast hero born with a passive, or a spare hand.
    const kind = roll(0, 4);
    let host: HeroState;
    if (kind === 0) host = makeHero('kit', 'back', 2);
    else if (kind === 1) host = makeHero('ambrose', 'front', 2);
    else if (kind === 2) host = spare(900);
    else {
      const star = roll(1, 5);
      host = makeHero('host', roles[roll(0, 4)], star);
    }
    const cap = LEVEL_CAP[host.star];
    // Half the hosts sit one or two levels under their cap.
    const level = roll(0, 1) === 0 ? cap - roll(0, 2) : roll(1, Math.min(10, cap));
    const xp = roll(0, xpToNext(level, host.birthStar) - 1);
    const room = 3 - nativePassives(host).length;
    const already = taken('old_a', 'old_b', 'old_c').slice(0, roll(0, room));
    host = { ...host, level, xp, fracture: host.named ? roll(0, 4) : 0, inherited: already };

    // The donors: one to three, from plain named heroes of every star, Joss with his passive, a donor who carries one, and spare hands.
    const pool: HeroState[] = [
      joss({ level: roll(1, 12) }),
      makeHero('carrier', 'back', roll(1, 5), { level: roll(1, 15), inherited: [{ id: 'carried_x', from: 'Elsewhere' }] }),
      makeHero('plainone', 'front', roll(1, 5), { level: roll(1, 30) }),
      makeHero('plaintwo', 'caster', roll(1, 5), { level: roll(1, 30) }),
      spare(901, { level: roll(1, 10) }),
      spare(902, { level: roll(1, 10) }),
    ];
    const count = roll(1, 3);
    const donorIds: string[] = [];
    while (donorIds.length < count) {
      const pick = pool[roll(0, pool.length - 1)].id;
      if (!donorIds.includes(pick)) donorIds.push(pick);
    }
    return { state: house([host, ...pool], seed), hostId: host.id, donorIds };
  }

  it('over 400 shapes, shows the gain, the level and the Stress exactly as bind then does them, and passes on only what it listed', () => {
    let levelled = 0;
    let capped = 0;
    let passed = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const { state, hostId, donorIds } = shape(seed);
      const before = hero(state, hostId);
      const donors = donorsOf(state, donorIds);
      const preview = bindPreview(state, hostId, donorIds);
      expect(preview, `seed ${seed}`).not.toBeNull();
      const p = preview!;
      expect(p.xp, `seed ${seed}`).toBe(specXp(before, donors));
      expect(p.levelBefore).toBe(before.level);
      expect(p.fractureBefore).toBe(before.fracture);
      expect(p.fractureAfter).toBe(before.named ? before.fracture + 1 : before.fracture);
      expect(p.mayPassOn.map((m) => m.donorId)).toEqual(donorIds);

      const after = step(state, bindAct(hostId, donorIds));
      const got = hero(after, hostId);
      expect(got.level, `seed ${seed}`).toBe(p.levelAfter);
      expect(got.fracture, `seed ${seed}`).toBe(p.fractureAfter);
      expect(got.level).toBeLessThanOrEqual(LEVEL_CAP[before.star]);
      // Every point of experience is accounted for: what was held, plus the gain, less what the levels cost.
      let spent = 0;
      for (let l = before.level; l < got.level; l++) spent += xpToNext(l, before.birthStar);
      expect(got.xp, `seed ${seed}`).toBe(before.xp + p.xp - spent);
      if (got.level > before.level) levelled += 1;
      if (got.level === LEVEL_CAP[before.star] && before.xp + p.xp - spent >= xpToNext(got.level, before.birthStar)) capped += 1;

      // Passives: never more than three, the native ones never lost, new ones only from the preview's list, under the donor's name.
      expect(passivesOf(got).length, `seed ${seed}`).toBeLessThanOrEqual(3);
      for (const n of nativePassives(before)) expect(passivesOf(got)).toContain(n);
      const fresh = got.inherited.filter((g) => !before.inherited.some((b) => b.id === g.id));
      for (const f of fresh) {
        const donor = donors.find((d) => d.name === f.from);
        expect(donor, `seed ${seed}: ${f.from}`).toBeDefined();
        expect(p.mayPassOn.find((m) => m.donorId === donor!.id)!.passives).toContain(f.id);
        passed += 1;
      }
      // What is kept of the old list is its newest end, in order: only the oldest are pushed out.
      const kept = got.inherited.filter((g) => before.inherited.some((b) => b.id === g.id));
      expect(kept, `seed ${seed}`).toEqual(before.inherited.slice(before.inherited.length - kept.length));

      // The donors are gone and on the wall.
      for (const d of donors) {
        expect(after.roster.some((h) => h.id === d.id)).toBe(false);
        expect(after.ossuary.find((o) => o.id === d.id)?.cause).toBe('synthesis');
      }
    }
    // The shapes really did reach the cases they were made for.
    expect(levelled).toBeGreaterThan(50);
    expect(capped).toBeGreaterThan(5);
    expect(passed).toBeGreaterThan(10);
  });

  it('shows a host at each Stress from 0 to 4 going up by one, and refuses at 5', () => {
    for (let f = 0; f <= 5; f++) {
      const s = house([makeHero('host', 'front', 2, { fracture: f }), makeHero('a', 'back', 1, { level: 3 })], 10 + f);
      const preview = bindPreview(s, 'host', ['a']);
      if (f === 5) {
        expect(preview).toBeNull();
        expect(step(s, bindAct('host', ['a']))).toBe(s);
        continue;
      }
      expect(preview).toMatchObject({ fractureBefore: f, fractureAfter: f + 1, xp: 120 });
      expect(hero(step(s, bindAct('host', ['a'])), 'host').fracture).toBe(f + 1);
    }
  });

  it('stops the level at the cap in the preview and in the binding, and keeps the rest as experience', () => {
    // A one star host at level 19, cap 20, takes a three star level 30 donor: 3600, far past one level.
    const s = house([makeHero('host', 'front', 1, { level: 19, xp: 0 }), makeHero('big', 'back', 3, { level: 30 })], 4);
    const preview = bindPreview(s, 'host', ['big'])!;
    expect(preview.xp).toBe(3600);
    expect(preview.levelAfter).toBe(20);
    const got = hero(step(s, bindAct('host', ['big'])), 'host');
    expect(got.level).toBe(20);
    expect(got.xp).toBe(3600 - xpToNext(19, 1));
  });
});

// ----- experience split among donors ---------------------------------------------

describe('the experience is shared out among the donors, not added up', () => {
  it('is 40 times star times level for one donor, through step', () => {
    const s = house([makeHero('host', 'front', 2, { level: 1 }), makeHero('d', 'back', 3, { level: 2 })]);
    // 40 x 3 x 2 = 240.
    expect(bindPreview(s, 'host', ['d'])!.xp).toBe(240);
    const got = hero(step(s, bindAct('host', ['d'])), 'host');
    // 240 is more than the 125 a two star needs for level 2, and short of the 250 more for level 3.
    expect(got.level).toBe(2);
    expect(got.xp).toBe(240 - xpToNext(1, 2));
  });

  it('halves a donor two or more stars under the host, by the stars they hold now, and nobody else', () => {
    const host = makeHero('host', 'front', 4);
    const cases: [number, number][] = [
      [5, 200],
      [4, 160],
      [3, 120],
      // Two under: half.
      [2, 40],
      [1, 20],
    ];
    for (const [star, xp] of cases) {
      const s = house([host, makeHero('d', 'back', star, { level: 1 })]);
      expect(bindPreview(s, 'host', ['d'])!.xp, `donor star ${star}`).toBe(xp);
    }
    // A donor born at 1 star but now at 3 counts as a 3 star: no halving under a 4 star host.
    const raised = makeHero('d', 'back', 1, { star: 3, level: 1 });
    expect(bindPreview(house([host, raised]), 'host', ['d'])!.xp).toBe(120);
  });

  it('divides the total by the number of donors, so two equal donors give what one gives', () => {
    const roster = [makeHero('host', 'front', 1), makeHero('a', 'back', 2, { level: 5 }), makeHero('b', 'back', 2, { level: 5 }), makeHero('c', 'back', 2, { level: 5 })];
    const s = house(roster);
    const one = bindPreview(s, 'host', ['a'])!.xp;
    expect(one).toBe(400);
    // Kill line: if bindXp did not divide by donors.length, two would give 800 and three 1200.
    expect(bindPreview(s, 'host', ['a', 'b'])!.xp).toBe(400);
    expect(bindPreview(s, 'host', ['a', 'b', 'c'])!.xp).toBe(400);
    const hostAfter = hero(step(s, bindAct('host', ['a', 'b', 'c'])), 'host');
    const solo = hero(step(s, bindAct('host', ['a'])), 'host');
    expect([hostAfter.level, hostAfter.xp]).toEqual([solo.level, solo.xp]);
  });

  it('halves before it divides, and spare hands count as donors in the split', () => {
    const s = house([makeHero('host', 'front', 3), makeHero('a', 'back', 3, { level: 4 }), spare(1, { level: 2 }), spare(2, { level: 1 })]);
    // a: 40 x 3 x 4 = 480. Spare 1: 40 x 1 x 2 = 80, halved to 40. Spare 2: 40, halved to 20. Total 540, over three: 180.
    expect(bindPreview(s, 'host', ['a', 'spare-0001', 'spare-0002'])!.xp).toBe(180);
    // a with one spare: (480 + 40) / 2 = 260.
    expect(bindPreview(s, 'host', ['a', 'spare-0001'])!.xp).toBe(260);
  });
});

// ----- witnesses ---------------------------------------------------------------------

describe('those who watch a binding', () => {
  it('lose 10 for each named donor, nothing for spare hands, and the host and spare witnesses lose nothing', () => {
    const s0 = house([makeHero('host', 'front'), makeHero('w', 'back'), makeHero('a', 'back'), makeHero('b', 'back'), spare(1), spare(2)]);
    const one = step(s0, bindAct('host', ['a']));
    expect(hero(one, 'w').morale).toBe(60);
    const two = step(s0, bindAct('host', ['a', 'b']));
    expect(hero(two, 'w').morale).toBe(50);
    // A named donor with two spare hands still costs 10, not 30.
    const mixed = step(s0, bindAct('host', ['a', 'spare-0001', 'spare-0002']));
    expect(hero(mixed, 'w').morale).toBe(60);
    // Only spare hands: nobody minds.
    const plain = step(s0, bindAct('host', ['spare-0001']));
    expect(hero(plain, 'w').morale).toBe(70);
    expect(hero(plain, 'spare-0002').morale).toBe(50);
    expect(hero(two, 'spare-0001').morale).toBe(50);
    // The code reads the host as not a witness: the host's mood does not move. See the question in the report.
    expect(hero(two, 'host').morale).toBe(70);
  });

  it('cost a witness 10 more for a donor they are tied to by a pair bond, whichever way round the key is', () => {
    for (const [w, d] of [['aaa', 'zzz'], ['zzz', 'aaa']]) {
      const s0 = house([makeHero('host', 'front'), makeHero(w, 'back'), makeHero(d, 'back'), makeHero('other', 'back')], 1, { pairBonds: { [pairKey(w, d)]: 1 } });
      const s1 = step(s0, bindAct('host', [d, 'other']));
      // Two named donors: 20. Tied to one of them: 10 more.
      expect(hero(s1, w).morale, `${w} watching ${d}`).toBe(40);
    }
    // A bond of 0 is no tie.
    const loose = house([makeHero('host', 'front'), makeHero('w', 'back'), makeHero('d', 'back')], 1, { pairBonds: { [pairKey('w', 'd')]: 0 } });
    expect(hero(step(loose, bindAct('host', ['d'])), 'w').morale).toBe(60);
  });

  it('read every old tie one way only: the one who holds the tie pays more and grieves, the other does not', () => {
    // Kill line: if isTiedTo in bonds.ts checked hasOldTie(to, from) as well, the reverse witness would lose 20 here and grieve.
    for (const [from, to] of OLD_TIES) {
      // The one who holds the tie watches the other bound.
      const s0 = house([makeHero('host', 'front'), makeHero(from, 'back'), makeHero(to, 'back')]);
      const s1 = step(s0, bindAct('host', [to]));
      expect(hero(s1, from).morale, `${from} watching ${to}`).toBe(50);
      expect(hero(s1, from).refusing, `${from} watching ${to}`).toEqual([{ why: 'grief', over: hero(s0, to).name }]);
      // The other way round.
      const s2 = step(s0, bindAct('host', [from]));
      const back = hasOldTie(to, from);
      expect(hero(s2, to).morale, `${to} watching ${from}`).toBe(back ? 50 : 60);
      expect(hero(s2, to).refusing, `${to} watching ${from}`).toEqual(back ? [{ why: 'grief', over: hero(s0, from).name }] : []);
    }
  });

  it('give grief to every living named hero tied to a named donor, the host included, and none for a spare donor', () => {
    const roster = [makeHero('vida', 'scout'), makeHero('kit', 'back', 2), makeHero('w', 'back'), spare(1), makeHero('host', 'front')];
    const bonds = { [pairKey('w', 'spare-0001')]: 2, [pairKey('host', 'kit')]: 1 };
    const s0 = house(roster, 1, { pairBonds: bonds });
    const s1 = step(s0, bindAct('host', ['kit']));
    expect(hero(s1, 'vida').refusing).toEqual([{ why: 'grief', over: 'Kit' }]);
    expect(hero(s1, 'host').refusing).toEqual([{ why: 'grief', over: 'Kit' }]);
    expect(hero(s1, 'w').refusing).toEqual([]);
    expect(hero(s1, 'spare-0001').refusing).toEqual([]);
    // A spare donor, even one somebody climbed beside, brings no grief.
    const s2 = step(s0, bindAct('host', ['spare-0001']));
    expect(hero(s2, 'w').refusing).toEqual([]);
    expect(hero(s2, 'w').morale).toBe(70);
    // A griever cannot be sent up, and the reason names the dead.
    expect(climbRefusal(s1, setupOf(1, ['vida'], 'vida'))).toBe('Vida will not go up. Kit is dead.');
  });

  it('add a second name to a grief already waiting, without adding a second refusal', () => {
    const roster = [makeHero('host', 'front'), makeHero('w', 'back', 1, { refusing: [{ why: 'grief', over: 'Someone' }] }), makeHero('a', 'back'), makeHero('b', 'back')];
    const s0 = house(roster, 1, { pairBonds: { [pairKey('w', 'a')]: 1, [pairKey('w', 'b')]: 1 } });
    const s1 = step(s0, bindAct('host', ['a']));
    expect(hero(s1, 'w').refusing).toEqual([{ why: 'grief', over: 'Someone and A' }]);
    // Two tied donors at once into a hero with no grief: one refusal, both names.
    const fresh = house([makeHero('host', 'front'), makeHero('w', 'back'), makeHero('a', 'back'), makeHero('b', 'back')], 1, { pairBonds: { [pairKey('w', 'a')]: 1, [pairKey('w', 'b')]: 1 } });
    const s2 = step(fresh, bindAct('host', ['a', 'b']));
    expect(hero(s2, 'w').refusing).toEqual([{ why: 'grief', over: 'A and B' }]);
    // 10 each for two named donors and 10 more for each tie.
    expect(hero(s2, 'w').morale).toBe(30);
  });

  it('send a witness who falls under the line to sit out a climb, and stops mood at 0', () => {
    const roster = [makeHero('host', 'front'), makeHero('low', 'back', 1, { morale: LOW_MOOD + 9 }), makeHero('edge', 'back', 1, { morale: LOW_MOOD + 10 }), makeHero('floor', 'back', 1, { morale: 5 }), makeHero('a', 'back')];
    const s1 = step(house(roster), bindAct('host', ['a']));
    expect(hero(s1, 'low').morale).toBe(LOW_MOOD - 1);
    expect(hero(s1, 'low').refusing).toEqual([{ why: 'low' }]);
    // Exactly on the line is not under it.
    expect(hero(s1, 'edge').morale).toBe(LOW_MOOD);
    expect(hero(s1, 'edge').refusing).toEqual([]);
    expect(hero(s1, 'floor').morale).toBe(0);
  });
});

// ----- passives passed on ------------------------------------------------------------

describe('passives passed on', () => {
  it('pass about one time in four for each donor who holds one, independently', () => {
    expect(PASS_ON_CHANCE).toBe(0.25);
    // Three donors, each holding one different passive: each should come through about a quarter of the time.
    const counts: Record<string, number> = { joss_sure_knot: 0, p_two: 0, p_three: 0 };
    const runs = 800;
    for (let seed = 1; seed <= runs; seed++) {
      const roster = [
        makeHero('host', 'front'),
        joss(),
        makeHero('two', 'back', 1, { inherited: taken('p_two') }),
        makeHero('three', 'back', 1, { inherited: taken('p_three') }),
      ];
      const got = hero(step(house(roster, seed), bindAct('host', ['joss', 'two', 'three'])), 'host');
      for (const p of got.inherited) counts[p.id] += 1;
    }
    for (const [id, n] of Object.entries(counts)) {
      expect(n / runs, id).toBeGreaterThan(0.2);
      expect(n / runs, id).toBeLessThan(0.3);
    }
  });

  it('give each donor the chance the preview promises, even when the host already holds one of that donor\'s passives', () => {
    // The donor holds two: one the host already has, and one the host lacks. The preview lists only the one the host lacks,
    // and says each donor has one chance in four. So the one listed should come through about a quarter of the time.
    let got = 0;
    const runs = 800;
    for (let seed = 1; seed <= runs; seed++) {
      const s = house([makeHero('host', 'front', 1, { inherited: taken('both_have') }), makeHero('donor', 'back', 1, { inherited: taken('both_have', 'only_donor') })], seed);
      if (seed === 1) expect(bindPreview(s, 'host', ['donor'])!.mayPassOn).toEqual([{ donorId: 'donor', passives: ['only_donor'] }]);
      const after = hero(step(s, bindAct('host', ['donor'])), 'host');
      if (after.inherited.some((p) => p.id === 'only_donor')) got += 1;
    }
    expect(got / runs).toBeGreaterThan(0.2);
    expect(got / runs).toBeLessThan(0.3);
  });

  it('never let the host hold more than three, pushing out the oldest taken on and never one born with', () => {
    // Ambrose was born with Dry Feet, so he has room for two taken on.
    let pushed = false;
    for (let seed = 1; seed <= 400 && !pushed; seed++) {
      const s = house([makeHero('ambrose', 'front', 2, { inherited: taken('first', 'second') }), joss()], seed);
      const got = hero(step(s, bindAct('ambrose', ['joss'])), 'ambrose');
      expect(passivesOf(got).length).toBeLessThanOrEqual(3);
      expect(passivesOf(got)[0]).toBe('ambrose_dry_feet');
      if (got.inherited.some((p) => p.id === 'joss_sure_knot')) {
        pushed = true;
        expect(got.inherited).toEqual([{ id: 'second', from: 'Someone' }, { id: 'joss_sure_knot', from: 'Joss' }]);
      }
    }
    expect(pushed).toBe(true);
  });

  it('when three donors all pass one on to a host with room for three, keep all three in the order given', () => {
    let all = false;
    for (let seed = 1; seed <= 6000 && !all; seed++) {
      const roster = [makeHero('host', 'front'), makeHero('a', 'back', 1, { inherited: taken('pa') }), makeHero('b', 'back', 1, { inherited: taken('pb') }), makeHero('c', 'back', 1, { inherited: taken('pc') })];
      const got = hero(step(house(roster, seed), bindAct('host', ['a', 'b', 'c'])), 'host');
      if (got.inherited.length === 3) {
        all = true;
        expect(got.inherited).toEqual([{ id: 'pa', from: 'A' }, { id: 'pb', from: 'B' }, { id: 'pc', from: 'C' }]);
      }
    }
    expect(all).toBe(true);
  });

  it('when three come in at once to a host that is already full, the last ones in are what remain', () => {
    let all = false;
    for (let seed = 1; seed <= 6000 && !all; seed++) {
      const roster = [makeHero('host', 'front', 1, { inherited: taken('o1', 'o2', 'o3') }), makeHero('a', 'back', 1, { inherited: taken('pa') }), makeHero('b', 'back', 1, { inherited: taken('pb') }), makeHero('c', 'back', 1, { inherited: taken('pc') })];
      const got = hero(step(house(roster, seed), bindAct('host', ['a', 'b', 'c'])), 'host');
      if (got.inherited.every((p) => p.id.startsWith('p'))) {
        all = true;
        expect(got.inherited.map((p) => p.id)).toEqual(['pa', 'pb', 'pc']);
      }
    }
    expect(all).toBe(true);
  });

  it('store the donor\'s own name, and take nothing from a spare hand', () => {
    let named = false;
    for (let seed = 1; seed <= 300; seed++) {
      const s = house([makeHero('host', 'front'), joss({ name: 'Joss Callender' }), spare(1), spare(2)], seed);
      const got = hero(step(s, bindAct('host', ['spare-0001', 'joss', 'spare-0002'])), 'host');
      expect(got.inherited.every((p) => p.from === 'Joss Callender')).toBe(true);
      if (got.inherited.length) named = true;
      const plain = hero(step(s, bindAct('host', ['spare-0001', 'spare-0002'])), 'host');
      expect(plain.inherited).toEqual([]);
    }
    expect(named).toBe(true);
  });

  it('roll the dice only for a donor who holds a passive, so bindings of plain donors leave the dice as they were', () => {
    // A level 1 one star host needs 100 to level. One star level 1 donors give 40, so no level and no growth roll.
    const s0 = house([makeHero('host', 'front'), makeHero('a', 'back'), makeHero('b', 'back'), spare(1), joss()], 77);
    const s1 = step(s0, bindAct('host', ['a']));
    expect(hero(s1, 'host').level).toBe(1);
    // Kill line: if bind() rolled nextFloat before the pool.length === 0 check, the dice would move here.
    expect(s1.rng).toEqual(s0.rng);
    const s2 = step(s1, bindAct('host', ['b', 'spare-0001']));
    expect(hero(s2, 'host').level).toBe(1);
    expect(s2.rng).toEqual(s0.rng);
    // A donor with a passive moves the dice: after any rolls for levels, one roll for the chance, and one more for the pick when it passes.
    const s3 = step(s2, bindAct('host', ['joss']));
    const [, afterLevels] = gainXp(hero(s2, 'host'), bindPreview(s2, 'host', ['joss'])!.xp, s2.rng);
    const moved = hero(s3, 'host').inherited.length ? 2 : 1;
    expect(s3.rng).toEqual(rolled(afterLevels, moved));
  });

  it('roll for levels exactly as gaining that much experience would, and nothing more for plain donors', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = house([makeHero('host', 'front'), makeHero('a', 'back', 3, { level: 4 }), makeHero('b', 'back', 2, { level: 6 })], seed);
      const preview = bindPreview(s, 'host', ['a', 'b'])!;
      const [grown, rng] = gainXp(hero(s, 'host'), preview.xp, s.rng);
      const after = step(s, bindAct('host', ['a', 'b']));
      expect(after.rng).toEqual(rng);
      expect(hero(after, 'host').stats).toEqual(grown.stats);
    }
  });

  it('never hands on a passive that does nothing in a fight, never promises one, and rolls no dice for it', () => {
    // Kit was born with Spring Hand and Ambrose with Dry Feet. Neither does anything in a fight yet.
    // Kill line: if couldPassOn in bonds.ts dropped its effectOf check, the preview would list them and some seed would pass one on.
    for (const id of ['kit', 'ambrose']) {
      expect(nativePassives(makeHero(id, 'back', 2)).length, id).toBe(1);
      for (let seed = 1; seed <= 200; seed++) {
        const s = house([makeHero('host', 'front'), makeHero(id, 'back', 2), makeHero('carrier', 'back', 1, { inherited: taken('not_a_real_skill') })], seed);
        if (seed === 1) expect(bindPreview(s, 'host', [id, 'carrier'])!.mayPassOn).toEqual([{ donorId: id, passives: [] }, { donorId: 'carrier', passives: [] }]);
        const after = step(s, bindAct('host', [id, 'carrier']));
        expect(hero(after, 'host').inherited, `${id} seed ${seed}`).toEqual([]);
        // Only the rolls for levels moved the dice.
        const [, afterLevels] = gainXp(hero(s, 'host'), bindPreview(s, 'host', [id, 'carrier'])!.xp, s.rng);
        expect(after.rng).toEqual(afterLevels);
      }
    }
  });

  it('can hand on a passive the donor had carried from someone else, and the preview lists it', () => {
    const s = house([makeHero('kit', 'back', 2), makeHero('donor', 'back', 1, { inherited: [{ id: 'joss_sure_knot', from: 'Joss' }] })]);
    expect(bindPreview(s, 'kit', ['donor'])!.mayPassOn).toEqual([{ donorId: 'donor', passives: ['joss_sure_knot'] }]);
  });
});

// ----- the dead --------------------------------------------------------------------

describe('the bound are dead', () => {
  it('are on the wall with cause synthesis, in order, with the host named as the one they went into', () => {
    const s0 = house([makeHero('host', 'front'), makeHero('a', 'back', 2), spare(1)], 1, {
      ossuary: [{ id: 'old', name: 'Old', named: true, star: 1, birthStar: 1, cause: 'floor', floor: 1, party: ['Old'], order: 1 }],
    });
    const s1 = step(s0, bindAct('host', ['a', 'spare-0001']));
    expect(s1.ossuary.slice(1)).toEqual([
      { id: 'a', name: 'A', named: true, star: 2, birthStar: 2, cause: 'synthesis', floor: null, party: ['Host'], order: 2 },
      { id: 'spare-0001', name: 'Spare 1', named: false, star: 1, birthStar: 1, cause: 'synthesis', floor: null, party: ['Host'], order: 3 },
    ]);
    expect(s1.roster.map((h) => h.id)).toEqual(['host']);
  });

  it('can never be fielded, bound again, given a job or moved to the climbers', () => {
    const s0 = house([makeHero('host', 'front'), makeHero('a', 'back'), makeHero('lead', 'front')], 1, { highestFloor: 4 });
    const s1 = step(s0, bindAct('host', ['a']));
    expect(climbRefusal(s1, setupOf(1, ['lead', 'a'], 'lead'))).toBe('a is not a living member of the roster.');
    expect(step(s1, { type: 'enterClimb', setup: setupOf(1, ['lead', 'a'], 'lead') })).toBe(s1);
    expect(step(s1, { type: 'enterClimb', setup: setupOf(1, ['a'], 'a') })).toBe(s1);
    expect(step(s1, bindAct('a', ['lead']))).toBe(s1);
    expect(step(s1, bindAct('lead', ['a']))).toBe(s1);
    for (const job of ['rest', 'training', 'cook', 'none'] as const) {
      expect(jobRefusal(s1, 'a', job)).toBe('Nobody by that name lives here.');
      expect(step(s1, { type: 'setJob', id: 'a', job })).toBe(s1);
    }
    expect(step(s1, { type: 'setClimber', id: 'a', climber: false })).toBe(s1);
  });

  it('never come back through the Call, after the binding the warden offers in the first session', () => {
    let checked = false;
    for (let seed = 1; seed <= 30 && !checked; seed++) {
      let s = play(newGame(seed), [{ type: 'begin' }, { type: 'pickTutorial', id: 'hesper' }, { type: 'pull', banner: 'standard', count: 10 }, { type: 'answerOffer', accept: true }]);
      const bound = s.ossuary.filter((d) => d.cause === 'synthesis' && d.named);
      if (bound.length === 0) continue;
      checked = true;
      const deadId = bound[0].id;
      // Plenty of beds and money, then call until nobody named is left to call.
      s = { ...s, dormLevel: 15, buildings: { ...s.buildings, dormitory: 15 }, grit: 1_000_000, keystones: 1_000_000 };
      for (let i = 0; i < 20 && poolLeft(s).length > 0; i++) {
        s = step(s, { type: 'pull', banner: i % 2 ? 'premium' : 'standard', count: 10 });
        expect(s.lastSummon.some((r) => r.heroId === deadId)).toBe(false);
      }
      expect(poolLeft(s)).toEqual([]);
      expect(s.roster.some((h) => h.id === deadId)).toBe(false);
      expect(isDead(s, deadId)).toBe(true);
      // Nobody is on the roster twice.
      expect(new Set(s.roster.map((h) => h.id)).size).toBe(s.roster.length);
    }
    expect(checked).toBe(true);
  });
});

// ----- saves from before this pack ---------------------------------------------------

/** A save exactly as the game wrote it before the island pack. */
function oldSave(state: GameState): Record<string, unknown> & { roster: Record<string, unknown>[]; climb: { heroes: Record<string, unknown>[]; scratch: Record<string, number> } | null } {
  const old = JSON.parse(saveGame(state));
  for (const key of ['day', 'lastSeenDate', 'meal', 'reports']) delete old[key];
  for (const h of old.roster) for (const key of ['inherited', 'skillProgress', 'hurt', 'climbed', 'refusing', 'push']) delete h[key];
  if (old.climb) {
    for (const h of old.climb.heroes) delete h.skills;
    for (const key of ['guardLeft', 'guardCut', 'watchBy', 'watchFor', 'watchLeft', 'braceLeft', 'ate']) delete old.climb.scratch[key];
  }
  return old;
}

describe('a save from before this pack', () => {
  /** The roster as older saves showed it: a low star's first skill at rank 1, and only two of a high star's. */
  const oldRoster = () => [
    makeHero('hesper', 'medic', 1, { skillRanks: { hesper_warm_broth: 1 } }),
    makeHero('joss', 'scout', 2, { skillRanks: { joss_lifeline: 1 } }),
    makeHero('kit', 'back', 2, { skillRanks: { kit_dark_shot: 1 }, climber: false }),
    makeHero('noemi', 'medic', 3, { skillRanks: { noemi_strap_and_stick: 1, noemi_lift_the_weight: 1 } }),
    makeHero('everard', 'caster', 4, { skillRanks: { everard_true_eye: 1, everard_measured_press: 1 } }),
    makeHero('wenna', 'caster', 5, { skillRanks: { wenna_salt_poultice: 1, wenna_taste_the_drip: 1 } }),
    spare(1, { skillRanks: {} }),
  ];

  it('loads with every new field at its start, hides the free skills of low stars and shows high stars all of theirs', () => {
    const old = oldSave(hall(oldRoster(), 6, { highestFloor: 2, lastDailyPull: '2026-12-01' }));
    expect(old.day).toBeUndefined();
    expect(old.roster[0].refusing).toBeUndefined();
    const loaded = loadGame(JSON.stringify(old))!;
    expect(loaded).not.toBeNull();
    expect(loaded).toMatchObject({ day: 1, lastSeenDate: null, meal: false, reports: [], climb: null, lastDailyPull: '2026-12-01', highestFloor: 2 });
    for (const h of loaded.roster) expect(h, h.id).toMatchObject({ inherited: [], skillProgress: {}, hurt: false, climbed: false, refusing: [], push: false });
    // Low stars: hidden again, so the track or a fight shows them.
    expect(hero(loaded, 'hesper').skillRanks).toEqual({});
    expect(hero(loaded, 'joss').skillRanks).toEqual({});
    expect(hero(loaded, 'kit').skillRanks).toEqual({});
    // High stars: every native skill, at rank 1.
    for (const id of ['noemi', 'everard', 'wenna']) {
      const all = Object.fromEntries(castById(id)!.skills.map((s) => [s.id, 1]));
      expect(hero(loaded, id).skillRanks, id).toEqual(all);
    }
    // Everything else about a hero is kept.
    expect(hero(loaded, 'kit')).toMatchObject({ climber: false, morale: 70, star: 2, birthStar: 2 });
    expect(hero(loaded, 'spare-0001')).toMatchObject({ named: false, skillRanks: {} });
  });

  it('is changed only once: a second load of the loaded game changes nothing, and a skill shown since stays shown', () => {
    const first = loadGame(JSON.stringify(oldSave(hall(oldRoster(), 6, { highestFloor: 2 }))))!;
    // Kill line: if loadGame tested something other than a missing day (for example ran fromBeforeSkills on every load), joss would lose his skill below.
    expect(loadGame(saveGame(first))).toEqual(first);
    const shown: GameState = { ...first, roster: first.roster.map((h) => (h.id === 'joss' ? { ...h, skillRanks: { joss_lifeline: 1 } } : h)) };
    expect(hero(loadGame(saveGame(shown))!, 'joss').skillRanks).toEqual({ joss_lifeline: 1 });
    // A day already turned also survives a reload.
    const later = { ...shown, day: 5 };
    expect(loadGame(saveGame(later))!.day).toBe(5);
  });

  it('then plays on: the first visit only notes the date, and a later one turns the first day', () => {
    const loaded = loadGame(JSON.stringify(oldSave(hall([makeHero('ana', 'front', 1, { job: 'rest' })], 6))))!;
    const s1 = step(loaded, { type: 'returnTo', today: '2026-12-05' });
    expect([s1.day, s1.lastSeenDate, s1.reports.length]).toEqual([1, '2026-12-05', 0]);
    const s2 = step(s1, { type: 'returnTo', today: '2026-12-06' });
    expect(s2.day).toBe(2);
    expect(hero(s2, 'ana').morale).toBe(78);
  });

  it('made in the middle of a climb loads, keeps the climb with no skill snapshot, and plays it to the end as a climb with no skills', () => {
    let ended = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const roster = [giant('ana'), makeHero('tobin', 'front', 1, { skillRanks: { tobin_set_wedge: 1 }, stats: { strength: 40, intelligence: 10, stamina: 120, agility: 20 } }), giant('cy', 'back')];
      const going = play(hall(roster, seed), [{ type: 'enterClimb', setup: setupOf(1, ['ana', 'tobin', 'cy'], 'ana') }, { type: 'climbRound' }]);
      expect(going.climb!.done).toBe(false);
      const loaded = loadGame(JSON.stringify(oldSave(going)));
      expect(loaded, `seed ${seed}`).not.toBeNull();
      expect(loaded!.climb!.heroes.every((h) => h.skills === undefined)).toBe(true);
      // The party is out. Kill line: without this, a day that turns on their first clear would rest them or train them as if they had stayed home.
      expect(loaded!.roster.filter((h) => h.climbed).map((h) => h.id).sort()).toEqual(['ana', 'cy', 'tobin']);

      // The same fight with an empty snapshot is what an old climb should play like.
      const empty: GameState = { ...going, climb: { ...going.climb!, heroes: going.climb!.heroes.map((h) => ({ ...h, skills: [] })) } };
      const toTheEnd: Action[] = [{ type: 'climbRound' }, { type: 'climbSkip' }];
      const oldEnd = play(loaded!, toTheEnd);
      const emptyEnd = play(empty, toTheEnd);
      expect(oldEnd.climb!.done).toBe(true);
      expect(oldEnd.climb!.log).toEqual(emptyEnd.climb!.log);

      const told = step(oldEnd, { type: 'climbConclude' });
      expect(told.climb).toBeNull();
      expect(told.lastResult).not.toBeNull();
      expect(told.lastResult!.outcome).toEqual(step(emptyEnd, { type: 'climbConclude' }).lastResult!.outcome);
      expect(told.lastResult!.outcome.shown).toEqual([]);
      expect(told.lastResult!.ate).toBe(false);
      // A first clear turns the day even for a save from before days existed.
      if (told.lastResult!.outcome.firstClear) expect(told.day).toBe(2);
      // Every hero left on the roster has the new fields.
      for (const h of told.roster) expect(Array.isArray(h.refusing) && Array.isArray(h.inherited)).toBe(true);
      ended += 1;
    }
    expect(ended).toBe(12);
  });

  it('still answers rubbish with null', () => {
    const rubbish = [
      '', ' ', 'not json', '{', 'null', 'true', '42', '"text"', '[]', '{}',
      '{"version":2,"roster":[],"rng":{"s":1}}',
      '{"version":1,"roster":{},"rng":{"s":1}}',
      '{"version":1,"roster":[]}',
      '{"version":1,"rng":{"s":1}}',
      '{"version":"1","roster":[],"rng":{"s":1}}',
      '{"version":1,"roster":[null],"rng":{"s":1}}',
    ];
    for (const text of rubbish) expect(loadGame(text), JSON.stringify(text)).toBeNull();
  });
});

// ----- dates ----------------------------------------------------------------------

const badDates = [
  '', ' ', 'today', 'tomorrow', '2026-12-5', '2026-1-05', '26-12-05', '12026-12-05', '2026/12/05', '2026.12.05', '20261205',
  '2026-12-05T00:00', '2026-12-05T00:00:00Z', ' 2026-12-05', '2026-12-05 ', '2026-12-05\n', '+2026-12-05', '2026-12-05x', 'NaN-NaN-NaN',
  '٢٠٢٦-١٢-٠٥',
];

describe('the day only turns for a later date shaped like 2026-12-05', () => {
  it('takes no date of any other shape, not even as the first one', () => {
    const fresh = hall([makeHero('ana', 'front', 1, { job: 'rest' })], 1);
    for (const bad of badDates) expect(step(fresh, { type: 'returnTo', today: bad }), JSON.stringify(bad)).toBe(fresh);
    const seen = step(fresh, { type: 'returnTo', today: '2026-12-05' });
    for (const bad of badDates) expect(step(seen, { type: 'returnTo', today: bad }), JSON.stringify(bad)).toBe(seen);
  });

  it('turns a day only for a date later than the last one seen, and follows a clock that has gone back without turning one', () => {
    let s = hall([makeHero('ana', 'front', 1, { job: 'rest' })], 1);
    // Each visit and what should happen: 'note' sets the first date, 'turn' turns one day, 'same' changes nothing at all,
    // and 'back' follows the clock back with no day turned.
    const visits: [string, 'note' | 'turn' | 'same' | 'back'][] = [
      ['2026-12-05', 'note'],
      ['2026-12-05', 'same'],
      ['2026-12-04', 'back'],
      ['2026-12-04', 'same'],
      ['2026-12-06', 'turn'],
      ['2026-11-01', 'back'],
      // After following the clock back, the next later date turns a day again.
      ['2026-11-02', 'turn'],
      // A long time away is still one day.
      ['2027-06-30', 'turn'],
      ['2027-06-30', 'same'],
      // A wrong clock far ahead, then put right: time is not stopped until then.
      ['2099-01-01', 'turn'],
      ['2027-07-01', 'back'],
      ['2027-07-02', 'turn'],
    ];
    let day = 1;
    let reports = 0;
    for (const [today, what] of visits) {
      const next = step(s, { type: 'returnTo', today });
      if (what === 'same') {
        // Kill line: if returnTo let the same date through, it would turn a day and this would fail.
        expect(next, `${today} should change nothing`).toBe(s);
      } else if (what === 'note') {
        expect(next.day).toBe(day);
        expect(next.lastSeenDate).toBe(today);
        expect(next.reports.length).toBe(reports);
      } else if (what === 'back') {
        // Kill line: if returnTo ignored an earlier date, lastSeenDate would stay ahead and the next real date would turn nothing.
        expect(next.day, today).toBe(day);
        expect(next.lastSeenDate).toBe(today);
        expect(next.roster).toBe(s.roster);
        expect(next.reports).toBe(s.reports);
      } else {
        day += 1;
        reports += 1;
        expect(next.day, today).toBe(day);
        expect(next.lastSeenDate).toBe(today);
        expect(next.reports.length).toBe(Math.min(5, reports));
      }
      s = next;
    }
    expect(s.day).toBe(6);
  });

  it('takes no date that cannot be, and takes the leap day only in a leap year', () => {
    const s1 = step(hall([makeHero('ana', 'front', 1, { job: 'rest' })], 1), { type: 'returnTo', today: '2026-12-05' });
    // Kill line: if isDate checked only the shape, 2026-12-99 would be noted and no December date could turn a day after it.
    for (const bad of ['2026-12-99', '2026-13-01', '2026-00-10', '2026-12-00', '2026-02-30', '2027-02-29', '2026-04-31']) {
      expect(step(s1, { type: 'returnTo', today: bad }), bad).toBe(s1);
      expect(step(hall([wall('ana')], 5, { dormLevel: 4 }), { type: 'dailyPull', today: bad }).lastDailyPull, bad).toBeNull();
    }
    expect(step(s1, { type: 'returnTo', today: '2028-02-29' }).day).toBe(2);
  });

  it('waits for the card: a return turns no day while a result is unread, and turns it once the card is closed', () => {
    const done = play(hall([giant('ana'), giant('bo', 'back')], 3, { lastSeenDate: '2026-12-05' }), [
      { type: 'enterClimb', setup: setupOf(1, ['ana', 'bo'], 'ana') },
      { type: 'climbSkip' },
      { type: 'climbConclude' },
    ]);
    expect(done.lastResult).not.toBeNull();
    // Kill line: if returnTo did not wait for the card, the day would turn under it.
    expect(step(done, { type: 'returnTo', today: '2026-12-06' })).toBe(done);
    const closed = step(done, { type: 'clearResult' });
    expect(step(closed, { type: 'returnTo', today: '2026-12-06' }).day).toBe(done.day + 1);
  });

  it('is refused outside the Hall and while a climb is under way, and the date is not noted then', () => {
    const title = newGame(1);
    expect(step(title, { type: 'returnTo', today: '2026-12-05' })).toBe(title);
    const picking = step(title, { type: 'begin' });
    expect(step(picking, { type: 'returnTo', today: '2026-12-05' })).toBe(picking);
    // A climb under way with no date seen yet: the first date is not noted either.
    const climbing = step(hall([wall('ana')], 1), { type: 'enterClimb', setup: setupOf(1, ['ana'], 'ana') });
    expect(step(climbing, { type: 'returnTo', today: '2026-12-05' })).toBe(climbing);
  });
});

describe('the free daily summon only counts a later date shaped like 2026-12-05', () => {
  const roomy = (seed = 5) => hall([wall('ana')], seed, { dormLevel: 4 });

  it('takes no date of any other shape, even the first time', () => {
    const s = roomy();
    for (const bad of badDates) expect(step(s, { type: 'dailyPull', today: bad }), JSON.stringify(bad)).toBe(s);
  });

  it('follows the latest pull date, however the clock is wound', () => {
    let s = roomy();
    const visits: [string, boolean][] = [
      ['2026-12-05', true],
      ['2026-12-05', false],
      ['2026-12-01', false],
      ['2026-12-06', true],
      ['2026-12-05', false],
      ['2026-12-06', false],
      ['2027-01-01', true],
      ['2026-12-31', false],
      ['2027-01-02', true],
    ];
    let size = s.roster.length;
    for (const [today, pulls] of visits) {
      const next = step(s, { type: 'dailyPull', today });
      if (pulls) {
        size += 1;
        expect(next.roster.length, today).toBe(size);
        expect(next.lastDailyPull).toBe(today);
        // The free summon is free.
        expect(next.grit).toBe(s.grit);
      } else {
        // Kill line: if dailyPull compared with < instead of <=, the same date would pull twice.
        expect(next, `${today} should give nothing`).toBe(s);
      }
      s = next;
    }
  });

  it('is refused outside the Hall, and a pull refused for want of a bed does not use up the day', () => {
    const title = newGame(1);
    expect(step(title, { type: 'dailyPull', today: '2026-12-05' })).toBe(title);
    // Eight beds and eight people: no room.
    const full = hall(Array.from({ length: 8 }, (_, i) => wall('h' + i)), 1, { dormLevel: 1 });
    const refused = step(full, { type: 'dailyPull', today: '2026-12-05' });
    expect(refused).toBe(full);
    expect(refused.lastDailyPull).toBeNull();
    // With a bed free, the same day still gives its summon.
    const roomier = { ...full, dormLevel: 2 };
    expect(step(roomier, { type: 'dailyPull', today: '2026-12-05' }).roster).toHaveLength(9);
  });

  it('keeps its own date apart from the day: a visit does not spend the summon and a summon does not turn the day', () => {
    const s0 = roomy();
    const visited = play(s0, [{ type: 'returnTo', today: '2026-12-05' }, { type: 'returnTo', today: '2026-12-06' }]);
    expect(visited.lastDailyPull).toBeNull();
    const pulled = step(visited, { type: 'dailyPull', today: '2026-12-06' });
    expect(pulled.roster).toHaveLength(visited.roster.length + 1);
    expect(pulled.day).toBe(visited.day);
    expect(pulled.lastSeenDate).toBe('2026-12-06');
  });
});
