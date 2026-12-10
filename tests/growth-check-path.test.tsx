// @vitest-environment happy-dom
// A new player's path from the first clear of floor 5 to a first promotion, walked on the real screens of a careful
// game. With PROBE set it prints what each screen says along the way and counts the presses.

import { writeFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { step } from '../src/engine/game';
import { temperNeeds } from '../src/engine/tempering';
import type { GameState } from '../src/engine/types';
import { carefulGame } from './campaign';
import { find, open, press, saved, tidy } from './dom';

afterEach(tidy);

const TODAY = new Date().toISOString().slice(0, 10);
const text = (el: HTMLElement) => el.textContent ?? '';

/** The careful game of this seed on the first state where floor reaches this number, with the date held. */
function reach(seed: number, floor: number): GameState {
  for (let n = 1; n <= 150; n++) {
    const s = carefulGame(seed, n);
    if (s.highestFloor >= floor) return { ...s, lastSeenDate: TODAY, lastDailyPull: TODAY };
  }
  throw new Error('never reached');
}

describe('from floor 5 to a first promotion', () => {
  it.runIf(!!process.env.PROBE)('prints the walk', async () => {
    const out: string[] = [];
    let presses = 0;
    const tap = async (el: HTMLElement, sel: string, t?: string) => {
      presses++;
      await press(el, sel, t);
    };
    const five = reach(5, 5);
    let el = await open(five);
    out.push('HALL AT 5: ' + text(el));
    await tap(el, 'button', 'Read');
    out.push('REPORT AT 5: ' + text(el));
    el = await open(five);
    await tap(el, 'button', 'Roster');
    await tap(el, '.roster .tile', 'Mave');
    out.push('MAVE AT 5: ' + text(el));
    el = await open(five);
    await tap(el, 'button.place', 'Promotion');
    out.push('HOUSE AT 5: ' + text(el));
    el = await open(five);
    await tap(el, 'button.place', 'Magic Hall');
    out.push('MAGIC HALL AT 5: ' + text(el));
    el = await open(five);
    await tap(el, '.doors .run-door');
    out.push('RUN AT 5: ' + text(el));

    // Floor 6 cleared: one stone of each kind. Then a catalyst from the hall and a rank from the track.
    const six = reach(5, 6);
    el = await open(six);
    out.push('HALL AT 6: ' + text(el));
    const mave = six.roster.find((h) => h.id === 'mave')!;
    out.push('MAVE NEEDS AT 6: ' + JSON.stringify(temperNeeds(six, mave).needs));
    await tap(el, 'button.place', 'Magic Hall');
    await tap(el, 'button', 'Make a catalyst');
    out.push('AFTER PRESS: ' + text(el) + ' catalysts ' + saved().catalysts);
    // The rank: a skill at rank 2. Give it by the rules: training days.
    let s = saved();
    s = step(s, { type: 'setJob', id: 'mave', job: 'training' });
    let days = 0;
    while (!temperNeeds(s, s.roster.find((h) => h.id === 'mave')!).met && days < 20) {
      days++;
      s = step(s, { type: 'returnTo', today: new Date(Date.UTC(2031, 0, days)).toISOString().slice(0, 10) });
    }
    out.push(`DAYS OF TRAINING TO QUALIFY: ${days}; report lines ${JSON.stringify(s.reports.at(-1)?.lines.map((l) => l.kind))}`);
    el = await open({ ...s, lastSeenDate: TODAY, lastDailyPull: TODAY });
    out.push('HALL WHEN LIT: ' + text(el));
    const before = presses;
    await tap(el, 'button.place', 'Promotion');
    out.push('HOUSE WHEN LIT: ' + text(el));
    await tap(el, '.temper-hero button', 'Promote');
    out.push('ASK: ' + text(el));
    await tap(el, '.temper-ask button', 'Yes, promote');
    if (find(el, '.temper-door button', 'Skip')) await tap(el, '.temper-door button', 'Skip');
    out.push('CARD: ' + text(el));
    const pick = find(el, '.hallmark-choice button');
    if (pick) await tap(el, '.hallmark-choice button');
    await tap(el, '.temper-card button.primary', 'Close');
    out.push(`PRESSES FROM THE LIT HALL TO A CLOSED CARD: ${presses - before}. STAR NOW: ${saved().roster.find((h) => h.id === 'mave')!.star}`);
    writeFileSync(process.env.PROBE!, out.join('\n\n'));
    expect(true).toBe(true);
  }, 600000);

  // The hero page lists Ember, Tide, Gale and Catalyst as needs, and says where a stone and a catalyst come from.
  it('the hero page says where each missing need comes from', async () => {
    const el = await open(reach(5, 5));
    await press(el, 'button', 'Roster');
    await press(el, '.roster .tile', 'Mave');
    const panel = el.querySelector('.temper-panel')!;
    expect(panel).toBeTruthy();
    expect(panel.textContent).toMatch(/Expedition/);
    expect(panel.textContent).toMatch(/Magic Hall|Guild/);
  });
});
