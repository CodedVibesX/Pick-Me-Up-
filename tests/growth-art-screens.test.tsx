// @vitest-environment happy-dom
// The pictures of things and rooms on the screens of hero growth: every picture file is tied to a thing, every
// thing has its file, and each screen draws its picture with an address, a width and a height, beside the words.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { GIFTS } from '../src/data/gifts';
import { RUN_STONES } from '../src/engine/stoneRun';
import type { GameState, HeroState, RequestState } from '../src/engine/types';
import { ROOM_PICTURE } from '../src/ui/Buildings';
import { ROOM_SIZE, SIGN_PICTURE, STONE_PICTURE, thingUrl } from '../src/ui/content';
import { GIFT_WORDS } from '../src/ui/Gifts';
import { HALLMARK_WORDS } from '../src/ui/Hallmarks';
import { RoomBanner, ThingPicture } from '../src/ui/parts';
import { DOOR_PICTURE, TEMPER_WORDS } from '../src/ui/Tempering';
import { find, open, press, settled, tidy } from './dom';
import { hall, makeHero } from './helpers';

afterEach(tidy);

const THINGS = 'public/art/things';
const ROOMS = 'public/art/backgrounds';
const TODAY = new Date().toISOString().slice(0, 10);

/** The address of a picture, as the page asks for it. */
const thing = (id: string) => `/art/things/${id}.webp`;
const room = (id: string) => `/art/backgrounds/${id}.webp`;

/** Address, width and height of each picture under this element, and whether screen readers skip it. */
function pictures(el: Element | null | undefined, selector = 'img'): { src: string; width: string; height: string; hidden: boolean }[] {
  if (!el) return [];
  return [...el.querySelectorAll(selector)].map((img) => ({
    src: img.getAttribute('src') ?? '',
    width: img.getAttribute('width') ?? '',
    height: img.getAttribute('height') ?? '',
    hidden: img.getAttribute('aria-hidden') === 'true' && img.getAttribute('alt') === '',
  }));
}

const small = (id: string, size: number) => ({ src: thing(id), width: String(size), height: String(size), hidden: true });
const banner = (id: string) => ({ src: room(id), width: String(ROOM_SIZE.width), height: String(ROOM_SIZE.height), hidden: true });

/** The settled first session moved on to this floor, with money to spend and the clock held for today. */
function at(floor: number, extra: Partial<GameState> = {}): GameState {
  const s = settled(true);
  return { ...s, highestFloor: floor, floorsKnown: Array.from({ length: floor }, (_, i) => i + 1), grit: 50000, keystones: 500, lastSeenDate: TODAY, lastDailyPull: TODAY, ...extra };
}

const withTobin = (s: GameState, tobin: Partial<HeroState>): GameState => ({ ...s, roster: s.roster.map((h) => (h.id === 'tobin' ? { ...h, ...tobin } : h)) });

async function heroPage(state: GameState, name = 'Tobin Rudd'): Promise<HTMLElement> {
  const el = await open(state);
  await press(el, 'button', 'Roster');
  await press(el, '.roster .tile', name);
  return el;
}

describe('the picture files', () => {
  it('every stone, the catalyst, every sign and every thing in the store has a file under art/things', () => {
    // Kill line: STONE_PICTURE and SIGN_PICTURE in src/ui/content.ts, and the picture of each thing in src/data/gifts.ts.
    for (const s of RUN_STONES) expect(existsSync(`${THINGS}/${STONE_PICTURE[s]}.webp`), s).toBe(true);
    for (const id of Object.values(SIGN_PICTURE)) expect(existsSync(`${THINGS}/${id}.webp`), id).toBe(true);
    for (const g of GIFTS) expect(existsSync(`${THINGS}/${g.picture}.webp`), g.id).toBe(true);
    expect(SIGN_PICTURE.catalyst).toBe('catalyst');
  });

  it('leaves no file under art/things unused, and gives no two things the same picture', () => {
    const named = [...RUN_STONES.map((s) => STONE_PICTURE[s]), ...Object.values(SIGN_PICTURE), ...GIFTS.map((g) => g.picture)];
    expect(new Set(named).size).toBe(named.length);
    const files = readdirSync(THINGS).map((f) => f.replace(/\.webp$/, ''));
    expect([...named].sort()).toEqual([...files].sort());
  });

  it('every room picture a screen asks for is under art/backgrounds', () => {
    for (const id of [...Object.values(ROOM_PICTURE), DOOR_PICTURE.dark, DOOR_PICTURE.lit]) expect(existsSync(`${ROOMS}/${id}.webp`), id).toBe(true);
    expect(DOOR_PICTURE.dark).not.toBe(DOOR_PICTURE.lit);
  });
});

describe('the shared picture parts', () => {
  it('a thing beside its name is hidden from screen readers; a thing alone is read by its name; both load lazily', async () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    await act(() =>
      render(
        <div>
          <ThingPicture id="catalyst" size={28} />
          <ThingPicture id="catalyst" size={64} name="Catalyst" />
          <RoomBanner id="second-ring" />
        </div>,
        el,
      ),
    );
    const [beside, alone, wide] = [...el.querySelectorAll('img')];
    expect(thingUrl('catalyst')).toBe(thing('catalyst'));
    expect(pictures(el, 'img.thing-picture')[0]).toEqual(small('catalyst', 28));
    expect(alone.getAttribute('alt')).toBe('Catalyst');
    expect(alone.hasAttribute('aria-hidden')).toBe(false);
    expect(alone.getAttribute('width')).toBe('64');
    for (const img of [beside, alone, wide]) expect(img.getAttribute('loading')).toBe('lazy');
    expect(pictures(el, 'img.room-banner')).toEqual([banner('second-ring')]);
    await act(() => render(null, el));
    el.remove();
  });

  it('a room banner is at most 140 px high, cropped to fill, with rounded corners', () => {
    const css = readFileSync('src/ui/css/pictures.css', 'utf8');
    const rule = css.slice(css.indexOf('.room-banner {'));
    const body = rule.slice(0, rule.indexOf('}'));
    expect(body).toContain('max-height: 140px;');
    expect(body).toContain('object-fit: cover;');
    expect(body).toContain('width: 100%;');
    expect(body).toMatch(/border-radius: \d+px;/);
    expect(readFileSync('src/ui/parts.tsx', 'utf8')).toContain("import './css/pictures.css';");
  });
});

describe('the stones', () => {
  it('the purse in the Hall bar draws each stone small before its count, and the words stay', async () => {
    const el = await open(at(5, { stones: { ember: 2, tide: 0, gale: 1 } }));
    const purse = el.querySelector('header.bar .stone-purse')!;
    expect(pictures(purse)).toEqual([small('stone-ember', 20), small('stone-tide', 20), small('stone-gale', 20)]);
    expect(purse.textContent).toBe('Ember 2Tide 0Gale 1');
  });

  it("the Daily Expedition door screen draws today's stone beside its name", async () => {
    let el = await open(at(5));
    await press(el, '.doors .run-door');
    let line = el.querySelector('.run-today')!;
    expect(pictures(line)).toEqual([small('stone-tide', 40)]);
    expect(line.textContent).toBe("Today's stone: Tide.");
    el = await open(at(5, { day: 3 }));
    await press(el, '.doors .run-door');
    line = el.querySelector('.run-today')!;
    expect(pictures(line)).toEqual([small('stone-ember', 40)]);
  });

  it('the card draws the stone beside what was brought home, and nothing when nothing was', async () => {
    const s = at(5);
    const a = s.roster.find((h) => h.named)!;
    const done = { day: 1, stone: 'gale' as const, party: [a.id], part: 1 as const, hurt: [], stones: 2, grew: [], lines: [], done: true };
    let el = await open({ ...s, runDay: 1, run: done });
    const line = el.querySelector('.run-brought')!;
    expect(pictures(line)).toEqual([small('stone-gale', 48)]);
    expect(line.textContent).toBe('Brought home: 2 Gale stones!');
    el = await open({ ...s, runDay: 1, run: { ...done, stones: 0 } });
    expect(pictures(el.querySelector('.run-brought'))).toEqual([]);
    expect(el.querySelector('.run-brought')!.textContent).toBe('Brought home: nothing this time.');
  });
});

describe('the Tempering House', () => {
  /** The settled first session with Tobin ready for four stars, and what is in hand. */
  function ready(extra: Partial<GameState> = {}): GameState {
    const s = at(5, { stones: { ember: 1, tide: 1, gale: 1 }, catalysts: 1, keystones: 10, ...extra });
    return withTobin(s, { level: 5, skillRanks: { ...s.roster.find((h) => h.id === 'tobin')!.skillRanks, tobin_set_wedge: 2 } });
  }

  async function house(state: GameState): Promise<HTMLElement> {
    const el = await open(state);
    await press(el, 'button.place', 'Promotion');
    return el;
  }

  it('dark: the dark door at the top, and the stones and the catalyst in the line of what is in hand', async () => {
    const el = await house(ready({ catalysts: 0, stones: { ember: 0, tide: 2, gale: 0 } }));
    expect(el.textContent).toContain(TEMPER_WORDS.shut);
    expect(pictures(el, '.room-banner')).toEqual([banner(DOOR_PICTURE.dark)]);
    const hand = el.querySelector('.temper-hand')!;
    expect(hand.textContent).toBe(TEMPER_WORDS.inHand(0, 2, 0, 0));
    expect(pictures(hand)).toEqual([small('stone-ember', 20), small('stone-tide', 20), small('stone-gale', 20), small('catalyst', 20)]);
  });

  it('lit: the lit door at the top, and the line of what is in hand with its pictures', async () => {
    const el = await house(ready());
    expect(find(el, 'button', TEMPER_WORDS.promote)).toBeTruthy();
    expect(pictures(el, '.room-banner')).toEqual([banner(DOOR_PICTURE.lit)]);
    const hand = el.querySelector('.temper-hand')!;
    expect(hand.textContent).toBe('In hand: 1 Ember, 1 Tide, 1 Gale, 1 Catalyst.');
    expect(pictures(hand)).toHaveLength(4);
  });

  it('the dark door while a Promotion is under way, then the lit door on the card', async () => {
    const el = await house(ready());
    await press(el, '.temper-hero button', TEMPER_WORDS.promote);
    await press(el, 'button', TEMPER_WORDS.yes);
    const beat = el.querySelector('.temper-door')!;
    expect(beat.textContent).toContain(TEMPER_WORDS.beat);
    expect(pictures(beat, '.room-banner')).toEqual([banner(DOOR_PICTURE.dark)]);
    await press(el, '.temper-door button', TEMPER_WORDS.skip);
    expect(el.querySelector('.temper-card')).not.toBeNull();
    expect(pictures(el, '.room-banner')).toEqual([banner(DOOR_PICTURE.lit)]);
  });

  it('on the hero page, the rows of the three stones and the catalyst carry their pictures, and level and rank none', async () => {
    const el = await heroPage(ready({ catalysts: 0 }));
    const rows = [...el.querySelectorAll('.temper-panel .temper-needs li')];
    const byWord = (word: string) => rows.find((r) => (r.textContent ?? '').startsWith(word + ':'))!;
    expect(pictures(byWord('Ember'))).toEqual([small('stone-ember', 28)]);
    expect(pictures(byWord('Tide'))).toEqual([small('stone-tide', 28)]);
    expect(pictures(byWord('Gale'))).toEqual([small('stone-gale', 28)]);
    expect(pictures(byWord('Catalyst'))).toEqual([small('catalyst', 28)]);
    expect(byWord('Catalyst').textContent).toBe('Catalyst: 0 now, 1 needed. 1 to go.');
    expect(pictures(byWord('Level'))).toEqual([]);
    expect(pictures(byWord('Best skill rank'))).toEqual([]);
  });
});

describe('the Guild Store and the Low Mood tag', () => {
  const store = (tobin: Partial<HeroState> = {}) => withTobin(at(6, { day: 4 }), { morale: 60, ...tobin });

  it('draws each thing beside its name', async () => {
    const el = await heroPage(store());
    await press(el, '.gift-panel button', GIFT_WORDS.open);
    for (const g of GIFTS) {
      const row = find(el, '.gift-row', g.name)!;
      expect(pictures(row), g.id).toEqual([small(g.picture, 32)]);
      expect(row.querySelector('.gift-name')!.textContent).toBe(g.name);
    }
  });

  it('the one press gift on the roster list shows the picture of the thing it gives, and keeps its words', async () => {
    const el = await open(store({ giftsKnown: ['cloth'] }));
    await press(el, 'button', 'Roster');
    const button = el.querySelector('.quick-gift button')!;
    const linen = GIFTS.find((g) => g.id === 'boiled_linen')!;
    expect(pictures(button)).toEqual([small(linen.picture, 28)]);
    expect(button.textContent).toBe('Give clean boiled linen: 300 Grit');
  });

  it('the Low Mood tag carries the low mood sign, small, beside its words', async () => {
    const el = await heroPage(store({ morale: 39 }));
    const tag = el.querySelector('.hero-facts .mood-tag')!;
    expect(pictures(tag)).toEqual([small(SIGN_PICTURE.lowMood, 20)]);
    expect(tag.textContent).toBe('Low Mood: softer hits, skips Focus orders');
  });
});

describe('hallmarks', () => {
  it('the sign stands beside the heading of the panel, and on each card of the choice of two', async () => {
    const fergus = makeHero('fergus', 'front', 4, { star: 5, hallmarkOffer: ['heavy_hand', 'braced'] });
    const el = await heroPage(hall([fergus, makeHero('ana', 'front', 3)], 1, { highestFloor: 6 }), 'Fergus');
    const head = el.querySelector('section.hallmarks h3')!;
    expect(head.textContent).toBe(HALLMARK_WORDS.title);
    expect(pictures(head)).toEqual([small(SIGN_PICTURE.hallmark, 28)]);
    const cards = [...el.querySelectorAll('.hallmark-choice')];
    expect(cards).toHaveLength(2);
    for (const card of cards) expect(pictures(card)).toEqual([small(SIGN_PICTURE.hallmark, 40)]);
  });
});

describe('a request', () => {
  const ask: RequestState = { id: 'tobin', kind: 'rest', since: 4, promised: false };

  it('the card in the Hall carries the request sign, as a request and as a promise', async () => {
    const s = withTobin(at(6, { day: 4, request: ask }), { morale: 60, climber: true });
    let el = await open(s);
    let head = el.querySelector('.request-card .request-head')!;
    expect(pictures(head)).toEqual([small(SIGN_PICTURE.request, 28)]);
    expect(head.textContent).toContain('Request');
    el = await open({ ...s, request: { ...ask, promised: true } });
    head = el.querySelector('.request-card .request-head')!;
    expect(pictures(head)).toEqual([small(SIGN_PICTURE.request, 28)]);
  });
});

describe('the rooms of the buildings', () => {
  it("the measurers' hall, the recovery house and the second ring each show their room at the top of their screen", async () => {
    const places: [string, string][] = [
      ['Magic Hall', 'measurers-hall'],
      ['Recovery House', 'recovery-house'],
      ['Second Ring', 'second-ring'],
    ];
    for (const [label, id] of places) {
      const el = await open(at(20));
      await press(el, 'button.place', label);
      const panel = el.querySelector('.panel')!;
      expect(pictures(panel, '.room-banner'), label).toEqual([banner(id)]);
      // The banner comes first under the title, so the presses sit under it.
      expect(panel.querySelector('.panel-head')!.nextElementSibling!.className, label).toBe('room-banner');
      expect(panel.querySelector('h2')!.textContent, label).toBe(label);
    }
  });

  it('shows the room before the building opens too, under the same sign', async () => {
    const el = await open(at(5));
    await press(el, 'button.place', 'Second Ring');
    expect(pictures(el, '.room-banner')).toEqual([banner('second-ring')]);
  });
});
