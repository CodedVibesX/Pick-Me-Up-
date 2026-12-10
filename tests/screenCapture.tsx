// Draws the screens that growth puts slots into, the way a player reaches them, and gives back the markup of each.
// The growth screen test compares what it draws today with markup kept from the build before the slots,
// so a slot that draws anything at all, or a screen that moved, is caught.

import { readFileSync } from 'node:fs';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { saveGame } from '../src/engine/game';
import type { ClimbReport, GameState } from '../src/engine/types';
import { App } from '../src/ui/App';
import { STORE, settled } from './dom';

/** Every screen is drawn on this date, so the daily summon and the day turn never depend on the real clock. */
const TODAY = '2026-12-09';

let host: HTMLElement | null = null;

async function shut(): Promise<void> {
  if (!host) return;
  const el = host;
  host = null;
  await act(() => render(null, el));
  el.remove();
  localStorage.clear();
}

async function openText(text: string): Promise<HTMLElement> {
  await shut();
  localStorage.setItem(STORE, text);
  const el = document.createElement('div');
  document.body.appendChild(el);
  await act(() => render(<App today={() => TODAY} />, el));
  host = el;
  return el;
}

const openGame = (game: GameState) => openText(saveGame(game));

function pick(el: HTMLElement, selector: string, text?: string): HTMLElement {
  const found = [...el.querySelectorAll<HTMLElement>(selector)].find((n) => text === undefined || (n.textContent ?? '').includes(text));
  if (!found) throw new Error(`Nothing to press: ${selector} ${text ?? ''}`);
  return found;
}

async function tap(el: HTMLElement, selector: string, text?: string): Promise<void> {
  const target = pick(el, selector, text);
  await act(() => target.click());
}

const fixtureText = (name: string) => readFileSync(`tests/fixtures/${name}`, 'utf8');

/** The settled first session moved on to floor 6, with one hero hurt, one low, one training and one dead. */
function lived(): GameState {
  const s = settled(true);
  const named = s.roster.filter((h) => h.named);
  const roster = s.roster.map((h) => {
    if (h.id === named[0]?.id) return { ...h, job: 'training' as const, push: true };
    if (h.id === named[1]?.id) return { ...h, hurt: true, job: 'rest' as const };
    if (h.id === named[2]?.id) return { ...h, morale: 12 };
    return h;
  });
  return { ...s, highestFloor: 6, floorsKnown: [1, 2, 3, 4, 5, 6], grit: 2500, keystones: 40, roster, lastDailyPull: TODAY };
}

/** A result card with a death, someone carried home and a clear. */
function withCard(game: GameState): GameState {
  const named = game.roster.filter((h) => h.named && !h.hurt);
  const [a, b, c] = named;
  const report: ClimbReport = {
    outcome: {
      floor: 7, cleared: true, retreated: false, standing: [a.id], checks: [{ id: b.id, saves: [false], survived: false }, { id: c.id, saves: [true], survived: true }],
      mvp: a.id, xp: { [a.id]: 40, [c.id]: 40 }, grit: 900, keystones: 6, calledBack: false, outOfTime: false, shown: [], revealsFloor: true, hiddenFlag: null, firstClear: true,
    },
    party: [a, b, c].map((h) => ({ id: h.id, name: h.name, star: h.star, named: true })),
    scout: false,
    wardenAside: false,
    ate: true,
  };
  return { ...game, lastResult: report };
}

/** The markup of every screen with a slot, by a name for each. */
export async function captureScreens(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const keep = (name: string, el: HTMLElement) => (out[name] = el.innerHTML);

  // The Hall before floor 5 and after it, for the Daily Expedition door.
  keep('hall at floor 0, one dead', await openGame(settled(true)));
  keep('hall at floor 4', await openGame({ ...lived(), highestFloor: 4 }));
  let el = await openGame(lived());
  keep('hall at floor 6', el);

  // The hero pages, one by one.
  const game = lived();
  for (const h of game.roster.filter((x) => x.named)) {
    el = await openGame(game);
    await tap(el, 'button', 'Roster');
    await tap(el, '.roster .tile', h.name);
    keep('hero page of ' + h.id, el);
  }

  // The wall, the track, the gate with its picker, the places that growth opens, and the report.
  el = await openGame(game);
  await tap(el, 'button', 'Hall of Rest');
  keep('wall', el);
  el = await openGame(game);
  await tap(el, '.doors button', 'Training');
  keep('track', el);
  el = await openGame(game);
  await tap(el, '.doors button', 'Rift Gate');
  keep('picker', el);
  for (const label of ['Magic Hall', 'Recovery House', 'Second Ring', 'Promotion', 'Craft Row']) {
    el = await openGame(game);
    await tap(el, 'button.place', label);
    keep('place ' + label, el);
  }
  el = await openGame({ ...game, roster: game.roster.filter((h) => h.role !== 'caster') });
  await tap(el, 'button.place', 'Magic Hall');
  keep('place Magic Hall with no measurer', el);

  // Result cards: one made here, and two from saves of older builds.
  keep('result card', await openGame(withCard(game)));
  keep('result card from an old save', await openText(fixtureText('old-save-card.json')));
  keep('result card at floor 5', await openText(fixtureText('old-save-floor5-end.json')));

  // A save with a hall report and the hall at floor 6, and its report.
  el = await openText(fixtureText('old-save-floor6-cleared.json'));
  keep('hall from an old save', el);
  await tap(el, '.report-strip');
  keep('report from an old save', el);
  el = await openText(fixtureText('old-save-floor6-cleared.json'));
  await tap(el, '.doors button', 'Rift Gate');
  keep('picker from an old save', el);

  await shut();
  return out;
}
