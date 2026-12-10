// @vitest-environment happy-dom
// The screens of hallmarks: the slots on the hero page, the choice of two, the tags on the party picker and the
// lines on the result card. Each test opens the real page on a game built by hand and reads what a player reads.

import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { HALLMARKS } from '../src/data/hallmarks';
import { shownFlag } from '../src/engine/hallmarks';
import type { ClimbOutcome, ClimbReport, GameState, HeroState, Role } from '../src/engine/types';
import { HALLMARK_WORDS, HallmarkPanel, OfferChoice } from '../src/ui/Hallmarks';
import { find, open, press, saved, tidy } from './dom';
import { hall, makeHero } from './helpers';

afterEach(tidy);

const def = (id: string) => HALLMARKS.find((d) => d.id === id)!;
const hero = (id: string, role: Role, birth: number, extra: Partial<HeroState> = {}) => makeHero(id, role, birth, extra);

/** The page of one hero, opened from the roster as a player does. */
async function heroPage(game: GameState, name: string): Promise<HTMLElement> {
  const el = await open(game);
  await press(el, 'button', 'Roster');
  await press(el, '.roster .tile', name);
  return el;
}

const panel = (el: HTMLElement) => el.querySelector<HTMLElement>('section.hallmarks');
const slots = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('.hallmark-slot')].map((s) => s.textContent ?? '');

describe('the hallmark panel on the hero page', () => {
  it('shows one row for each hallmark held, with a known one by name and what it does', async () => {
    const hesper = hero('hesper', 'medic', 3, { star: 5, hallmarks: ['dark_sense', 'kind_hands'] });
    const el = await heroPage(hall([hesper, hero('ana', 'front', 3)], 1, { highestFloor: 6 }), 'Hesper');
    expect(panel(el)!.querySelector('h3')!.textContent).toBe(HALLMARK_WORDS.title);
    expect(slots(el)).toEqual([def('dark_sense').name + def('dark_sense').what, def('kind_hands').name + def('kind_hands').what]);
  });

  it('shows a born one as not seen until it acts, then by name', async () => {
    const fergus = hero('fergus', 'front', 4, { star: 5 });
    let el = await heroPage(hall([fergus], 1, { highestFloor: 6 }), 'Fergus');
    // Born at four and not tempered: one slot, their own. No empty slot is drawn, and Promotion adds the next one.
    expect(slots(el)).toEqual([HALLMARK_WORDS.unseen + HALLMARK_WORDS.unseenNote]);
    expect(panel(el)!.textContent).toContain(HALLMARK_WORDS.moreSlots);
    expect(el.textContent).not.toContain(def('narrow_guard').name);
    el = await heroPage(hall([fergus], 1, { highestFloor: 6, flags: [shownFlag('fergus', 'narrow_guard')] }), 'Fergus');
    expect(slots(el)[0]).toBe(def('narrow_guard').name + def('narrow_guard').what);
  });

  it('while the choice for a new slot is open, shows what is held and the choice, and no line about more slots', async () => {
    const fergus = hero('fergus', 'front', 4, { star: 5, hallmarkOffer: ['heavy_hand', 'braced'] });
    const el = await heroPage(hall([fergus, hero('ana', 'front', 3)], 1, { highestFloor: 6 }), 'Fergus');
    expect(slots(el)).toEqual([HALLMARK_WORDS.unseen + HALLMARK_WORDS.unseenNote]);
    expect(el.querySelector('.hallmark-offer')).not.toBeNull();
    expect(panel(el)!.textContent).not.toContain(HALLMARK_WORDS.moreSlots);
  });

  it('shows the one that acts outside the fight from the moment hallmarks wake', async () => {
    const el = await heroPage(hall([hero('everard', 'caster', 4)], 1, { highestFloor: 6 }), 'Everard');
    expect(slots(el)).toEqual([def('no_strain').name + def('no_strain').what]);
  });

  it('tells a named three star that a first slot comes with Promotion', async () => {
    const el = await heroPage(hall([hero('tobin', 'front', 3)], 1, { highestFloor: 6 }), 'Tobin');
    expect(slots(el)).toEqual([]);
    expect(panel(el)!.textContent).toContain(HALLMARK_WORDS.noSlot);
  });

  it('shows nothing at all before floor 6 is cleared, not even a born one', async () => {
    for (const [h, name] of [[hero('fergus', 'front', 4), 'Fergus'], [hero('tobin', 'front', 3), 'Tobin'], [hero('wenna', 'caster', 5), 'Wenna']] as const) {
      const el = await heroPage(hall([h], 1, { highestFloor: 5 }), name);
      expect(panel(el)).toBeNull();
      expect(el.textContent).not.toContain(HALLMARK_WORDS.title);
      for (const d of HALLMARKS) expect(el.textContent).not.toContain(d.name);
    }
  });

  it('before floor 6, a pick already made is shown, with a line that hallmarks have not woken yet', async () => {
    const hesper = hero('hesper', 'medic', 3, { star: 4, hallmarks: ['kind_hands'] });
    const el = await heroPage(hall([hesper], 1, { highestFloor: 5 }), 'Hesper');
    expect(slots(el)).toEqual([def('kind_hands').name + def('kind_hands').what]);
    expect(panel(el)!.textContent).toContain(HALLMARK_WORDS.asleep);
  });

  it('holds the choice of two when an offer is open, and one press picks', async () => {
    const hesper = hero('hesper', 'medic', 3, { star: 4, hallmarkOffer: ['dark_sense', 'kind_hands'] });
    const el = await heroPage(hall([hesper, hero('ana', 'front', 3)], 1, { highestFloor: 6 }), 'Hesper');
    const offer = el.querySelector<HTMLElement>('.hallmark-offer')!;
    expect(offer.textContent).toContain(HALLMARK_WORDS.offerTitle);
    expect(offer.textContent).toContain(HALLMARK_WORDS.offerNote);
    const choices = [...offer.querySelectorAll<HTMLElement>('.hallmark-choice')];
    expect(choices.map((c) => c.querySelector('strong')!.textContent)).toEqual([def('dark_sense').name, def('kind_hands').name]);
    expect(choices[0].textContent).toContain(def('dark_sense').what);
    expect(choices[1].textContent).toContain(def('kind_hands').what);
    // The slot that waits for the pick is not drawn empty: the choice of two stands in its place.
    expect(slots(el)).toEqual([]);
    expect(panel(el)!.textContent).not.toContain(HALLMARK_WORDS.noSlot);
    await press(el, `.hallmark-choice button[aria-label="${HALLMARK_WORDS.pickLabel(def('kind_hands').name)}"]`);
    const after = saved().roster.find((h) => h.id === 'hesper')!;
    expect(after.hallmarks).toEqual(['kind_hands']);
    expect(after.hallmarkOffer).toBeNull();
    expect(el.querySelector('.hallmark-offer')).toBeNull();
    expect(slots(el)).toEqual([def('kind_hands').name + def('kind_hands').what]);
  });
});

describe('the choice of two, on its own', () => {
  it('draws nothing with no open offer, and sends the pick it was pressed for', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const sent: unknown[] = [];
    const g = hall([], 1, { highestFloor: 6 });
    const dispatch = (a: unknown) => {
      sent.push(a);
      return g;
    };
    await act(() => render(<OfferChoice game={g} hero={hero('ana', 'front', 3)} dispatch={dispatch} />, host));
    expect(host.innerHTML).toBe('');
    await act(() => render(<OfferChoice game={g} hero={hero('ana', 'front', 3, { star: 4, hallmarkOffer: ['heavy_hand', 'braced'] })} dispatch={dispatch} />, host));
    expect([...host.querySelectorAll('button')].map((b) => b.textContent)).toEqual([HALLMARK_WORDS.pick, HALLMARK_WORDS.pick]);
    await act(() => host.querySelectorAll('button')[1].click());
    expect(sent).toEqual([{ type: 'pickHallmark', id: 'ana', hallmark: 'braced' }]);
    await act(() => render(null, host));
    host.remove();
  });
});

describe('the panel drawn on its own', () => {
  it('draws nothing for a spare hand, whatever its star', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const g = hall([], 1, { highestFloor: 6 });
    const spare = { ...hero('spare-0002', 'front', 3), named: false, name: 'Spare' };
    await act(() => render(<HallmarkPanel game={g} hero={spare} dispatch={() => g} />, host));
    expect(host.innerHTML).toBe('');
    await act(() => render(<HallmarkPanel game={g} hero={{ ...spare, star: 4 }} dispatch={() => g} />, host));
    expect(host.innerHTML).toBe('');
    await act(() => render(null, host));
    host.remove();
  });
});

describe('the tags on the party picker', () => {
  const roster = () => [
    hero('fergus', 'front', 4, { climber: true }),
    hero('everard', 'caster', 4, { climber: true }),
    hero('hesper', 'medic', 3, { climber: true, star: 4, hallmarks: ['kind_hands'] }),
    hero('tobin', 'front', 3, { climber: true }),
  ];
  const tile = (el: HTMLElement, name: string) => find(el, '.pickable-roster .tile', name)!;

  it('names the hallmarks known, small, inside the row, with no button of its own', async () => {
    const el = await open(hall(roster(), 1, { highestFloor: 6, flags: [shownFlag('fergus', 'narrow_guard')] }));
    await press(el, '.doors button', 'Rift Gate');
    expect(tile(el, 'Fergus').querySelector('.picker-marks')!.textContent).toBe(def('narrow_guard').name);
    expect(tile(el, 'Everard').querySelector('.picker-marks')!.textContent).toBe(def('no_strain').name);
    expect(tile(el, 'Hesper').querySelector('.picker-marks')!.textContent).toBe(def('kind_hands').name);
    expect(tile(el, 'Tobin').querySelector('.picker-marks')).toBeNull();
    expect(el.querySelectorAll('.pickable-roster .tile button, .pickable-roster .tile a')).toHaveLength(0);
  });

  it('leaves out a born one not yet seen', async () => {
    const el = await open(hall(roster(), 1, { highestFloor: 6 }));
    await press(el, '.doors button', 'Rift Gate');
    expect(tile(el, 'Fergus').querySelector('.picker-marks')).toBeNull();
  });

  it('shows nothing before floor 6 is cleared', async () => {
    const el = await open(hall(roster(), 1, { highestFloor: 5, flags: [shownFlag('fergus', 'narrow_guard')] }));
    await press(el, '.doors button', 'Rift Gate');
    expect(el.querySelectorAll('.picker-marks')).toHaveLength(0);
  });
});

describe('the lines on the result card', () => {
  const outcome = (o: Partial<ClimbOutcome>): ClimbOutcome => ({
    floor: 7, cleared: true, retreated: false, standing: ['fergus', 'wenna'], checks: [], mvp: 'fergus', xp: { fergus: 80, wenna: 80 },
    grit: 400, keystones: 10, calledBack: false, outOfTime: false, shown: [], revealsFloor: true, hiddenFlag: null, firstClear: true,
    bonus: 0, revealsSecond: false, reachedSecond: false, showsFloor: null, repeat: false,
    ...o,
  });
  async function cardOf(o: ClimbOutcome): Promise<HTMLElement> {
    const roster = [hero('fergus', 'front', 4, { climber: true }), hero('wenna', 'caster', 5, { climber: true })];
    const report: ClimbReport = { outcome: o, party: roster.map((h) => ({ id: h.id, name: h.name, star: h.star, named: true })), scout: false, wardenAside: false, ate: false };
    return open({ ...hall(roster, 1, { highestFloor: 7 }), lastResult: report });
  }

  it('says, for each hallmark shown, who showed it, its name and what it does', async () => {
    const el = await cardOf(outcome({ marks: [{ heroId: 'fergus', id: 'narrow_guard' }, { heroId: 'wenna', id: 'clean_water' }] }));
    const lines = [...el.querySelectorAll<HTMLElement>('.result-mark')].map((p) => p.textContent);
    expect(lines).toEqual([
      `${HALLMARK_WORDS.shown('Fergus', def('narrow_guard').name)} ${def('narrow_guard').what}`,
      `${HALLMARK_WORDS.shown('Wenna', def('clean_water').name)} ${def('clean_water').what}`,
    ]);
  });

  it('says nothing when the climb showed none, or names one the table does not know', async () => {
    let el = await cardOf(outcome({}));
    expect(el.querySelectorAll('.result-mark')).toHaveLength(0);
    el = await cardOf(outcome({ marks: [{ heroId: 'fergus', id: 'nothing' }] }));
    expect(el.querySelectorAll('.result-mark')).toHaveLength(0);
  });
});

describe('the words', () => {
  it('are short and plain', () => {
    for (const v of Object.values(HALLMARK_WORDS)) {
      const s = typeof v === 'function' ? (v as (a: string, b: string) => string)('Ana', 'Thick Skin') : v;
      expect(s.length, s).toBeLessThanOrEqual(70);
      expect(s).not.toMatch(/[–—]|[A-Za-z]-[A-Za-z]/);
    }
  });
});
