// @vitest-environment happy-dom
// The five written skills that joined the fight, on screen: the hero page says what each does in a fight, with its
// numbers, names no top rank for the ones that do not rank, and names the next step of the two that grow.

import { afterEach, describe, expect, it } from 'vitest';
import type { GameState, HeroState } from '../src/engine/types';
import { SKILL_WORDS, passiveNotes, rankTag, skillNotes } from '../src/ui/SkillNotes';
import { skillRows, trainingNote } from '../src/ui/Island';
import { find, open, press, tidy } from './dom';
import { hall, makeHero } from './helpers';

afterEach(tidy);

async function heroPage(roster: HeroState[], name: string, extra: Partial<GameState> = {}): Promise<HTMLElement> {
  const el = await open(hall(roster, 1, extra));
  await press(el, 'button', 'Roster');
  await press(el, '.tile', name);
  return el;
}

const row = (el: HTMLElement, name: string) => find(el, '.skills li', name)!.textContent!;

describe('the hero page', () => {
  it('Ambrose and Kit: a passive says what it does in a fight, with no rank', async () => {
    const ambrose = makeHero('ambrose', 'front', 3, { skillRanks: { ambrose_form_the_line: 1, ambrose_dry_feet: 1 } });
    const kit = makeHero('kit', 'back', 3, { skillRanks: { kit_dark_shot: 1, kit_spring_hand: 1 } });
    let el = await heroPage([ambrose, kit], 'Ambrose');
    expect(row(el, 'Dry Feet')).toContain('Passive');
    expect(row(el, 'Dry Feet')).toContain('In a fight: each stage lets the party stay 2 more rounds.');
    expect(row(el, 'Dry Feet')).not.toContain('Not yet in the fight');
    expect(row(el, 'Dry Feet')).not.toContain('Rank');
    el = await heroPage([ambrose, kit], 'Kit');
    expect(row(el, 'Spring Hand')).toContain('In a fight: for 1 round after a break, no one in the party misses.');
    expect(row(el, 'Spring Hand')).not.toContain('Not yet in the fight');
  });

  it('Pella: Slow Fall shows its share, its rank against the cap, and what the next rank catches', async () => {
    const pella = makeHero('pella', 'medic', 3, { skillRanks: { pella_slow_fall: 1, pella_dead_weight: 1 } });
    const el = await heroPage([pella], 'Pella');
    const text = row(el, 'Slow Fall');
    expect(text).toContain('Rank 1 of 5');
    expect(text).toContain('In a fight: once a climb, catches 60 in 100 of the first big hit on an ally.');
    expect(text).toContain('Rank 2: catches 63 in 100 of the blow.');
    // At rank 6 it is at three quarters, and no later rank names a step.
    expect(skillNotes('pella_slow_fall', 6, 10)).toEqual(['In a fight: once a climb, catches 75 in 100 of the first big hit on an ally.']);
  });

  it('Fergus: Hold the Door says how long it holds and what it costs, and when that cost falls', async () => {
    const fergus = makeHero('fergus', 'front', 4, { skillRanks: { fergus_gate_shove: 1, fergus_next_watch: 1, fergus_hold_the_door: 1 } });
    const el = await heroPage([fergus], 'Fergus');
    const text = row(el, 'Hold the Door');
    expect(text).toContain('In a fight: once a climb, when an ally is under half health, takes the single blows meant for the others for 3 rounds, then loses 2 turns.');
    expect(text).toContain('Rank 5: loses only 1 turn after holding.');
    expect(skillNotes('fergus_hold_the_door', 5, 5)).toEqual([
      'In a fight: once a climb, when an ally is under half health, takes the single blows meant for the others for 3 rounds, then loses 1 turn.',
    ]);
  });

  it('Wenna: Taste the Drip says what it does, and names no top rank, since rank gives it nothing', async () => {
    const wenna = makeHero('wenna', 'caster', 5, { skillRanks: { wenna_salt_poultice: 1, wenna_taste_the_drip: 1, wenna_long_night: 1 } });
    const el = await heroPage([wenna], 'Wenna');
    const text = row(el, 'Taste the Drip');
    expect(text).toContain('In a fight: at the start of each stage, the whole party moves before the Press, even in the dark.');
    expect(text).toContain('Rank 1');
    expect(text).not.toContain('Rank 1 of');
    expect(text).not.toContain('Rank 2:');
    expect(rankTag('wenna_taste_the_drip', 1, 10)).toBe('Rank 1');
  });

  it('no skill of the 12 says it is not in the fight', () => {
    const all = [
      makeHero('ambrose', 'front', 3, { skillRanks: { ambrose_form_the_line: 1, ambrose_dry_feet: 1 } }),
      makeHero('kit', 'back', 3, { skillRanks: { kit_dark_shot: 1, kit_spring_hand: 1 } }),
      makeHero('pella', 'medic', 3, { skillRanks: { pella_slow_fall: 1, pella_dead_weight: 1 } }),
      makeHero('fergus', 'front', 4, { skillRanks: { fergus_gate_shove: 1, fergus_next_watch: 1, fergus_hold_the_door: 1 } }),
      makeHero('wenna', 'caster', 5, { skillRanks: { wenna_salt_poultice: 1, wenna_taste_the_drip: 1, wenna_long_night: 1 } }),
    ];
    for (const h of all) for (const r of skillRows(h)) expect(r.idle, `${h.id} ${r.id}`).toBe(false);
  });

  it('a passive that is not one of the five has no fight line', () => {
    expect(passiveNotes('joss_sure_knot')).toEqual([]);
    expect(passiveNotes('ambrose_dry_feet')).toEqual([SKILL_WORDS.does.endure(2)]);
  });
});

describe('the track', () => {
  it('trains Slow Fall first for Pella, and says what its next rank catches', () => {
    const pella = makeHero('pella', 'medic', 3, { job: 'training', skillRanks: { pella_slow_fall: 1, pella_dead_weight: 1 } });
    const note = trainingNote(pella, hall([pella], 1));
    expect(note).toContain('Slow Fall, Rank 1: 0 of 2 points to Rank 2.');
    expect(note).toContain('Rank 2: catches 63 in 100 of the blow.');
  });

  it('passes over Taste the Drip, since rank gives it nothing', () => {
    const wenna = makeHero('wenna', 'caster', 5, { job: 'training', skillRanks: { wenna_salt_poultice: 2, wenna_taste_the_drip: 1, wenna_long_night: 2 } });
    expect(trainingNote(wenna, hall([wenna], 1))).toContain('Salt Poultice, Rank 2');
  });
});
