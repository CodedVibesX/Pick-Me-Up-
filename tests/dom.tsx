// Helpers for tests that drive the screens the way a player does: open a saved game, press what is on the page.
// A test file that uses these must start with the happy-dom comment, and must call tidy() after each test.

import { render } from 'preact';
import { act } from 'preact/test-utils';
import { loadGame, newGame, saveGame } from '../src/engine/game';
import type { GameState } from '../src/engine/types';
import { SLOT_KEYS, type Slot } from '../src/ports/saves';
import { App } from '../src/ui/App';
import { play } from './helpers';

export const STORE = 'everyone-holds.autosave';

/** A game that has finished the first session with the warden's offer refused, or accepted. */
export const settled = (accept = false) =>
  play(newGame(7), [{ type: 'begin' }, { type: 'pickTutorial', id: 'tobin' }, { type: 'pull', banner: 'standard', count: 10 }, { type: 'answerOffer', accept }]);

let host: HTMLElement | null = null;

/** Save this game, then open the page on it. */
export async function open(state: GameState): Promise<HTMLElement> {
  localStorage.setItem(STORE, saveGame(state));
  return reopen();
}

/** Close the page and open it again, the way a reload does. Only the save survives. */
export async function reopen(): Promise<HTMLElement> {
  await close();
  const el = document.createElement('div');
  document.body.appendChild(el);
  await act(() => render(<App />, el));
  host = el;
  return el;
}

export async function close(): Promise<void> {
  if (!host) return;
  const el = host;
  host = null;
  await act(() => render(null, el));
  el.remove();
}

/** The storage key of a slot. Game 1 is STORE. */
export const slotKey = (slot: Slot): string => SLOT_KEYS[slot];

/** The game as the page last saved it, in Game 1 unless another slot is named. */
export const saved = (slot: Slot = 1): GameState => loadGame(localStorage.getItem(slotKey(slot)) ?? '')!;

export function find(el: HTMLElement, selector: string, text?: string): HTMLElement | undefined {
  return [...el.querySelectorAll<HTMLElement>(selector)].find((n) => text === undefined || (n.textContent ?? '').includes(text));
}

export async function press(el: HTMLElement, selector: string, text?: string): Promise<void> {
  const target = find(el, selector, text);
  if (!target) throw new Error(`Nothing to press: ${selector}${text ? ' with "' + text + '"' : ''}`);
  if ((target as HTMLButtonElement).disabled) throw new Error(`It is disabled: ${selector}${text ? ' with "' + text + '"' : ''}`);
  await act(() => target.click());
}

/** Tick or untick a checkbox the way a player does. */
export async function tick(el: HTMLElement, selector: string, on: boolean): Promise<void> {
  const box = el.querySelector<HTMLInputElement>(selector);
  if (!box) throw new Error(`No checkbox: ${selector}`);
  await act(() => {
    box.checked = on;
    box.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

/** Let real time pass, for the few things on screen that wait. */
export async function wait(ms: number): Promise<void> {
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));
}

/** Close the page and forget the save. Call after each test. */
export async function tidy(): Promise<void> {
  await close();
  localStorage.clear();
}
