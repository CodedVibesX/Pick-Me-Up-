// Requests: when one comes, who asks for what, every answer and every way a request ends, promises kept, broken
// and void, the asker dying, old saves, and the dice left alone.

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ASK_LINES, ASK_MEMORY, ASK_PHRASES, NEVER_ASKS } from '../src/data/asks';
import { castById } from '../src/data/cast';
import { GIFT_KINDS, GIFT_TIERS } from '../src/data/gifts';
import { FAVOUR_FILL } from '../src/engine/favour';
import { loadGame, saveGame, step } from '../src/engine/game';
import { GIFT_MOOD, cheapestOf, reactionOf } from '../src/engine/gifts';
import { lot } from '../src/engine/lots';
import {
  REQUEST_NUMBERS as N,
  answerRefusal,
  askLine,
  askers,
  drawRequest,
  memoryOf,
  onClimbStart,
  reasonsOf,
  repairRequests,
  requestsAct,
  requestsAfter,
  requestsOnDay,
} from '../src/engine/requests';
import type { Action, GameState, HeroState, RequestState } from '../src/engine/types';
import { dashLines } from '../scripts/guard.mjs';
import { IDLE_COST } from '../src/engine/island';
import { away, hall, makeHero, play, setupOf } from './helpers';

/** A written hero from the cast, named, a climber with every skill at rank 1, mood 60. */
function written(id: string, extra: Partial<HeroState> = {}): HeroState {
  const def = castById(id)!;
  const skillRanks = Object.fromEntries(def.skills.map((s) => [s.id, 1]));
  return makeHero(id, def.role, def.star, { name: def.name, morale: 60, skillRanks, ...extra });
}

/** A game in the Hall with floor 5 cleared, money to spend, on island day 3. */
function island(roster: HeroState[], extra: Partial<GameState> = {}): GameState {
  return hall(roster, 1, { highestFloor: N.floor, floorsKnown: [1, 2, 3, 4, 5], grit: 10_000, keystones: 200, day: 3, ...extra });
}

const open = (id: string, kind: RequestState['kind'], what?: string, extra: Partial<RequestState> = {}): RequestState =>
  what === undefined ? { id, kind, since: 3, promised: false, ...extra } : { id, kind, what, since: 3, promised: false, ...extra };
const heroOf = (s: GameState, id: string) => s.roster.find((h) => h.id === id)!;
const answer = (s: GameState, yes: boolean) => step(s, { type: 'answerRequest', yes });
const lastMemory = (s: GameState, id: string) => heroOf(s, id).memory.at(-1);
/** A salt for which the lot of this day says a request comes, or does not. */
function saltWhere(day: number, comes: boolean): number {
  for (let salt = 1; salt < 10_000; salt++) if (lot(salt, 'requests', day, 'comes') < N.chance === comes) return salt;
  throw new Error('no salt');
}
/** Plays the actions one by one and checks that every state saves and loads back equal. */
function playSaved(state: GameState, actions: Action[]): GameState {
  let s = state;
  for (const a of actions) {
    s = step(s, a);
    expect(loadGame(saveGame(s))).toEqual(s);
  }
  return s;
}

describe('the numbers and the lines', () => {
  it('keeps every number the pack asks for in one place', () => {
    expect(N).toEqual({ floor: 5, gap: 2, chance: 0.6, lapse: 2, daysOut: 3, restMood: 50, keptMood: 8, keptFavour: 2, noCost: 5, lapseCost: 10, brokenCost: 15, brokenFavour: 2, promiseDays: 4 });
  });

  it('names who never asks what', () => {
    expect(NEVER_ASKS.rest.sort()).toEqual(['fergus', 'hesper']);
    expect(NEVER_ASKS.company).toEqual([['vida', 'kit']]);
  });

  it('writes every line plainly, with the slots each needs', () => {
    for (const line of [...Object.values(ASK_LINES), ...Object.values(ASK_PHRASES), ...Object.values(ASK_MEMORY)]) expect(dashLines(line, 'message'), line).toEqual([]);
    for (const line of Object.values(ASK_LINES)) expect(line).toContain('{name}');
    expect(ASK_LINES.thing).toContain('{thing}');
    expect(ASK_LINES.company).toContain('{other}');
    for (const line of Object.values(ASK_MEMORY)) expect(line).toContain('{ask}');
  });

  it('fills the lines with names and the kind in small letters', () => {
    const s = island([written('tobin'), written('pella')]);
    expect(askLine(s, open('tobin', 'rest'))).toBe(`${heroOf(s, 'tobin').name} asks for a day off.`);
    expect(askLine(s, open('tobin', 'thing', 'salt_tea'))).toBe(`${heroOf(s, 'tobin').name} asks if coarse salt can be had.`);
    expect(askLine(s, open('pella', 'company', 'tobin'))).toBe(`${heroOf(s, 'pella').name} asks to go up beside ${heroOf(s, 'tobin').name} next time.`);
    expect(memoryOf(s, open('tobin', 'thing', 'oil'), 'kept')).toBe('I asked the Master for a pot of pine tar, and I got it.');
    expect(memoryOf(s, open('tobin', 'rest'), 'no')).toBe('I asked the Master for a day off. The answer was no.');
  });
});

describe('who can ask for what', () => {
  it('asks for a day off after three day turns out, or under 50 mood', () => {
    const s = island([written('tobin', { daysOut: 3 }), written('mave', { morale: 49 }), written('joss', { daysOut: 2, morale: 50 })], { highestFloor: 4 });
    expect(reasonsOf(s, heroOf(s, 'tobin'))).toEqual([{ kind: 'rest' }]);
    expect(reasonsOf(s, heroOf(s, 'mave'))).toEqual([{ kind: 'rest' }]);
    expect(reasonsOf(s, heroOf(s, 'joss')).filter((r) => r.kind === 'rest')).toEqual([]);
  });

  it('never has the cook, Fergus or Hesper ask for a day off', () => {
    const s = island([written('fergus', { morale: 30, daysOut: 5 }), written('hesper', { morale: 30, daysOut: 5 }), written('mave', { morale: 30, job: 'cook' })], { highestFloor: 4 });
    for (const id of ['fergus', 'hesper', 'mave']) expect(reasonsOf(s, heroOf(s, id)).some((r) => r.kind === 'rest'), id).toBe(false);
  });

  it('does not ask for a day off while already resting with no days out', () => {
    const s = island([written('mave', { morale: 30, job: 'rest' }), written('joss', { morale: 30, job: 'rest', daysOut: 3 })], { highestFloor: 4 });
    const rest = (id: string) => reasonsOf(s, heroOf(s, id)).filter((r) => r.kind === 'rest');
    expect(rest('mave')).toEqual([]);
    expect(rest('joss')).toEqual([{ kind: 'rest' }]);
  });

  it('asks for a thing only once the store is open, and for a kind not yet tried first', () => {
    const shut = island([written('mave')], { highestFloor: 4 });
    expect(reasonsOf(shut, heroOf(shut, 'mave'))).toEqual([]);
    const s = island([written('mave'), written('everard', { giftsKnown: ['paper'] }), written('joss', { giftsKnown: ['rope', 'oil'] })]);
    const things = (id: string) => reasonsOf(s, heroOf(s, id)).filter((r) => r.kind === 'thing');
    expect(things('mave')).toEqual([{ kind: 'thing', what: 'salt_tea' }, { kind: 'thing', what: 'iron' }]);
    expect(things('everard')).toEqual([{ kind: 'thing', what: 'salt_tea' }]);
    // Every liked kind is known: any of them.
    expect(things('joss')).toEqual([{ kind: 'thing', what: 'rope' }, { kind: 'thing', what: 'oil' }]);
  });

  it('asks to go up beside someone tied, both climbers, and never Vida beside Kit', () => {
    const s = island([written('vida'), written('kit'), written('pella'), written('tobin'), written('joss'), written('mave', { climber: false })], {
      highestFloor: 4,
      pairBonds: { 'kit|vida': 2, 'pella|vida': 1 },
    });
    const company = (id: string) => reasonsOf(s, heroOf(s, id)).filter((r) => r.kind === 'company');
    // Vida is tied to Kit twice over, and still never asks for him. She does ask for Pella.
    expect(company('vida')).toEqual([{ kind: 'company', what: 'pella' }]);
    // Kit may ask for Vida: the rule runs one way.
    expect(company('kit')).toEqual([{ kind: 'company', what: 'vida' }]);
    // Pella's old tie to Tobin, and her bond with Vida.
    expect(company('pella')).toEqual([{ kind: 'company', what: 'vida' }, { kind: 'company', what: 'tobin' }]);
    // Joss's old tie is to Mave, who is a trainee.
    expect(company('joss')).toEqual([]);
  });

  it('a trainee never asks for company, a spare hand never asks, nor anyone hurt or refusing', () => {
    const spare = { ...makeHero('spare1', 'front', 3, { morale: 10, daysOut: 9 }), named: false };
    const s = island([written('pella', { climber: false, morale: 30 }), written('tobin'), written('mave', { hurt: true, morale: 30 }), written('joss', { refusing: [{ why: 'low' }], morale: 10 }), spare], { highestFloor: 4 });
    expect(reasonsOf(s, heroOf(s, 'pella'))).toEqual([{ kind: 'rest' }]);
    expect(reasonsOf(s, heroOf(s, 'spare1'))).toEqual([]);
    expect(reasonsOf(s, heroOf(s, 'mave'))).toEqual([]);
    expect(reasonsOf(s, heroOf(s, 'joss'))).toEqual([]);
    expect(askers(s).map((a) => a.hero.id)).toEqual(['pella']);
  });
});

describe('when a request comes', () => {
  const roster = () => [written('mave', { morale: 40 }), written('tobin'), written('pella')];

  it('comes on a day turn when the lot says so, from someone with a reason', () => {
    const salt = saltWhere(4, true);
    const s = away(island(roster(), { salt, day: 3, lastRequestDay: 0 }));
    expect(s.day).toBe(4);
    const r = s.request!;
    expect(r).toBeTruthy();
    expect(r.since).toBe(4);
    expect(r.promised).toBe(false);
    const theirs = askers({ ...s, request: null }).find((a) => a.hero.id === r.id)!;
    expect(theirs.reasons).toContainEqual(r.what === undefined ? { kind: r.kind } : { kind: r.kind, what: r.what });
    const line = s.reports.at(-1)!.lines.find((l) => l.kind === 'request');
    expect(line).toEqual(r.what === undefined ? { kind: 'request', id: r.id, ask: r.kind } : { kind: 'request', id: r.id, ask: r.kind, what: r.what });
  });

  it('does not come when the lot says no', () => {
    const salt = saltWhere(4, false);
    const s = away(island(roster(), { salt, day: 3 }));
    expect(s.request).toBeNull();
    expect(s.reports.at(-1)!.lines.some((l) => l.kind === 'request')).toBe(false);
  });

  it('does not come before floor 5 is cleared, nor sooner than two days after the last one closed', () => {
    const salt = saltWhere(4, true);
    expect(away(island(roster(), { salt, day: 3, highestFloor: 4 })).request).toBeNull();
    expect(away(island(roster(), { salt, day: 3, lastRequestDay: 3 })).request).toBeNull();
    expect(away(island(roster(), { salt, day: 3, lastRequestDay: 2 })).request).not.toBeNull();
  });

  it('does not come while one is open, and does not come when nobody has a reason', () => {
    const salt = saltWhere(4, true);
    const held = open('tobin', 'rest', undefined, { promised: true });
    expect(drawRequest({ ...island(roster(), { salt, day: 4 }), request: held })).toBeNull();
    const nobody = island([written('fergus', { morale: 30 })], { salt, day: 4, highestFloor: 4 });
    expect(drawRequest(nobody)).toBeNull();
  });

  it('comes about 6 times in 10 over many games', () => {
    let came = 0;
    for (let salt = 1; salt <= 1000; salt++) if (drawRequest(island(roster(), { salt, day: 4 }))) came++;
    expect(came).toBeGreaterThan(560);
    expect(came).toBeLessThan(640);
  });

  it('the same save always brings the same request, and the shared dice are not drawn', () => {
    const salt = saltWhere(4, true);
    const s = island(roster(), { salt, day: 3, lastSeenDate: '2030-01-01' });
    const a = away(s);
    const b = away(loadGame(saveGame(s))!);
    expect(a.request).toEqual(b.request);
    // The day turn with a request draws the dice exactly as often as without one.
    const quiet = away({ ...s, highestFloor: 4 });
    expect(a.rng).toEqual(quiet.rng);
  });

  it('picks among askers and reasons by lots keyed on the day', () => {
    const s = island(roster(), { salt: 77, day: 9 });
    const pool = askers(s);
    const seen = new Set<string>();
    for (let day = 4; day < 200; day++) {
      const r = drawRequest({ ...s, day });
      if (r) seen.add(r.id + ':' + r.kind + ':' + (r.what ?? ''));
    }
    const every = pool.flatMap((a) => a.reasons.map((x) => a.hero.id + ':' + x.kind + ':' + (x.what ?? '')));
    expect([...seen].sort()).toEqual(every.sort());
  });
});

describe('answers', () => {
  it('no: 5 mood off, a memory line, closed, and the day noted', () => {
    const s = { ...island([written('mave')]), request: open('mave', 'rest') };
    const after = answer(s, false);
    expect(after.request).toBeNull();
    expect(after.lastRequestDay).toBe(3);
    expect(heroOf(after, 'mave').morale).toBe(55);
    expect(lastMemory(after, 'mave')).toBe('I asked the Master for a day off. The answer was no.');
  });

  it('yes to a thing: buys the cheapest of that kind, gives it, and is kept', () => {
    const s = { ...island([written('mave')]), request: open('mave', 'thing', 'iron') };
    const after = answer(s, true);
    const thing = cheapestOf('iron')!;
    expect(reactionOf(heroOf(s, 'mave'), thing.id)).toBe('liked');
    expect(after.grit).toBe(10_000 - 800);
    expect(after.request).toBeNull();
    expect(after.lastRequestDay).toBe(3);
    const mave = heroOf(after, 'mave');
    expect(mave.morale).toBe(60 + GIFT_MOOD + N.keptMood);
    // The gift's own favour by tier, then two more for the kept request: 4 points, so the bond rises once.
    expect(GIFT_TIERS.high.favour + N.keptFavour).toBe(4);
    expect(mave.bond).toBe(1);
    expect(mave.favour).toBe(4 - FAVOUR_FILL[0]);
    expect(mave.giftsKnown).toEqual(['iron']);
    expect(mave.memory.slice(-2)).toEqual(['The Master gave me a good whetstone. I was glad of it.', 'I asked the Master for a good whetstone, and I got it.']);
    // The day's gift is not spent by it.
    expect(mave.giftDay).toBe(0);
  });

  it('yes to a thing that cannot be paid is refused and changes nothing', () => {
    const s = { ...island([written('mave')], { grit: 799 }), request: open('mave', 'thing', 'iron') };
    expect(answerRefusal(s, true)).toBe('price');
    expect(answer(s, true)).toBe(s);
    // A no is still possible.
    expect(answerRefusal(s, false)).toBeNull();
  });

  it('yes to rest: the hero rests and it becomes a promise', () => {
    const s = { ...island([written('mave', { job: 'training', push: true })]), request: open('mave', 'rest') };
    const after = answer(s, true);
    // The job they had is kept on the request, to give back when the promise settles.
    expect(after.request).toEqual({ ...open('mave', 'rest'), promised: true, was: 'training' });
    expect(heroOf(after, 'mave').job).toBe('rest');
    expect(heroOf(after, 'mave').push).toBe(false);
    expect(heroOf(after, 'mave').morale).toBe(60);
  });

  it('yes to rest is refused for someone who has already been out today', () => {
    const s = { ...island([written('mave', { climbed: true })]), request: open('mave', 'rest') };
    expect(answerRefusal(s, true)).toBe('out');
    expect(answer(s, true)).toBe(s);
  });

  it('yes to company: a promise, and nothing else moves yet', () => {
    const s = { ...island([written('pella'), written('tobin')]), request: open('pella', 'company', 'tobin') };
    const after = answer(s, true);
    expect(after.request!.promised).toBe(true);
    expect(after.roster).toEqual(s.roster);
  });

  it('refuses any answer with nothing open, to a promise, during a climb, or during a run', () => {
    const base = island([written('pella'), written('tobin')]);
    expect(answerRefusal(base, true)).toBe('none');
    expect(answer(base, false)).toBe(base);
    const promised = { ...base, request: open('pella', 'company', 'tobin', { promised: true }) };
    expect(answerRefusal(promised, false)).toBe('promised');
    expect(answer(promised, false)).toBe(promised);
    const climbing = step({ ...base, request: open('pella', 'rest') }, { type: 'enterClimb', setup: setupOf(1, ['tobin'], 'tobin') });
    expect(climbing.climb).not.toBeNull();
    expect(answerRefusal(climbing, false)).toBe('busy');
    expect(requestsAct(climbing, { type: 'answerRequest', yes: false })).toBe(climbing);
  });

  it('a no and a lapse never take mood under 20, and never raise it', () => {
    const at22 = { ...island([written('mave', { morale: 22 })]), request: open('mave', 'rest') };
    expect(heroOf(answer(at22, false), 'mave').morale).toBe(20);
    const at10 = { ...island([written('mave', { morale: 10, refusing: [{ why: 'low' }] })]), request: open('mave', 'rest') };
    expect(heroOf(answer(at10, false), 'mave').morale).toBe(10);
  });

  it('a hero who began refusing after asking can still be answered', () => {
    const s = { ...island([written('mave', { morale: 15, refusing: [{ why: 'low' }] })]), request: open('mave', 'thing', 'salt_tea') };
    expect(answerRefusal(s, true)).toBeNull();
    const after = answer(s, true);
    expect(after.request).toBeNull();
    expect(heroOf(after, 'mave').morale).toBe(15 + GIFT_MOOD + N.keptMood);
  });

  it('a request never makes anyone refuse a climb', () => {
    const s = { ...island([written('mave', { morale: 21 })]), request: open('mave', 'rest') };
    const after = answer(s, false);
    expect(heroOf(after, 'mave').refusing).toEqual([]);
  });
});

describe('a lapse', () => {
  it('lapses after two day turns with no answer: 10 mood off, a memory line, a report line', () => {
    const s = { ...island([written('mave')], { salt: saltWhere(5, false), lastSeenDate: '2030-01-01' }), request: open('mave', 'rest') };
    const one = away(s);
    expect(one.request).toEqual(open('mave', 'rest'));
    const two = away(one);
    expect(two.day).toBe(5);
    expect(two.request).toBeNull();
    expect(two.lastRequestDay).toBe(5);
    // An idle day, then the lapse.
    expect(heroOf(two, 'mave').morale).toBe(heroOf(one, 'mave').morale - IDLE_COST - N.lapseCost);
    expect(lastMemory(two, 'mave')).toBe('I asked the Master for a day off. Nobody answered.');
    expect(two.reports.at(-1)!.lines).toContainEqual({ kind: 'requestLapsed', id: 'mave' });
  });

  it('a promise does not lapse, and a promise of company that no climb settles ends at no cost four day turns after the yes', () => {
    const s = { ...island([written('pella'), written('tobin')], { lastSeenDate: '2030-01-01' }), request: open('pella', 'company', 'tobin', { promised: true }) };
    expect(away(s, 3).request).toEqual(s.request);
    const ended = away(s, 4);
    expect(ended.request).toBeNull();
    expect(lastMemory(ended, 'pella')).toContain('nobody is to blame');
    expect(ended.reports.at(-1)!.lines).toContainEqual({ kind: 'promise', id: 'pella', outcome: 'void' });
  });

  it('no new request comes on the turn that closed one', () => {
    const salt = saltWhere(5, true);
    const s = { ...island([written('mave', { morale: 40 }), written('tobin')], { salt, lastSeenDate: '2030-01-01', day: 4 }), request: open('mave', 'rest') };
    // Made on day 3, so the turn to day 5 lapses it.
    const turned = away(s);
    expect(turned.lastRequestDay).toBe(5);
    expect(turned.request).toBeNull();
  });
});

describe('a promise of rest', () => {
  const promised = (extra: Partial<HeroState> = {}) => ({
    ...island([written('mave', { job: 'rest', ...extra }), written('tobin')], { lastSeenDate: '2030-01-01', salt: saltWhere(4, false) }),
    request: open('mave', 'rest', undefined, { promised: true }),
  });

  it('is kept when the day turns with the hero at home: 8 mood, 2 favour, a memory line', () => {
    const s = promised();
    const after = away(s);
    const mave = heroOf(after, 'mave');
    expect(after.request).toBeNull();
    expect(after.lastRequestDay).toBe(4);
    // The day of rest itself, then the kept promise.
    expect(mave.morale).toBe(60 + 8 + N.keptMood);
    expect(mave.favour).toBe(N.keptFavour);
    expect(lastMemory(after, 'mave')).toBe('I asked the Master for a day off, and I got it.');
  });

  it('is broken by a climb: 15 mood off and 2 favour off at once', () => {
    const s = promised({ favour: 2 });
    const after = step(s, { type: 'enterClimb', setup: setupOf(1, ['mave'], 'mave') });
    expect(after.climb).not.toBeNull();
    const mave = heroOf(after, 'mave');
    expect(after.request).toBeNull();
    expect(after.lastRequestDay).toBe(3);
    expect(mave.morale).toBe(60 - N.brokenCost);
    expect(mave.favour).toBe(0);
    expect(lastMemory(after, 'mave')).toBe('I asked the Master for a day off. I was promised it, and it did not happen.');
  });

  it('is broken by a run: the day turn sees that the hero went out', () => {
    // A run marks those who went as out that day, as a climb does.
    const s = promised();
    const went = { ...s, roster: s.roster.map((h) => (h.id === 'mave' ? { ...h, climbed: true } : h)) };
    const after = away(went);
    expect(after.request).toBeNull();
    expect(heroOf(after, 'mave').morale).toBe(60 - N.brokenCost);
    expect(lastMemory(after, 'mave')).toContain('did not happen');
  });

  it('is broken if the hero was put back to work before the day turned', () => {
    const s = promised();
    const working = step(s, { type: 'setJob', id: 'mave', job: 'none' });
    const after = away(working);
    expect(lastMemory(after, 'mave')).toContain('did not happen');
  });

  it('a climb by others leaves it alone, and the climb that clears a floor turns the day and keeps it', () => {
    const s = promised();
    const other = step(s, { type: 'enterClimb', setup: setupOf(1, ['tobin'], 'tobin') });
    expect(other.request).toEqual(s.request);
    // Settled straight through the hook, as a first clear would call it.
    const turned = requestsOnDay({ ...other, day: 4 }, other, 'clear');
    expect(turned.state.request).toBeNull();
    expect(heroOf(turned.state, 'mave').memory.at(-1)).toBe('I asked the Master for a day off, and I got it.');
  });

  it('a broken promise never takes mood under 20, and the bond never falls', () => {
    const s = promised({ morale: 25, bond: 2, favour: 1 });
    const after = step(s, { type: 'enterClimb', setup: setupOf(1, ['mave'], 'mave') });
    const mave = heroOf(after, 'mave');
    expect(mave.morale).toBe(20);
    expect(mave.bond).toBe(2);
    expect(mave.favour).toBe(0);
  });
});

describe('a promise of company', () => {
  const promised = (roster: HeroState[], extra: Partial<GameState> = {}) => ({
    ...island(roster, extra),
    request: open('pella', 'company', 'tobin', { promised: true }),
  });
  const climb = (s: GameState, ids: string[]) => step(s, { type: 'enterClimb', setup: setupOf(1, ids, ids[0]) });

  it('is kept when both go up together: 8 mood and 2 favour', () => {
    const after = climb(promised([written('pella'), written('tobin')]), ['pella', 'tobin']);
    const pella = heroOf(after, 'pella');
    expect(after.request).toBeNull();
    expect(pella.morale).toBe(60 + N.keptMood);
    expect(pella.favour).toBe(N.keptFavour);
    expect(pella.memory.at(-1)).toBe(`I asked the Master for a place beside ${heroOf(after, 'tobin').name} on the next climb, and I got it.`);
  });

  it('is broken when the hero goes up and the other could have gone and stayed home', () => {
    const after = climb(promised([written('pella'), written('tobin'), written('mave')]), ['pella', 'mave']);
    const pella = heroOf(after, 'pella');
    expect(after.request).toBeNull();
    expect(pella.morale).toBe(60 - N.brokenCost);
    expect(pella.memory.at(-1)).toContain('did not happen');
  });

  it('waits while others climb without the hero who asked', () => {
    const s = promised([written('pella'), written('tobin'), written('mave')]);
    expect(climb(s, ['mave']).request).toEqual(s.request);
  });

  const voids: [string, Partial<HeroState> | null][] = [
    ['dead', null],
    ['hurt', { hurt: true }],
    ['refusing', { refusing: [{ why: 'grief', over: 'Someone' }] }],
    ['a trainee', { climber: false }],
    ['the cook', { job: 'cook' }],
  ];
  for (const [what, tobin] of voids) {
    it(`is void when the other is ${what}: a memory line and nothing else`, () => {
      const roster = tobin ? [written('pella'), written('tobin', tobin), written('mave')] : [written('pella'), written('mave')];
      const after = climb(promised(roster), ['pella', 'mave']);
      const pella = heroOf(after, 'pella');
      expect(after.request).toBeNull();
      expect(after.lastRequestDay).toBe(3);
      expect(pella.morale).toBe(60);
      expect(pella.favour).toBe(0);
      expect(pella.memory.at(-1)).toContain('It came to nothing, and nobody is to blame.');
    });
  }

  it('is void at a day turn once the hero who asked is no longer a climber', () => {
    const s = promised([written('pella', { climber: false }), written('tobin')], { lastSeenDate: '2030-01-01', salt: saltWhere(4, false) });
    const after = away(s);
    expect(after.request).toBeNull();
    expect(lastMemory(after, 'pella')).toContain('nobody is to blame');
  });

  it('onClimbStart leaves an unanswered request alone', () => {
    const s = { ...island([written('pella'), written('tobin')]), request: open('pella', 'company', 'tobin') };
    expect(onClimbStart(s, setupOf(1, ['pella'], 'pella'))).toBe(s);
  });
});

describe('the hero who asked is gone', () => {
  it('a binding of the asker closes the request at no cost', () => {
    const s = { ...island([written('pella'), written('tobin')]), request: open('pella', 'rest') };
    const after = step(s, { type: 'bind', hostId: 'tobin', donorIds: ['pella'] });
    expect(after.roster.some((h) => h.id === 'pella')).toBe(false);
    expect(after.request).toBeNull();
    expect(after.lastRequestDay).toBe(3);
    expect(loadGame(saveGame(after))).toEqual(after);
  });

  it('a death closes it the same way, and so does a day turn or a load that finds no asker', () => {
    const gone = { ...island([written('tobin')]), request: open('pella', 'rest') };
    expect(requestsAfter(gone)).toEqual({ ...gone, request: null, lastRequestDay: 3 });
    const turned = requestsOnDay({ ...gone, day: 4 }, gone, 'away');
    expect(turned.state.request).toBeNull();
    expect(turned.lines.some((l) => l.kind === 'requestLapsed')).toBe(false);
    expect(repairRequests(gone).request).toBeNull();
  });

  it('a binding of the other in a promise of company makes the promise void at once, at no cost', () => {
    const s = { ...island([written('pella'), written('tobin'), written('mave')]), request: open('pella', 'company', 'tobin', { promised: true }) };
    const bound = step(s, { type: 'bind', hostId: 'mave', donorIds: ['tobin'] });
    expect(bound.request).toBeNull();
    expect(bound.lastRequestDay).toBe(s.day);
    expect(lastMemory(bound, 'pella')).toContain('nobody is to blame');
    expect(lastMemory(bound, 'pella')).toContain(heroOf(s, 'tobin').name);
    // It costs nothing beyond what the binding costs.
    const plain = step({ ...s, request: null }, { type: 'bind', hostId: 'mave', donorIds: ['tobin'] });
    expect([heroOf(bound, 'pella').morale, heroOf(bound, 'pella').favour]).toEqual([heroOf(plain, 'pella').morale, heroOf(plain, 'pella').favour]);
  });
});

describe('saves', () => {
  const fixtures = readdirSync('tests/fixtures').filter((f) => /^old-save-.*\.json$/.test(f));

  it('every old save loads with no request, and loads back equal', () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(5);
    for (const name of fixtures) {
      const g = loadGame(readFileSync(path.join('tests/fixtures', name), 'utf8'))!;
      expect(g, name).toBeTruthy();
      expect(g.request).toBeNull();
      expect(g.lastRequestDay).toBe(0);
      expect(loadGame(saveGame(g))).toEqual(g);
    }
  });

  it('drops a request that cannot be read, and keeps a sound one', () => {
    const s = island([written('pella'), written('tobin')]);
    const bad: unknown[] = [
      { id: 'pella', kind: 'thing', what: 'nothing', since: 3, promised: false },
      { id: 'pella', kind: 'rest', what: 'tobin', since: 3, promised: false },
      { id: 'pella', kind: 'company', since: 3, promised: false },
      { id: 'pella', kind: 'dance', since: 3, promised: false },
      { id: 'pella', kind: 'rest', since: -1, promised: false },
      { id: 'pella', kind: 'rest', since: 3 },
      { id: 'nobody', kind: 'rest', since: 3, promised: false },
      [],
      'rest',
    ];
    for (const request of bad) {
      const g = loadGame(JSON.stringify({ ...s, request }))!;
      expect(g.request, JSON.stringify(request)).toBeNull();
      expect(loadGame(saveGame(g))).toEqual(g);
    }
    for (const request of [open('pella', 'rest'), open('pella', 'thing', 'paper'), open('pella', 'company', 'tobin', { promised: true })]) {
      const g = loadGame(JSON.stringify({ ...s, request }))!;
      expect(g.request).toEqual(request);
    }
  });

  it('every action of a request saves and loads back equal, and a closed page in the middle loses nothing', () => {
    const s = { ...island([written('pella', { job: 'training' }), written('tobin'), written('mave')], { lastSeenDate: '2030-01-01' }), request: open('pella', 'rest') };
    const after = playSaved(s, [
      { type: 'answerRequest', yes: true },
      { type: 'returnTo', today: '2030-01-02' },
      { type: 'returnTo', today: '2030-01-03' },
      { type: 'returnTo', today: '2030-01-04' },
    ]);
    expect(after.day).toBe(6);
    // The promise made before the page closed is kept as if it never closed.
    const mid = loadGame(saveGame(step(s, { type: 'answerRequest', yes: true })))!;
    expect(away(mid).request).toBeNull();
    expect(lastMemory(away(mid), 'pella')).toBe('I asked the Master for a day off, and I got it.');
  });

  it('plays a long island stretch with requests coming and going, every state saving equal', () => {
    let s = island([written('pella', { morale: 45 }), written('tobin', { morale: 45 }), written('mave', { morale: 45 }), written('vida'), written('kit')], {
      lastSeenDate: '2030-01-01',
      salt: 4242,
      pairBonds: { 'kit|vida': 1 },
    });
    let came = 0;
    for (let i = 0; i < 40; i++) {
      const d = new Date('2030-01-01T00:00:00Z');
      d.setUTCDate(d.getUTCDate() + i + 1);
      s = step(s, { type: 'returnTo', today: d.toISOString().slice(0, 10) });
      expect(loadGame(saveGame(s))).toEqual(s);
      if (s.request && !s.request.promised && s.request.since === s.day) {
        came++;
        s = step(s, { type: 'answerRequest', yes: i % 2 === 0 });
        expect(loadGame(saveGame(s))).toEqual(s);
      }
      for (const h of s.roster) expect(h.refusing.some((r) => r.why === 'low') ? h.morale < 20 : true).toBe(true);
    }
    expect(came).toBeGreaterThan(3);
  });
});

describe('the kinds of thing', () => {
  it('every gift kind names a thing in the line: the cheapest of the kind, not the shelf', () => {
    const s = island([written('mave')]);
    for (const k of GIFT_KINDS) {
      const thing = cheapestOf(k.id)!;
      const line = askLine(s, open('mave', 'thing', k.id));
      expect(line).toContain(thing.name[0].toLowerCase() + thing.name.slice(1));
    }
    expect(askLine(s, open('mave', 'thing', 'oil'))).toBe(`${heroOf(s, 'mave').name} asks if a pot of pine tar can be had.`);
  });
});

describe('play through', () => {
  it('a real game: floor 5 cleared, a request comes, a yes is kept', () => {
    // Search a few salts for a game whose first day turn brings a request for a thing.
    for (let salt = 1; salt < 400; salt++) {
      const s = island([written('mave'), written('tobin')], { salt, lastSeenDate: '2030-01-01', day: 3 });
      const turned = away(s);
      if (turned.request?.kind !== 'thing') continue;
      const after = play(turned, [{ type: 'answerRequest', yes: true }]);
      expect(after.request).toBeNull();
      expect(heroOf(after, turned.request.id).giftsKnown).toContain(turned.request.what);
      return;
    }
    throw new Error('no game brought a request for a thing');
  });
});
