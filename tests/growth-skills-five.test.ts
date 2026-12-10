// The five written skills that joined the fight: Dry Feet, Spring Hand, Slow Fall, Hold the Door and Taste the Drip.
// Each is played through startClimb and stepClimb in a real fight, with its log line, and each is shown to do nothing
// when its hero is not there. Fights are set up at the combat level, the way tests/growth-skills.test.ts does.

import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SKILL_PLAY, fillLine, joinedLate, passesOn } from '../src/data/skills';
import { couldPassOn } from '../src/engine/bonds';
import { TOLD_LIMIT, concludeClimb, startClimb, stepClimb } from '../src/engine/combat';
import { ENEMIES, floorByNumber } from '../src/engine/floors';
import { bind, bindPreview, loadGame, saveGame, step } from '../src/engine/game';
import { hiddenSkills } from '../src/engine/island';
import { rankCap, topRank, trainingTarget } from '../src/engine/progress';
import { GROWTH_FLOOR, WRITTEN_RANKS, doorRest, softenCut } from '../src/engine/skillGrowth';
import type { ClimbState, GameState, HeroState, LogLine } from '../src/engine/types';
import { giant, hall, makeHero, setupOf } from './helpers';

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const at = (c: ClimbState, id: string) => c.heroes.findIndex((h) => h.id === id);
const lines = (c: ClimbState) => c.log.map((l) => l.text);
const line = (id: string, name: string, extra: { target?: string; n?: number } = {}) => fillLine(SKILL_PLAY[id].line, { name, ...extra });
const count = (c: ClimbState, text: string) => lines(c).filter((t) => t === text).length;

function craft(c: ClimbState, change: (x: ClimbState) => void): ClimbState {
  const x = clone(c);
  change(x);
  return x;
}

/** A climb on a floor. Growth is awake when floor 6 is cleared. */
function begin(floor: number, roster: HeroState[], slots: string[], seed = 1, awake = false): ClimbState {
  const leader = slots.find((id) => id && roster.find((h) => h.id === id)?.named)!;
  return startClimb(hall(roster, seed, { highestFloor: awake ? GROWTH_FLOOR : 0 }), setupOf(floor, slots, leader));
}

/** A giant who holds these skills. */
const big = (id: string, role: HeroState['role'], skillRanks: Record<string, number> = {}) => ({ ...giant(id, role), skillRanks });

/** Plays floor 10 to the break between its two stages. Every shape of the first stage breaks at one blow. */
function toBreak(c: ClimbState): ClimbState {
  let x = craft(c, (y) => y.enemies.forEach((e) => (e.hp = 1)));
  for (let i = 0; i < 40 && x.pause !== 'break'; i++) x = stepClimb(x);
  if (x.pause !== 'break') throw new Error('The break never came.');
  return x;
}

/** The lines of one round. */
const roundOf = (c: ClimbState, round: number) => c.log.filter((l) => l.round === round);

/** A hero's own miss in these lines. */
const heroMisses = (ls: LogLine[], c: ClimbState) => ls.filter((l) => l.kind === 'strike' && l.text.endsWith('and misses.') && c.heroes.some((h) => h.id === l.actor));

// ----- the data -----------------------------------------------------------------------

describe('the five in the data', () => {
  const FIVE = ['ambrose_dry_feet', 'kit_spring_hand', 'pella_slow_fall', 'fergus_hold_the_door', 'wenna_taste_the_drip'];

  it('each has a play entry with a log line naming the hero and no first use line', () => {
    for (const id of FIVE) {
      expect(SKILL_PLAY[id], id).toBeDefined();
      expect(SKILL_PLAY[id].line).toContain('{name}');
      expect(SKILL_PLAY[id].first, id).toBeUndefined();
      expect(joinedLate(id)).toBe(true);
    }
    expect(SKILL_PLAY.ambrose_dry_feet.effect).toEqual({ kind: 'endure', rounds: 2 });
    expect(SKILL_PLAY.kit_spring_hand.effect).toEqual({ kind: 'steady', rounds: 1 });
    expect(SKILL_PLAY.pella_slow_fall.effect).toEqual({ kind: 'soften', cut: 0.6 });
    expect(SKILL_PLAY.fergus_hold_the_door.effect).toEqual({ kind: 'door', rounds: 3, rest: 2 });
    expect(SKILL_PLAY.wenna_taste_the_drip.effect).toEqual({ kind: 'first' });
    // The skills that were in the fight before are not among them.
    for (const id of ['joss_sure_knot', 'joss_lifeline', 'fergus_next_watch', 'wenna_long_night']) expect(joinedLate(id)).toBe(false);
  });

  it('three of them never rank, and two grow by a small table', () => {
    expect(topRank('ambrose_dry_feet', 10)).toBe(1);
    expect(topRank('kit_spring_hand', 10)).toBe(1);
    expect(topRank('wenna_taste_the_drip', 10)).toBe(1);
    expect(topRank('pella_slow_fall', 7)).toBe(7);
    expect(topRank('fergus_hold_the_door', 7)).toBe(7);
    // Slow Fall: six tenths, three more in 100 a rank, never past three quarters.
    expect(softenCut(0.6, 1)).toBeCloseTo(0.6);
    expect(softenCut(0.6, 2)).toBeCloseTo(0.63);
    expect(softenCut(0.6, 5)).toBeCloseTo(0.72);
    expect(softenCut(0.6, 6)).toBeCloseTo(0.75);
    expect(softenCut(0.6, 10)).toBeCloseTo(0.75);
    // Hold the Door: two lost turns, one from rank 5.
    expect([1, 4, 5, 10].map((r) => doorRest(2, r))).toEqual([2, 2, 1, 1]);
    expect(WRITTEN_RANKS.door.from).toBe(5);
  });

  it('the track trains Slow Fall and Hold the Door, and never the three that do not rank', () => {
    const pella = makeHero('pella', 'medic', 3, { skillRanks: { pella_slow_fall: 1, pella_dead_weight: 2 } });
    expect(trainingTarget(pella, 5)).toBe('pella_slow_fall');
    const wenna = makeHero('wenna', 'caster', 5, { skillRanks: { wenna_salt_poultice: 3, wenna_taste_the_drip: 1, wenna_long_night: 3 } });
    expect(trainingTarget(wenna, 5)).toBe('wenna_salt_poultice');
  });

  it('none of the five waits at the track to be shown', () => {
    // A hero made by hand without them: the track has nothing hidden to show.
    expect(hiddenSkills(makeHero('fergus', 'front', 4, { skillRanks: { fergus_gate_shove: 1, fergus_next_watch: 1 } }))).toEqual([]);
    expect(hiddenSkills(makeHero('kit', 'back', 3, { skillRanks: { kit_dark_shot: 1 } }))).toEqual([]);
    // Joss's knot is not one of the five, and still waits as before.
    expect(hiddenSkills(makeHero('joss', 'scout', 3, { skillRanks: { joss_lifeline: 1 } }))).toEqual(['joss_sure_knot']);
  });
});

// ----- Dry Feet ------------------------------------------------------------------------

describe('Dry Feet', () => {
  const ambrose = () => big('ambrose', 'front', { ambrose_form_the_line: 1, ambrose_dry_feet: 1 });

  it('makes the stay on a floor 2 rounds longer, and the log tells the longer count', () => {
    const c = begin(1, [ambrose(), big('ana', 'front')], ['ambrose', 'ana'], 1);
    expect(c.scratch.limit).toBe(floorByNumber(1)!.maxRounds + 2);
    expect(lines(c)).toContain(line('ambrose_dry_feet', 'Ambrose', { n: 2 }));
    expect(lines(c)).toContain(`The party can stay ${floorByNumber(1)!.maxRounds + 2} rounds here. Then it has to fall back.`);
    // The pace line comes before the told count.
    expect(lines(c).indexOf(line('ambrose_dry_feet', 'Ambrose', { n: 2 }))).toBeLessThan(lines(c).findIndex((t) => t.startsWith('The party can stay')));
    expect(c.heroes[at(c, 'ambrose')].skills!.find((s) => s.id === 'ambrose_dry_feet')!.used).toBe(1);
  });

  it('does nothing when Ambrose is not there, or does not hold it', () => {
    const without = begin(1, [big('ana', 'front')], ['ana'], 1);
    expect(without.scratch.limit).toBe(floorByNumber(1)!.maxRounds);
    expect(lines(without).some((t) => t.includes('easy pace'))).toBe(false);
    const bare = begin(1, [big('ambrose', 'front', { ambrose_form_the_line: 1 })], ['ambrose'], 1);
    expect(bare.scratch.limit).toBe(floorByNumber(1)!.maxRounds);
  });

  it('a party that falls back at the end of the longer count falls back then, not 2 rounds sooner', () => {
    // A wall that nothing breaks: the floor can only end on its count.
    const c = craft(begin(1, [ambrose()], ['ambrose'], 3), (x) => {
      for (const e of x.enemies) e.hp = e.maxHp = 1_000_000;
      x.heroes[0].hp = x.heroes[0].maxHp = 1_000_000;
    });
    let x = c;
    for (let i = 0; i < 60 && !x.done; i++) x = stepClimb(x);
    expect(x.done).toBe(true);
    expect(x.round).toBe(floorByNumber(1)!.maxRounds + 2);
    expect(x.scratch.timedOut).toBe(1);
  });

  it('does not lengthen the way out of an escape floor', () => {
    // Floor 13 is an escape: the way out stays open 6 rounds with or without him.
    const floor = floorByNumber(13)!;
    expect(floor.mission).toBe('escape');
    const c = begin(13, [ambrose(), big('ana', 'front')], ['ambrose', 'ana'], 1);
    const plain = begin(13, [big('ana', 'front')], ['ana'], 1);
    expect(lines(c)).toContain(`The way out stays open for ${floor.roundsTarget} rounds.`);
    expect(lines(plain)).toContain(`The way out stays open for ${floor.roundsTarget} rounds.`);
    expect(c.scratch.limit).toBe(floor.maxRounds + 2);
  });

  it('makes the second stage longer too if he stands at the break, and not if he is down', () => {
    const second = floorByNumber(10)!.second!.maxRounds;
    const party = [ambrose(), big('ana', 'front'), big('bo', 'back')];
    const up = toBreak(begin(10, party, ['ambrose', 'ana', 'bo'], 1));
    expect(up.scratch.limit).toBe(second + 2);
    // 21 rounds is long enough that the game does not tell it, as with every floor of 20 rounds or more.
    expect(second + 2).toBeGreaterThanOrEqual(TOLD_LIMIT);
    expect(lines(up).some((t) => t.startsWith('The party can stay') && t.includes(String(second)))).toBe(false);
    expect(count(up, line('ambrose_dry_feet', 'Ambrose', { n: 2 }))).toBe(2);

    // Down before the first stage ends: the second stage keeps its own count.
    const down = toBreak(craft(begin(10, party, ['ambrose', 'ana', 'bo'], 1), (x) => {
      x.heroes[at(x, 'ambrose')].downed = true;
      x.heroes[at(x, 'ambrose')].hp = 0;
    }));
    expect(down.scratch.limit).toBe(second);
    expect(lines(down)).toContain(`The party can stay ${second} rounds here. Then it has to fall back.`);
  });

  it('two holders do not add up', () => {
    // Nobody but Ambrose holds it, so a second holder is made by hand in the climb.
    const c = begin(10, [ambrose(), big('ana', 'front')], ['ambrose', 'ana'], 1);
    const twice = craft(c, (x) => x.heroes[at(x, 'ana')].skills!.push({ id: 'ambrose_dry_feet', rank: 1, hidden: false, used: 0 }));
    expect(toBreak(twice).scratch.limit).toBe(floorByNumber(10)!.second!.maxRounds + 2);
  });
});

// ----- Spring Hand ---------------------------------------------------------------------

describe('Spring Hand', () => {
  /** The first round of the second stage of floor 10, with every hero slow, so blows miss often. */
  function firstRound(withKit: boolean, seed: number, extraRounds = 0): ClimbState {
    const kit = big('kit', 'back', withKit ? { kit_dark_shot: 1, kit_spring_hand: 1 } : { kit_dark_shot: 1 });
    // Tobin's wedge and Everard's press are skills of their own that roll to hit, so both kinds of blow are in play.
    const party = [big('tobin', 'front', { tobin_set_wedge: 1 }), big('bo', 'front'), kit, big('everard', 'caster', { everard_measured_press: 1, everard_true_eye: 1 })];
    let x = toBreak(begin(10, party, ['tobin', 'bo', 'kit', 'everard'], seed));
    x = craft(x, (y) => {
      y.heroes.forEach((_, i) => (y.scratch[`h${i}_agi`] = 0));
      for (const e of y.enemies) if (e.alive) e.hp = e.maxHp = 1_000_000;
    });
    for (let i = 0; i <= extraRounds; i++) x = stepClimb(x);
    return x;
  }

  it('at the break, Kit says so, and in the first round of the second stage no hero misses', () => {
    let missedWithout = 0;
    let ownBlows = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const kept = firstRound(true, seed);
      expect(lines(kept)).toContain(line('kit_spring_hand', 'Kit'));
      expect(kept.scratch.steady).toBe(1);
      expect(heroMisses(roundOf(kept, kept.round), kept), `seed ${seed}`).toEqual([]);
      const plain = firstRound(false, seed);
      expect(plain.scratch.steady).toBeUndefined();
      missedWithout += heroMisses(roundOf(plain, plain.round), plain).length;
      const own = (l: LogLine) => l.kind === 'skill' && (l.actor === 'tobin' || l.actor === 'everard') && !l.text.includes('misses');
      ownBlows += roundOf(kept, kept.round).filter(own).length;
    }
    // Without him the same slow heroes miss now and then, so the round above really had misses to take away.
    expect(missedWithout).toBeGreaterThan(0);
    // And skills of their own were used in that round too, and none of them missed.
    expect(ownBlows).toBeGreaterThan(0);
  });

  it('holds for one round only', () => {
    let later = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const x = firstRound(true, seed, 2);
      later += heroMisses(roundOf(x, x.round), x).length + heroMisses(roundOf(x, x.round - 1), x).length;
    }
    expect(later).toBeGreaterThan(0);
  });

  it('does nothing in the first stage, or if Kit is down at the break', () => {
    const kit = big('kit', 'back', { kit_dark_shot: 1, kit_spring_hand: 1 });
    const c = begin(10, [big('ana', 'front'), kit], ['ana', '', 'kit'], 1);
    expect(c.scratch.steady).toBeUndefined();
    const down = toBreak(craft(c, (x) => {
      x.heroes[at(x, 'kit')].downed = true;
      x.heroes[at(x, 'kit')].hp = 0;
    }));
    expect(down.scratch.steady).toBeUndefined();
    expect(lines(down)).not.toContain(line('kit_spring_hand', 'Kit'));
  });
});

// ----- Slow Fall -----------------------------------------------------------------------

describe('Slow Fall', () => {
  const pella = (rank = 1) => big('pella', 'medic', { pella_slow_fall: rank, pella_dead_weight: 1 });

  /**
   * At the break of floor 10 only the great stone is left, and everyone has no stamina and 180 health: its ordinary
   * blow of 40 is under a quarter, and its heavy blow of 48 is a quarter or more.
   */
  function stoneOnly(party: HeroState[], slots: string[], seed = 1): ClimbState {
    const x = toBreak(begin(10, party, slots, seed));
    return craft(x, (y) => {
      y.heroes.forEach((h, i) => {
        y.scratch[`h${i}_sta`] = 0;
        h.hp = h.maxHp = 180;
      });
      for (const e of y.enemies) {
        if (!e.alive) continue;
        if (e.key.startsWith('capstone')) e.hp = e.maxHp = 1_000_000;
        else e.alive = false;
      }
    });
  }

  it('takes six tenths out of a keeper\'s heavy blow on an ally, once a climb', () => {
    expect(ENEMIES.capstone.attack * ENEMIES.capstone.charge!.power).toBe(48);
    let x = stoneOnly([pella(), big('ana', 'front'), big('bo', 'front')], ['ana', 'bo', 'pella']);
    const lands = ENEMIES.capstone.charge!.lands;
    for (let i = 0; i < 12 && !lines(x).includes(lands); i++) x = stepClimb(x);
    expect(lines(x)).toContain(lands);
    const after = lines(x).slice(lines(x).indexOf(lands));
    // The first one the stone rolls over is caught: 48 less six tenths is 19.
    expect(after[1]).toBe(line('pella_slow_fall', 'Pella', { target: 'Ana' }));
    expect(after[2]).toBe('Ana takes 19.');
    expect(after[3]).toBe('Bo takes 48. A hard hit.');
    // Pella herself takes it in full: she catches others.
    expect(after).toContain('Pella takes 48. A hard hit.');
    // Once a climb: the next heavy blow lands in full on everyone.
    const once = lines(x).length;
    for (let i = 0; i < 12 && lines(x).filter((t) => t === lands).length < 2; i++) x = stepClimb(x);
    const second = lines(x).slice(once);
    expect(second).toContain(lands);
    expect(second.some((t) => t.includes('catches the weight'))).toBe(false);
    expect(second).toContain('Ana takes 48. A hard hit.');
  });

  it('does not catch a blow on Pella herself', () => {
    // Pella stands first, so the stone rolls over her first. She takes it in full, and catches it for Ana after.
    let x = stoneOnly([pella(), big('ana', 'front')], ['pella', 'ana']);
    const lands = ENEMIES.capstone.charge!.lands;
    for (let i = 0; i < 12 && !lines(x).includes(lands); i++) x = stepClimb(x);
    const after = lines(x).slice(lines(x).indexOf(lands));
    expect(after.slice(1, 4)).toEqual(['Pella takes 48. A hard hit.', line('pella_slow_fall', 'Pella', { target: 'Ana' }), 'Ana takes 19.']);
  });

  it('a higher rank catches more of it', () => {
    let x = stoneOnly([pella(6), big('ana', 'front')], ['ana', '', 'pella']);
    const lands = ENEMIES.capstone.charge!.lands;
    for (let i = 0; i < 12 && !lines(x).includes(lands); i++) x = stepClimb(x);
    // Three quarters out of 48 leaves 12.
    expect(lines(x)).toContain('Ana takes 12.');
  });

  it('leaves alone a blow under a quarter of the health, and is not a move she picks', () => {
    // Deep health: no blow is ever a quarter of it.
    let x = craft(begin(1, [pella(), big('ana', 'front')], ['ana', '', 'pella'], 2), (y) => {
      for (const h of y.heroes) h.hp = h.maxHp = 100_000;
      for (const e of y.enemies) e.hp = e.maxHp = 1_000_000;
    });
    for (let i = 0; i < 30 && !x.done; i++) x = stepClimb(x);
    expect(lines(x).some((t) => t.includes('catches the weight'))).toBe(false);
    expect(x.heroes[at(x, 'pella')].skills!.find((s) => s.id === 'pella_slow_fall')!.used).toBe(0);
  });

  it('catches an ordinary hard blow too, and nothing when she is down or not there', () => {
    // On floor 1 with no stamina and 60 health, an ordinary hit of a quarter or more comes soon enough.
    const thin = (c: ClimbState) => craft(c, (y) => {
      y.heroes.forEach((h, i) => {
        y.scratch[`h${i}_sta`] = 0;
        h.hp = h.maxHp = 60;
      });
      for (const e of y.enemies) e.hp = e.maxHp = 1_000_000;
    });
    let x = thin(begin(1, [pella(), big('ana', 'front')], ['ana', '', 'pella'], 1));
    for (let i = 0; i < 20 && !lines(x).includes(line('pella_slow_fall', 'Pella', { target: 'Ana' })); i++) x = stepClimb(x);
    expect(lines(x)).toContain(line('pella_slow_fall', 'Pella', { target: 'Ana' }));

    let down = thin(begin(1, [pella(), big('ana', 'front')], ['ana', '', 'pella'], 1));
    down = craft(down, (y) => {
      y.heroes[at(y, 'pella')].downed = true;
      y.heroes[at(y, 'pella')].hp = 0;
    });
    for (let i = 0; i < 20 && !down.done; i++) down = stepClimb(down);
    expect(lines(down).some((t) => t.includes('catches the weight'))).toBe(false);
  });
});

// ----- Hold the Door -------------------------------------------------------------------

describe('Hold the Door', () => {
  const fergus = (rank = 1) => big('fergus', 'front', { fergus_gate_shove: 1, fergus_next_watch: 1, fergus_hold_the_door: rank });

  /** Floor 1 with enemies that never break and Ana at four tenths of her health, so an ally is under half from the start. */
  function hurtAna(f: HeroState, seed = 1, awake = false): ClimbState {
    return craft(begin(1, [f, big('ana', 'front'), big('bo', 'back'), big('cy', 'back')], ['fergus', 'ana', 'bo', 'cy'], seed, awake), (y) => {
      for (const e of y.enemies) e.hp = e.maxHp = 1_000_000;
      for (const h of y.heroes) h.hp = h.maxHp = 1_000_000;
      y.heroes[at(y, 'ana')].hp = 400_000;
    });
  }

  it('sends every single blow meant for someone else to Fergus for 3 rounds, then costs him 2 turns', () => {
    let x = hurtAna(fergus());
    const held = line('fergus_hold_the_door', 'Fergus');
    for (let i = 0; i < 3 && !lines(x).includes(held); i++) x = stepClimb(x);
    expect(lines(x)).toContain(held);
    const from = x.round;
    const i = at(x, 'fergus');
    expect(x.heroes[i].skills!.find((s) => s.id === 'fergus_hold_the_door')!.used).toBe(1);
    // Play the round he held it in and two more: no single blow lands on the others.
    for (let k = 0; k < 2; k++) x = stepClimb(x);
    const during = x.log.filter((l) => l.round >= from && l.round <= from + 2);
    const startAt = during.findIndex((l) => l.text === held);
    const after = during.slice(startAt + 1);
    const onOthers = after.filter((l) => l.kind === 'hurt' && l.actor !== 'fergus');
    expect(onOthers).toEqual([]);
    expect(after.some((l) => l.text.startsWith('Fergus takes the blow meant for'))).toBe(true);
    // Then he loses his next 2 turns, and acts after that.
    const spent = fillLine(SKILL_PLAY.fergus_hold_the_door.spent!, { name: 'Fergus' });
    for (let k = 0; k < 4; k++) x = stepClimb(x);
    expect(count(x, spent)).toBe(2);
    const lastSpent = x.log.filter((l) => l.text === spent).map((l) => l.round);
    expect(lastSpent[0]).toBe(from + 3);
    expect(x.log.some((l) => l.round > lastSpent[1] && l.actor === 'fergus' && (l.kind === 'strike' || l.kind === 'skill'))).toBe(true);
    // Blows on the others land again.
    expect(x.log.some((l) => l.round > from + 2 && l.kind === 'hurt' && l.actor !== 'fergus')).toBe(true);
  });

  it('is once a climb', () => {
    let x = hurtAna(fergus());
    for (let i = 0; i < 12 && !x.done; i++) {
      x = stepClimb(x);
      x = craft(x, (y) => (y.heroes[at(y, 'ana')].hp = 400_000));
    }
    expect(count(x, line('fergus_hold_the_door', 'Fergus'))).toBe(1);
  });

  it('waits until someone else is under half', () => {
    // Ana at six tenths is hurt, but not under half.
    let x = craft(hurtAna(fergus()), (y) => (y.heroes[at(y, 'ana')].hp = 600_000));
    for (let i = 0; i < 6; i++) x = stepClimb(x);
    expect(lines(x)).not.toContain(line('fergus_hold_the_door', 'Fergus'));
  });

  it('ends when he goes down', () => {
    let x = hurtAna(fergus());
    for (let i = 0; i < 3 && !lines(x).includes(line('fergus_hold_the_door', 'Fergus')); i++) x = stepClimb(x);
    x = craft(x, (y) => (y.heroes[at(y, 'fergus')].hp = 1));
    // His one point goes at the first blow that reaches him.
    for (let i = 0; i < 3 && !x.heroes[at(x, 'fergus')].downed; i++) x = stepClimb(x);
    expect(x.heroes[at(x, 'fergus')].downed).toBe(true);
    expect(x.scratch.doorLeft).toBe(0);
    x = stepClimb(x);
    expect(x.log.filter((l) => l.round === x.round).some((l) => l.text.startsWith('Fergus takes the blow'))).toBe(false);
  });

  it('a door of rank 5 costs one turn once floor 6 is cleared, and two before', () => {
    const spent = fillLine(SKILL_PLAY.fergus_hold_the_door.spent!, { name: 'Fergus' });
    const play = (awake: boolean) => {
      let x = hurtAna(fergus(5), 1, awake);
      for (let i = 0; i < 10; i++) x = stepClimb(x);
      return count(x, spent);
    };
    expect(play(true)).toBe(1);
    expect(play(false)).toBe(2);
  });

  it('does nothing when Fergus does not hold it', () => {
    let x = hurtAna(big('fergus', 'front', { fergus_gate_shove: 1, fergus_next_watch: 1 }));
    for (let i = 0; i < 6; i++) x = stepClimb(x);
    expect(lines(x).some((t) => t.includes('tall shield in the gap'))).toBe(false);
    expect(x.scratch.doorBy).toBeUndefined();
  });
});

// ----- Taste the Drip ------------------------------------------------------------------

describe('Taste the Drip', () => {
  const wenna = () => big('wenna', 'caster', { wenna_salt_poultice: 1, wenna_taste_the_drip: 1, wenna_long_night: 1 });

  /** Heroes with no agility, so on their own they move after every shape, and shapes that never break. */
  const slow = (c: ClimbState) => craft(c, (y) => {
    y.heroes.forEach((_, i) => (y.scratch[`h${i}_agi`] = 0));
    for (const e of y.enemies) e.hp = e.maxHp = 1_000_000;
  });

  it('on a floor that is not dark, slow heroes still move before the Press in the first round', () => {
    let shapesFirst = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const c = stepClimb(slow(begin(1, [wenna(), big('ana', 'front'), big('bo', 'back')], ['ana', '', 'bo', 'wenna'], seed)));
      const o = order(c);
      expect(o.heroLast).toBeGreaterThanOrEqual(0);
      if (o.shapeActs >= 0) expect(o.heroLast, `seed ${seed}`).toBeLessThan(o.shapeActs);
      // Without her, on the same floor, the shapes move first.
      const p = order(stepClimb(slow(begin(1, [big('ana', 'front'), big('bo', 'back')], ['ana', '', 'bo'], seed))));
      if (p.shapeActs >= 0 && p.shapeActs < p.heroLast) shapesFirst += 1;
    }
    expect(shapesFirst).toBeGreaterThan(0);
  });

  /** Where in round 1 the first shape acted, and where the last hero did. */
  function order(c: ClimbState) {
    const first = roundOf(c, 1);
    const ids = new Set(c.heroes.map((h) => h.id));
    const shapeActs = first.findIndex((l) => (l.kind === 'hurt') || (l.kind === 'scene' && !!l.actor && !ids.has(l.actor)));
    let heroLast = -1;
    first.forEach((l, k) => {
      if ((l.kind === 'strike' || l.kind === 'skill' || l.kind === 'enemyDown') && l.actor && ids.has(l.actor) && l.text !== line('wenna_taste_the_drip', 'Wenna')) heroLast = k;
    });
    return { shapeActs, heroLast };
  }

  it('beats the dark: in the first round every hero acts before the Press', () => {
    // Floor 7 is dark, and nobody in the party is a scout.
    expect(floorByNumber(7)!.rule).toBe('dark');
    for (let seed = 1; seed <= 10; seed++) {
      const c = stepClimb(slow(begin(7, [wenna(), big('ana', 'front'), big('bo', 'back')], ['ana', '', 'bo', 'wenna'], seed)));
      expect(lines(c)).toContain(line('wenna_taste_the_drip', 'Wenna'));
      const o = order(c);
      expect(o.heroLast, `seed ${seed}`).toBeGreaterThanOrEqual(0);
      if (o.shapeActs >= 0) expect(o.heroLast, `seed ${seed}`).toBeLessThan(o.shapeActs);
    }
  });

  it('without her the dark rule holds: the Press moves first', () => {
    let first = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const c = stepClimb(slow(begin(7, [big('ana', 'front'), big('bo', 'back')], ['ana', '', 'bo'], seed)));
      const o = order(c);
      if (o.shapeActs >= 0 && o.shapeActs < o.heroLast) first += 1;
    }
    expect(first).toBeGreaterThan(0);
  });

  it('acts in the first round of each stage and not after, and not when she is down', () => {
    const party = [wenna(), big('ana', 'front'), big('bo', 'back')];
    let x = begin(10, party, ['ana', '', 'bo', 'wenna'], 1);
    x = stepClimb(x);
    expect(count(x, line('wenna_taste_the_drip', 'Wenna'))).toBe(1);
    x = toBreak(x);
    expect(count(x, line('wenna_taste_the_drip', 'Wenna'))).toBe(1);
    x = stepClimb(x);
    expect(count(x, line('wenna_taste_the_drip', 'Wenna'))).toBe(2);
    x = stepClimb(x);
    expect(count(x, line('wenna_taste_the_drip', 'Wenna'))).toBe(2);

    let down = craft(begin(10, party, ['ana', '', 'bo', 'wenna'], 1), (y) => {
      y.heroes[at(y, 'wenna')].downed = true;
      y.heroes[at(y, 'wenna')].hp = 0;
    });
    down = stepClimb(down);
    expect(lines(down)).not.toContain(line('wenna_taste_the_drip', 'Wenna'));
  });
});

// ----- none of the five is an ordinary move ----------------------------------------------

describe('none of the five is picked as a turn move', () => {
  it('in a long fight where nothing calls for them, only the passives and the first round speak', () => {
    const party = [
      big('ambrose', 'front', { ambrose_form_the_line: 1, ambrose_dry_feet: 1 }),
      big('fergus', 'front', { fergus_gate_shove: 1, fergus_next_watch: 1, fergus_hold_the_door: 1 }),
      big('kit', 'back', { kit_dark_shot: 1, kit_spring_hand: 1 }),
      big('pella', 'medic', { pella_slow_fall: 1, pella_dead_weight: 1 }),
      big('wenna', 'caster', { wenna_salt_poultice: 1, wenna_taste_the_drip: 1, wenna_long_night: 1 }),
    ];
    let x = craft(begin(1, party, ['ambrose', 'fergus', 'kit', 'pella', 'wenna'], 4), (y) => {
      for (const h of y.heroes) h.hp = h.maxHp = 1_000_000;
      for (const e of y.enemies) e.hp = e.maxHp = 1_000_000;
    });
    for (let i = 0; i < 11 && !x.done; i++) x = stepClimb(x);
    const used = (id: string) => x.heroes.flatMap((h) => h.skills ?? []).find((s) => s.id === id)!.used;
    expect(used('ambrose_dry_feet')).toBe(1);
    expect(used('kit_spring_hand')).toBe(0);
    expect(used('pella_slow_fall')).toBe(0);
    expect(used('fergus_hold_the_door')).toBe(0);
    expect(used('wenna_taste_the_drip')).toBe(1);
  });
});

// ----- binding --------------------------------------------------------------------------

describe('the five never pass in a binding', () => {
  it('only the kinds that passed before can pass', () => {
    expect(passesOn('joss_sure_knot')).toBe(true);
    expect(passesOn('joss_lifeline')).toBe(true);
    for (const id of ['ambrose_dry_feet', 'kit_spring_hand', 'pella_slow_fall', 'fergus_hold_the_door', 'wenna_taste_the_drip']) expect(passesOn(id)).toBe(false);
    const host = makeHero('ana', 'front', 3, { level: 20 });
    expect(couldPassOn(host, makeHero('ambrose', 'front', 3, { skillRanks: { ambrose_dry_feet: 1 } }))).toEqual([]);
    expect(couldPassOn(host, makeHero('kit', 'back', 3, { skillRanks: { kit_spring_hand: 1 } }))).toEqual([]);
  });

  it('a binding with Ambrose and Kit as donors draws the shared dice exactly as the recorded one did', () => {
    // Recorded on the build before the five joined the fight: the same games, the same bindings, the same ends.
    // Joss is a third donor whose knot can pass, so each binding draws for him, and any draw for Ambrose or Kit would show.
    const recorded = JSON.parse(readFileSync('tests/fixtures/growth-skills-binding.json', 'utf8')) as { seed: number }[];
    expect(recorded).toHaveLength(8);
    let passed = 0;
    for (const want of recorded) {
      const host = makeHero('tobin', 'front', 3, { level: 2, skillRanks: { tobin_set_wedge: 1 } });
      const ambrose = makeHero('ambrose', 'front', 3, { level: 9, skillRanks: { ambrose_form_the_line: 1, ambrose_dry_feet: 1 } });
      const kit = makeHero('kit', 'back', 3, { level: 9, skillRanks: { kit_dark_shot: 1, kit_spring_hand: 1 } });
      const joss = makeHero('joss', 'scout', 3, { level: 9, skillRanks: { joss_lifeline: 1, joss_sure_knot: 1 } });
      const s = hall([host, ambrose, kit, joss], want.seed);
      const preview = bindPreview(s, 'tobin', ['ambrose', 'kit', 'joss']);
      expect(preview!.mayPassOn).toEqual([
        { donorId: 'ambrose', passives: [] }, { donorId: 'kit', passives: [] }, { donorId: 'joss', passives: ['joss_sure_knot'] },
      ]);
      const after = bind(s, 'tobin', ['ambrose', 'kit', 'joss']);
      const tobin = after.roster.find((h) => h.id === 'tobin')!;
      expect({ seed: want.seed, rngBefore: s.rng.s, rng: after.rng.s, inherited: tobin.inherited, level: tobin.level, stats: tobin.stats }).toEqual(want);
      if (tobin.inherited.length) passed += 1;
    }
    // Some of the recorded bindings passed the knot on, so the pass roll was really drawn.
    expect(passed).toBeGreaterThan(0);
  });
});

// ----- saves -----------------------------------------------------------------------------

describe('old saves and a climb saved by the old build', () => {
  it('the old fixture saves load with the five held as they were, and nothing in them changes', () => {
    const files = readdirSync('tests/fixtures').filter((f) => f.startsWith('old-save-') && f.endsWith('.json'));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const text = readFileSync(`tests/fixtures/${f}`, 'utf8');
      const loaded = loadGame(text);
      expect(loaded, f).not.toBeNull();
      const again = loadGame(saveGame(loaded!));
      expect(again, f).toEqual(loaded);
      const raw = JSON.parse(text) as { roster?: { id: string; skillRanks: Record<string, number> }[] };
      for (const h of raw.roster ?? []) {
        const got = loaded!.roster.find((x) => x.id === h.id);
        if (!got) continue;
        for (const id of ['ambrose_dry_feet', 'kit_spring_hand', 'pella_slow_fall', 'fergus_hold_the_door', 'wenna_taste_the_drip']) {
          expect(got.skillRanks[id], `${f} ${h.id} ${id}`).toBe(h.skillRanks?.[id]);
        }
      }
    }
  });

  it('a climb saved before the five joined plays on with none of them', () => {
    // The old build never copied the five into a climb. Such a climb has none of them, and plays to its end.
    const party = [
      big('ambrose', 'front', { ambrose_form_the_line: 1, ambrose_dry_feet: 1 }),
      big('kit', 'back', { kit_dark_shot: 1, kit_spring_hand: 1 }),
      big('wenna', 'caster', { wenna_salt_poultice: 1, wenna_taste_the_drip: 1, wenna_long_night: 1 }),
    ];
    const s = hall(party, 5);
    const fresh = startClimb(s, setupOf(10, ['ambrose', '', 'kit', 'wenna'], 'ambrose'));
    const old = craft(fresh, (y) => {
      for (const h of y.heroes) h.skills = (h.skills ?? []).filter((k) => !joinedLate(k.id));
      y.scratch.limit = floorByNumber(10)!.maxRounds;
      y.log = y.log.filter((l) => !l.text.includes('easy pace'));
    });
    let x = old;
    for (let i = 0; i < 80 && !x.done; i++) x = stepClimb(x.pause ? x : x);
    expect(x.done).toBe(true);
    for (const id of ['ambrose_dry_feet', 'kit_spring_hand', 'wenna_taste_the_drip']) {
      const name = id.split('_')[0];
      expect(lines(x)).not.toContain(line(id, name[0].toUpperCase() + name.slice(1), { n: 2 }));
    }
    expect(x.scratch.steady).toBeUndefined();
    expect(x.scratch.doorBy).toBeUndefined();
    // The card reads as any card does.
    const out = concludeClimb(s, x);
    expect(out.used?.some((u) => joinedLate(u.skillId)) ?? false).toBe(false);
  });

  it('a whole climb through the game plays with the five, saves and loads equal after every action', () => {
    const party = [
      makeHero('ambrose', 'front', 3, { skillRanks: { ambrose_form_the_line: 1, ambrose_dry_feet: 1 } }),
      makeHero('fergus', 'front', 4, { skillRanks: { fergus_gate_shove: 1, fergus_next_watch: 1, fergus_hold_the_door: 1 } }),
      makeHero('kit', 'back', 3, { skillRanks: { kit_dark_shot: 1, kit_spring_hand: 1 } }),
      makeHero('pella', 'medic', 3, { skillRanks: { pella_slow_fall: 1, pella_dead_weight: 1 } }),
      makeHero('wenna', 'caster', 5, { skillRanks: { wenna_salt_poultice: 1, wenna_taste_the_drip: 1, wenna_long_night: 1 } }),
    ];
    let s: GameState = hall(party, 9);
    const actions = [
      { type: 'enterClimb' as const, setup: setupOf(1, ['ambrose', 'fergus', 'kit', 'pella', 'wenna'], 'ambrose') },
      { type: 'climbSkip' as const },
      { type: 'climbConclude' as const },
    ];
    for (const a of actions) {
      s = step(s, a);
      expect(loadGame(saveGame(s))).toEqual(s);
    }
    expect(s.climb ?? null).toBeNull();
    expect(rankCap(s)).toBe(5);
  });
});
