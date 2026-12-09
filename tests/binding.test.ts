// The Binding House: what a binding gives the host, what it shows beforehand, and what it passes on.

import { describe, expect, it } from 'vitest';
import { passivesOf } from '../src/engine/bonds';
import { BINDING_FLOOR, PASS_ON_CHANCE, bind, bindPreview, bindRefusal, bindXp, step } from '../src/engine/game';
import type { GameState, HeroState } from '../src/engine/types';
import { hall, makeHero, setupOf } from './helpers';

const hero = (state: GameState, id: string) => state.roster.find((h) => h.id === id)!;
// Joss Callender is in the cast and was born with the passive Sure Knot.
const joss = () => makeHero('joss', 'scout', 2);
const chamber = (roster: HeroState[], seed = 1) => hall(roster, seed, { highestFloor: BINDING_FLOOR });
const taken = (...ids: string[]) => ids.map((id) => ({ id, from: 'Someone' }));

describe('what the host gains', () => {
  it('is 40 times star times level for one donor, and the total split among several', () => {
    const host = makeHero('host', 'front', 3);
    const one = makeHero('one', 'back', 3, { level: 5 });
    const two = makeHero('two', 'back', 2, { level: 4 });
    const low = makeHero('low', 'back', 1, { level: 10 });
    expect(bindXp(host, [one])).toBe(600);
    expect(bindXp(host, [two])).toBe(320);
    // Two stars under the host: half.
    expect(bindXp(host, [low])).toBe(200);
    expect(bindXp(host, [one, two])).toBe(460);
    expect(bindXp(host, [one, two, low])).toBe(373);
    expect(bindXp(host, [])).toBe(0);
  });

  it('is shown beforehand exactly as it then happens', () => {
    const roster = [makeHero('host', 'front', 1, { fracture: 1 }), joss(), makeHero('extra', 'back', 1, { level: 6 })];
    const s0 = chamber(roster, 9);
    const preview = bindPreview(s0, 'host', ['joss', 'extra'])!;
    expect(preview).toEqual({
      xp: 160,
      levelBefore: 1,
      levelAfter: 2,
      fractureBefore: 1,
      fractureAfter: 2,
      mayPassOn: [{ donorId: 'joss', passives: ['joss_sure_knot'] }, { donorId: 'extra', passives: [] }],
    });
    const s1 = step(s0, { type: 'bind', hostId: 'host', donorIds: ['joss', 'extra'] });
    expect(hero(s1, 'host')).toMatchObject({ level: preview.levelAfter, fracture: preview.fractureAfter, xp: 60 });
    expect(s1.roster.map((h) => h.id)).toEqual(['host']);
    expect(s1.ossuary.map((d) => [d.name, d.cause, d.party])).toEqual([['Joss', 'synthesis', ['Host']], ['Extra', 'synthesis', ['Host']]]);
  });

  it('adds one Stress to a named host for each binding, and none to a spare hand', () => {
    const spare = makeHero('spare-0001', 'front', 1, { named: false, climber: false });
    const s = chamber([makeHero('host', 'front'), spare, makeHero('a', 'back'), makeHero('b', 'back')]);
    expect(bindPreview(s, 'spare-0001', ['a'])).toMatchObject({ fractureBefore: 0, fractureAfter: 0 });
    expect(hero(bind(s, 'spare-0001', ['a']), 'spare-0001').fracture).toBe(0);
    // Two donors in one binding are still one Stress.
    expect(hero(bind(s, 'host', ['a', 'b']), 'host').fracture).toBe(1);
  });
});

describe('when it cannot be done', () => {
  it('says why, and changes nothing', () => {
    const s = chamber([makeHero('host', 'front', 1, { fracture: 5 }), makeHero('ok', 'front'), joss(), makeHero('b', 'back'), makeHero('c', 'back'), makeHero('d', 'back')]);
    expect(bindRefusal(s, 'host', ['joss'])).toBe('Host can take no more.');
    expect(bindRefusal(s, 'ok', [])).toBe('A binding takes one to three people.');
    expect(bindRefusal(s, 'ok', ['joss', 'b', 'c', 'd'])).toBe('A binding takes one to three people.');
    expect(bindRefusal(s, 'ok', ['joss', 'joss'])).toBe('Each person can be picked once.');
    expect(bindRefusal(s, 'ok', ['ok'])).toBe('Each person can be picked once.');
    expect(bindRefusal(s, 'ok', ['ghost'])).toBe('Nobody by that name lives here.');
    expect(bindRefusal(s, 'ghost', ['joss'])).toBe('Nobody by that name lives here.');
    expect(bindRefusal(s, 'ok', ['joss'])).toBeNull();
    expect(bindPreview(s, 'host', ['joss'])).toBeNull();
    const refused: [string, string[]][] = [['host', ['joss']], ['ok', []], ['ok', ['ok']], ['ok', ['ghost']], ['ok', ['joss', 'joss']]];
    for (const [hostId, donorIds] of refused) expect(step(s, { type: 'bind', hostId, donorIds })).toBe(s);
    const climbing = step(s, { type: 'enterClimb', setup: setupOf(4, ['ok'], 'ok') });
    expect(bindRefusal(climbing, 'ok', ['joss'])).toBe('Nobody is bound while a climb is under way.');
    expect(step(climbing, { type: 'bind', hostId: 'ok', donorIds: ['joss'] })).toBe(climbing);
  });

  it('is sealed until its floor is cleared', () => {
    expect(BINDING_FLOOR).toBe(3);
    const s = hall([makeHero('host', 'front'), joss()], 1, { highestFloor: 2 });
    expect(step(s, { type: 'bind', hostId: 'host', donorIds: ['joss'] })).toBe(s);
  });
});

describe('passives passed on', () => {
  it('happens about one time in four, and carries the name of whose it was', () => {
    expect(PASS_ON_CHANCE).toBe(0.25);
    let got = 0;
    const runs = 600;
    for (let seed = 1; seed <= runs; seed++) {
      const host = hero(bind(chamber([makeHero('host', 'front'), joss()], seed), 'host', ['joss']), 'host');
      if (host.inherited.length > 0) {
        got += 1;
        expect(host.inherited).toEqual([{ id: 'joss_sure_knot', from: 'Joss' }]);
        expect(passivesOf(host)).toEqual(['joss_sure_knot']);
      }
    }
    expect(got / runs).toBeGreaterThan(0.2);
    expect(got / runs).toBeLessThan(0.3);
  });

  /** The same binding over many seeds, until one passes the passive on. */
  function passedOn(host: HeroState): HeroState {
    for (let seed = 1; seed < 400; seed++) {
      const got = hero(bind(chamber([host, joss()], seed), host.id, ['joss']), host.id);
      if (got.inherited.some((p) => p.id === 'joss_sure_knot')) return got;
    }
    throw new Error('never passed on');
  }

  it('pushes out the oldest one taken on when the host already holds three', () => {
    const full = makeHero('host', 'front', 1, { inherited: taken('first', 'second', 'third') });
    expect(passedOn(full).inherited.map((p) => p.id)).toEqual(['second', 'third', 'joss_sure_knot']);
  });

  it('never pushes out one the host was born with', () => {
    // Kit Crane was born with Spring Hand. With two more taken on, the list is full.
    const after = passedOn(makeHero('kit', 'back', 2, { inherited: taken('first', 'second') }));
    expect(after.inherited.map((p) => p.id)).toEqual(['second', 'joss_sure_knot']);
    expect(passivesOf(after)).toEqual(['kit_spring_hand', 'second', 'joss_sure_knot']);
  });

  it('adds nothing the host already holds, and nothing from a donor who holds none', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const has = bind(chamber([makeHero('host', 'front', 1, { inherited: taken('joss_sure_knot') }), joss()], seed), 'host', ['joss']);
      expect(hero(has, 'host').inherited).toEqual(taken('joss_sure_knot'));
      const plain = bind(chamber([makeHero('host', 'front'), makeHero('nobody', 'back')], seed), 'host', ['nobody']);
      expect(hero(plain, 'host').inherited).toEqual([]);
      // The preview says the same: nothing to pass on.
      expect(bindPreview(chamber([makeHero('host', 'front', 1, { inherited: taken('joss_sure_knot') }), joss()], seed), 'host', ['joss'])!.mayPassOn).toEqual([{ donorId: 'joss', passives: [] }]);
    }
  });

  it('can pass on what the donor took on from someone else, under the donor\'s own name', () => {
    let got = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const donor = makeHero('donor', 'back', 1, { inherited: taken('joss_sure_knot') });
      const host = hero(bind(chamber([makeHero('host', 'front'), donor], seed), 'host', ['donor']), 'host');
      if (host.inherited.length) {
        got += 1;
        expect(host.inherited).toEqual([{ id: 'joss_sure_knot', from: 'Donor' }]);
      }
    }
    expect(got).toBeGreaterThan(20);
  });
});
