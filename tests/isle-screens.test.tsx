// @vitest-environment happy-dom
// The island map on the Hall: one platform at the start, more as floors are cleared and as the Master builds,
// a button for every place wherever the island stands, and a view that is dragged to look around.

import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GameState, HeroState } from '../src/engine/types';
import { PLACES } from '../src/ui/content';
import { forgetIsland } from '../src/ui/Hall';
import { GROWS_AT, ISLE_WORDS } from '../src/ui/isle';
import { find, open, press, reopen, settled, tidy } from './dom';

beforeEach(forgetIsland);
afterEach(tidy);

const TODAY = new Date().toISOString().slice(0, 10);

/** The settled first session on this floor, rich, with the date held so no day turns on open. */
function game(floor: number, extra: Partial<GameState> = {}, change: (h: HeroState, i: number) => HeroState = (h) => h): GameState {
  const s = settled(true);
  return {
    ...s,
    highestFloor: floor,
    floorsKnown: Array.from({ length: floor }, (_, i) => i + 1),
    grit: 60000,
    keystones: 500,
    day: 4,
    lastSeenDate: TODAY,
    lastDailyPull: TODAY,
    roster: s.roster.map(change),
    ...extra,
  };
}

const plates = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('.isle-plate')].map((p) => p.getAttribute('data-plate'));
const onMap = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('.isle-stage button.place')].map((b) => b.textContent ?? '');
const signs = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('.isle-later button.place')].map((b) => b.textContent ?? '');
const view = (el: HTMLElement) => el.querySelector<HTMLElement>('.isle-view')!;

describe('the island on the first day', () => {
  it('is one platform, with no bridge and nothing else in the water', async () => {
    const el = await open(game(0));
    expect(plates(el)).toEqual(['home']);
    expect(el.querySelectorAll('.isle-bridge')).toHaveLength(0);
    expect(el.querySelectorAll('.isle-post')).toHaveLength(0);
    // Nothing to look around for yet: the tools come with the second platform.
    expect(el.querySelector('.isle-tools')).toBeNull();
    expect(el.querySelector<HTMLImageElement>('.isle-plate')!.src).toContain('art/isle/home.webp');
    expect(el.querySelector<HTMLImageElement>('.isle-plate')!.alt).toBe('The Plinth, seen from above');
    expect(el.querySelector<HTMLElement>('.isle-world')!.getAttribute('style')).toContain('art/isle/sea.webp');
  });

  it('has the six places of the home platform on the map, and lists the rest under it with when they come', async () => {
    // Kill line: the two lists from placesOf in Hall, src/ui/Hall.tsx.
    const el = await open(game(0));
    expect(onMap(el).sort()).toEqual(['Dormitory', 'Enhancementthe Binding House', 'Hall of Restthe Plumb Wall', 'Rift Gatethe Leak', 'Summoning Hallthe hoist ring', 'Warden'].sort());
    expect(find(el, '.isle-later summary')!.textContent).toBe(ISLE_WORDS.later(10));
    expect(signs(el)).toEqual([
      'Magic Hallthe measurersafter floor 5',
      'Promotionthe Tempering Houseafter floor 5',
      'Dining Hallafter floor 4',
      'Craft Rowafter floor 6',
      'Recovery Houseafter floor 8',
      'Training Groundafter floor 2',
      'Second Ringafter floor 10',
      'Dormitory Wingat Dormitory level 5',
      'Far Dormitoryat Dormitory level 10',
      'Drill Fieldat Training Ground level 4',
    ]);
  });

  it('can be read and moved without a mouse', async () => {
    const el = await open(game(0));
    expect(view(el).getAttribute('aria-label')).toBe(ISLE_WORDS.view);
    expect(view(el).tabIndex).toBe(0);
  });
});

describe('the island as it grows', () => {
  it('has a button for every place, once, wherever the island stands', async () => {
    // Kill line: a place left out of both lists, or drawn in both.
    for (const floor of [0, 2, 4, 5, 6, 8, 10, 20]) {
      const el = await open(game(floor));
      const all = [...el.querySelectorAll<HTMLElement>('button.place')].map((b) => b.querySelector('.place-label')!.firstChild!.textContent);
      expect(all.sort(), `floor ${floor}`).toEqual(PLACES.map((p) => p.label).sort());
    }
  });

  it('gains a platform, its places and its bridges with the floors', async () => {
    let el = await open(game(2));
    expect(plates(el)).toEqual(['home', 'yard']);
    expect(el.querySelectorAll('.isle-bridge.h')).toHaveLength(1);
    expect(el.querySelectorAll('.isle-post')).toHaveLength(4);
    expect(onMap(el)).toContain('Training Ground');
    expect(signs(el).some((s) => s.startsWith('Training Ground'))).toBe(false);

    el = await open(game(6));
    expect(plates(el)).toEqual(['home', 'yard', 'kitchen', 'measurers', 'craft']);
    expect(el.querySelectorAll('.isle-bridge.h')).toHaveLength(2);
    expect(el.querySelectorAll('.isle-bridge.v')).toHaveLength(2);
    expect(find(el, '.isle-later summary')!.textContent).toBe(ISLE_WORDS.later(5));

    el = await open(game(10, { tier: 2, dormLevel: 15, buildings: { ...game(0).buildings, training: 6 } }));
    expect(plates(el)).toHaveLength(10);
    expect(el.querySelectorAll('.isle-bridge')).toHaveLength(11);
    expect(el.querySelector('.isle-later')).toBeNull();
  });

  it('shows the second ring as a building site, and as barracks once it is bought', async () => {
    const src = (el: HTMLElement) => el.querySelector<HTMLImageElement>('.isle-plate[data-plate="ring"]')!.src;
    expect(src(await open(game(10)))).toContain('art/isle/scaffold.webp');
    expect(src(await open(game(10, { tier: 2 })))).toContain('art/isle/ring.webp');
  });

  it('keeps the sign of a place that is still to come', async () => {
    // The old signs still answer: a place is pressed in the list as it was pressed on the old picture.
    let el = await open(game(0));
    await press(el, '.isle-later button.place', 'Recovery House');
    expect(el.textContent).toContain('Opens after floor 8.');
    el = await open(game(0));
    await press(el, '.isle-later button.place', 'Training Ground');
    expect(el.textContent).toContain('Opens after floor 2.');
  });

  it('says when a place that building brings will come, and opens nothing before then', async () => {
    // Kill line: the press made for wing, far and drill in Hall, src/ui/Hall.tsx.
    for (const [label, note] of [['Dormitory Wing', 'At Dormitory level 5.'], ['Far Dormitory', 'At Dormitory level 10.'], ['Drill Field', 'At Training Ground level 4.']] as const) {
      const el = await open(game(6));
      await press(el, '.isle-later button.place', label);
      expect(el.textContent, label).toContain(note);
      expect(el.querySelector('.roster-screen, .track-screen'), label).toBeNull();
    }
  });

  it('opens the roster from a dormitory wing and the track from the drill field once they stand', async () => {
    const built = { tier: 2, dormLevel: 15, buildings: { ...game(0).buildings, training: 6 } };
    let el = await open(game(10, built));
    await press(el, '.isle-stage button.place', 'Dormitory Wing');
    expect(el.textContent).toContain('Dormitory:');
    el = await open(game(10, built));
    await press(el, '.isle-stage button.place', 'Drill Field');
    expect(el.textContent).toContain('Training Ground level');
  });
});

describe('the moment the island grows', () => {
  it('is not announced on the first look at a game, however large its island', async () => {
    const el = await open(game(10));
    expect(el.querySelector('.isle-note')).toBeNull();
    expect(el.querySelector('.isle-plate.fresh')).toBeNull();
  });

  it('is announced when a platform is new since the last look, and the new platform is marked to rise', async () => {
    // Kill line: the list of new platforms in the layout effect of Hall, src/ui/Hall.tsx.
    const el = await open(game(7, { dormLevel: GROWS_AT.wing - 1 }));
    expect(plates(el)).not.toContain('wing');
    expect(el.querySelector('.isle-note')).toBeNull();
    await press(el, 'button', 'Roster');
    await press(el, 'button', 'Upgrade');
    await press(el, 'button', 'Back');
    expect(plates(el)).toContain('wing');
    expect([...el.querySelectorAll('.isle-plate.fresh')].map((p) => p.getAttribute('data-plate'))).toEqual(['wing']);
    expect(find(el, '.isle-note')!.textContent).toContain(ISLE_WORDS.grown);
    expect(find(el, '.isle-note')!.getAttribute('role')).toBe('status');

    // The line can be closed, and it is not said again on the next look.
    await press(el, '.isle-note-shut');
    expect(el.querySelector('.isle-note')).toBeNull();
    await press(el, 'button', 'Roster');
    await press(el, 'button', 'Back');
    expect(el.querySelector('.isle-note')).toBeNull();
    expect(el.querySelector('.isle-plate.fresh')).toBeNull();
  });

  it('is not announced after a reload, which forgets what the page saw', async () => {
    // A real reload empties the page's memory. forgetIsland does the same here, where the page lives on between tests.
    let el = await open(game(7, { dormLevel: GROWS_AT.wing - 1 }));
    await press(el, 'button', 'Roster');
    await press(el, 'button', 'Upgrade');
    forgetIsland();
    el = await reopen();
    expect(plates(el)).toContain('wing');
    expect(el.querySelector('.isle-plate.fresh')).toBeNull();
    expect(el.querySelector('.isle-note')).toBeNull();
  });
});

describe('looking around the island', () => {
  it('offers the centre and the whole island once there is more than the home platform to see', async () => {
    const el = await open(game(6));
    const tools = [...el.querySelectorAll<HTMLElement>('.isle-tools button')].map((b) => b.textContent);
    expect(tools).toEqual([ISLE_WORDS.centre, ISLE_WORDS.all]);
  });

  it('shows the whole island at once, where a platform is picked to go back to the close view', async () => {
    // Kill line: the all class on the view in Hall, src/ui/Hall.tsx.
    const el = await open(game(6));
    expect(view(el).classList.contains('all')).toBe(false);
    await press(el, '.isle-tools button', ISLE_WORDS.all);
    expect(view(el).classList.contains('all')).toBe(true);
    const toggle = find(el, '.isle-tools button', ISLE_WORDS.closer)!;
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    // Seen whole, every platform is one button with a name, so a keyboard can pick one too.
    const picks = [...el.querySelectorAll<HTMLElement>('.isle-pick')];
    expect(picks.map((b) => b.getAttribute('data-pick'))).toEqual(['home', 'yard', 'kitchen', 'measurers', 'craft']);
    expect(picks.every((b) => b.tagName === 'BUTTON' && (b.getAttribute('aria-label') ?? '') !== '')).toBe(true);
    await act(() => el.querySelector<HTMLElement>('.isle-pick[data-pick="craft"]')!.click());
    expect(view(el).classList.contains('all')).toBe(false);
    expect(find(el, '.isle-tools button', ISLE_WORDS.all)!.getAttribute('aria-pressed')).toBe('false');
    // In the close view there is nothing to pick, and a press on a platform picture does nothing.
    expect(el.querySelector('.isle-pick')).toBeNull();
    await act(() => el.querySelector<HTMLElement>('.isle-plate[data-plate="craft"]')!.click());
    expect(view(el).classList.contains('all')).toBe(false);
  });

  it('is dragged with the mouse, and the click that ends a drag opens nothing', async () => {
    // Kill line: startDrag and afterDrag in Hall, src/ui/Hall.tsx.
    const el = await open(game(6));
    const v = view(el);
    const place = find(el, '.isle-stage button.place', 'Warden')!;
    await act(() => {
      place.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', button: 0, clientX: 200, clientY: 200, bubbles: true }));
      window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', buttons: 1, clientX: 197, clientY: 198 }));
    });
    // Three pixels is a shaky hand, not a drag.
    expect([v.scrollLeft, v.scrollTop, v.classList.contains('dragging')]).toEqual([0, 0, false]);
    await act(() => {
      window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', buttons: 1, clientX: 150, clientY: 180 }));
    });
    expect([v.scrollLeft, v.scrollTop, v.classList.contains('dragging')]).toEqual([50, 20, true]);
    await act(() => {
      window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'mouse', clientX: 150, clientY: 180 }));
      place.click();
    });
    expect(v.classList.contains('dragging')).toBe(false);
    expect(el.querySelector('.isle-view'), 'the Hall is still open').not.toBeNull();
    // The next press is a press again.
    await act(() => place.click());
    expect(el.querySelector('.isle-view')).toBeNull();
  });

  it('leaves a finger to the browser, which scrolls the view by itself', async () => {
    const el = await open(game(6));
    const v = view(el);
    await act(() => {
      v.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', button: 0, clientX: 200, clientY: 200, bubbles: true }));
      window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'touch', buttons: 1, clientX: 100, clientY: 100 }));
    });
    expect([v.scrollLeft, v.scrollTop, v.classList.contains('dragging')]).toEqual([0, 0, false]);
  });

  it('opens a place on a press that was no drag', async () => {
    const el = await open(game(6));
    const place = find(el, '.isle-stage button.place', 'Warden')!;
    await act(() => {
      place.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', button: 0, clientX: 200, clientY: 200, bubbles: true }));
      window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'mouse', clientX: 200, clientY: 200 }));
      place.click();
    });
    expect(el.querySelector('.isle-view')).toBeNull();
  });
});

describe('the figures on the map', () => {
  it('stand on the platform of their work', async () => {
    // Kill line: figuresOf called with the platforms that stand, in Hall, src/ui/Hall.tsx.
    const s = settled(true);
    const named = s.roster.filter((h) => h.named);
    const el = await open(game(6, {}, (h) => (h.id === named[0].id ? { ...h, job: 'training' as const } : h.id === named[1].id ? { ...h, job: 'cook' as const } : h)));
    const on = (name: string) => el.querySelector<HTMLElement>(`.figure[aria-label="${name}"]`)!.getAttribute('data-on');
    expect(on(named[0].name)).toBe('yard');
    expect(on(named[1].name)).toBe('kitchen');
    expect(el.querySelectorAll('.figure')).toHaveLength(s.roster.length);
    // Spare hands gather at craft row once it stands.
    const spare = s.roster.find((h) => !h.named);
    if (spare) expect(on(spare.name)).toBe('craft');
  });

  it('lose a card that only hovers when the map moves, and keep one that was pinned', async () => {
    // Kill line: onScroll in Hall, src/ui/Hall.tsx.
    const el = await open(game(6));
    const figure = el.querySelector<HTMLElement>('.figure')!;
    await act(() => {
      figure.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    });
    expect(el.querySelector('.hover-card')).not.toBeNull();
    expect(el.querySelector('.hover-card.pinned')).toBeNull();
    await act(() => {
      view(el).dispatchEvent(new Event('scroll'));
    });
    expect(el.querySelector('.hover-card')).toBeNull();

    await act(() => {
      figure.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }));
    });
    await act(() => figure.click());
    expect(el.querySelector('.hover-card.pinned')).not.toBeNull();
    await act(() => {
      view(el).dispatchEvent(new Event('scroll'));
    });
    expect(el.querySelector('.hover-card.pinned')).not.toBeNull();
  });
});


describe('what the review of the map screen found', () => {
  /** A view with a size, as a real browser gives it: 400 by 400, over a sea of 2000 by 1500. */
  function sized(v: HTMLElement): void {
    for (const [name, value] of [['scrollWidth', 2000], ['scrollHeight', 1500], ['clientWidth', 400], ['clientHeight', 400]] as const) {
      Object.defineProperty(v, name, { value, configurable: true });
    }
  }
  const drag = (to: { x: number; y: number }, buttons: number) => window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', buttons, clientX: to.x, clientY: to.y }));

  it('comes back from the whole island to where the close view was left, not to a corner of the sea', async () => {
    // Kill line: backToLook in the effect on all, src/ui/Hall.tsx.
    const el = await open(game(6));
    const v = view(el);
    sized(v);
    await act(() => {
      v.scrollLeft = 700;
      v.scrollTop = 300;
      v.dispatchEvent(new Event('scroll'));
    });
    await press(el, '.isle-tools button', ISLE_WORDS.all);
    // Seen whole, the island fits the view, so a browser sets the scroll to nothing. That must not be remembered.
    await act(() => {
      v.scrollLeft = 0;
      v.scrollTop = 0;
      v.dispatchEvent(new Event('scroll'));
    });
    await press(el, '.isle-tools button', ISLE_WORDS.closer);
    expect([Math.round(v.scrollLeft), Math.round(v.scrollTop)]).toEqual([700, 300]);
  });

  it('comes back from another screen to where the map was left', async () => {
    // Kill line: backToLook in the first effect, src/ui/Hall.tsx.
    const el = await open(game(6));
    sized(view(el));
    await act(() => {
      view(el).scrollLeft = 640;
      view(el).scrollTop = 220;
      view(el).dispatchEvent(new Event('scroll'));
    });
    const proto = Object.getPrototypeOf(view(el));
    const kept = ['scrollWidth', 'scrollHeight', 'clientWidth', 'clientHeight'].map((name) => [name, Object.getOwnPropertyDescriptor(proto, name)] as const);
    // The next map is a new element. Give every map the same size, for as long as this test runs.
    for (const [name, value] of [['scrollWidth', 2000], ['scrollHeight', 1500], ['clientWidth', 400], ['clientHeight', 400]] as const) {
      Object.defineProperty(proto, name, { get: () => value, configurable: true });
    }
    try {
      await press(el, 'button', 'Roster');
      await press(el, 'button', 'Back');
      expect([Math.round(view(el).scrollLeft), Math.round(view(el).scrollTop)]).toEqual([640, 220]);
    } finally {
      for (const [name, was] of kept) {
        if (was) Object.defineProperty(proto, name, was);
        else delete (proto as Record<string, unknown>)[name];
      }
    }
  });

  it('travels to a platform that is new, and rests on the home platform on a first look', async () => {
    // Kill line: the two calls of centreOn in the first effect, src/ui/Hall.tsx.
    const calls: ScrollToOptions[] = [];
    const proto = HTMLElement.prototype as unknown as { scrollTo: (o: ScrollToOptions) => void };
    const real = proto.scrollTo;
    proto.scrollTo = function (o: ScrollToOptions) {
      calls.push(o);
    };
    try {
      const el = await open(game(7, { dormLevel: GROWS_AT.wing - 1 }));
      expect(calls.map((c) => c.behavior)).toEqual(['auto']);
      await press(el, 'button', 'Roster');
      await press(el, 'button', 'Upgrade');
      calls.length = 0;
      await press(el, 'button', 'Back');
      expect(calls.some((c) => c.behavior === 'smooth')).toBe(true);
    } finally {
      proto.scrollTo = real;
    }
  });

  it('drags with the left button only, stops listening at the release, and gives up when the release was missed', async () => {
    // Kill line: the button test in startDrag, the removeEventListener calls in stop, and the buttons test in move.
    const el = await open(game(6));
    const v = view(el);
    const down = (button: number) => v.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', button, clientX: 200, clientY: 200, bubbles: true }));

    // A press of the right button starts no drag, also when the left one is held down too while the mouse moves.
    await act(() => {
      down(2);
      drag({ x: 100, y: 100 }, 3);
      window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'mouse' }));
    });
    expect([v.scrollLeft, v.scrollTop, v.classList.contains('dragging')]).toEqual([0, 0, false]);

    // After the release the map no longer follows the mouse.
    await act(() => {
      down(0);
      drag({ x: 150, y: 180 }, 1);
      window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'mouse' }));
      drag({ x: 0, y: 0 }, 1);
    });
    expect([v.scrollLeft, v.scrollTop, v.classList.contains('dragging')]).toEqual([50, 20, false]);

    // A release outside the window is never seen. The next move, with no button held, ends the drag.
    await act(() => {
      down(0);
      drag({ x: 190, y: 190 }, 1);
      drag({ x: 100, y: 100 }, 0);
      drag({ x: 0, y: 0 }, 1);
    });
    expect([v.scrollLeft, v.scrollTop, v.classList.contains('dragging')]).toEqual([60, 30, false]);
  });

  it('puts a pinned card away when the whole island is shown', async () => {
    // Kill line: setShown(null) on the All of it button, src/ui/Hall.tsx.
    const el = await open(game(6));
    const figure = el.querySelector<HTMLElement>('.figure')!;
    await act(() => {
      figure.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }));
    });
    await act(() => figure.click());
    expect(el.querySelector('.hover-card.pinned')).not.toBeNull();
    await press(el, '.isle-tools button', ISLE_WORDS.all);
    expect(el.querySelector('.hover-card')).toBeNull();
  });

  it('says after which floor a wing comes that is built for but has no bridge yet', async () => {
    // Dormitory level 5 can be bought before floor 2. The sign must not name a level the player already has.
    const el = await open(game(0, { dormLevel: GROWS_AT.wing }));
    expect(plates(el)).toEqual(['home']);
    expect(signs(el)).toContain('Dormitory Wingafter floor 2');
    await press(el, '.isle-later button.place', 'Dormitory Wing');
    expect(el.textContent).toContain('After floor 2.');
  });

  it('lists an open place as not on the map yet, and it still opens', async () => {
    // The first ten always bring a measurer, so the Magic Hall is open from the start, before its platform is there.
    const el = await open(game(0));
    expect(find(el, '.isle-later summary')!.textContent).toContain('Not on the map yet');
    const hall = find(el, '.isle-later button.place', 'Magic Hall')!;
    expect(hall.classList.contains('locked')).toBe(false);
    await press(el, '.isle-later button.place', 'Magic Hall');
    expect(find(el, 'h2')!.textContent).toBe('Magic Hall');
  });
});
