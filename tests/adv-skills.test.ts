// Section 6 of the island spec: the heroes' own skills in the fight.
// Most tests go through step() or the combat functions with a climb set up by hand after startClimb,
// the same way tests/climb.test.ts sets up a moment with its sturdy() helper.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CAST } from '../src/data/cast';
import { KITS, signatureId, type Signature } from '../src/data/kits';
import signatureFile from '../src/data/signatures.json';
import { SKILL_PLAY, fillLine } from '../src/data/skills';
import { MOVES, applyClimb, concludeClimb, rollDeathCheck, saveChance, startClimb, stepClimb } from '../src/engine/combat';
import { ENEMIES, floorByNumber } from '../src/engine/floors';
import { loadGame, saveGame, step } from '../src/engine/game';
import { seedRng } from '../src/engine/rng';
import type { ClimbOutcome, ClimbSetup, ClimbState, GameState, HeroState, LogLine, SkillEffect, Stats } from '../src/engine/types';
import { giant, hall, makeHero, play, setupOf } from './helpers';

// ----- helpers ---------------------------------------------------------------

// Many tests here let a fight on floor 1 run thirty rounds against enemies that never break, to count what a skill
// does. The round limit of floor 1 is a balance number, so it is set to thirty for this file and put back after.
// A test seam, not a rule change: no rule under test reads the limit.
const FLOOR_ONE = floorByNumber(1)!;
const KEEP_LIMIT = FLOOR_ONE.maxRounds;
beforeAll(() => {
  FLOOR_ONE.maxRounds = 30;
});
afterAll(() => {
  FLOOR_ONE.maxRounds = KEEP_LIMIT;
});

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

const statsOf = (s: Partial<Stats> = {}): Stats => ({ strength: 10, intelligence: 10, stamina: 10, agility: 10, ...s });

const GIANT = { strength: 90, intelligence: 90, stamina: 200, agility: 30 };

/** A climb on this floor, started at the combat level. The leader is the first named hero in the slots. */
function begin(roster: HeroState[], floor: number, slots: string[], seed: number, extra: Partial<ClimbSetup> = {}): ClimbState {
  const leader = slots.find((id) => id && roster.find((h) => h.id === id)?.named)!;
  return startClimb(hall(roster, seed, { highestFloor: floor - 1 }), setupOf(floor, slots, leader, extra));
}

function craft(c: ClimbState, change: (x: ClimbState) => void): ClimbState {
  const x = clone(c);
  change(x);
  return x;
}

/** Enemies that never break and heroes with deep health, so a fight runs its full thirty rounds. */
function hardy(c: ClimbState, enemies = true): ClimbState {
  return craft(c, (x) => {
    if (enemies) {
      for (const e of x.enemies) {
        e.hp = 1_000_000;
        e.maxHp = 1_000_000;
      }
    }
    for (const h of x.heroes) {
      h.hp = 10_000;
      h.maxHp = 10_000;
    }
  });
}

const at = (c: ClimbState, id: string) => c.heroes.findIndex((h) => h.id === id);

function rounds(c: ClimbState, n: number): ClimbState {
  let x = c;
  for (let i = 0; i < n && !x.done; i++) x = stepClimb(x);
  return x;
}

/**
 * Runs the body while a medic's plain Strike has no weight, so a medic picks only from their own pool skills.
 * This is a test seam, not a rule change: it lets one skill be seen on every turn. The rule under test never reads the weight.
 */
function forced<T>(body: () => T): T {
  const basic = MOVES.medic[0];
  const keep = basic.weight;
  basic.weight = 0;
  try {
    return body();
  } finally {
    basic.weight = keep;
  }
}

/** The log line a skill writes, as a pattern with the target and the number caught. */
function tpl(skillId: string, name: string): RegExp {
  const esc = SKILL_PLAY[skillId].line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = esc
    .split('\\{name\\}').join(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .split('\\{target\\}').join('(?<target>.+?)')
    .split('\\{n\\}').join('(?<n>\\d+)');
  return new RegExp('^' + body + '$');
}

const said = (c: ClimbState, skillId: string, name: string) =>
  c.log.map((l, i) => ({ l, i, m: tpl(skillId, name).exec(l.text) })).filter((x) => x.l.kind === 'skill' && x.m);

const numberIn = (l: LogLine) => Number(/(\d+)\.( A hard hit\.)?$/.exec(l.text)![1]);

/** True for the one line an enemy's turn writes on floor 1: its blow landing, its miss, or its stagger. */
const isEnemyTurn = (l: LogLine, key: string) => l.actor === key || (l.kind === 'hurt' && l.target === key);

const defenceOf = (key: string) => ENEMIES[key.split('_')[0]].defence;

// ----- the snapshot ----------------------------------------------------------

describe('the skills a climb takes with it', () => {
  it('copies each named hero\'s fighting skills with their ranks, and hides the ones never shown', () => {
    const roster = [
      makeHero('tobin', 'front', 1),
      makeHero('fergus', 'front', 4, { skillRanks: { fergus_gate_shove: 3, fergus_next_watch: 1, fergus_hold_the_door: 1 } }),
      makeHero('joss', 'scout', 2, { skillRanks: { joss_lifeline: 2 } }),
      makeHero('wenna', 'caster', 5, { skillRanks: { wenna_salt_poultice: 1, wenna_taste_the_drip: 1, wenna_long_night: 2 } }),
    ];
    const s = step(hall(roster, 1), { type: 'enterClimb', setup: setupOf(1, ['tobin', 'fergus', 'joss', 'wenna'], 'tobin') });
    const skills = (id: string) => s.climb!.heroes.find((h) => h.id === id)!.skills;
    expect(skills('tobin')).toEqual([{ id: 'tobin_set_wedge', rank: 1, hidden: true, used: 0 }]);
    // Hold the Door is in the fight now, and comes with the rest.
    expect(skills('fergus')).toEqual([
      { id: 'fergus_gate_shove', rank: 3, hidden: false, used: 0 },
      { id: 'fergus_next_watch', rank: 1, hidden: false, used: 0 },
      { id: 'fergus_hold_the_door', rank: 1, hidden: false, used: 0 },
    ]);
    // A passive nobody has seen comes too, hidden.
    expect(skills('joss')).toEqual([
      { id: 'joss_lifeline', rank: 2, hidden: false, used: 0 },
      { id: 'joss_sure_knot', rank: 1, hidden: true, used: 0 },
    ]);
    expect(skills('wenna')).toEqual([
      { id: 'wenna_salt_poultice', rank: 1, hidden: false, used: 0 },
      { id: 'wenna_taste_the_drip', rank: 1, hidden: false, used: 0 },
      { id: 'wenna_long_night', rank: 2, hidden: false, used: 0 },
    ]);
  });

  it('brings an inherited passive that works in a fight, shown at rank 1, and never the same one twice', () => {
    const roster = [
      makeHero('kit', 'back', 2, { inherited: [{ id: 'joss_sure_knot', from: 'Joss' }, { id: 'ambrose_dry_feet', from: 'Ambrose' }] }),
      makeHero('joss', 'scout', 2, { inherited: [{ id: 'joss_sure_knot', from: 'Someone' }] }),
      makeHero('ana', 'front', 1, { inherited: [{ id: 'joss_sure_knot', from: 'Joss' }] }),
    ];
    const c = begin(roster, 1, ['ana', '', 'kit', 'joss'], 1);
    expect(c.heroes[at(c, 'kit')].skills).toEqual([
      { id: 'kit_dark_shot', rank: 1, hidden: true, used: 0 },
      { id: 'joss_sure_knot', rank: 1, hidden: false, used: 0 },
    ]);
    // Joss was born with the knot. The one taken on adds nothing.
    expect(c.heroes[at(c, 'joss')].skills!.map((s) => s.id)).toEqual(['joss_lifeline', 'joss_sure_knot']);
    // Someone outside the cast holds only what they took on.
    expect(c.heroes[at(c, 'ana')].skills).toEqual([{ id: 'joss_sure_knot', rank: 1, hidden: false, used: 0 }]);
  });

  it('gives a spare hand nothing', () => {
    const spare = makeHero('spare-0001', 'front', 1, { named: false, climber: false, name: 'Odo the carter' });
    const c = begin([makeHero('tobin', 'front'), spare], 1, ['tobin', 'spare-0001'], 1);
    expect(c.heroes[at(c, 'spare-0001')].skills).toEqual([]);
  });

  it('is a copy: a change on the roster after the start does not reach the fight', () => {
    const s = step(hall([makeHero('tobin', 'front')], 2), { type: 'enterClimb', setup: setupOf(1, ['tobin'], 'tobin') });
    const changed: GameState = { ...s, roster: s.roster.map((h) => ({ ...h, skillRanks: { tobin_set_wedge: 5 } })) };
    const next = step(changed, { type: 'climbRound' });
    expect(next.climb!.heroes[0].skills![0]).toMatchObject({ id: 'tobin_set_wedge', rank: 1, hidden: true });
  });
});

// ----- strike ----------------------------------------------------------------

describe('strike', () => {
  // Proof: if the sure check in useOwn (combat.ts, `if (!(e.kind === 'strike' && e.sure))`) were dropped,
  // Kit would miss about three blows in ten here and the misses count would not be 0.
  it('a sure strike never misses, and a strike that is not sure can', () => {
    forced(() => {
      let shots = 0;
      let kitMisses = 0;
      let pellaMisses = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const kit = makeHero('kit', 'medic', 2, { stats: statsOf({ stamina: 400, agility: 0 }) });
        const c = rounds(hardy(begin([kit], 1, ['kit'], seed)), 30);
        shots += said(c, 'kit_dark_shot', 'Kit').length;
        kitMisses += c.log.filter((l) => l.actor === 'kit' && l.text.endsWith('and misses.')).length;

        const pella = makeHero('pella', 'medic', 3, { skillRanks: { pella_slow_fall: 1, pella_dead_weight: 1 }, stats: statsOf({ stamina: 400, agility: 0 }) });
        const p = rounds(hardy(begin([pella], 1, ['pella'], seed)), 30);
        pellaMisses += p.log.filter((l) => l.actor === 'pella' && l.text.endsWith('and misses.')).length;
      }
      expect(shots).toBe(180);
      expect(kitMisses).toBe(0);
      expect(pellaMisses).toBeGreaterThan(0);
    });
  });
});

// ----- stagger ---------------------------------------------------------------

describe('stagger', () => {
  // Proof: if useOwn set `e${t}_stag` on a miss too, or if enemyAct stopped spending it, the expect inside the loop fails.
  it('a stagger that lands costs the target its next turn, and a miss costs it nothing', () => {
    forced(() => {
      let staggers = 0;
      let misses = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const tobin = makeHero('tobin', 'medic', 1, { stats: statsOf({ stamina: 400, agility: 0 }) });
        const c = rounds(hardy(begin([tobin], 1, ['tobin'], seed)), 30);
        const wedge = tpl('tobin_set_wedge', 'Tobin');
        for (const e of c.enemies) {
          let pending = false;
          for (const l of c.log) {
            if (l.kind === 'skill' && l.target === e.key && wedge.test(l.text)) {
              pending = true;
              continue;
            }
            if (l.actor === 'tobin' && l.target === e.key && l.text.endsWith('and misses.')) misses += 1;
            if (!isEnemyTurn(l, e.key)) continue;
            const lost = l.text.endsWith('staggers and does nothing.');
            expect(lost).toBe(pending);
            if (lost) staggers += 1;
            pending = false;
          }
        }
      }
      expect(staggers).toBeGreaterThan(20);
      expect(misses).toBeGreaterThan(0);
    });
  });

  it('a stagger that breaks its target leaves nothing waiting', () => {
    forced(() => {
      let wedges = 0;
      for (let seed = 1; seed <= 5; seed++) {
        const tobin = makeHero('tobin', 'medic', 1, { stats: statsOf({ strength: 90, stamina: 400, agility: 50 }) });
        const c = rounds(hardy(begin([tobin], 1, ['tobin'], seed), false), 30);
        for (const { l, i } of said(c, 'tobin_set_wedge', 'Tobin')) {
          wedges += 1;
          // Ninety strength breaks anything on floor 1 in one blow. The first use of a hidden skill writes one scene line between.
          const next = c.log[i + 1].kind === 'scene' && c.log[i + 1].actor === 'tobin' ? c.log[i + 2] : c.log[i + 1];
          expect(next).toMatchObject({ kind: 'enemyDown', target: l.target });
        }
        c.enemies.forEach((_, e) => expect(c.scratch[`e${e}_stag`] ?? 0).toBe(0));
        expect(c.log.some((l) => l.text.endsWith('staggers and does nothing.'))).toBe(false);
      }
      expect(wedges).toBeGreaterThan(0);
    });
  });
});

// ----- mark ------------------------------------------------------------------

describe('mark', () => {
  const party = () => [makeHero('ana', 'front'), makeHero('bo', 'back'), makeHero('dee', 'scout'), makeHero('eli', 'caster')];

  /** Checks every landed blow of a role move against the damage rule, with a mark on the enemies in `marked`. */
  function checkBlows(c: ClimbState, roster: HeroState[], marked: (key: string) => boolean, seen: Set<string>): void {
    for (const l of c.log) {
      if ((l.kind !== 'strike' && l.kind !== 'skill') || !l.actor) continue;
      const hero = roster.find((h) => h.id === l.actor);
      if (!hero) continue;
      const atk = hero.role === 'caster' ? hero.stats.intelligence : hero.stats.strength;
      const move = [...MOVES[hero.role]].sort((a, b) => b.verb.length - a.verb.length).find((m) => l.text.startsWith(`${hero.name} ${m.verb} `));
      if (!move) continue;
      seen.add(move.name);
      if (move.kind === 'sweep') {
        // Every enemy here is alive the whole fight, so the wave reaches all of them.
        const hits = c.enemies.map((e) => Math.max(1, Math.round((atk * move.power - defenceOf(e.key)) * (marked(e.key) ? 1.3 : 1))));
        const about = Math.round(hits.reduce((a, b) => a + b, 0) / hits.length);
        expect(l.text.endsWith(`Each one takes about ${about}.`)).toBe(true);
        continue;
      }
      const want = Math.max(1, Math.round((atk * move.power - defenceOf(l.target!)) * (marked(l.target!) ? 1.3 : 1)));
      expect(numberIn(l)).toBe(want);
    }
  }

  // Proof: if strikeWith or the sweep in heroAct dropped `markedMult(c, t)`, the role move damage would not match the 30% rule.
  it('a marked enemy takes 30% more from every hero, role moves and the caster\'s wave included', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 4; seed++) {
      const roster = party();
      const c0 = hardy(begin(roster, 1, ['ana', '', 'bo', 'dee', 'eli'], seed));
      const all = rounds(craft(c0, (x) => x.enemies.forEach((_, e) => Object.assign(x.scratch, { [`e${e}_mark`]: 999, [`e${e}_bonus`]: 0.3 }))), 30);
      checkBlows(all, roster, () => true, seen);
      // A mark on one enemy does nothing for blows on the others.
      const one = rounds(craft(c0, (x) => Object.assign(x.scratch, { e0_mark: 999, e0_bonus: 0.3 })), 30);
      checkBlows(one, roster, (key) => key === 'drips_1', new Set());
    }
    expect([...seen].sort()).toEqual(['Aimed Shot', 'Bolt', 'Heavy Blow', 'Quick Cut', 'Shot', 'Strike', 'Twin Cut', 'Wave']);
  });

  it('a mark lasts to the end of the next round', () => {
    let inside = 0;
    let after = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const roster = [makeHero('ana', 'front')];
      let c = craft(hardy(begin(roster, 1, ['ana'], seed)), (x) => Object.assign(x.scratch, { e0_mark: 2, e0_bonus: 0.3 }));
      c = stepClimb(c);
      expect(c.scratch.e0_mark).toBe(1);
      c = stepClimb(c);
      expect(c.scratch.e0_mark).toBe(0);
      c = rounds(c, 10);
      for (const l of c.log) {
        if (l.actor !== 'ana' || l.target !== 'drips_1' || !l.text.startsWith('Ana strikes ')) continue;
        if (l.round <= 2) {
          inside += 1;
          expect(numberIn(l)).toBe(21);
        } else {
          after += 1;
          expect(numberIn(l)).toBe(16);
        }
      }
    }
    expect(inside).toBeGreaterThan(0);
    expect(after).toBeGreaterThan(0);
  });

  it('Read the Hands marks what it lands on, and a second mark renews it, never doubles it', () => {
    forced(() => {
      let renewed = 0;
      for (let seed = 1; seed <= 3; seed++) {
        const vida = makeHero('vida', 'medic', 1, { stats: statsOf({ stamina: 400, agility: 50 }) });
        let c = hardy(begin([vida], 1, ['vida'], seed));
        const marks = new Map<string, number>();
        for (let r = 1; r <= 12; r++) {
          c = stepClimb(c);
          for (const { l } of said(c, 'vida_read_the_hands', 'Vida').filter((x) => x.l.round === r)) {
            const e = c.enemies.findIndex((x) => x.key === l.target);
            marks.set(l.target!, (marks.get(l.target!) ?? 0) + 1);
            if (marks.get(l.target!)! > 1) renewed += 1;
            // Set for two round ends, one of which has passed.
            expect(c.scratch[`e${e}_mark`]).toBe(1);
            expect(c.scratch[`e${e}_bonus`]).toBeCloseTo(0.3, 10);
          }
          c.enemies.forEach((_, e) => {
            expect(c.scratch[`e${e}_mark`] ?? 0).toBeLessThanOrEqual(1);
            if (c.scratch[`e${e}_bonus`] !== undefined) expect(c.scratch[`e${e}_bonus`]).toBeCloseTo(0.3, 10);
          });
        }
      }
      expect(renewed).toBeGreaterThan(0);
    });
  });
});

// ----- guard -----------------------------------------------------------------

describe('guard', () => {
  it('Form the Line cuts what the front row takes by a fifth until the end of the next round', () => {
    forced(() => {
      const ambrose = makeHero('ambrose', 'medic', 2, { stats: statsOf({ stamina: 400, agility: 100 }) });
      const c = stepClimb(hardy(begin([ambrose, makeHero('bo', 'back')], 1, ['ambrose', '', 'bo'], 1)));
      expect(said(c, 'ambrose_form_the_line', 'Ambrose').filter((x) => x.l.round === 1)).toHaveLength(1);
      expect(c.scratch.guardLeft).toBe(1);
      // The first design said 30%. The balance run lowered it to 20%, so that a party stays about as strong as before.
      expect(c.scratch.guardCut).toBeCloseTo(0.2, 10);
    });
  });

  // Proof: if guarded() in combat.ts dropped its `c.heroes[i].slot > 1` check, Bo's numbers would shrink and fail.
  it('only the front row is shielded', () => {
    let front = 0;
    let back = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const roster = [makeHero('ana', 'front'), makeHero('bo', 'back')];
      const c0 = craft(hardy(begin(roster, 1, ['ana', '', 'bo'], seed)), (x) => Object.assign(x.scratch, { guardLeft: 999, guardCut: 0.3 }));
      const c = rounds(c0, 30);
      for (const l of c.log.filter((x) => x.kind === 'hurt')) {
        const hero = roster.find((h) => h.id === l.actor)!;
        const def = ENEMIES[l.target!.split('_')[0]];
        const raw = Math.max(1, Math.round(def.attack * def.power - hero.stats.stamina));
        if (hero.id === 'ana') {
          front += 1;
          expect(numberIn(l)).toBe(Math.max(1, Math.round(raw * 0.7)));
        } else {
          back += 1;
          expect(numberIn(l)).toBe(raw);
        }
      }
    }
    expect(front).toBeGreaterThan(0);
    expect(back).toBeGreaterThan(0);
  });
});

// ----- watch -----------------------------------------------------------------

describe('watch', () => {
  it('Next Watch picks the most hurt other ally and lasts to the end of the next round', () => {
    forced(() => {
      const fergus = makeHero('fergus', 'medic', 4, { skillRanks: { fergus_gate_shove: 1, fergus_next_watch: 1 }, stats: statsOf({ stamina: 400, agility: 100 }) });
      const roster = [makeHero('ana', 'front'), fergus, makeHero('cy', 'back')];
      const c0 = craft(hardy(begin(roster, 1, ['ana', '', 'fergus', 'cy'], 3)), (x) => {
        x.heroes[at(x, 'fergus')].skills = [{ id: 'fergus_next_watch', rank: 1, hidden: false, used: 0 }];
        x.heroes[at(x, 'ana')].hp = 9000;
        x.heroes[at(x, 'cy')].hp = 9500;
      });
      const c = stepClimb(c0);
      const first = c.log.find((l) => l.actor === 'fergus' && l.round === 1)!;
      expect(first).toMatchObject({ kind: 'skill', target: 'ana', text: 'Fergus steps in front of Ana.' });
      expect(c.scratch.watchBy).toBe(at(c, 'fergus'));
      expect(c.scratch.watchFor).toBe(at(c, 'ana'));
      expect(c.scratch.watchLeft).toBe(1);
    });
  });

  /** Ana and Fen in front, Cy behind. Fen is plain, so only the numbers set here make a watch. */
  const trio = () => [makeHero('ana', 'front'), makeHero('fen', 'front'), makeHero('cy', 'back')];

  it('blows aimed at the one watched land on the watcher', () => {
    let turned = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const c0 = hardy(begin(trio(), 1, ['ana', 'fen', 'cy'], seed));
      const c = rounds(craft(c0, (x) => Object.assign(x.scratch, { watchBy: at(x, 'fen'), watchFor: at(x, 'ana'), watchLeft: 999 })), 30);
      expect(c.log.filter((l) => l.kind === 'hurt' && l.actor === 'ana')).toHaveLength(0);
      c.log.forEach((l, i) => {
        if (l.text !== 'Fen takes the blow meant for Ana.') return;
        turned += 1;
        const next = c.log[i + 1];
        expect(next.kind === 'hurt' ? next.actor : next.text.endsWith('goes for Fen and misses.') ? 'fen' : next.text).toBe('fen');
      });
    }
    expect(turned).toBeGreaterThan(0);
  });

  // Proof: if enemyAct dropped `!c.heroes[watcher].downed`, a watch left set on a downed hero would turn blows onto them.
  it('a blow is never turned onto someone who is down', () => {
    let anaHit = 0;
    let covered = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const c0 = craft(hardy(begin(trio(), 1, ['ana', 'fen', 'cy'], seed)), (x) => {
        const fen = x.heroes[at(x, 'fen')];
        fen.hp = 0;
        fen.downed = true;
        Object.assign(x.scratch, { watchBy: at(x, 'fen'), watchFor: at(x, 'ana'), watchLeft: 999, coverHero: at(x, 'cy'), coverLeft: 999 });
      });
      const c = rounds(c0, 30);
      expect(c.log.some((l) => l.text.includes('takes the blow meant for'))).toBe(false);
      expect(c.log.some((l) => l.text.startsWith('Fen steps in front of'))).toBe(false);
      expect(c.log.some((l) => l.kind === 'hurt' && l.actor === 'fen')).toBe(false);
      anaHit += c.log.filter((l) => l.kind === 'hurt' && l.actor === 'ana').length;
      covered += c.log.filter((l) => l.text === 'Ana steps in front of Cy.').length;
    }
    expect(anaHit).toBeGreaterThan(0);
    expect(covered).toBeGreaterThan(0);
  });

  it('watch ends when the watcher falls', () => {
    let fell = 0;
    for (let seed = 1; seed <= 6; seed++) {
      let c = craft(hardy(begin(trio(), 1, ['ana', 'fen', 'cy'], seed)), (x) => {
        x.heroes[at(x, 'fen')].hp = 1;
        Object.assign(x.scratch, { watchBy: at(x, 'fen'), watchFor: at(x, 'ana'), watchLeft: 999 });
      });
      for (let r = 0; r < 30 && !c.done && !c.heroes[at(c, 'fen')].downed; r++) c = stepClimb(c);
      if (!c.heroes[at(c, 'fen')].downed) continue;
      fell += 1;
      expect(c.scratch.watchLeft).toBe(0);
      const down = c.log.findIndex((l) => l.kind === 'down' && l.actor === 'fen');
      c = rounds(c, 10);
      const later = c.log.slice(down + 1);
      expect(later.some((l) => l.text.includes('takes the blow meant for'))).toBe(false);
      expect(later.some((l) => l.kind === 'hurt' && l.actor === 'ana')).toBe(true);
    }
    expect(fell).toBeGreaterThan(0);
  });

  // Proof: if enemyAct dropped `!turned` from the watch check, a blow turned by Cover onto Ana would be turned again onto Fen.
  it('the Cover order comes first, and a blow is turned aside once at most', () => {
    let covered = 0;
    let watched = 0;
    let coveredOntoWatched = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const roster = [makeHero('ana', 'front'), makeHero('bo', 'front'), makeHero('cy', 'back'), makeHero('fen', 'back')];
      const c0 = hardy(begin(roster, 1, ['ana', 'bo', 'cy', 'fen'], seed));
      // Both are on Cy: Cover wins every time.
      const both = rounds(craft(c0, (x) => Object.assign(x.scratch, { coverHero: at(x, 'cy'), coverLeft: 999, watchBy: at(x, 'fen'), watchFor: at(x, 'cy'), watchLeft: 999 })), 30);
      expect(both.log.some((l) => l.text === 'Fen takes the blow meant for Cy.')).toBe(false);
      expect(both.log.some((l) => l.kind === 'hurt' && l.actor === 'cy')).toBe(false);
      covered += both.log.filter((l) => l.text.endsWith('steps in front of Cy.')).length;
      // Without Cover the watch does its work.
      const alone = rounds(craft(c0, (x) => Object.assign(x.scratch, { watchBy: at(x, 'fen'), watchFor: at(x, 'cy'), watchLeft: 999 })), 30);
      watched += alone.log.filter((l) => l.text === 'Fen takes the blow meant for Cy.').length;

      // Ana is the only one in front to cover Cy, and Fen watches Ana. A blow Cover turns onto Ana stays on Ana.
      const pair = [makeHero('ana', 'front'), makeHero('cy', 'back'), makeHero('fen', 'back')];
      const p0 = hardy(begin(pair, 1, ['ana', '', 'cy', 'fen'], seed));
      const p = rounds(craft(p0, (x) => Object.assign(x.scratch, { coverHero: at(x, 'cy'), coverLeft: 999, watchBy: at(x, 'fen'), watchFor: at(x, 'ana'), watchLeft: 999 })), 30);
      p.log.forEach((l, i) => {
        if (l.text !== 'Ana steps in front of Cy.') return;
        coveredOntoWatched += 1;
        expect(p.log[i + 1].text).not.toBe('Fen takes the blow meant for Ana.');
      });
    }
    expect(covered).toBeGreaterThan(0);
    expect(watched).toBeGreaterThan(0);
    expect(coveredOntoWatched).toBeGreaterThan(0);
  });

  it('watch never counts as the Cover order for the hidden goal on floor 6', () => {
    let found = 0;
    for (let seed = 1; seed <= 60 && found < 2; seed++) {
      const roster = [
        makeHero('fergus', 'front', 4, { skillRanks: { fergus_gate_shove: 1, fergus_next_watch: 1, fergus_hold_the_door: 1 }, stats: { ...GIANT } }),
        giant('bo'), giant('cy', 'back'), giant('dee', 'back'), giant('eli', 'back'),
      ];
      const state = hall(roster, seed, { highestFloor: 5 });
      const c = rounds(startClimb(state, setupOf(6, ['fergus', 'bo', 'cy', 'dee', 'eli'], 'fergus')), 30);
      if (!c.cleared || said(c, 'fergus_next_watch', 'Fergus').length === 0) continue;
      found += 1;
      expect(c.scratch.coverUsed).toBe(0);
      expect(concludeClimb(state, c).hiddenFlag).toBeNull();
    }
    expect(found).toBeGreaterThan(0);
  });
});

// ----- heal ------------------------------------------------------------------

describe('heal', () => {
  it('a medic\'s heal turn picks evenly between Mend and their own heal', () => {
    let mends = 0;
    let broth = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const hesper = makeHero('hesper', 'medic', 1, { stats: statsOf({ intelligence: 20, stamina: 400 }) });
      // Ana starts well under the line and deep enough to stand all thirty rounds, so every heal turn has her to mend.
      const c0 = craft(hardy(begin([makeHero('ana', 'front'), hesper], 1, ['ana', '', 'hesper'], seed)), (x) => {
        x.heroes[at(x, 'ana')].hp = 5000;
      });
      const c = rounds(c0, 30);
      mends += c.log.filter((l) => l.text.startsWith('Hesper mends Ana for ')).length;
      broth += said(c, 'hesper_warm_broth', 'Hesper').length;
    }
    expect(mends + broth).toBeGreaterThan(200);
    expect(broth / (mends + broth)).toBeGreaterThan(0.4);
    expect(broth / (mends + broth)).toBeLessThan(0.6);
  });

  it('anyone else uses a heal only when someone is under the tactic\'s line', () => {
    let healed = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const roster = [makeHero('hesper', 'front'), makeHero('ana', 'front')];
      const calm = rounds(hardy(begin(roster, 1, ['hesper', 'ana'], seed)), 30);
      expect(said(calm, 'hesper_warm_broth', 'Hesper')).toHaveLength(0);
      const hurt = rounds(craft(hardy(begin(roster, 1, ['hesper', 'ana'], seed)), (x) => {
        x.heroes[at(x, 'ana')].hp = 1000;
      }), 30);
      for (const { m } of said(hurt, 'hesper_warm_broth', 'Hesper')) {
        healed += 1;
        expect(m!.groups!.target).toBe('Ana');
      }
    }
    expect(healed).toBeGreaterThan(0);
  });

  // With nobody hurt a heal has no place in the pool, and the role's special keeps its full weight: Strike 6, Heavy Blow 2.
  // So a hero with a heal hits exactly as hard as one without, until somebody needs the heal.
  // Kill line: if the heal kept its share and its pick became a plain strike, Heavy Blow would fall to one blow in eight.
  it('when nobody is hurt the heal leaves the pool, and the special keeps its full weight', () => {
    let strikes = 0;
    let heavy = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const hesper = makeHero('hesper', 'front', 1, { stats: statsOf({ stamina: 400, agility: 50 }) });
      const c = rounds(hardy(begin([hesper], 1, ['hesper'], seed)), 30);
      strikes += c.log.filter((l) => l.text.startsWith('Hesper strikes ')).length;
      heavy += c.log.filter((l) => l.text.startsWith('Hesper brings a heavy blow down on ')).length;
    }
    expect(strikes + heavy).toBeGreaterThan(600);
    expect(heavy / (strikes + heavy)).toBeGreaterThan(0.2);
    expect(heavy / (strikes + heavy)).toBeLessThan(0.3);
  });
});

// ----- brace and hold --------------------------------------------------------

describe('brace', () => {
  const everard = () => makeHero('everard', 'caster', 4, {
    skillRanks: { everard_true_eye: 1, everard_measured_press: 1, everard_ruled_brace: 1 },
    stats: statsOf({ agility: 100 }),
  });

  // Proof: if hurtHero ignored `braceLeft`, someone at 1 health would go down in round 1.
  it('Ruled Brace takes the turn when an ally is under 35%, and nobody falls until the round ends, once a climb', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const roster = [makeHero('ana', 'front'), makeHero('bo', 'front'), everard()];
      const low = craft(hardy(begin(roster, 1, ['ana', 'bo', 'everard'], seed)), (x) => x.heroes.forEach((h) => (h.hp = 1)));
      const one = stepClimb(low);
      const brace = said(one, 'everard_ruled_brace', 'Everard');
      expect(brace).toHaveLength(1);
      // Everard is fastest, so the brace is the first thing he does and the first thing anyone does.
      expect(one.log.findIndex((l) => l.round === 1 && (l.actor === 'everard' || l.actor?.includes('_')))).toBe(brace[0].i);
      expect(one.log.some((l) => l.text.endsWith('should be down. The ruled line holds.'))).toBe(true);
      expect(one.heroes.every((h) => !h.downed && h.hp === 1)).toBe(true);
      expect(one.scratch.braceLeft).toBe(0);
      // The next round it is spent, and the floor takes someone.
      const two = stepClimb(one);
      expect(said(two, 'everard_ruled_brace', 'Everard')).toHaveLength(1);
      expect(two.log.some((l) => l.round === 2 && l.text.endsWith('The ruled line holds.'))).toBe(false);
      expect(two.heroes.some((h) => h.downed)).toBe(true);
    }
  });

  it('is not used while everyone is at 35% or more', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const roster = [makeHero('ana', 'front'), makeHero('bo', 'front'), everard()];
      const half = craft(hardy(begin(roster, 1, ['ana', 'bo', 'everard'], seed)), (x) => x.heroes.forEach((h) => (h.hp = 3600)));
      expect(said(stepClimb(half), 'everard_ruled_brace', 'Everard')).toHaveLength(0);
    }
  });
});

describe('hold', () => {
  const wenna = () => makeHero('wenna', 'caster', 5, {
    skillRanks: { wenna_salt_poultice: 1, wenna_taste_the_drip: 1, wenna_long_night: 1 },
    stats: statsOf({ agility: 100, stamina: 400 }),
  });

  // Proof: if heroAct set the stagger to 1 instead of `hold.effect.turns`, the third turn check below would fail.
  it('Long Night costs the killable enemy with the most health its next two turns, once a climb, when an ally is under 50%', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const roster = [makeHero('ana', 'front'), wenna()];
      // Floor 2 has the water, which cannot be killed. It has the most health and must not be chosen.
      const c0 = craft(hardy(begin(roster, 2, ['ana', '', 'wenna'], seed)), (x) => {
        x.heroes[at(x, 'ana')].hp = 2000;
        x.enemies[2].hp = 2_000_000;
        x.enemies[6].hp = 5_000_000;
      });
      expect(c0.enemies[2].key).toBe('drips_3');
      expect(c0.enemies[6].key).toBe('slackwater_1');
      const c = rounds(c0, 9);
      const holds = said(c, 'wenna_long_night', 'Wenna');
      expect(holds).toHaveLength(1);
      expect(holds[0].l).toMatchObject({ round: 1, target: 'drips_3' });
      const turns = c.log.filter((l) => isEnemyTurn(l, 'drips_3'));
      expect(turns.slice(0, 2).every((l) => l.text.endsWith('staggers and does nothing.'))).toBe(true);
      expect(turns[2].text.endsWith('staggers and does nothing.')).toBe(false);
    }
  });

  it('is never picked from the pool while everyone is at half or more', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const c = rounds(hardy(begin([makeHero('ana', 'front'), wenna()], 1, ['ana', '', 'wenna'], seed)), 30);
      expect(said(c, 'wenna_long_night', 'Wenna')).toHaveLength(0);
      expect(c.log.some((l) => l.text.endsWith('staggers and does nothing.'))).toBe(false);
    }
  });
});

// ----- save and knot ---------------------------------------------------------

describe('save', () => {
  const joss = () => makeHero('joss', 'scout', 2, { stats: statsOf({ stamina: 400 }) });

  it('Lifeline reaches the first ally who goes down, once a climb', () => {
    let checked = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const roster = [makeHero('ana', 'front'), makeHero('bo', 'front'), joss()];
      let c = craft(hardy(begin(roster, 1, ['ana', 'bo', 'joss'], seed)), (x) => {
        x.heroes[at(x, 'ana')].hp = 1;
        x.heroes[at(x, 'bo')].hp = 1;
        // The knot is spent, so the fall is not stopped and the save can be seen.
        x.heroes[at(x, 'joss')].skills!.find((s) => s.id === 'joss_sure_knot')!.used = 1;
      });
      for (let r = 0; r < 10 && !(c.heroes[0].downed && c.heroes[1].downed); r++) c = stepClimb(c);
      if (!(c.heroes[0].downed && c.heroes[1].downed)) continue;
      checked += 1;
      const downs = c.log.map((l, i) => ({ l, i })).filter((x) => x.l.kind === 'down');
      expect(downs).toHaveLength(2);
      const [first, second] = downs.map((d) => d.l.actor!);
      const name = (id: string) => c.heroes[at(c, id)].name;
      expect(c.log[downs[0].i + 1]).toMatchObject({ kind: 'skill', actor: 'joss', target: first, text: `Joss has a line on ${name(first)} and hauls them clear.` });
      expect(c.scratch[`h${at(c, first)}_saved`]).toBe(1);
      expect(c.scratch[`h${at(c, second)}_saved`]).toBeUndefined();
      expect(said(c, 'joss_lifeline', 'Joss')).toHaveLength(1);
      expect(c.heroes[at(c, 'joss')].skills!.find((s) => s.id === 'joss_lifeline')!.used).toBe(1);
    }
    expect(checked).toBeGreaterThan(0);
  });

  // Proof: if concludeClimb used `medicStanding` alone and ignored `h${idx}_saved`, Ana's checks would roll at 50 and not match.
  it('the one reached rolls the death check as if a medic stood by, and it never adds to a real medic', () => {
    let differs = 0;
    for (let seed = 1; seed <= 30; seed++) {
      for (const medic of [false, true]) {
        const roster = [makeHero('ana', 'front'), makeHero('bo', 'front'), makeHero('lead', 'back'), makeHero('cy', medic ? 'medic' : 'back')];
        const state = hall(roster, seed);
        const c = craft(begin(roster, 1, ['ana', 'bo', 'lead', 'cy'], seed, { leader: 'lead' }), (x) => {
          x.done = true;
          for (const id of ['ana', 'bo']) {
            x.heroes[at(x, id)].hp = 0;
            x.heroes[at(x, id)].downed = true;
          }
          x.scratch[`h${at(x, 'ana')}_saved`] = 1;
        });
        const withMedic = saveChance({ medicStanding: true, bond: 0, tactic: 'steady' });
        const without = saveChance({ medicStanding: false, bond: 0, tactic: 'steady' });
        expect(withMedic).toBe(60);
        let r = c.rng;
        const [ana, r1] = rollDeathCheck('ana', withMedic, r);
        r = r1;
        const [bo] = rollDeathCheck('bo', medic ? withMedic : without, r);
        expect(concludeClimb(state, c).checks).toEqual([ana, bo]);
        if (rollDeathCheck('ana', without, c.rng)[0].survived !== ana.survived) differs += 1;
      }
    }
    // Some seeds give a different end at 50 than at 60, so the test can tell them apart.
    expect(differs).toBeGreaterThan(0);
  });
});

describe('knot', () => {
  // Proof: if hurtHero dropped `own.skill.used === 0` from the knot search, every fall would be stopped and the count would pass 1.
  it('Sure Knot keeps the first other ally who would fall on their feet at 1, once a climb', () => {
    let checked = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const roster = [makeHero('ana', 'front'), makeHero('bo', 'front'), makeHero('joss', 'scout', 2, { stats: statsOf({ stamina: 400 }) })];
      const c0 = craft(hardy(begin(roster, 1, ['ana', 'bo', 'joss'], seed)), (x) => {
        x.heroes[at(x, 'ana')].hp = 1;
        x.heroes[at(x, 'bo')].hp = 1;
      });
      const c = rounds(c0, 6);
      const knots = said(c, 'joss_sure_knot', 'Joss');
      expect(knots).toHaveLength(1);
      const { l, i } = knots[0];
      const kept = c.heroes.find((h) => h.id === l.target)!;
      expect(l.text).toBe(`${kept.name} should be down. The knot Joss tied holds.`);
      // The line comes straight after the blow that should have dropped them.
      expect(c.log[i - 1]).toMatchObject({ kind: 'hurt', actor: kept.id });
      // Nobody went down before the knot, and someone does after it.
      const downs = c.log.map((x, k) => (x.kind === 'down' ? k : -1)).filter((k) => k >= 0);
      expect(downs.every((k) => k > i)).toBe(true);
      if (downs.length > 0) checked += 1;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('never holds the one who tied it, and nobody ties a knot from the floor', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const alone = craft(hardy(begin([makeHero('joss', 'front', 2)], 1, ['joss'], seed)), (x) => (x.heroes[0].hp = 1));
      const a = rounds(alone, 5);
      expect(a.heroes[0].downed).toBe(true);
      expect(said(a, 'joss_sure_knot', 'Joss')).toHaveLength(0);

      const roster = [makeHero('ana', 'front'), makeHero('bo', 'front'), makeHero('joss', 'back', 2)];
      const fallen = craft(hardy(begin(roster, 1, ['ana', 'bo', 'joss'], seed)), (x) => {
        x.heroes[at(x, 'joss')].hp = 0;
        x.heroes[at(x, 'joss')].downed = true;
        x.heroes[at(x, 'ana')].hp = 1;
      });
      const f = rounds(fallen, 5);
      expect(f.heroes[at(f, 'ana')].downed).toBe(true);
      expect(said(f, 'joss_sure_knot', 'Joss')).toHaveLength(0);
      expect(said(f, 'joss_lifeline', 'Joss')).toHaveLength(0);
    }
  });
});

// ----- rank ------------------------------------------------------------------

describe('rank', () => {
  /** Every landed use of a forced skill, and the number it wrote, by the kind of enemy it hit. */
  function numbers(hero: HeroState, skillId: string, seeds = 3): { drips: number[]; sounders: number[] } {
    const out = { drips: [] as number[], sounders: [] as number[] };
    forced(() => {
      for (let seed = 1; seed <= seeds; seed++) {
        const c = rounds(hardy(begin([hero], 1, [hero.id], seed)), 30);
        for (const { l, m } of said(c, skillId, hero.name)) out[l.target!.split('_')[0] as 'drips' | 'sounders'].push(Number(m!.groups!.n));
      }
    });
    return out;
  }

  // Proof: if ranked() in combat.ts returned 1, the rank 3 wedge would write 38 and 36, not 46 and 44.
  it('each rank above 1 adds a tenth to a strike\'s power, sure or not', () => {
    const tough = { stats: statsOf({ strength: 20, stamina: 400, agility: 50 }) };
    const r1 = numbers(makeHero('tobin', 'medic', 1, tough), 'tobin_set_wedge');
    const r3 = numbers(makeHero('tobin', 'medic', 1, { ...tough, skillRanks: { tobin_set_wedge: 3 } }), 'tobin_set_wedge');
    // Twenty strength times 2.0, less the Drip's 2 or the Sounder's 4.
    expect(new Set(r1.drips)).toEqual(new Set([38]));
    expect(new Set(r1.sounders)).toEqual(new Set([36]));
    // At rank 3 the power is 2.4.
    expect(new Set(r3.drips)).toEqual(new Set([46]));
    expect(new Set(r3.sounders)).toEqual(new Set([44]));
    // Mave's sure strike at rank 2: 2.4 becomes 2.64.
    const mave = numbers(makeHero('mave', 'medic', 1, { ...tough, skillRanks: { mave_ripple_gig: 2 } }), 'mave_ripple_gig');
    expect(new Set(mave.drips)).toEqual(new Set([51]));
    expect(new Set(mave.sounders)).toEqual(new Set([49]));
  });

  it('each rank above 1 adds a tenth to a heal', () => {
    const counts: Record<number, Set<number>> = { 1: new Set(), 2: new Set() };
    for (const rank of [1, 2]) {
      for (let seed = 1; seed <= 6; seed++) {
        const hesper = makeHero('hesper', 'medic', 1, { stats: statsOf({ intelligence: 20, stamina: 400 }), skillRanks: rank > 1 ? { hesper_warm_broth: rank } : {} });
        const c0 = craft(hardy(begin([makeHero('ana', 'front'), hesper], 1, ['ana', '', 'hesper'], seed)), (x) => (x.heroes[at(x, 'ana')].hp = 1000));
        for (const { m } of said(rounds(c0, 30), 'hesper_warm_broth', 'Hesper')) counts[rank].add(Number(m!.groups!.n));
      }
    }
    // Twenty magic times 1.5, then times 1.65.
    expect(counts[1]).toEqual(new Set([30]));
    expect(counts[2]).toEqual(new Set([33]));
  });

  it('each rank above 1 adds a tenth to a mark\'s extra and to a guard\'s cut', () => {
    forced(() => {
      const vida = makeHero('vida', 'medic', 1, { stats: statsOf({ stamina: 400, agility: 50 }), skillRanks: { vida_read_the_hands: 3 } });
      let c = hardy(begin([vida], 1, ['vida'], 1));
      let seen = 0;
      for (let r = 1; r <= 6; r++) {
        c = stepClimb(c);
        for (const { l } of said(c, 'vida_read_the_hands', 'Vida').filter((x) => x.l.round === r)) {
          seen += 1;
          expect(c.scratch[`e${c.enemies.findIndex((e) => e.key === l.target)}_bonus`]).toBeCloseTo(0.36, 10);
        }
      }
      expect(seen).toBeGreaterThan(0);

      const ambrose = makeHero('ambrose', 'medic', 2, { stats: statsOf({ stamina: 400, agility: 100 }), skillRanks: { ambrose_form_the_line: 3 } });
      const g = stepClimb(hardy(begin([ambrose], 1, ['ambrose'], 1)));
      const cut = (SKILL_PLAY.ambrose_form_the_line.effect as Extract<SkillEffect, { kind: 'guard' }>).cut;
      expect(g.scratch.guardCut).toBeCloseTo(cut * 1.2, 10);
    });
  });
});

// ----- the pool --------------------------------------------------------------

describe('the pool', () => {
  it('the role\'s special and the hero\'s pool skills share a weight of 2 evenly beside the basic move\'s 6', () => {
    let strikes = 0;
    let heavy = 0;
    let wedge = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const tobin = makeHero('tobin', 'front', 1, { stats: statsOf({ stamina: 400, agility: 50 }) });
      const c = rounds(hardy(begin([tobin], 1, ['tobin'], seed)), 30);
      strikes += c.log.filter((l) => l.text.startsWith('Tobin strikes ')).length;
      heavy += c.log.filter((l) => l.text.startsWith('Tobin brings a heavy blow down on ')).length;
      wedge += said(c, 'tobin_set_wedge', 'Tobin').length;
    }
    const all = strikes + heavy + wedge;
    expect(all).toBeGreaterThan(600);
    // Six in eight, one in eight, one in eight.
    expect(strikes / all).toBeGreaterThan(0.68);
    expect(strikes / all).toBeLessThan(0.82);
    for (const share of [heavy / all, wedge / all]) {
      expect(share).toBeGreaterThan(0.08);
      expect(share).toBeLessThan(0.17);
    }
  });
});

// ----- a hidden skill shows itself -------------------------------------------

describe('a hidden skill shows itself', () => {
  const firstLine = fillLine(SKILL_PLAY.tobin_set_wedge.first!, { name: 'Tobin' });
  const party = (extra: Partial<HeroState> = {}) => [
    makeHero('tobin', 'front', 1, { stats: { ...GIANT }, ...extra }), giant('bo'), giant('cy', 'back'), giant('dee', 'back'), giant('eli', 'back'),
  ];
  const slots = ['tobin', 'bo', 'cy', 'dee', 'eli'];

  /** Runs floor 1 from this state until Tobin lands Set Wedge, and returns the fought and the concluded states. */
  function untilWedge(base: GameState): { fought: GameState; told: GameState } {
    for (let seed = 1; seed <= 400; seed++) {
      const fought = play({ ...base, rng: seedRng(seed) }, [{ type: 'enterClimb', setup: setupOf(1, slots, 'tobin') }, { type: 'climbSkip' }]);
      if (said(fought.climb!, 'tobin_set_wedge', 'Tobin').length === 0) continue;
      return { fought, told: step(fought, { type: 'climbConclude' }) };
    }
    throw new Error('Tobin never landed Set Wedge');
  }

  // Proof: if noteUse in combat.ts dropped `own.skill.used === 1`, the forced run below would log the line on every use.
  it('logs one extra line on its first use, puts it on the card, and Tobin keeps it at rank 1', () => {
    const { fought, told } = untilWedge(hall(party(), 1));
    const log = fought.climb!.log;
    const firstUse = said(fought.climb!, 'tobin_set_wedge', 'Tobin')[0].i;
    expect(log.filter((l) => l.text === firstLine)).toHaveLength(1);
    expect(log[firstUse + 1]).toMatchObject({ kind: 'scene', actor: 'tobin', text: firstLine });
    expect(told.lastResult!.outcome.shown).toEqual([{ heroId: 'tobin', skillId: 'tobin_set_wedge' }]);
    expect(told.roster.find((h) => h.id === 'tobin')!.skillRanks).toEqual({ tobin_set_wedge: 1 });

    // Used many times, it is still said once.
    forced(() => {
      const tobin = makeHero('tobin', 'medic', 1, { stats: statsOf({ stamina: 400, agility: 50 }) });
      const c = rounds(hardy(begin([tobin], 1, ['tobin'], 1)), 30);
      expect(said(c, 'tobin_set_wedge', 'Tobin').length).toBeGreaterThan(5);
      expect(c.log.filter((l) => l.text === firstLine)).toHaveLength(1);
    });
  });

  it('is never shown twice', () => {
    const { told } = untilWedge(hall(party(), 1));
    const again = untilWedge(step(told, { type: 'clearResult' }));
    expect(again.fought.climb!.heroes[0].skills![0].hidden).toBe(false);
    expect(again.fought.climb!.log.some((l) => l.text === firstLine)).toBe(false);
    expect(again.told.lastResult!.outcome.shown).toEqual([]);
    expect(again.told.roster.find((h) => h.id === 'tobin')!.skillRanks).toEqual({ tobin_set_wedge: 1 });
    // A skill already raised by training keeps its rank.
    const trained = untilWedge(hall(party({ skillRanks: { tobin_set_wedge: 3 } }), 1));
    expect(trained.told.lastResult!.outcome.shown).toEqual([]);
    expect(trained.told.roster.find((h) => h.id === 'tobin')!.skillRanks).toEqual({ tobin_set_wedge: 3 });
  });

  it('is kept only by those who came home, and never lowers a rank', () => {
    const roster = [
      makeHero('tobin', 'front'),
      makeHero('joss', 'scout', 2),
      makeHero('kit', 'back', 2),
      makeHero('mave', 'back'),
      makeHero('fergus', 'front', 4, { skillRanks: { fergus_gate_shove: 3 } }),
    ];
    const outcome: ClimbOutcome = {
      floor: 1, cleared: false, retreated: true, calledBack: true, outOfTime: false,
      standing: ['tobin', 'fergus'],
      checks: [{ id: 'joss', saves: [true, true, true], survived: true }, { id: 'mave', saves: [false, false, false], survived: false }],
      shown: [
        { heroId: 'tobin', skillId: 'tobin_set_wedge' },
        { heroId: 'joss', skillId: 'joss_sure_knot' },
        { heroId: 'kit', skillId: 'kit_dark_shot' },
        { heroId: 'mave', skillId: 'mave_ripple_gig' },
        { heroId: 'fergus', skillId: 'fergus_gate_shove' },
      ],
      mvp: 'tobin', xp: { tobin: 0, fergus: 0, joss: 0 }, grit: 0, keystones: 0, revealsFloor: true, hiddenFlag: null, firstClear: false,
    };
    const after = applyClimb(hall(roster, 1), outcome, ['Tobin', 'Joss', 'Mave', 'Fergus']);
    const ranks = (id: string) => after.roster.find((h) => h.id === id)?.skillRanks;
    expect(ranks('tobin')).toEqual({ tobin_set_wedge: 1 });
    expect(ranks('joss')).toEqual({ joss_sure_knot: 1 });
    // Kit stayed home, so whatever the card says, Kit shows nothing new.
    expect(ranks('kit')).toEqual({});
    expect(ranks('mave')).toBeUndefined();
    expect(ranks('fergus')).toEqual({ fergus_gate_shove: 3 });
  });
});

// ----- old, empty and saved climbs -------------------------------------------

describe('old, empty and saved climbs', () => {
  // Proof: if heroAct changed the weights whenever a skills list was present, even an empty one, the two logs would part.
  it('a hero with no skills fights exactly as one with an empty list', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const roster = [makeHero('ana', 'front'), makeHero('tobin', 'front'), makeHero('bo', 'back'), makeHero('cy', 'medic'), makeHero('joss', 'scout', 2)];
      const c0 = begin(roster, 1, ['ana', 'tobin', 'bo', 'cy', 'joss'], seed);
      const empty = craft(c0, (x) => x.heroes.forEach((h) => (h.skills = [])));
      const none = craft(c0, (x) => x.heroes.forEach((h) => delete h.skills));
      const a = rounds(empty, 30);
      const b = rounds(none, 30);
      expect(b.log).toEqual(a.log);
      expect(b.heroes.map((h) => ({ ...h, skills: [] }))).toEqual(a.heroes);
      expect(b.scratch).toEqual(a.scratch);
    }
  });

  it('a climb saved before skills were in the fight still plays to the end', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const roster = [makeHero('tobin', 'front'), makeHero('fergus', 'front', 4), makeHero('joss', 'scout', 2), makeHero('hesper', 'medic')];
      const s = play(hall(roster, seed), [{ type: 'enterClimb', setup: setupOf(1, ['tobin', 'fergus', 'joss', 'hesper'], 'tobin') }, { type: 'climbRound' }]);
      const old = JSON.parse(saveGame(s));
      for (const h of old.climb.heroes) delete h.skills;
      for (const k of ['guardLeft', 'guardCut', 'watchBy', 'watchFor', 'watchLeft', 'braceLeft', 'timedOut']) delete old.climb.scratch[k];
      const loaded = loadGame(JSON.stringify(old))!;
      expect(loaded.climb!.heroes.every((h) => h.skills === undefined)).toBe(true);
      const ended = play(loaded, [{ type: 'climbSkip' }, { type: 'climbConclude' }]);
      expect(ended.climb).toBeNull();
      expect(ended.lastResult!.outcome.shown).toEqual([]);
      // No own skill was used after the save, because the climb carried none.
      const later = step(loaded, { type: 'climbSkip' }).climb!.log.filter((l) => l.round >= 2);
      for (const id of Object.keys(SKILL_PLAY)) {
        const name = roster.find((h) => id.startsWith(h.id + '_'))?.name;
        if (name) expect(later.some((l) => l.kind === 'skill' && tpl(id, name).test(l.text))).toBe(false);
      }
    }
  });

  it('a climb with skills survives a trip through JSON in the middle and ends the same', () => {
    let midUse = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const roster = [
        // A four star holds every one of its skills, as the game hands them out, so the load repair has nothing to add.
        // The three stars hold none of theirs: each has a first use line, so it starts unseen and a load adds nothing.
        makeHero('tobin', 'front', 3), makeHero('fergus', 'front', 4, { skillRanks: { fergus_gate_shove: 2, fergus_next_watch: 1, fergus_hold_the_door: 1 } }),
        makeHero('joss', 'scout', 3), makeHero('hesper', 'medic', 3), makeHero('vida', 'scout', 3),
      ];
      const mid = play(hall(roster, seed), [
        { type: 'enterClimb', setup: setupOf(1, ['tobin', 'fergus', 'joss', 'hesper', 'vida'], 'tobin') },
        { type: 'climbRound' }, { type: 'climbRound' }, { type: 'climbRound' },
      ]);
      if (mid.climb!.heroes.some((h) => h.skills!.some((s) => s.used > 0))) midUse += 1;
      const rest = [{ type: 'climbSkip' as const }, { type: 'climbConclude' as const }];
      const straight = play(mid, rest);
      expect(play(clone(mid), rest)).toEqual(straight);
      expect(play(loadGame(saveGame(mid))!, rest)).toEqual(straight);
    }
    expect(midUse).toBeGreaterThan(0);
  });
});

// ----- the data --------------------------------------------------------------

describe('the skills data', () => {
  it('every id is a real skill in the cast, a class kit skill or a signature, and every line names its user', () => {
    // The kits and the signatures have play before any roster hero holds them, so they count as real here.
    const sigIds = (signatureFile as Signature[]).map((s) => signatureId(s.id));
    const real = new Set([...CAST.flatMap((h) => h.skills.map((s) => s.id)), ...Object.keys(KITS), ...sigIds]);
    for (const [id, play] of Object.entries(SKILL_PLAY)) {
      expect(real.has(id)).toBe(true);
      expect(play.line).toContain('{name}');
      if (play.first !== undefined) expect(play.first).toContain('{name}');
    }
  });

  it('the five skills that joined the fight later have an entry with no first use line', () => {
    const real = new Set(CAST.flatMap((h) => h.skills.map((s) => s.id)));
    for (const id of ['ambrose_dry_feet', 'kit_spring_hand', 'pella_slow_fall', 'fergus_hold_the_door', 'wenna_taste_the_drip']) {
      expect(real.has(id)).toBe(true);
      expect(SKILL_PLAY[id]).toBeDefined();
      expect(SKILL_PLAY[id].first).toBeUndefined();
    }
  });

  // The table and list in section 6 of the design, with the three numbers the balance run lowered:
  // Form the Line cuts a fifth, True Eye is 1.6 and Measured Press is 2.4.
  const SPEC: Record<string, SkillEffect> = {
    hesper_warm_broth: { kind: 'heal', power: 1.5 },
    tobin_set_wedge: { kind: 'stagger', power: 2.0, turns: 1 },
    mave_ripple_gig: { kind: 'strike', power: 2.4, sure: true },
    vida_read_the_hands: { kind: 'mark', power: 1.8, bonus: 0.3 },
    ambrose_form_the_line: { kind: 'guard', cut: 0.2 },
    joss_lifeline: { kind: 'save' },
    joss_sure_knot: { kind: 'knot' },
    kit_dark_shot: { kind: 'strike', power: 2.4, sure: true },
    noemi_strap_and_stick: { kind: 'save' },
    noemi_lift_the_weight: { kind: 'heal', power: 1.6 },
    pella_dead_weight: { kind: 'strike', power: 2.6 },
    everard_true_eye: { kind: 'mark', power: 1.6, bonus: 0.3 },
    everard_measured_press: { kind: 'strike', power: 2.4 },
    everard_ruled_brace: { kind: 'brace' },
    fergus_gate_shove: { kind: 'stagger', power: 2.0, turns: 1 },
    fergus_next_watch: { kind: 'watch' },
    wenna_salt_poultice: { kind: 'heal', power: 1.6 },
    wenna_long_night: { kind: 'stagger', power: 0, turns: 2 },
    // The five that joined the fight later.
    ambrose_dry_feet: { kind: 'endure', rounds: 2 },
    kit_spring_hand: { kind: 'steady', rounds: 1 },
    pella_slow_fall: { kind: 'soften', cut: 0.6 },
    fergus_hold_the_door: { kind: 'door', rounds: 3, rest: 2 },
    wenna_taste_the_drip: { kind: 'first' },
  };

  it('has exactly the skills the spec puts in play, besides the class kits and the signatures', () => {
    // Kill line: the 23 written entries and the two spreads in SKILL_PLAY in src/data/skills.ts.
    const sigIds = (signatureFile as Signature[]).map((s) => signatureId(s.id));
    const written = Object.keys(SKILL_PLAY).filter((id) => !(id in KITS) && !sigIds.includes(id));
    expect(written.sort()).toEqual(Object.keys(SPEC).sort());
    expect(Object.keys(SKILL_PLAY)).toHaveLength(Object.keys(SPEC).length + Object.keys(KITS).length + sigIds.length);
  });

  for (const [id, effect] of Object.entries(SPEC)) {
    it(`${id} does what the spec's list says`, () => {
      expect(SKILL_PLAY[id]?.effect).toEqual(effect);
    });
  }
});
