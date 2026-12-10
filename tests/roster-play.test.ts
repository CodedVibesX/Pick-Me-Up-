// Roster heroes through the real rules: the summon, a fight, the track, the Binding House and a save.
// The fixture roster stands in for roster.json in this file, so the 13 fixture heroes are in the cast.
// Also the rules step B adds: once a climb per party by skill id, the brace line, the load repair and retirement.

import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/data/roster.json', async () => (await import('./fixtures/rosterMock')).rosterModule());
vi.mock('../src/data/signatures.json', async () => (await import('./fixtures/rosterMock')).signaturesModule());

import { CAST, castById } from '../src/data/cast';
import { KITS, signatureEntry } from '../src/data/kits';
import { SKILL_PLAY } from '../src/data/skills';
import { couldPassOn } from '../src/engine/bonds';
import { startClimb, stepClimb } from '../src/engine/combat';
import { BINDING_FLOOR, PASS_ON_CHANCE, bindPreview, loadGame, newGame, saveGame, step } from '../src/engine/game';
import { hiddenSkills, topRank, trainingTarget } from '../src/engine/island';
import { BASE_RANK_CAP } from '../src/engine/progress';
import { grantNamed, poolLeft, pullOnce } from '../src/engine/summon';
import type { Action, ClimbSetup, ClimbState, GameState, HeroState, Role, Stats } from '../src/engine/types';
import { FIXTURE_ROWS } from './fixtures/rosterMock';
import { away, hall, makeHero, play, setupOf } from './helpers';

// ----- helpers ---------------------------------------------------------------

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const statsOf = (s: Partial<Stats> = {}): Stats => ({ strength: 10, intelligence: 10, stamina: 10, agility: 10, ...s });
const hero = (state: GameState, id: string) => state.roster.find((h) => h.id === id)!;
const at = (c: ClimbState, id: string) => c.heroes.findIndex((h) => h.id === id);
const fixtureIds = new Set(FIXTURE_ROWS.map((r) => r.id));
/** A three star who took on the shared knot through a binding. Nobody is born with it. */
const knotted = (id: string, role: Role) => makeHero(id, role, 3, { inherited: [{ id: 'cls_p_knot', from: 'Someone' }] });

function begin(roster: HeroState[], floor: number, slots: string[], seed: number, extra: Partial<ClimbSetup> = {}): ClimbState {
  const leader = slots.find((id) => id && roster.find((h) => h.id === id)?.named)!;
  return startClimb(hall(roster, seed, { highestFloor: floor - 1 }), setupOf(floor, slots, leader, extra));
}

function craft(c: ClimbState, change: (x: ClimbState) => void): ClimbState {
  const x = clone(c);
  change(x);
  return x;
}

/** Enemies that never break and heroes with deep health, so only what the test sets up can drop anyone. */
function hardy(c: ClimbState): ClimbState {
  return craft(c, (x) => {
    for (const e of x.enemies) {
      e.hp = 1_000_000;
      e.maxHp = 1_000_000;
    }
    for (const h of x.heroes) {
      h.hp = 10_000;
      h.maxHp = 10_000;
    }
  });
}

function rounds(c: ClimbState, n: number): ClimbState {
  let x = c;
  for (let i = 0; i < n && !x.done; i++) x = stepClimb(x);
  return x;
}

/** The skill lines a hero said with this skill, found by the fixed words around the names. */
function said(c: ClimbState, skillId: string, name: string): { text: string; target?: string; i: number }[] {
  const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = esc(SKILL_PLAY[skillId].line).split('\\{name\\}').join(esc(name)).split('\\{target\\}').join('.+?').split('\\{n\\}').join('\\d+');
  const re = new RegExp('^' + body + '$');
  return c.log.map((l, i) => ({ text: l.text, target: l.target, i, kind: l.kind })).filter((l) => l.kind === 'skill' && re.test(l.text));
}

// ----- once a climb, per party, by skill id ----------------------------------

describe('a once a climb skill fires once for the whole party', () => {
  // Nobody is born with the shared passive cls_p_knot any more. Edda and Hollis both took it on through a binding.
  const knot = [{ id: 'cls_p_knot', from: 'Someone' }];
  const knotters = () => [
    makeHero('edda', 'front', 3, { stats: statsOf({ stamina: 400 }), inherited: knot }),
    makeHero('hollis', 'scout', 3, { stats: statsOf({ stamina: 400 }), inherited: knot }),
  ];

  it('two heroes who both hold cls_p_knot tie one knot between them', () => {
    // Kill line: the party check in onceLeft in src/engine/combat.ts. Without it, Hollis ties a second knot.
    expect(castById('edda')!.skills.map((s) => s.id)).not.toContain('cls_p_knot');
    expect(knotters().every((h) => h.inherited[0].id === 'cls_p_knot')).toBe(true);
    let secondFall = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const roster = [makeHero('ana', 'back'), makeHero('bo', 'back'), ...knotters()];
      const c0 = craft(hardy(begin(roster, 1, ['edda', 'hollis', 'ana', 'bo'], seed)), (x) => {
        x.heroes[at(x, 'ana')].hp = 1;
        x.heroes[at(x, 'bo')].hp = 1;
      });
      const c = rounds(c0, 8);
      const knots = [...said(c, 'cls_p_knot', 'Edda'), ...said(c, 'cls_p_knot', 'Hollis')];
      expect(knots, `seed ${seed}`).toHaveLength(1);
      // A second ally who would fall after the knot is not held up by the other holder.
      const downs = c.log.map((l, k) => (l.kind === 'down' ? k : -1)).filter((k) => k > knots[0].i);
      if (downs.length > 0) secondFall += 1;
    }
    expect(secondFall).toBeGreaterThan(0);
  });

  it('Joss beside a kit hero: his own knot and the shared knot are different ids, so both may fire', () => {
    // Kill line: onceLeft in src/engine/combat.ts compares skill ids. If it blocked any knot after the first, both never fire together.
    let both = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const roster = [
        makeHero('ana', 'back'), makeHero('bo', 'back'), makeHero('cy', 'back'),
        makeHero('joss', 'scout', 3, { stats: statsOf({ stamina: 400 }) }),
        makeHero('edda', 'front', 3, { stats: statsOf({ stamina: 400 }), inherited: [{ id: 'cls_p_knot', from: 'Someone' }] }),
      ];
      const c0 = craft(hardy(begin(roster, 1, ['edda', 'joss', 'ana', 'bo', 'cy'], seed)), (x) => {
        for (const id of ['ana', 'bo', 'cy']) x.heroes[at(x, id)].hp = 1;
      });
      const c = rounds(c0, 8);
      const own = said(c, 'joss_sure_knot', 'Joss');
      const shared = said(c, 'cls_p_knot', 'Edda');
      expect(own.length).toBeLessThanOrEqual(1);
      expect(shared.length).toBeLessThanOrEqual(1);
      if (own.length === 1 && shared.length === 1) both += 1;
    }
    expect(both).toBeGreaterThan(0);
  });

  it('the shared save reaches one fallen hero a climb, whoever holds it', () => {
    // Kill line: the party check in onceLeft, as the save search in knockDown in src/engine/combat.ts reads it.
    // Dalia and Tess both took on cls_p_save by binding, as a kit passive can be passed on. Nobody is born with it.
    for (let seed = 1; seed <= 6; seed++) {
      const roster = [
        makeHero('ana', 'back'), makeHero('bo', 'back'),
        makeHero('dalia', 'caster', 3, { stats: statsOf({ stamina: 400 }), inherited: [{ id: 'cls_p_save', from: 'Someone' }] }),
        makeHero('tess', 'caster', 1, { stats: statsOf({ stamina: 400 }), inherited: [{ id: 'cls_p_save', from: 'Someone' }] }),
      ];
      const c0 = craft(hardy(begin(roster, 1, ['ana', 'bo', 'dalia', 'tess'], seed)), (x) => {
        x.heroes[at(x, 'ana')].hp = 1;
        x.heroes[at(x, 'bo')].hp = 1;
      });
      const c = rounds(c0, 10);
      expect(c.heroes.filter((h) => h.downed).length).toBe(2);
      const saves = [...said(c, 'cls_p_save', 'Dalia'), ...said(c, 'cls_p_save', 'Tess')];
      expect(saves, `seed ${seed}`).toHaveLength(1);
    }
  });
});

/** Runs rounds with every standing hero set to three tenths of their health first, so a brace or hold is always wanted. */
function lowRounds(c: ClimbState, n: number): ClimbState {
  let x = c;
  for (let r = 0; r < n && !x.done; r++) {
    x = stepClimb(craft(x, (y) => y.heroes.forEach((h) => { if (!h.downed) h.hp = 3000; })));
  }
  return x;
}

describe('a once a climb brace or hold fires once for the whole party', () => {
  it('two heroes who hold the same brace lay it once between them', () => {
    // Kill line: onceLeft on the brace line in heroAct in src/engine/combat.ts. Without it, the second holder
    // lays the same brace again in a later round.
    for (let seed = 1; seed <= 5; seed++) {
      const roster = [
        makeHero('ana', 'front'),
        makeHero('sorren', 'caster', 5, { stats: statsOf({ agility: 100 }) }),
        makeHero('edda', 'front', 2, { stats: statsOf({ agility: 90 }), inherited: [{ id: 'sorren_sig', from: 'Someone' }] }),
      ];
      const c = lowRounds(hardy(begin(roster, 1, ['ana', 'edda', 'sorren'], seed)), 6);
      const laid = [...said(c, 'sorren_sig', 'Sorren'), ...said(c, 'sorren_sig', 'Edda')];
      expect(laid, `seed ${seed}`).toHaveLength(1);
    }
  });

  it('two heroes who hold the same hold use it once between them', () => {
    // Kill line: onceLeft on the hold line in heroAct in src/engine/combat.ts. Without it, the second holder
    // holds an enemy down again.
    for (let seed = 1; seed <= 5; seed++) {
      const roster = [
        makeHero('ana', 'back'),
        makeHero('maren', 'front', 4, { stats: statsOf({ agility: 100 }) }),
        makeHero('edda', 'front', 2, { stats: statsOf({ agility: 90 }), inherited: [{ id: 'maren_sig', from: 'Someone' }] }),
      ];
      const c = lowRounds(hardy(begin(roster, 1, ['maren', 'edda', 'ana'], seed)), 6);
      const holds = [...said(c, 'maren_sig', 'Maren'), ...said(c, 'maren_sig', 'Edda')];
      expect(holds, `seed ${seed}`).toHaveLength(1);
    }
  });

  it('two different braces in one party never go down in the same round, so the second is not wasted', () => {
    // Kill line: num(c, 'braceLeft') <= 0 on the brace line in heroAct in src/engine/combat.ts.
    let both = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const roster = [
        makeHero('ana', 'front'),
        makeHero('everard', 'caster', 4, { skillRanks: { everard_true_eye: 1, everard_measured_press: 1, everard_ruled_brace: 1 }, stats: statsOf({ agility: 100 }) }),
        makeHero('edda', 'front', 2, { stats: statsOf({ agility: 90 }), inherited: [{ id: 'sorren_sig', from: 'Someone' }] }),
      ];
      const c = lowRounds(hardy(begin(roster, 1, ['ana', 'edda', 'everard'], seed)), 6);
      const ruled = said(c, 'everard_ruled_brace', 'Everard');
      const wall = said(c, 'sorren_sig', 'Edda');
      expect(ruled.length).toBeLessThanOrEqual(1);
      expect(wall.length).toBeLessThanOrEqual(1);
      if (ruled.length === 1 && wall.length === 1) {
        both += 1;
        expect(c.log[ruled[0].i].round, `seed ${seed}`).not.toBe(c.log[wall[0].i].round);
      }
    }
    expect(both).toBeGreaterThan(0);
  });
});

// ----- the brace line --------------------------------------------------------

describe('the brace line', () => {
  // A signature brace, carried in by binding so a test can field one: Sorren's Spirit Wall from the fixture.
  // Edda stands in slot 2 with slot 1 left empty, so her slot and her place in the party differ.
  const braced = (seed: number) => {
    const roster = [
      makeHero('ana', 'front'), makeHero('bo', 'front'),
      makeHero('edda', 'front', 2, { stats: statsOf({ agility: 100 }), inherited: [{ id: 'sorren_sig', from: 'Someone' }] }),
    ];
    return craft(hardy(begin(roster, 1, ['ana', '', 'edda', 'bo'], seed)), (x) => x.heroes.forEach((h) => (h.hp = 1)));
  };

  it('a brace stores who laid it and prints that brace\'s own held line', () => {
    // Kill line: c.scratch.braceBy = h.slot + 1 in heroAct, and the held branch of heldText, in src/engine/combat.ts.
    expect(SKILL_PLAY.sorren_sig.held).toBe('{target} should be down. What {name} set holds.');
    let held = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const c0 = braced(seed);
      expect(c0.heroes[at(c0, 'edda')].slot).toBe(2);
      expect(at(c0, 'edda')).toBe(1);
      const one = stepClimb(c0);
      expect(said(one, 'sorren_sig', 'Edda')).toHaveLength(1);
      expect(one.scratch.braceBy).toBe(3);
      const lines = one.log.filter((l) => l.kind === 'scene' && l.text.endsWith('holds.')).map((l) => l.text);
      expect(lines.some((t) => t.endsWith('The ruled line holds.'))).toBe(false);
      held += lines.filter((t) => /^(Ana|Bo|Edda) should be down\. What Edda set holds\.$/.test(t)).length;
      expect(one.heroes.every((h) => !h.downed)).toBe(true);
    }
    expect(held).toBeGreaterThan(0);
  });

  it('a climb saved while a brace held, from before braceBy, prints the old words', () => {
    // Kill line: the fallback in heldText in src/engine/combat.ts, for braceBy 0.
    // Edda stands in slot 1 with a spent signature brace, so a rule that guessed the maker would find her held line.
    let held = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const roster = [makeHero('edda', 'front', 2, { inherited: [{ id: 'sorren_sig', from: 'Someone' }] }), makeHero('ana', 'front'), makeHero('bo', 'back')];
      const c0 = craft(hardy(begin(roster, 1, ['edda', 'ana', 'bo'], seed)), (x) => {
        x.heroes.forEach((h) => (h.hp = 1));
        x.heroes[at(x, 'edda')].skills!.find((s) => s.id === 'sorren_sig')!.used = 1;
        x.scratch.braceLeft = 1;
        delete x.scratch.braceBy;
      });
      const one = stepClimb(c0);
      held += one.log.filter((l) => /^(Ana|Bo|Edda) should be down\. The ruled line holds\.$/.test(l.text)).length;
      expect(one.log.some((l) => l.text.includes('What Edda set holds.'))).toBe(false);
    }
    expect(held).toBeGreaterThan(0);
  });

  it('a brace with no held line prints the old words, even with braceBy set', () => {
    // Kill line: the no held line fallback in heldText in src/engine/combat.ts. Everard's brace has no held line.
    expect(SKILL_PLAY.everard_ruled_brace.held).toBeUndefined();
    let held = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const roster = [
        makeHero('ana', 'front'), makeHero('bo', 'front'),
        makeHero('everard', 'caster', 4, { skillRanks: { everard_true_eye: 1, everard_measured_press: 1, everard_ruled_brace: 1 }, stats: statsOf({ agility: 100 }) }),
      ];
      const one = stepClimb(craft(hardy(begin(roster, 1, ['ana', 'bo', 'everard'], seed)), (x) => x.heroes.forEach((h) => (h.hp = 1))));
      expect(one.scratch.braceBy).toBeGreaterThan(0);
      held += one.log.filter((l) => / should be down\. The ruled line holds\.$/.test(l.text)).length;
    }
    expect(held).toBeGreaterThan(0);
  });

  it('no class kit has a brace, and a signature brace has a held line naming who laid it and who is held up', () => {
    // Kill line: SIGNATURE_HELD and the brace line in signatureEntry in src/data/kits.ts.
    // The balance probes left every kit brace well under the heroes of its star and seat, so the kits have none.
    expect(Object.values(KITS).filter((k) => k.play.effect.kind === 'brace')).toEqual([]);
    // A signature brace has only its own line, so it gets the shared held line.
    const sig = signatureEntry({ id: 'sorren', name: 'Test Wall', line: '{name} sets a wall.', effect: 'brace' });
    expect(sig.play.held).toContain('{name}');
    expect(sig.play.held).toContain('{target}');
    expect(sig.play.held).not.toContain('{n}');
    expect(signatureEntry({ id: 'sorren', name: 'Test Hit', line: '{name} hits {target} for {n}.', effect: 'strike' }).play.held).toBeUndefined();
    // No other kind carries one, since nothing else prints it.
    for (const k of Object.values(KITS).filter((x) => x.play.effect.kind !== 'brace')) expect(k.play.held, k.def.id).toBeUndefined();
  });
});

// ----- the load repair ---------------------------------------------------------

describe('the load repair', () => {
  // Maren is a four star berserker whose signature, maren_sig, takes the place of the kit's C.
  const before = { cls_berserker_b: 2, cls_berserker_B: 1, cls_berserker_C: 3 };

  it('a save that holds a ranked C loads with that rank on the new signature, capped at its top, and the signature is shown', () => {
    // Kill line: withDataSkills in src/engine/game.ts, the replaced rank branch and its Math.min with topRank.
    // Maren's C is a guard and her signature a hold. Both train to the cap, 5 where no game is at hand, so rank 3 comes over as 3.
    expect(topRank('cls_berserker_C')).toBe(BASE_RANK_CAP);
    expect(topRank('maren_sig')).toBe(BASE_RANK_CAP);
    expect(topRank('maren_sig', 2)).toBe(2);
    const saved = hall([makeHero('maren', 'front', 4, { skillRanks: { ...before } })], 3);
    const loaded = loadGame(saveGame(saved))!;
    const maren = hero(loaded, 'maren');
    expect(maren.skillRanks.maren_sig).toBe(3);
    expect(maren.skillRanks.cls_berserker_C).toBe(3);
    expect(maren.skillRanks.cls_berserker_b).toBe(2);
    expect(hiddenSkills(maren)).toEqual([]);
    // In a fight the signature is not hidden and keeps its rank.
    const c = startClimb(loaded, setupOf(1, ['maren'], 'maren'));
    expect(c.heroes[0].skills!.find((s) => s.id === 'maren_sig')).toEqual({ id: 'maren_sig', rank: 3, hidden: false, used: 0 });
    // Under the cap the rank comes over as it was.
    const low = loadGame(saveGame(hall([makeHero('maren', 'front', 4, { skillRanks: { ...before, cls_berserker_C: 1 } })], 3)))!;
    expect(hero(low, 'maren').skillRanks.maren_sig).toBe(1);
    // Over the cap where no game is at hand, it comes over at that cap.
    const high = loadGame(saveGame(hall([makeHero('maren', 'front', 4, { skillRanks: { ...before, cls_berserker_C: 7 } })], 3)))!;
    expect(hero(high, 'maren').skillRanks.maren_sig).toBe(BASE_RANK_CAP);
  });

  it('a signature hero whose C was never ranked gets the signature at rank 1', () => {
    // Kill line: the replaced in hero.skillRanks check in withDataSkills in src/engine/game.ts.
    const loaded = loadGame(saveGame(hall([makeHero('maren', 'front', 4, { skillRanks: { cls_berserker_b: 2, cls_berserker_B: 1 } })], 3)))!;
    expect(hero(loaded, 'maren').skillRanks).toEqual({ cls_berserker_b: 2, cls_berserker_B: 1, maren_sig: 1 });
  });

  it('a second load changes nothing', () => {
    const once = loadGame(saveGame(hall([makeHero('maren', 'front', 4, { skillRanks: { ...before } })], 3)))!;
    expect(loadGame(saveGame(once))).toEqual(once);
  });

  it('a missing skill that replaced nothing gets rank 1, and a held skill keeps its rank', () => {
    // Kill line: the rank 1 fallback in withDataSkills in src/engine/game.ts.
    const loaded = loadGame(saveGame(hall([makeHero('brannoc', 'caster', 3, { skillRanks: { cls_rune_smith_b: 4 } })], 3)))!;
    expect(hero(loaded, 'brannoc').skillRanks).toEqual({ cls_rune_smith_b: 4, cls_rune_smith_B: 1 });
  });

  it('a hero born at three stars is given a missing skill with no first use line, and a talent with one stays unseen', () => {
    // Kill line: the startsUnseen filter in withDataSkills in src/engine/game.ts.
    const loaded = loadGame(saveGame(hall([makeHero('edda', 'front', 3), makeHero('orrin', 'front', 3), makeHero('quinn', 'back', 4)], 3)))!;
    expect(hero(loaded, 'edda').skillRanks).toEqual({ cls_knight_B: 1 });
    expect(hero(loaded, 'orrin').skillRanks).toEqual({ cls_sword_B: 1 });
    // A four star is given every missing skill, its talent too.
    expect(hero(loaded, 'quinn').skillRanks).toEqual({ cls_crossbow_b: 1, cls_crossbow_B: 1, cls_crossbow_C: 1 });
    // toEqual on the whole ranks, so a talent shown by mistake is caught.
    expect(hiddenSkills(hero(loaded, 'orrin'))).toEqual(['cls_sword_a']);
  });

  it('a hero born at two stars in an old save is brought up to three, and its talent stays unseen', () => {
    // Kill line: broughtUp before withDataSkills in loadGame in src/engine/game.ts.
    const loaded = loadGame(saveGame(hall([makeHero('edda', 'front', 3, { birthStar: 2 })], 3)))!;
    expect(hero(loaded, 'edda')).toMatchObject({ star: 3, birthStar: 3 });
    // toMatchObject would let any ranks through, so the ranks are checked whole.
    expect(hero(loaded, 'edda').skillRanks).toEqual({ cls_knight_B: 1 });
  });
});

// ----- retirement ----------------------------------------------------------------

describe('a retired hero', () => {
  it('stays in the cast, so a save that holds one loads with its skills', () => {
    expect(castById('corra')!.retired).toBe(true);
    const loaded = loadGame(saveGame(hall([makeHero('corra', 'scout', 3, { skillRanks: { cls_rogue_b: 1 } })], 2)))!;
    expect(hero(loaded, 'corra').skillRanks).toEqual({ cls_rogue_b: 1, cls_rogue_B: 1 });
    const c = startClimb(loaded, setupOf(1, ['corra'], 'corra'));
    expect(c.heroes[0].skills!.map((s) => s.id)).toEqual(['cls_rogue_b', 'cls_rogue_B']);
  });

  it('is never in the pool and never pulled', () => {
    // Kill line: the retired check in poolLeft in src/engine/summon.ts.
    for (const star of [undefined, 3]) expect(poolLeft(newGame(1), star).map((h) => h.id)).not.toContain('corra');
    for (let seed = 1; seed <= 40; seed++) {
      let s: GameState = { ...newGame(seed), phase: 'hall', dormLevel: 15, grit: 1_000_000_000 };
      for (let i = 0; i < 30; i++) {
        const stepped = pullOnce(s, 'standard');
        expect(stepped.result.heroId).not.toBe('corra');
        s = stepped.state;
      }
    }
  });
});

// ----- whole flows through step() ------------------------------------------------

/** The opening of a new game, through the screens' own actions. */
const opening: Action[] = [{ type: 'begin' }, { type: 'pickTutorial', id: 'hesper' }, { type: 'pull', banner: 'standard', count: 10 }];

describe('roster heroes through the whole game', () => {
  it('the first ten can call fixture heroes, as trainees or climbers by star, with skills unseen or shown by the one rule', () => {
    // Kill line: freshHero and startingRanks in src/engine/summon.ts, which read def.star and def.skills of a roster hero.
    let met = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = play(newGame(seed), opening);
      for (const r of s.lastSummon.filter((x) => fixtureIds.has(x.heroId))) {
        met += 1;
        const h = hero(s, r.heroId);
        const def = castById(r.heroId)!;
        expect(h).toMatchObject({ named: true, star: def.star, birthStar: def.star, role: def.role, name: def.name });
        const shown = def.skills.filter((x) => def.star >= 4 || SKILL_PLAY[x.id].first === undefined);
        expect(h.skillRanks).toEqual(Object.fromEntries(shown.map((x) => [x.id, 1])));
        if (def.star === 3) expect(h.climber).toBe(false);
      }
    }
    expect(met).toBeGreaterThan(0);
  });

  it('a three star arrives as a trainee with its talent unseen, and a four star as a climber with every skill shown', () => {
    // Kill line: the climber line and startingRanks in freshHero in src/engine/summon.ts.
    const s = grantNamed({ ...newGame(1), phase: 'hall', dormLevel: 2 }, 'brannoc');
    expect(hero(s, 'brannoc')).toMatchObject({ climber: false, birthStar: 3 });
    expect(hero(s, 'brannoc').skillRanks).toEqual({ cls_rune_smith_B: 1 });
    expect(hiddenSkills(hero(s, 'brannoc'))).toEqual(['cls_rune_smith_b']);
    const q = grantNamed({ ...newGame(1), phase: 'hall', dormLevel: 2 }, 'quinn');
    expect(hero(q, 'quinn').climber).toBe(true);
    expect(hero(q, 'quinn').skillRanks).toEqual({ cls_crossbow_b: 1, cls_crossbow_B: 1, cls_crossbow_C: 1 });
    expect(hiddenSkills(hero(q, 'quinn'))).toEqual([]);
  });

  it('a three star\'s kit talent is hidden until it is used in a fight, then it is shown', () => {
    // Kill line: the shown list in concludeClimb and its use in applyClimb in src/engine/combat.ts.
    let shownAfterUse = 0;
    for (let seed = 1; seed <= 20 && shownAfterUse === 0; seed++) {
      let s = grantNamed({ ...newGame(seed), phase: 'hall', dormLevel: 2 }, 'orrin');
      s = { ...s, roster: s.roster.map((h) => ({ ...h, climber: true, stats: statsOf({ strength: 40, stamina: 300, agility: 30 }) })) };
      expect(hiddenSkills(hero(s, 'orrin'))).toEqual(['cls_sword_a']);
      s = play(s, [{ type: 'enterClimb', setup: setupOf(1, ['orrin'], 'orrin') }, { type: 'climbSkip' }]);
      const used = s.climb!.heroes[0].skills!.find((x) => x.id === 'cls_sword_a')!.used > 0;
      const firstLine = s.climb!.log.some((l) => l.text === 'Orrin shows a skill nobody had seen: Hard Cut.');
      expect(firstLine).toBe(used);
      s = step(s, { type: 'climbConclude' });
      expect('cls_sword_a' in hero(s, 'orrin').skillRanks).toBe(used);
      if (used) {
        expect(hero(s, 'orrin').skillRanks.cls_sword_a).toBe(1);
        expect(hiddenSkills(hero(s, 'orrin'))).toEqual([]);
        shownAfterUse += 1;
      }
    }
    expect(shownAfterUse).toBe(1);
  });

  it('the track shows a hidden kit talent, raises its rank and stops at its top', () => {
    // Kill line: trainDay and topRank in src/engine/island.ts, reading kit skills from the cast and SKILL_PLAY.
    const orrin = makeHero('orrin', 'front', 3, { job: 'training', climber: false, skillRanks: { cls_sword_B: 1 } });
    let s = hall([orrin], 1, { highestFloor: 2 });
    expect(hiddenSkills(hero(s, 'orrin'))).toEqual(['cls_sword_a']);
    s = away(s);
    expect(hero(s, 'orrin').skillRanks).toEqual({ cls_sword_B: 1, cls_sword_a: 1 });
    expect(trainingTarget(hero(s, 'orrin'))).toBe('cls_sword_a');
    s = away(s, 2);
    expect(hero(s, 'orrin').skillRanks.cls_sword_a).toBe(2);
    // A strike grows to the top rank, the cap of the training ground, and no further.
    expect(topRank('cls_sword_a')).toBe(BASE_RANK_CAP);
    s = away(s, 40);
    expect(hero(s, 'orrin').skillRanks.cls_sword_a).toBe(BASE_RANK_CAP);
    expect(trainingTarget(hero(s, 'orrin'))).toBeNull();
    // A watch has no number to grow, and trains to the same cap.
    expect(topRank('cls_knight_B')).toBe(BASE_RANK_CAP);
    let k = hall([makeHero('edda', 'front', 3, { job: 'training', climber: false, skillRanks: { cls_knight_a: 1, cls_knight_B: 1 } })], 1, { highestFloor: 2 });
    expect(trainingTarget(hero(k, 'edda'))).toBe('cls_knight_a');
    k = away(k, 60);
    expect(hero(k, 'edda').skillRanks).toEqual({ cls_knight_a: BASE_RANK_CAP, cls_knight_B: BASE_RANK_CAP });
  });

  it('a binding passes on a cls_p_knot the donor took on by binding, at the promised chance, and never stacks a second copy', () => {
    // Kill line: couldPassOn in src/engine/bonds.ts and the PASS_ON_CHANCE roll in bind in src/engine/game.ts.
    const trials = 400;
    let passed = 0;
    for (let seed = 1; seed <= trials; seed++) {
      const s = hall([makeHero('orrin', 'front', 3), knotted('edda', 'front')], seed, { highestFloor: BINDING_FLOOR });
      expect(bindPreview(s, 'orrin', ['edda'])!.mayPassOn).toEqual([{ donorId: 'edda', passives: ['cls_p_knot'] }]);
      const after = step(s, { type: 'bind', hostId: 'orrin', donorIds: ['edda'] });
      const got = hero(after, 'orrin').inherited;
      expect(got.length).toBeLessThanOrEqual(1);
      if (got.length === 1) {
        expect(got[0]).toEqual({ id: 'cls_p_knot', from: 'Edda' });
        passed += 1;
      }
    }
    expect(passed / trials).toBeGreaterThan(PASS_ON_CHANCE - 0.07);
    expect(passed / trials).toBeLessThan(PASS_ON_CHANCE + 0.07);
    // A host born with it, or one who took it on already, is offered nothing more from the same donor.
    expect(couldPassOn(knotted('hollis', 'scout'), knotted('edda', 'front'))).toEqual([]);
    expect(couldPassOn(makeHero('orrin', 'front', 3), makeHero('edda', 'front', 3))).toEqual([]);
    for (let seed = 1; seed <= 60; seed++) {
      const s = hall([knotted('hollis', 'scout'), knotted('edda', 'front'), knotted('dalia', 'caster')], seed, { highestFloor: BINDING_FLOOR });
      const after = step(s, { type: 'bind', hostId: 'hollis', donorIds: ['edda', 'dalia'] });
      expect(hero(after, 'hollis').inherited.filter((p) => p.id === 'cls_p_knot')).toHaveLength(1);
    }
  });

  it('a game with fixture heroes in it saves and loads back equal', () => {
    // Kill line: withDataSkills in src/engine/game.ts must change nothing for heroes that hold all their skills.
    let checked = 0;
    for (let seed = 1; seed <= 10; seed++) {
      let s = play(newGame(seed), [...opening, { type: 'answerOffer', accept: true }]);
      s = { ...s, keystones: 10_000, dormLevel: 6 };
      s = step(s, { type: 'pull', banner: 'premium', count: 10 });
      if (!s.roster.some((h) => fixtureIds.has(h.id))) continue;
      checked += 1;
      const loaded = loadGame(saveGame(s))!;
      expect(loaded).toEqual(s);
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('every fixture hero is in the cast after the 12, so their art and skills are found', () => {
    expect(CAST.slice(12).map((h) => h.id)).toEqual(FIXTURE_ROWS.map((r) => r.id));
  });
});
