// @vitest-environment happy-dom
// The screens of tempering: the dark and the lit house, the two presses, the closed door beat, the card with and
// without a choice of two, what a hero still lacks, what the last level added, the wall, and the report line.

import { afterEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({ offer: [] as string[] }));
vi.mock('../src/engine/hallmarks', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/engine/hallmarks')>();
  return { ...real, drawOffer: () => [...fake.offer] };
});
vi.mock('../src/ui/Hallmarks', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/ui/Hallmarks')>();
  return {
    ...real,
    OfferChoice: (p: { hero: { id: string; hallmarkOffer: string[] | null } }) => <div class="offer-marker">{p.hero.id + ':' + (p.hero.hallmarkOffer ?? []).join(',')}</div>,
  };
});

import { canTemper, TEMPER_STEPS } from '../src/engine/tempering';
import type { GameState, HeroState } from '../src/engine/types';
import { extraReportText } from '../src/ui/reportWords';
import { BEAT_MS, SURE_CATALYST_PRICE, TEMPER_WORDS, reportText } from '../src/ui/Tempering';
import { find, open, press, reopen, saved, settled, tidy, wait } from './dom';

afterEach(async () => {
  fake.offer = [];
  vi.unstubAllGlobals();
  await tidy();
});

const TODAY = new Date().toISOString().slice(0, 10);

/** The settled first session, with Tobin ready for four stars unless told otherwise. */
function game(extra: Partial<GameState> = {}, tobin: Partial<HeroState> = {}): GameState {
  const s = settled(true);
  const roster = s.roster.map((h) => (h.id === 'tobin' ? { ...h, level: 5, skillRanks: { ...h.skillRanks, tobin_set_wedge: 2 }, ...tobin } : h));
  return { ...s, roster, stones: { ember: 1, tide: 1, gale: 1 }, catalysts: 1, keystones: 10, lastSeenDate: TODAY, lastDailyPull: TODAY, ...extra };
}

const text = (el: HTMLElement) => el.textContent ?? '';

async function house(state: GameState): Promise<HTMLElement> {
  const el = await open(state);
  await press(el, 'button.place', 'Promotion');
  return el;
}

describe('the Tempering House', () => {
  it('is dark and drawn shut until a hero qualifies, and says what to do', async () => {
    const el = await open(game({ catalysts: 0 }));
    expect(find(el, 'button.place', 'Promotion')!.className).toContain('locked');
    await press(el, 'button.place', 'Promotion');
    expect(text(el)).toContain(TEMPER_WORDS.shut);
    expect(find(el, 'button', TEMPER_WORDS.promote)).toBeUndefined();
  });

  it('lit: the stones in hand, every named hero with the next step, and a Promote press on the one who qualifies', async () => {
    const el = await house(game());
    expect(find(el, 'button.place', 'Promotion')).toBeUndefined();
    expect(text(el)).toContain('In hand: 1 Ember, 1 Tide, 1 Gale, 1 Catalyst.');
    const rows = [...el.querySelectorAll<HTMLElement>('.temper-hero')];
    expect(rows.length).toBe(saved().roster.filter((h) => h.named).length);
    const tobin = rows.find((r) => text(r).includes('Tobin'))!;
    expect(text(tobin)).toContain('Next: four stars.');
    expect(text(tobin)).toContain('Level: 5 now, 5 needed. Done!');
    expect(text(tobin)).toContain('Best skill rank: 2 now, 2 needed. Done!');
    expect(tobin.querySelector('button')!.textContent).toBe(TEMPER_WORDS.promote);
    const others = rows.filter((r) => r !== tobin);
    expect(others.some((r) => /to go\./.test(text(r)))).toBe(true);
    for (const r of others) expect(r.querySelector('button')).toBeNull();
  });

  it('a hero who meets every need but is hurt has no Promote press, and the row says why', async () => {
    const el = await house(game({}, { hurt: true }));
    const tobin = [...el.querySelectorAll<HTMLElement>('.temper-hero')].find((r) => text(r).includes('Tobin'))!;
    expect(tobin.querySelector('button')).toBeNull();
    expect(text(tobin)).toContain(TEMPER_WORDS.blocked.hurt);
  });

  it('shows the sure catalyst with its price, off while the Keystones are short', async () => {
    let el = await house(game({ keystones: SURE_CATALYST_PRICE - 1, highestFloor: 5 }));
    const button = find(el, 'button', 'Buy a sure Catalyst')!;
    expect(button.textContent).toBe('Buy a sure Catalyst: 60 Keystones');
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(text(el)).toContain('The Magic Hall also makes Catalysts, for Grit.');
    el = await house(game({ keystones: SURE_CATALYST_PRICE, highestFloor: 5 }));
    expect((find(el, 'button', 'Buy a sure Catalyst') as HTMLButtonElement).disabled).toBe(false);
    await press(el, 'button', 'Buy a sure Catalyst');
  });

  it('the first press shows what it takes and that it cannot be undone; Not now changes nothing', async () => {
    const el = await house(game());
    await press(el, '.temper-hero button', TEMPER_WORDS.promote);
    const ask = el.querySelector<HTMLElement>('.temper-ask')!;
    expect(text(ask)).toContain('Promote Tobin Rudd to four stars?');
    expect(text(ask)).toContain('It takes 1 Ember, 1 Tide, 1 Gale and 1 Catalyst.');
    expect(text(ask)).toContain('This cannot be undone.');
    await press(el, 'button', TEMPER_WORDS.notNow);
    expect(el.querySelector('.temper-ask')).toBeNull();
    expect(saved().roster.find((h) => h.id === 'tobin')!.star).toBe(3);
  });

  it('names who may lose Mood before a trainee is promoted', async () => {
    const s = game({}, { climber: false });
    const other = s.roster.find((h) => h.named && h.id !== 'tobin')!;
    const roster = s.roster.map((h) => (h.id === other.id ? { ...h, role: 'front' as const, climber: true, star: 3 } : h));
    const el = await house({ ...s, roster });
    await press(el, '.temper-hero button', TEMPER_WORDS.promote);
    expect(text(el.querySelector('.temper-ask')!)).toContain(`${other.name} may lose up to 10 Mood each.`);
  });

  it('the second press closes the door, then the card: the bright line, the stars, what rose, the plain line, the warden, Close', async () => {
    const el = await house(game());
    await press(el, '.temper-hero button', TEMPER_WORDS.promote);
    await press(el, 'button', TEMPER_WORDS.yes);
    expect(text(el)).toContain(TEMPER_WORDS.beat);
    expect(saved().roster.find((h) => h.id === 'tobin')!.star).toBe(4);
    await press(el, '.temper-door button', TEMPER_WORDS.skip);
    const card = el.querySelector<HTMLElement>('.temper-card')!;
    expect(text(card)).toContain(TEMPER_WORDS.cardLine);
    expect(card.querySelectorAll('.temper-stars .stars')).toHaveLength(2);
    expect(card.querySelectorAll('.temper-stars .stars')[1].querySelectorAll('.pip')).toHaveLength(4);
    expect(text(card)).toContain('From three stars to four stars.');
    expect(text(card)).toContain(`Strength, Agility, Intelligence and Stamina each rose by ${TEMPER_STEPS[4].rise}.`);
    expect(text(card)).toContain('Tobin Rudd comes out and says nothing for a while.');
    expect(text(card)).toContain('Congratulations, Master! One more notch. I have six. I have not sat down since.');
    expect(card.querySelector('.warden-says')).not.toBeNull();
    expect(card.querySelector('.offer-marker')).toBeNull();
    await press(el, '.temper-card button', TEMPER_WORDS.close);
    expect(saved().temperCard).toBeNull();
    expect(el.querySelector('.temper-card')).toBeNull();
    expect(text(el)).toContain('In hand: 0 Ember, 0 Tide, 0 Gale, 0 Catalysts.');
  });

  it('the beat ends by itself', async () => {
    const el = await house(game());
    await press(el, '.temper-hero button', TEMPER_WORDS.promote);
    await press(el, 'button', TEMPER_WORDS.yes);
    expect(el.querySelector('.temper-door')).not.toBeNull();
    await wait(BEAT_MS + 100);
    expect(el.querySelector('.temper-door')).toBeNull();
    expect(el.querySelector('.temper-card')).not.toBeNull();
  });

  it('with less motion asked for, the card comes at once', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
    const el = await house(game());
    await press(el, '.temper-hero button', TEMPER_WORDS.promote);
    await press(el, 'button', TEMPER_WORDS.yes);
    expect(el.querySelector('.temper-door')).toBeNull();
    expect(el.querySelector('.temper-card')).not.toBeNull();
  });

  it('with a choice of two, the card shows it and will not close until one is picked', async () => {
    fake.offer = ['mark_a', 'mark_b'];
    const el = await house(game());
    await press(el, '.temper-hero button', TEMPER_WORDS.promote);
    await press(el, 'button', TEMPER_WORDS.yes);
    await press(el, '.temper-door button', TEMPER_WORDS.skip);
    const card = el.querySelector<HTMLElement>('.temper-card')!;
    expect(text(card)).toContain(TEMPER_WORDS.pickFirst);
    expect(card.querySelector('.offer-marker')!.textContent).toBe('tobin:mark_a,mark_b');
    const close = find(card, 'button', TEMPER_WORDS.close) as HTMLButtonElement;
    expect(close.disabled).toBe(true);
    // Once picked, the card closes.
    const g = saved();
    const picked = { ...g, roster: g.roster.map((h) => (h.id === 'tobin' ? { ...h, hallmarkOffer: null, hallmarks: ['mark_a'] } : h)) };
    const again = await house(picked);
    expect(text(again)).not.toContain(TEMPER_WORDS.pickFirst);
    await press(again, '.temper-card button', TEMPER_WORDS.close);
    expect(saved().temperCard).toBeNull();
  });

  it('a page closed on the card opens on the same card, with no beat, and the warden only on the first', async () => {
    const el = await house(game({ stones: { ember: 2, tide: 2, gale: 2 }, catalysts: 2 }));
    await press(el, '.temper-hero button', TEMPER_WORDS.promote);
    await press(el, 'button', TEMPER_WORDS.yes);
    let back = await reopen();
    await press(back, 'button.place', 'Promotion');
    expect(back.querySelector('.temper-door')).toBeNull();
    expect(back.querySelector('.warden-says')).not.toBeNull();
    await press(back, '.temper-card button', TEMPER_WORDS.close);
    // A second hero promoted later: no warden.
    const g = { ...saved(), stones: { ember: 1, tide: 1, gale: 1 }, catalysts: 1 };
    const lift = (h: HeroState): HeroState => ({ ...h, level: 5, refusing: [], hurt: false, skillRanks: { ...h.skillRanks, [Object.keys(h.skillRanks)[0]]: 2 } });
    const lifted = (id: string): GameState => ({ ...g, roster: g.roster.map((h) => (h.id === id ? lift(h) : h)) });
    const other = g.roster.find((h) => h.named && h.id !== 'tobin' && h.star === 3 && Object.keys(h.skillRanks).length > 0 && canTemper(lifted(h.id), lift(h)))!;
    const next = lifted(other.id);
    back = await house(next);
    const row = [...back.querySelectorAll<HTMLElement>('.temper-hero')].find((r) => text(r).includes(other.name))!;
    await act(row.querySelector('button')!);
    await press(back, 'button', TEMPER_WORDS.yes);
    await press(back, '.temper-door button', TEMPER_WORDS.skip);
    expect(back.querySelector('.warden-says')).toBeNull();
  });
});

async function act(button: HTMLElement): Promise<void> {
  const { act: run } = await import('preact/test-utils');
  await run(() => button.click());
}

/** A hero page, with floor 5 cleared unless the state is past it: before that the page shows no Promotion panel. */
async function heroPage(state: GameState, name: string): Promise<HTMLElement> {
  const el = await open({ ...state, highestFloor: Math.max(5, state.highestFloor) });
  await press(el, 'button', 'Roster');
  await press(el, '.roster .tile', name);
  return el;
}

describe('the hero page', () => {
  it('shows the next step and each need with what is there and what is missing', async () => {
    const el = await heroPage(game({ catalysts: 0 }, { level: 3 }), 'Tobin');
    const panel = el.querySelector<HTMLElement>('.temper-panel')!;
    expect(text(panel)).toContain('Promotion');
    expect(text(panel)).toContain('Next: four stars.');
    expect(text(panel)).toContain('Level: 3 now, 5 needed. 2 to go.');
    expect(text(panel)).toContain('Catalyst: 0 now, 1 needed. 1 to go.');
    expect(text(panel)).toContain('Ember: 1 now, 1 needed. Done!');
    expect(text(panel)).not.toContain(TEMPER_WORDS.ready);
  });

  it('says Ready when all is met, and why not when something is in the way', async () => {
    let el = await heroPage(game(), 'Tobin');
    expect(text(el.querySelector('.temper-panel')!)).toContain(TEMPER_WORDS.ready);
    el = await heroPage(game({}, { hurt: true }), 'Tobin');
    expect(text(el.querySelector('.temper-panel')!)).toContain(TEMPER_WORDS.blocked.hurt);
  });

  it('a six star reads only: Not open yet.', async () => {
    const el = await heroPage(game({}, { star: 6 }), 'Tobin');
    const panel = el.querySelector<HTMLElement>('.temper-panel')!;
    expect(text(panel)).toBe('Promotion' + TEMPER_WORDS.notOpen);
  });

  it('says what the last level added, and nothing before the first', async () => {
    let el = await heroPage(game({}, { lastRise: [2, 0, 0, 1] }), 'Tobin');
    expect(text(el.querySelector('.rise-line')!)).toBe('Last level: Strength 2, Stamina 1.');
    el = await heroPage(game({}, { lastRise: [0, 1, 2, 0] }), 'Tobin');
    expect(text(el.querySelector('.rise-line')!)).toBe('Last level: Agility 1, Intelligence 2.');
    el = await heroPage(game({}, { lastRise: [] }), 'Tobin');
    expect(el.querySelector('.rise-line')).toBeNull();
  });
});

describe('the wall, the track and the report', () => {
  it('the wall shows a tempered hero\'s notches, and nothing for one never tempered', async () => {
    const s = game();
    const ossuary = [
      { id: 'x1', name: 'Ada', named: true, star: 4, birthStar: 3, cause: 'floor' as const, floor: 7, party: ['Ada'], order: 1 },
      { id: 'x2', name: 'Bo', named: true, star: 3, birthStar: 3, cause: 'floor' as const, floor: 7, party: ['Bo'], order: 2 },
    ];
    const el = await open({ ...s, ossuary });
    await press(el, 'button', 'Hall of Rest');
    const rows = [...el.querySelectorAll<HTMLElement>('ol.wall li')];
    expect(text(rows[0])).toContain('Born at three notches, tempered to four.');
    expect(rows[1].querySelector('.wall-notches')).toBeNull();
  });

  it('the track says a rank counts toward Promotion', async () => {
    const el = await open({ ...game(), highestFloor: 3 });
    await press(el, '.doors button', 'Training');
    expect(text(el)).toContain(TEMPER_WORDS.trackHint);
    expect(TEMPER_WORDS.trackHint).not.toMatch(/not open/);
  });

  it('the report says once that Promotion is open, and leaves other lines to others', () => {
    const g = game();
    expect(reportText(g, { kind: 'lit' })).toBe(TEMPER_WORDS.lit);
    expect(extraReportText(g, { kind: 'lit' })).toBe(TEMPER_WORDS.lit);
    expect(reportText(g, { kind: 'opens', what: 'run' })).toBe('');
    expect(reportText(g, { kind: 'meal' })).toBe('');
  });
});
