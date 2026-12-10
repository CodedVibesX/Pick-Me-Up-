// @vitest-environment happy-dom
// The screens of requests: the card in the Hall, the note on the hero page, and the lines of the hall report.
// Drawn and pressed the way a player does.

import { afterEach, describe, expect, it } from 'vitest';
import { dashLines } from '../scripts/guard.mjs';
import { REQUEST_NUMBERS as N } from '../src/engine/requests';
import type { GameState, HeroState, RequestState } from '../src/engine/types';
import { REQUEST_WORDS as W, reportText } from '../src/ui/Requests';
import { reportText as islandReport } from '../src/ui/Island';
import { find, open, press, saved, settled, tidy } from './dom';

afterEach(tidy);

/** The settled first session with floor 5 cleared, money to spend, Tobin changed as asked, and this request. */
function game(request: RequestState | null, tobin: Partial<HeroState> = {}, extra: Partial<GameState> = {}): GameState {
  const s = settled(true);
  return {
    ...s,
    highestFloor: 6,
    floorsKnown: [1, 2, 3, 4, 5, 6],
    grit: 5000,
    keystones: 100,
    day: 4,
    request,
    roster: s.roster.map((h) => (h.id === 'tobin' ? { ...h, morale: 60, climber: true, ...tobin } : h)),
    ...extra,
  };
}

const ask = (kind: RequestState['kind'], what?: string, extra: Partial<RequestState> = {}): RequestState =>
  what === undefined ? { id: 'tobin', kind, since: 4, promised: false, ...extra } : { id: 'tobin', kind, what, since: 4, promised: false, ...extra };
const tobinOf = (s: GameState) => s.roster.find((h) => h.id === 'tobin')!;
const card = (el: HTMLElement) => el.querySelector<HTMLElement>('.request-card');
const cardText = (el: HTMLElement) => card(el)?.textContent ?? '';
const yesButton = (el: HTMLElement, selector = '.request-card') => el.querySelector<HTMLButtonElement>(selector + ' .request-answers button.primary')!;
/** Another named hero of the settled game, for company. */
const otherOf = (s: GameState) => s.roster.find((h) => h.named && h.id !== 'tobin')!;

async function heroPage(state: GameState, name: string): Promise<HTMLElement> {
  const el = await open(state);
  await press(el, 'button', 'Roster');
  await press(el, '.roster .tile', name);
  return el;
}

describe('the Hall card', () => {
  it('is not there with no request', async () => {
    const el = await open(game(null));
    expect(card(el)).toBeNull();
  });

  it('shows a request for a day off with every number before the press', async () => {
    const s = game(ask('rest'));
    const el = await open(s);
    const text = cardText(el);
    const name = tobinOf(s).name;
    expect(text).toContain(W.request);
    expect(text).toContain(name);
    expect(text).toContain(`${name} asks for a day off.`);
    expect(text).toContain(`Yes: ${name} rests until the day turns, then goes back to the job they had. Kept: +8 Mood and 2 Bond progress.`);
    expect(text).toContain('A broken Promise costs 15 Mood and 2 Bond progress.');
    expect(text).toContain('No: costs 5 Mood.');
    expect(text).toContain('Waits until the end of Day 5. Left unanswered, it costs 10 Mood.');
    expect(yesButton(el).textContent).toBe('Yes');
    expect(yesButton(el).disabled).toBe(false);
  });

  it('a yes to a day off sends the hero to rest and the card shows the promise, with no buttons', async () => {
    const s = game(ask('rest'), { job: 'none' });
    const el = await open(s);
    await press(el, '.request-answers button', W.yes);
    const after = saved();
    expect(after.request!.promised).toBe(true);
    expect(tobinOf(after).job).toBe('rest');
    expect(card(el)!.classList.contains('promise')).toBe(true);
    expect(cardText(el)).toContain(W.promise);
    expect(cardText(el)).toContain(W.promiseRest(tobinOf(s).name));
    expect(card(el)!.querySelectorAll('.request-answers button')).toHaveLength(0);
  });

  it('a no closes it, costs 5 mood and says so', async () => {
    const s = game(ask('rest'));
    const el = await open(s);
    await press(el, '.request-answers button', W.no);
    const after = saved();
    expect(after.request).toBeNull();
    expect(tobinOf(after).morale).toBe(60 - N.noCost);
    expect(el.textContent).toContain(W.declined);
    expect(el.querySelectorAll('.request-answers button')).toHaveLength(0);
  });

  it('a request for a thing shows the price on Yes and what the gift does, and gives it', async () => {
    const s = game(ask('thing', 'iron'));
    const el = await open(s);
    const name = tobinOf(s).name;
    expect(cardText(el)).toContain(`${name} asks if a good whetstone can be had.`);
    // Tobin has no shown skill the track could raise yet, so the card promises no practice.
    expect(cardText(el)).toContain('Yes: buys a good whetstone for 800 Grit and gives it. +11 Mood and 4 Bond progress.');
    expect(cardText(el)).not.toContain('broken Promise');
    expect(yesButton(el).textContent).toBe('Yes, for 800 Grit');
    await press(el, '.request-answers button', 'Yes, for 800 Grit');
    const after = saved();
    expect(after.grit).toBe(5000 - 800);
    expect(after.request).toBeNull();
    expect(tobinOf(after).giftsKnown).toContain('iron');
    expect(el.textContent).toContain(W.granted);
  });

  it('Yes is off when the thing cannot be paid, and says why', async () => {
    const el = await open(game(ask('thing', 'iron'), {}, { grit: 799 }));
    expect(yesButton(el).disabled).toBe(true);
    expect(cardText(el)).toContain(W.price);
    // No still works.
    await press(el, '.request-answers button', W.no);
    expect(saved().request).toBeNull();
  });

  it('a thing for Keystones shows the Keystones', async () => {
    const el = await open(game(ask('thing', 'honours')));
    expect(yesButton(el).textContent).toBe('Yes, for 25 Keystones');
  });

  it('Yes is off for a day off when the hero has been out today', async () => {
    const s = game(ask('rest'), { climbed: true });
    const el = await open(s);
    expect(yesButton(el).disabled).toBe(true);
    expect(cardText(el)).toContain(W.out(tobinOf(s).name));
  });

  it('a request for company, and then its promise', async () => {
    const base = game(null);
    const other = otherOf(base);
    const s = { ...base, request: ask('company', other.id) };
    const el = await open(s);
    const name = tobinOf(s).name;
    expect(cardText(el)).toContain(`${name} asks to go up beside ${other.name} next time.`);
    expect(cardText(el)).toContain(`Yes: a Promise. Take ${other.name} on ${name}'s next climb. Kept: +8 Mood and 2 Bond progress.`);
    await press(el, '.request-answers button', W.yes);
    expect(saved().request!.promised).toBe(true);
    expect(cardText(el)).toContain(W.promiseCompany(name, other.name));
  });

  it("the hero's name opens their page", async () => {
    const s = game(ask('rest'));
    const el = await open(s);
    await press(el, '.request-who', tobinOf(s).name);
    expect(el.querySelector('.hero-facts')).not.toBeNull();
    expect(el.textContent).toContain(tobinOf(s).name);
  });
});

describe('the note on the hero page', () => {
  it('shows the request in one line with the numbers, and answers it', async () => {
    const s = game(ask('rest'));
    const name = tobinOf(s).name;
    const el = await heroPage(s, name);
    const note = el.querySelector('.request-note')!;
    expect(note.textContent).toContain(`${W.request}: ${name} asks for a day off.`);
    expect(note.textContent).toContain('Yes: +8 Mood. No: costs 5 Mood.');
    await press(el, '.request-note button', W.no);
    expect(saved().request).toBeNull();
    expect(el.textContent).toContain(W.declined);
  });

  it('shows a promise without buttons', async () => {
    const s = game(ask('rest', undefined, { promised: true }), { job: 'rest' });
    const name = tobinOf(s).name;
    const el = await heroPage(s, name);
    const note = el.querySelector('.request-note')!;
    expect(note.textContent).toContain(W.promise);
    expect(note.textContent).toContain(W.promiseRest(name));
    expect(note.querySelectorAll('button')).toHaveLength(0);
  });

  it('is not on any other hero page', async () => {
    const s = game(ask('rest'));
    const el = await heroPage(s, otherOf(s).name);
    expect(el.querySelector('.request-note')).toBeNull();
  });
});

describe('the hall report', () => {
  it('says a request came, and that one went unanswered', () => {
    const s = game(null);
    const name = tobinOf(s).name;
    expect(reportText(s, { kind: 'request', id: 'tobin', ask: 'rest' })).toBe(W.reportAsk(name));
    expect(reportText(s, { kind: 'requestLapsed', id: 'tobin' })).toBe(W.reportLapsed(name));
    expect(reportText(s, { kind: 'lit' })).toBe('');
    // The island's report screen reads them.
    expect(islandReport(s, { kind: 'request', id: 'tobin', ask: 'thing', what: 'iron' })).toBe(W.reportAsk(name));
  });
});

describe('the words', () => {
  it('have no dashes', () => {
    const strings: string[] = [];
    for (const v of Object.values(W)) {
      if (typeof v === 'string') strings.push(v);
      else strings.push((v as (...a: unknown[]) => string)('Ana', 'Bo', 7, 8));
    }
    for (const line of strings) expect(dashLines(line, 'message'), line).toEqual([]);
  });

  it('show nothing for a request whose hero is not on the roster', async () => {
    const s = { ...game(null), request: { id: 'nobody', kind: 'rest' as const, since: 4, promised: false } };
    const el = await open(s);
    expect(card(el)).toBeNull();
    expect(find(el, 'button', W.no)).toBeUndefined();
  });
});
