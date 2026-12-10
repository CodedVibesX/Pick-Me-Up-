// Gifts and mood: the Guild Store, who likes what, what a gift does, and Low Mood in a real fight.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { castById } from '../src/data/cast';
import { GIFTS, GIFT_KINDS, GIFT_MEMORY, GIFT_TIERS, LIKINGS, type GiftKind } from '../src/data/gifts';
import { startClimb, stepClimb, skipClimb } from '../src/engine/combat';
import { FAVOUR_FILL } from '../src/engine/favour';
import { loadGame, saveGame, step } from '../src/engine/game';
import {
  GIFT_MOOD,
  GIFT_STING,
  STORE_FLOOR,
  cheapestOf,
  giftRefusal,
  giftsAct,
  giftsOnDay,
  giveThing,
  knownReaction,
  likedKinds,
  mindedKind,
  reactionOf,
  repairGifts,
} from '../src/engine/gifts';
import { withHeroDefaults } from '../src/engine/hero';
import { LOW_MOOD_FIGHT, lowInFight } from '../src/engine/mood';
import { gainProgress, rankCap, trainingTarget } from '../src/engine/progress';
import type { ClimbState, GameState, HeroState } from '../src/engine/types';
import { dashLines } from '../scripts/guard.mjs';
import { away, giant, hall, makeHero, play, runClimb, setupOf } from './helpers';

/** The likes table of the pack, written out again here so a change to the data is a change on purpose. */
const TABLE: [string, GiftKind[], GiftKind][] = [
  ['hesper', ['iron', 'herbs'], 'sweets'],
  ['tobin', ['iron', 'cloth'], 'paper'],
  ['mave', ['salt_tea', 'iron'], 'coin'],
  ['vida', ['iron', 'paper'], 'coin'],
  ['ambrose', ['cloth', 'oil'], 'honours'],
  ['joss', ['rope', 'oil'], 'iron'],
  ['kit', ['oil', 'sweets'], 'coin'],
  ['noemi', ['herbs', 'cloth'], 'honours'],
  ['pella', ['paper', 'cloth'], 'herbs'],
  ['everard', ['paper', 'salt_tea'], 'honours'],
  ['fergus', ['salt_tea'], 'coin'],
  ['wenna', ['salt_tea', 'cloth'], 'honours'],
];

/** A written hero from the cast, named, with every shown skill at rank 1, mood 60. */
function written(id: string, extra: Partial<HeroState> = {}): HeroState {
  const def = castById(id)!;
  const skillRanks = Object.fromEntries(def.skills.map((s) => [s.id, 1]));
  return makeHero(id, def.role, def.star, { name: def.name, morale: 60, skillRanks, ...extra });
}

/** A game in the Hall with the store open, plenty to spend, on island day 3. */
function store(roster: HeroState[], extra: Partial<GameState> = {}): GameState {
  return hall(roster, 1, { highestFloor: STORE_FLOOR, grit: 10_000, keystones: 200, day: 3, ...extra });
}

const give = (s: GameState, id: string, thing: string) => step(s, { type: 'giveGift', id, thing });
const heroOf = (s: GameState, id: string) => s.roster.find((h) => h.id === id)!;
const thingOf = (kind: string) => cheapestOf(kind)!;
const lower = (name: string) => name[0].toLowerCase() + name.slice(1);

describe('the store', () => {
  it('sells 14 things in 10 kinds at three prices', () => {
    expect(GIFTS).toHaveLength(14);
    expect(new Set(GIFTS.map((g) => g.kind)).size).toBe(10);
    expect(GIFT_KINDS).toHaveLength(10);
    expect(GIFT_TIERS).toEqual({ low: { grit: 300, keystones: 0, favour: 1 }, high: { grit: 800, keystones: 0, favour: 2 }, keys: { grit: 0, keystones: 25, favour: 3 } });
    expect(GIFTS.filter((g) => g.pushed).map((g) => g.id)).toEqual(['grit_purse', 'commendation']);
    expect(GIFTS.slice(0, 2).every((g) => g.pushed)).toBe(true);
  });

  it('names nothing with a dash, and every memory line holds the thing', () => {
    for (const g of GIFTS) expect(dashLines(g.name, 'message'), g.name).toEqual([]);
    for (const k of GIFT_KINDS) expect(dashLines(k.name, 'message'), k.name).toEqual([]);
    for (const line of Object.values(GIFT_MEMORY)) {
      expect(dashLines(line, 'message')).toEqual([]);
      expect(line).toContain('{thing}');
    }
  });

  it('the cheapest of a kind is the lowest price', () => {
    expect(cheapestOf('paper')!.id).toBe('white_chalk');
    expect(cheapestOf('herbs')!.id).toBe('fresh_herbs');
    expect(cheapestOf('cloth')!.id).toBe('boiled_linen');
    expect(cheapestOf('iron')!.id).toBe('whetstone');
    expect(cheapestOf('honours')!.id).toBe('commendation');
    expect(cheapestOf('nothing')).toBeUndefined();
  });
});

describe('who likes what', () => {
  it('the data holds the table of the 12, and every id is in the cast', () => {
    expect(Object.keys(LIKINGS).sort()).toEqual(TABLE.map((r) => r[0]).sort());
    for (const [id, likes, minds] of TABLE) {
      expect(castById(id), id).toBeTruthy();
      expect(likedKinds(written(id)), id).toEqual(likes);
      expect(mindedKind(written(id)), id).toBe(minds);
    }
  });

  for (const [id, likes, minds] of TABLE) {
    it(`${id}: a liked thing, a thing not cared for, and a minded thing`, () => {
      const kind = likes[0];
      const none = GIFT_KINDS.map((k) => k.id).find((k) => !likes.includes(k) && k !== minds)!;
      const hero = written(id, { skillProgress: {} });
      const s = store([hero]);

      // Liked.
      const liked = thingOf(kind);
      const a = give(s, id, liked.id);
      const ha = heroOf(a, id);
      expect(reactionOf(hero, liked.id)).toBe('liked');
      expect(ha.morale).toBe(60 + GIFT_MOOD);
      expect(ha.favour).toBe(GIFT_TIERS[liked.tier].favour);
      expect(ha.giftsKnown).toEqual([kind]);
      expect(ha.giftDay).toBe(3);
      expect(ha.memory).toEqual([GIFT_MEMORY.liked.replace('{thing}', lower(liked.name))]);
      expect(ha).toEqual({ ...gainProgress(withGiftFields(hero, ha), 1, rankCap(s)).hero });
      expect(a.grit).toBe(10_000 - GIFT_TIERS[liked.tier].grit);
      expect(a.keystones).toBe(200 - GIFT_TIERS[liked.tier].keystones);

      // Not cared for: the price, the day and the kind, and nothing more.
      const plain = thingOf(none);
      const b = give(s, id, plain.id);
      expect(reactionOf(hero, plain.id)).toBe('none');
      expect(heroOf(b, id)).toEqual({ ...hero, giftDay: 3, giftsKnown: [none] });

      // Minded.
      const sting = thingOf(minds);
      const c = give(s, id, sting.id);
      const hc = heroOf(c, id);
      expect(reactionOf(hero, sting.id)).toBe('minded');
      expect(hc).toEqual({ ...hero, morale: 60 - GIFT_STING, giftDay: 3, giftsKnown: [minds], memory: [GIFT_MEMORY.minded.replace('{thing}', lower(sting.name))] });
    });
  }

  it('the purse and the commendation are taken badly by most of the 12', () => {
    const badly = TABLE.filter(([id]) => reactionOf(written(id), 'grit_purse') === 'minded' || reactionOf(written(id), 'commendation') === 'minded');
    // Four mind coin and four mind honours: 8 of the 12.
    expect(badly.length).toBe(8);
    expect(TABLE.some(([id]) => reactionOf(written(id), 'grit_purse') === 'liked' || reactionOf(written(id), 'commendation') === 'liked')).toBe(false);
  });

  it('a named hero who is not in the table gets two liked kinds and one minded, by the id, never coin or honours as liked', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const h = makeHero('newcomer' + i, 'back', 3);
      const likes = likedKinds(h);
      const minds = mindedKind(h)!;
      expect(likes).toHaveLength(2);
      expect(new Set(likes).size).toBe(2);
      expect(likes).not.toContain('coin');
      expect(likes).not.toContain('honours');
      expect(likes).not.toContain(minds);
      expect(GIFT_KINDS.map((k) => k.id)).toContain(minds);
      // The same id always gives the same.
      expect(likedKinds(makeHero('newcomer' + i, 'front', 5))).toEqual(likes);
      expect(mindedKind(makeHero('newcomer' + i, 'front', 5))).toBe(minds);
      seen.add(likes.join());
    }
    expect(seen.size).toBeGreaterThan(20);
  });

  it('a spare hand takes no gifts', () => {
    const spare = { ...makeHero('spare-0001', 'front', 1), named: false };
    expect(likedKinds(spare)).toEqual([]);
    expect(mindedKind(spare)).toBeNull();
    expect(reactionOf(spare, 'whetstone')).toBe('none');
    const s = store([spare, written('tobin')]);
    expect(giftRefusal(s, spare.id, 'whetstone')).toBe('hero');
    expect(give(s, spare.id, 'whetstone')).toBe(s);
    expect(giveThing(s, spare.id, 'iron')).toBeNull();
  });

  it('a liking shows only once the kind has been tried', () => {
    const tobin = written('tobin');
    expect(knownReaction(tobin, 'iron')).toBeNull();
    const after = heroOf(give(store([tobin]), 'tobin', 'whetstone'), 'tobin');
    expect(knownReaction(after, 'iron')).toBe('liked');
    expect(knownReaction(after, 'paper')).toBeNull();
  });
});

/** The hero before the gift with the fields the gift itself sets, so only progress, mood and favour are left to compare. */
function withGiftFields(before: HeroState, after: HeroState): HeroState {
  return { ...before, morale: after.morale, favour: after.favour, bond: after.bond, giftDay: after.giftDay, giftsKnown: after.giftsKnown, memory: after.memory };
}

describe('the refusals', () => {
  const tobin = () => written('tobin');

  it('the store is shut until floor 5 is cleared', () => {
    const s = store([tobin()], { highestFloor: STORE_FLOOR - 1 });
    expect(giftRefusal(s, 'tobin', 'whetstone')).toBe('shut');
    expect(give(s, 'tobin', 'whetstone')).toBe(s);
    expect(giftRefusal({ ...s, highestFloor: STORE_FLOOR }, 'tobin', 'whetstone')).toBeNull();
  });

  it('a price that cannot be paid, in Grit or in Keystones', () => {
    const poor = store([tobin()], { grit: 799, keystones: 24 });
    expect(giftRefusal(poor, 'tobin', 'whetstone')).toBe('price');
    expect(giftRefusal(poor, 'tobin', 'commendation')).toBe('price');
    expect(giftRefusal(poor, 'tobin', 'wool_socks')).toBe('price');
    expect(giftRefusal(poor, 'tobin', 'boiled_linen')).toBeNull();
    expect(give(poor, 'tobin', 'whetstone')).toBe(poor);
    const exact = store([tobin()], { grit: 800, keystones: 25 });
    expect(give(exact, 'tobin', 'whetstone').grit).toBe(0);
    expect(give(exact, 'tobin', 'commendation').keystones).toBe(0);
  });

  it('nobody who is not a living named hero, and no thing the store does not sell', () => {
    const s = store([tobin()], { ossuary: [{ id: 'pella', name: 'Pella', named: true, star: 3, birthStar: 3, cause: 'floor', floor: 4, party: [], order: 1 }] });
    expect(giftRefusal(s, 'pella', 'whetstone')).toBe('hero');
    expect(giftRefusal(s, 'nobody', 'whetstone')).toBe('hero');
    expect(giftRefusal(s, 'tobin', 'a gold crown')).toBe('thing');
    expect(give(s, 'pella', 'whetstone')).toBe(s);
    expect(give(s, 'tobin', 'a gold crown')).toBe(s);
  });

  it('a hero who is refusing a climb takes nothing', () => {
    for (const refusing of [[{ why: 'low' as const }], [{ why: 'grief' as const, over: 'Pella' }]]) {
      const s = store([written('tobin', { refusing, morale: 15 })]);
      expect(giftRefusal(s, 'tobin', 'whetstone')).toBe('refusing');
      expect(give(s, 'tobin', 'whetstone')).toBe(s);
    }
  });

  it('a hero out on a climb takes nothing until the card is read', () => {
    const s = store([written('tobin', { stats: giant('x').stats }), written('mave')], { highestFloor: 6 });
    const going = step(s, { type: 'enterClimb', setup: setupOf(1, ['tobin'], 'tobin') });
    expect(going.climb).not.toBeNull();
    expect(giftRefusal(going, 'tobin', 'whetstone')).toBe('climbing');
    expect(give(going, 'tobin', 'whetstone')).toBe(going);
    // Someone at home can still have a gift.
    expect(giftRefusal(going, 'mave', 'coarse_salt')).toBeNull();
    const home = play(going, [{ type: 'climbSkip' }, { type: 'climbConclude' }]);
    expect(home.climb).toBeNull();
    expect(giftRefusal(home, 'tobin', 'whetstone')).not.toBe('climbing');
  });

  it('one gift a hero an island day, and a new day allows another', () => {
    const s = store([tobin(), written('mave')], { lastSeenDate: '2030-01-01' });
    const once = give(s, 'tobin', 'whetstone');
    expect(heroOf(once, 'tobin').giftDay).toBe(3);
    expect(giftRefusal(once, 'tobin', 'boiled_linen')).toBe('today');
    expect(give(once, 'tobin', 'boiled_linen')).toBe(once);
    // Another hero still can.
    expect(giftRefusal(once, 'mave', 'coarse_salt')).toBeNull();
    const next = away(once, 1);
    expect(next.day).toBe(4);
    expect(giftRefusal(next, 'tobin', 'boiled_linen')).toBeNull();
    expect(heroOf(give(next, 'tobin', 'boiled_linen'), 'tobin').giftDay).toBe(4);
  });

  it('a gift on day 0 of an old hero is still a first gift', () => {
    const s = store([tobin()], { day: 1 });
    expect(heroOf(give(s, 'tobin', 'whetstone'), 'tobin').giftDay).toBe(1);
  });
});

describe('mood, favour and progress', () => {
  it('a minded gift never takes a hero under 20, and never touches one already under it', () => {
    for (const [from, to] of [[25, 20], [22, 20], [20, 20], [60, 55]] as const) {
      const s = store([written('tobin', { morale: from })]);
      expect(heroOf(give(s, 'tobin', 'white_chalk'), 'tobin').morale, String(from)).toBe(to);
    }
    // A hero under 20 is refusing by then, so the store gives nothing. giveThing has no such check.
    const low = store([written('tobin', { morale: 19 })]);
    expect(heroOf(giveThing(low, 'tobin', 'paper')!, 'tobin').morale).toBe(19);
  });

  it('a minded gift at 20 starts no refusal, and a liked one stops at 100', () => {
    const s = store([written('tobin', { morale: 24 })]);
    const after = give(s, 'tobin', 'white_chalk');
    expect(heroOf(after, 'tobin').morale).toBe(20);
    expect(heroOf(after, 'tobin').refusing).toEqual([]);
    expect(heroOf(give(store([written('tobin', { morale: 99 })]), 'tobin', 'whetstone'), 'tobin').morale).toBe(100);
  });

  it('favour fills the bond to 3 and stops', () => {
    // Hesper likes iron: the whetstone is 800 Grit and brings 2 favour each time.
    let s = store([written('hesper', { bond: 0, favour: 0 })], { grit: 100_000 });
    const bonds: number[] = [];
    for (let i = 0; i < 12; i++) {
      s = giveThing(s, 'hesper', 'iron')!;
      bonds.push(heroOf(s, 'hesper').bond);
    }
    // 2, 4 makes bond 1 with 1 over; 3, 5 makes bond 2 with 0; 2, 4, 6, 8 makes bond 3.
    expect(bonds).toEqual([0, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3]);
    expect(FAVOUR_FILL).toEqual([3, 5, 8]);
    expect(heroOf(s, 'hesper').favour).toBe(0);
    // A bond above 3 is never lowered or raised by favour.
    const high = giveThing(store([written('hesper', { bond: 4 })]), 'hesper', 'iron')!;
    expect(heroOf(high, 'hesper').bond).toBe(4);
    expect(heroOf(high, 'hesper').favour).toBe(0);
  });

  it('favour by tier: 1, 2 and 3', () => {
    // Noemi likes herbs: fresh herbs for 300 Grit and a tonic for 25 Keystones. She likes cloth: socks for 800.
    const s = store([written('noemi')]);
    expect(heroOf(give(s, 'noemi', 'fresh_herbs'), 'noemi').favour).toBe(1);
    expect(heroOf(give(s, 'noemi', 'wool_socks'), 'noemi').favour).toBe(2);
    const t = heroOf(give(s, 'noemi', 'tonic'), 'noemi');
    // 3 favour fills the first step.
    expect([t.bond, t.favour]).toEqual([1, 0]);
  });

  it('the point of progress goes where a day at the track would put it, and ranks up as the track does', () => {
    // Noemi has two skills. The lower one is trained next.
    const def = castById('noemi')!;
    const [a, b] = def.skills.map((x) => x.id);
    const hero = written('noemi', { skillRanks: { [a]: 2, [b]: 1 }, skillProgress: { [a]: 0, [b]: 1 } });
    const s = store([hero]);
    expect(trainingTarget(hero, rankCap(s))).toBe(b);
    const after = heroOf(give(s, 'noemi', 'fresh_herbs'), 'noemi');
    // Rank 1 needs 2 points: 1 + 1 reaches rank 2 with 0 over.
    expect(after.skillRanks).toEqual({ [a]: 2, [b]: 2 });
    expect(after.skillProgress[b]).toBe(0);
    expect(after.skillProgress[a]).toBe(0);
  });

  it('respects the cap: a skill at its top rank gains nothing', () => {
    const def = castById('tobin')!;
    const id = def.skills[0].id;
    const hero = written('tobin', { skillRanks: { [id]: 5 }, skillProgress: { [id]: 0 } });
    const s = store([hero]);
    expect(rankCap(s)).toBe(5);
    const after = heroOf(give(s, 'tobin', 'whetstone'), 'tobin');
    expect(after.skillRanks[id]).toBe(5);
    expect(after.skillProgress[id]).toBe(0);
    // Mood and favour still come.
    expect(after.morale).toBe(63);
    expect(after.favour).toBe(2);
  });

  it('a hero with no skill shown yet still takes the mood and favour', () => {
    const after = heroOf(give(store([written('tobin', { skillRanks: {} })]), 'tobin', 'whetstone'), 'tobin');
    expect(after.skillRanks).toEqual({});
    expect(after.morale).toBe(63);
  });

  it('draws no dice', () => {
    const s = store([written('tobin'), written('mave')]);
    const a = give(give(s, 'tobin', 'whetstone'), 'mave', 'grit_purse');
    expect(a.rng).toEqual(s.rng);
    expect(giveThing(s, 'tobin', 'iron')!.rng).toEqual(s.rng);
  });

  it('the memory keeps 40 lines at most', () => {
    const full = Array.from({ length: 40 }, (_, i) => 'line ' + i);
    const after = heroOf(give(store([written('tobin', { memory: full })]), 'tobin', 'whetstone'), 'tobin');
    expect(after.memory).toHaveLength(40);
    expect(after.memory[39]).toContain('a good whetstone');
    expect(after.memory[0]).toBe('line 1');
  });
});

describe('giveThing', () => {
  it('buys the cheapest of a kind and gives it, with no day limit and without touching the day of the last gift', () => {
    const s = store([written('vida', { giftDay: 3 })]);
    expect(giftRefusal(s, 'vida', 'white_chalk')).toBe('today');
    const after = giveThing(s, 'vida', 'paper')!;
    const v = heroOf(after, 'vida');
    expect(after.grit).toBe(10_000 - 300);
    expect(v.giftDay).toBe(3);
    expect(v.giftsKnown).toEqual(['paper']);
    expect(v.morale).toBe(63);
    expect(v.favour).toBe(1);
    expect(v.memory).toEqual([GIFT_MEMORY.liked.replace('{thing}', 'a box of white chalk')]);
  });

  it('leaves an older day of the last gift as it was', () => {
    const s = store([written('vida', { giftDay: 1 })]);
    expect(heroOf(giveThing(s, 'vida', 'paper')!, 'vida').giftDay).toBe(1);
    // So a gift can still be given the same day.
    expect(giftRefusal(giveThing(s, 'vida', 'paper')!, 'vida', 'whetstone')).toBeNull();
  });

  it('gives null if the price cannot be paid or the kind is unknown', () => {
    expect(giveThing(store([written('vida')], { grit: 299 }), 'vida', 'paper')).toBeNull();
    expect(giveThing(store([written('everard')], { keystones: 24 }), 'everard', 'honours')).toBeNull();
    expect(giveThing(store([written('vida')]), 'vida', 'nothing')).toBeNull();
    expect(giveThing(store([written('vida')]), 'nobody', 'paper')).toBeNull();
  });

  it('a minded kind costs mood through the same rule', () => {
    const v = heroOf(giveThing(store([written('vida')]), 'vida', 'coin')!, 'vida');
    expect(v.morale).toBe(55);
    expect(v.giftsKnown).toEqual(['coin']);
  });

  it('a kind already known is not listed twice', () => {
    let s = store([written('vida')]);
    s = giveThing(s, 'vida', 'paper')!;
    s = giveThing(s, 'vida', 'paper')!;
    expect(heroOf(s, 'vida').giftsKnown).toEqual(['paper']);
  });
});

describe('the store opens with a clear of floor 5', () => {
  it('giftsOnDay adds the line only when the highest floor goes from under 5 to 5 or more', () => {
    const at = (n: number) => store([written('tobin')], { highestFloor: n });
    expect(giftsOnDay(at(5), at(4), 'clear').lines).toEqual([{ kind: 'opens', what: 'store' }]);
    expect(giftsOnDay(at(6), at(4), 'clear').lines).toEqual([{ kind: 'opens', what: 'store' }]);
    expect(giftsOnDay(at(6), at(5), 'clear').lines).toEqual([]);
    expect(giftsOnDay(at(4), at(3), 'clear').lines).toEqual([]);
    expect(giftsOnDay(at(5), at(5), 'away').lines).toEqual([]);
    const s = at(5);
    expect(giftsOnDay(s, at(4), 'clear').state).toBe(s);
  });

  it('a real first clear of floor 5 puts the line in the hall report, and a second clear does not', () => {
    const s = hall([giant('ana'), giant('bo', 'back'), giant('cy', 'medic')], 3, { highestFloor: 4, floorsKnown: [1, 2, 3, 4] });
    const after = runClimb(s, setupOf(5, ['ana', '', 'bo', 'cy'], 'ana'));
    expect(after.highestFloor).toBe(5);
    const report = after.reports[after.reports.length - 1];
    expect(report.lines).toContainEqual({ kind: 'opens', what: 'store' });
    const again = runClimb(play(after, [{ type: 'clearResult' }]), setupOf(5, ['ana', '', 'bo', 'cy'], 'ana'));
    expect(again.reports.flatMap((r) => r.lines).filter((l) => l.kind === 'opens' && l.what === 'store')).toHaveLength(1);
  });
});

describe('saves', () => {
  it('repairGifts keeps only known kinds, once each, and leaves a sound hero as it is', () => {
    const sound = written('tobin', { giftsKnown: ['iron', 'paper'] });
    expect(repairGifts(sound)).toBe(sound);
    const messy = { ...sound, giftsKnown: ['iron', 'gold', 'iron', 7, 'paper', null] as unknown as string[] };
    expect(repairGifts(messy).giftsKnown).toEqual(['iron', 'paper']);
    expect(repairGifts({ ...sound, giftsKnown: 'iron' as unknown as string[] }).giftsKnown).toEqual([]);
    expect(repairGifts({ ...sound, favour: -2, giftDay: 1.5 })).toMatchObject({ favour: 0, giftDay: 0 });
    // A second repair changes nothing.
    const once = repairGifts(messy);
    expect(repairGifts(once)).toBe(once);
    // Through the load path: a list of text with an unknown kind and a repeat.
    expect(withHeroDefaults({ ...sound, giftsKnown: ['iron', 'gold', 'iron', 'paper'] }).giftsKnown).toEqual(['iron', 'paper']);
  });

  it('a game after gifts loads back equal, twice', () => {
    let s = store([written('tobin'), written('vida')]);
    s = give(s, 'tobin', 'whetstone');
    s = give(s, 'vida', 'grit_purse');
    const once = loadGame(saveGame(s))!;
    expect(once).toEqual(s);
    expect(loadGame(saveGame(once))).toEqual(once);
  });

  it('a save with a damaged list of kinds loads with the list mended, and a second load is the same', () => {
    const s = store([written('tobin', { giftsKnown: ['iron'] })]);
    const text = saveGame(s).replace('"giftsKnown":["iron"]', '"giftsKnown":["iron","iron","wool"]');
    expect(text).toContain('"wool"');
    const a = loadGame(text)!;
    expect(heroOf(a, 'tobin').giftsKnown).toEqual(['iron']);
    expect(loadGame(saveGame(a))).toEqual(a);
  });

  it('an old save loads, takes a gift, and loads back equal', () => {
    const old = loadGame(readFileSync('tests/fixtures/old-save-floor6-cleared.json', 'utf8'))!;
    expect(old.highestFloor).toBeGreaterThanOrEqual(STORE_FLOOR);
    const hero = old.roster.find((h) => h.named && h.refusing.length === 0)!;
    expect(hero.giftsKnown).toEqual([]);
    expect(hero.giftDay).toBe(0);
    const thing = GIFTS.find((g) => giftRefusal(old, hero.id, g.id) === null)!;
    const after = give(old, hero.id, thing.id);
    expect(after).not.toBe(old);
    expect(heroOf(after, hero.id).giftDay).toBe(old.day);
    expect(loadGame(saveGame(after))).toEqual(after);
  });

  it('giftsAct leaves any other action alone', () => {
    const s = store([written('tobin')]);
    expect(giftsAct(s, { type: 'answerRequest', yes: true })).toBe(s);
  });
});

// ----- Low Mood --------------------------------------------------------------------------------------------------

const trio = (mood: number, extra: Partial<HeroState> = {}) => [makeHero('ana', 'front', 3, { morale: mood, ...extra }), makeHero('bo', 'back', 3), makeHero('cy', 'medic', 3)];
const slots = ['ana', '', 'bo', 'cy', ''];

function firstBlow(c: ClimbState, id: string): number | null {
  for (const l of c.log) {
    if (l.round < 1 || l.actor !== id || (l.kind !== 'strike' && l.kind !== 'skill')) continue;
    const m = /for (\d+)\./.exec(l.text);
    if (m) return Number(m[1]);
  }
  return null;
}

function toEnd(c: ClimbState): ClimbState {
  let x = c;
  for (let guard = 0; !x.done && guard < 200; guard++) x = x.pause ? stepClimb(x) : skipClimb(x);
  return x;
}

const heart = (c: ClimbState, name = 'Ana') => c.log.filter((l) => l.text === `${name} has little heart today.`).length;

describe('Low Mood in the fight', () => {
  it('the rule: floor 6 cleared, named, mood under 40', () => {
    const at = (floor: number, mood: number, named = true) => lowInFight(hall([], 1, { highestFloor: floor }), { ...makeHero('ana', 'front'), morale: mood, named });
    expect(LOW_MOOD_FIGHT).toBe(40);
    expect(at(6, 39)).toBe(true);
    expect(at(20, 0)).toBe(true);
    expect(at(6, 40)).toBe(false);
    expect(at(5, 39)).toBe(false);
    expect(at(6, 39, false)).toBe(false);
    // No bond changes it.
    expect(lowInFight(hall([], 1, { highestFloor: 6 }), makeHero('ana', 'front', 3, { morale: 10, bond: 5 }))).toBe(true);
  });

  it('a hero at 39 after floor 6 strikes a tenth softer, and the log says so once', () => {
    const plain = toEnd(startClimb(hall(trio(70), 1, { highestFloor: 6 }), setupOf(1, slots, 'ana')));
    const c = startClimb(hall(trio(39), 1, { highestFloor: 6 }), setupOf(1, slots, 'ana'));
    expect(heart(c)).toBe(1);
    expect(c.scratch.h0_m_soft).toBe(1);
    expect(c.scratch.h0_m_holdBack).toBe(1);
    const a = firstBlow(plain, 'ana')!;
    expect(a).toBeGreaterThan(5);
    expect(firstBlow(toEnd(c), 'ana')!).toBeLessThan(a);
  });

  it('a hero at 39 after floor 6 holds back from a Focus', () => {
    let astray = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const c = startClimb(hall(trio(39), seed, { highestFloor: 6 }), setupOf(1, slots, 'ana'));
      const focus = c.enemies[0].key;
      const after = stepClimb(c, { type: 'focus', enemy: focus });
      expect(after.log.filter((l) => l.text === 'Ana holds back.')).toHaveLength(1);
      expect(after.log.filter((l) => l.text === 'Bo holds back.')).toHaveLength(0);
      astray += after.log.filter((l) => l.round === 1 && l.actor === 'ana' && (l.kind === 'strike' || l.kind === 'skill') && l.target && l.target !== focus).length;
    }
    expect(astray).toBeGreaterThan(0);
  });

  it('at 40 nothing, and before floor 6 nothing', () => {
    for (const [mood, floor] of [[40, 6], [39, 5], [10, 5]] as const) {
      const plain = startClimb(hall(trio(70), 1, { highestFloor: floor }), setupOf(1, slots, 'ana'));
      const c = startClimb(hall(trio(mood), 1, { highestFloor: floor }), setupOf(1, slots, 'ana'));
      expect(heart(c), `${mood} ${floor}`).toBe(0);
      expect(c.scratch.h0_m_soft).toBeUndefined();
      expect(toEnd(c).log).toEqual(toEnd(plain).log);
      const focused = stepClimb(c, { type: 'focus', enemy: c.enemies[0].key });
      expect(focused.log.some((l) => l.text === 'Ana holds back.')).toBe(false);
    }
  });

  it('a spare hand never has Low Mood', () => {
    const roster = [{ ...makeHero('spare-0001', 'front', 1, { morale: 5 }), named: false, name: 'Spare hand' }, makeHero('bo', 'back', 3), makeHero('cy', 'medic', 3)];
    const c = startClimb(hall(roster, 1, { highestFloor: 6 }), setupOf(1, ['spare-0001', '', 'bo', 'cy'], 'bo'));
    expect(c.scratch.h0_m_soft).toBeUndefined();
  });

  it('the meal is eaten first: a meal that lifts a hero from 37 to 42 means no Low Mood', () => {
    const fed = hall(trio(37), 1, { highestFloor: 6, meal: true });
    const going = step(fed, { type: 'enterClimb', setup: setupOf(1, slots, 'ana') });
    expect(heroOf(going, 'ana').morale).toBe(42);
    expect(heart(going.climb!)).toBe(0);
    expect(going.climb!.scratch.h0_m_soft).toBeUndefined();
    // With no meal the same hero goes up with little heart.
    const hungry = step({ ...fed, meal: false }, { type: 'enterClimb', setup: setupOf(1, slots, 'ana') });
    expect(heroOf(hungry, 'ana').morale).toBe(37);
    expect(heart(hungry.climb!)).toBe(1);
  });

  it('a liked gift before the climb can lift a hero out of Low Mood', () => {
    const game = hall([written('tobin', { morale: 38 }), makeHero('bo', 'back', 3), makeHero('cy', 'medic', 3)], 1, { highestFloor: 6, grit: 1000, day: 2 });
    const tobinSlots = ['tobin', '', 'bo', 'cy', ''];
    expect(heart(step(game, { type: 'enterClimb', setup: setupOf(1, tobinSlots, 'tobin') }).climb!, 'Tobin Rudd')).toBe(1);
    const gifted = give(game, 'tobin', 'whetstone');
    expect(heroOf(gifted, 'tobin').morale).toBe(41);
    expect(heart(step(gifted, { type: 'enterClimb', setup: setupOf(1, tobinSlots, 'tobin') }).climb!, 'Tobin Rudd')).toBe(0);
  });
});
