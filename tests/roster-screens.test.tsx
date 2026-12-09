// @vitest-environment happy-dom
// Roster heroes on the screens, driven the way a player drives them. The fixture roster stands in for
// roster.json in this file, so the 13 fixture heroes are in the cast. None of them has a voice file,
// a trade, a town or a sample line, so every screen has to leave those out cleanly.

import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/data/roster.json', async () => (await import('./fixtures/rosterMock')).rosterModule());
vi.mock('../src/data/signatures.json', async () => (await import('./fixtures/rosterMock')).signaturesModule());

import { render } from 'preact';
import { act } from 'preact/test-utils';
import { CAST, castById } from '../src/data/cast';
import { KITS } from '../src/data/kits';
import { grantNamed } from '../src/engine/summon';
import type { GameState, HeroState } from '../src/engine/types';
import { hasVoice } from '../src/ports/voice';
import { builtLine, kindWords, placeLine, starWords } from '../src/ui/content';
import { Portrait } from '../src/ui/Hall';
import { find, open, press, saved, tidy, wait } from './dom';
import { hall, makeHero } from './helpers';

afterEach(tidy);

// ----- helpers ---------------------------------------------------------------

const BAD = /undefined|null|NaN|\[object Object\]/;

/** Nothing on the page reads like a field that was missing. */
function clean(el: HTMLElement, where: string): void {
  const text = el.textContent ?? '';
  expect(text, where).not.toMatch(BAD);
}

/** Lines that were built from fields: none empty, no stray comma or dot, no pair of spaces. */
function tidyLines(nodes: Iterable<Element>, where: string): void {
  for (const n of nodes) {
    const t = n.textContent ?? '';
    expect(t.trim(), where + ': an empty line').not.toBe('');
    expect(t, where + ': ' + JSON.stringify(t)).not.toMatch(/^\s*[,.]|,\s*[,.]|,\s*$|\s[,.]|\.\.|\s{2,}/);
  }
}

/** A game in the Hall that owns these heroes, every one a climber on rest, with room to spare. */
function owning(ids: string[], extra: Partial<GameState> = {}, change: (h: HeroState) => HeroState = (h) => h): GameState {
  let s: GameState = { ...hall([], 1, { dormLevel: 6 }), ...extra };
  for (const id of ids) s = grantNamed(s, id);
  return { ...s, roster: s.roster.map((h) => change({ ...h, climber: true, job: 'rest', morale: 70 })) };
}

const count = (text: string, part: string) => text.split(part).length - 1;

async function heroPage(el: HTMLElement, name: string): Promise<void> {
  await press(el, 'button', 'Roster');
  await press(el, '.tile', name);
}

/** A finger on a figure pins its card, with the buttons on it. */
async function pinCard(el: HTMLElement, name: string): Promise<HTMLElement> {
  const figure = el.querySelector<HTMLElement>(`.figure[aria-label="${name}"]`);
  if (!figure) throw new Error('No figure for ' + name);
  await act(() => {
    figure.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }));
  });
  await act(() => figure.click());
  const card = el.querySelector<HTMLElement>('.hover-card');
  if (!card) throw new Error('No hover card');
  return card;
}

async function fail(img: HTMLImageElement): Promise<void> {
  await act(() => {
    img.dispatchEvent(new Event('error'));
  });
}

/** A picture in a list: the thumb, loaded lazily, with its place kept by a set size. */
function listPicture(img: HTMLImageElement | null | undefined, id: string, where: string): void {
  expect(img, where + ': no picture').toBeTruthy();
  expect(img!.getAttribute('src'), where).toMatch(new RegExp(`art/characters/${id}/thumb\\.webp$`));
  expect(img!.getAttribute('loading'), where).toBe('lazy');
  expect(img!.getAttribute('width'), where).toBe('312');
  expect(img!.getAttribute('height'), where).toBe('468');
}

/** A big picture: the card, loaded at once, with no set size. */
function cardPicture(img: HTMLImageElement | null | undefined, id: string, where: string): void {
  expect(img, where + ': no picture').toBeTruthy();
  expect(img!.getAttribute('src'), where).toMatch(new RegExp(`art/characters/${id}/card\\.webp$`));
  expect(img!.hasAttribute('loading'), where).toBe(false);
  expect(img!.hasAttribute('height'), where).toBe(false);
}

// ----- the data under the screens -------------------------------------------------

describe('the fixture on the screens', () => {
  it('is in the cast, and no fixture hero has a voice file', () => {
    expect(castById('brannoc')?.heroClass).toBe('rune_smith');
    expect(CAST.length).toBe(25);
    for (const id of ['orrin', 'brannoc', 'maren', 'sorren', 'corra']) expect(hasVoice(id)).toBe(false);
    expect(hasVoice('tobin')).toBe(true);
  });

  it('gives race and class words, the star in words and the built line', () => {
    // Kill line: kindWords in src/ui/content.ts, race word as written and class word in lower case.
    expect(kindWords(castById('brannoc')!)).toBe('Dwarf rune smith');
    expect(kindWords(castById('tamsin')!)).toBe('Elf archer');
    expect(kindWords(castById('brin')!)).toBe('Beast folk healer');
    expect(kindWords(castById('hesper')!)).toBe('Human healer');
    // Kill line: starWords and builtLine in src/ui/content.ts.
    expect(starWords(1)).toBe('one star');
    expect(starWords(3)).toBe('three stars');
    expect(builtLine(castById('brannoc')!)).toBe('Dwarf rune smith, three stars.');
    expect(builtLine(castById('quinn')!)).toBe('Dragon kin crossbow, four stars.');
    expect(builtLine({ ...castById('orrin')!, race: undefined, heroClass: undefined, id: 'nobody' })).toBe('Three stars.');
    // Kill line: placeLine in src/ui/content.ts. The 12 keep "trade, town", a roster hero gets the words in the trade's place.
    const tobin = castById('tobin')!;
    expect(placeLine(tobin)).toBe(`${tobin.trade}, ${tobin.town}`);
    expect(placeLine(castById('brannoc')!)).toBe('Dwarf rune smith');
    expect(placeLine(castById('brannoc')!, false)).toBe('');
  });
});

// ----- the hero page ----------------------------------------------------------------

describe('a roster hero\'s page', () => {
  it('shows the race and class words once, no empty line, and no Talk button', async () => {
    const el = await open(owning(['brannoc', 'tobin']));
    await heroPage(el, 'Brannoc');
    const facts = el.querySelector<HTMLElement>('.hero-facts')!;
    clean(el, 'hero page');
    // Kill line: the heroFacts line in HeroPage, src/ui/App.tsx. Brannoc has no age, so the line stops at the words.
    expect(count(facts.textContent ?? '', 'Dwarf rune smith')).toBe(1);
    expect(find(facts, 'p.muted', 'Dwarf rune smith')!.textContent).toBe('Dwarf rune smith.');
    tidyLines(facts.querySelectorAll('p.muted'), 'hero page');
    // Kill line: the hasVoice check around the Talk button in HeroPage, src/ui/App.tsx.
    expect(find(el, 'button', 'Talk')).toBeUndefined();
  });

  it('puts the age after the words when the row has one', async () => {
    const el = await open(owning(['edda']));
    await heroPage(el, 'Edda');
    expect(find(el, '.hero-facts p.muted', 'Dwarf knight')!.textContent).toBe('Dwarf knight. Age 45.');
  });

  it('for one of the 12 adds the words as their own line and keeps the old line and the Talk button', async () => {
    const el = await open(owning(['brannoc', 'tobin']));
    await heroPage(el, 'Tobin');
    const tobin = castById('tobin')!;
    const facts = el.querySelector<HTMLElement>('.hero-facts')!;
    // Kill line: the separate kind line in HeroPage, shown only for a hero with a trade.
    expect([...facts.querySelectorAll('p.muted')].filter((p) => p.textContent === 'Human sword')).toHaveLength(1);
    expect(find(facts, 'p.muted', 'Age')!.textContent).toBe(`${tobin.trade}, ${tobin.town}. Age ${tobin.age}.`);
    expect(find(el, 'button', 'Talk')).toBeDefined();
  });

  it('shows a kit skill once it is shown, and keeps it off the page while hidden', async () => {
    const skill = castById('orrin')!.skills[0];
    expect(skill.id).toBe('cls_sword_a');
    let el = await open(owning(['orrin']));
    // A three star arrives with the talent unseen and the class skill B shown.
    expect(saved().roster[0].skillRanks).toEqual({ cls_sword_B: 1 });
    await heroPage(el, 'Orrin');
    expect(el.textContent).toContain(KITS.cls_sword_B.def.name);
    expect(el.textContent).not.toContain(skill.name);
    expect(el.textContent).not.toContain(skill.what);
    await tidy();
    el = await open(owning(['orrin'], {}, (h) => ({ ...h, skillRanks: { cls_sword_a: 1, cls_sword_B: 1 } })));
    await heroPage(el, 'Orrin');
    const list = el.querySelector<HTMLElement>('ul.skills')!;
    expect(list.textContent).toContain(skill.name);
    expect(list.textContent).toContain(KITS.cls_sword_a.def.what);
    expect(list.textContent).toContain('Rank 1');
    clean(el, 'shown kit skill');
  });

  it('for a five star with a signature shows the signature by name', async () => {
    const el = await open(owning(['sorren']));
    await heroPage(el, 'Sorren');
    const list = el.querySelector<HTMLElement>('ul.skills')!;
    expect(list.textContent).toContain('Spirit Wall');
    expect(list.textContent).not.toContain(KITS.cls_summoner_C.def.name);
    clean(el, 'signature page');
  });

  it('for a retired hero already owned still shows, and the hero still climbs', async () => {
    const el = await open(owning(['corra'], { highestFloor: 0 }));
    await heroPage(el, 'Corra');
    expect(find(el, '.hero-facts p.muted', 'Dark elf rogue')).toBeDefined();
    clean(el, 'retired page');
    await press(el, 'button', 'Back');
    await press(el, 'button', 'Back');
    await press(el, '.door.open');
    await press(el, '.pickable-roster .tile', 'Corra');
    await press(el, 'button', 'Send them through');
    expect(el.querySelector('.climb-screen')).not.toBeNull();
    expect(saved().climb!.heroes.map((h) => h.id)).toEqual(['corra']);
  });
});

// ----- the summon ------------------------------------------------------------------

describe('the tutorial pick row', () => {
  it('still offers only the three written picks, with every line filled', async () => {
    const el = await open(owning([], { phase: 'pickTutorial' }));
    const picks = [...el.querySelectorAll<HTMLElement>('.pick')];
    expect(picks.map((p) => p.querySelector('strong')!.textContent)).toEqual(CAST.filter((h) => h.tutorialPick).map((h) => h.name));
    expect(picks).toHaveLength(3);
    clean(el, 'pick row');
    tidyLines(el.querySelectorAll('.pick .muted, .pick q'), 'pick row');
  });
});

describe('the summon with roster heroes', () => {
  it('reveals a hero with no voice with the built line, and the pool list has no missing field', async () => {
    // Everyone is owned but Brannoc, so a premium pull falls to him whatever star it rolls.
    const state = owning([]);
    const el = await open({ ...state, keystones: 1000, everOwned: CAST.map((h) => h.id).filter((id) => id !== 'brannoc') });
    await press(el, 'button', 'Summon');
    clean(el, 'summon hall');
    expect(find(el, '.pool li', 'Brannoc')!.textContent).toContain('in the pool');
    await press(el, '.banner.premium button', 'Summon 1');
    const reveal = el.querySelector<HTMLElement>('.reveal')!;
    expect(reveal.textContent).toContain('Brannoc');
    clean(reveal, 'reveal');
    // Kill line: the built line in CardWords, src/ui/Hall.tsx, where a spoken line would stand.
    expect([...reveal.querySelectorAll('.muted')].map((n) => n.textContent)).toContain('Dwarf rune smith, three stars.');
    // The words show once: not again in the trade's place.
    expect(count(reveal.textContent ?? '', 'Dwarf rune smith')).toBe(1);
    expect(reveal.querySelector('q')).toBeNull();
    tidyLines(reveal.querySelectorAll('.muted'), 'reveal');
    // Kill line: the Portrait in Reveal, src/ui/App.tsx. The reveal shows the card, never the thumb.
    cardPicture(reveal.querySelector('img'), 'brannoc', 'reveal');
  });

  it('leaves a retired hero who was never called out of the pool list, and keeps one who was', async () => {
    // Kill line: the filter on the pool list in Summon, src/ui/App.tsx.
    expect(castById('corra')?.retired).toBe(true);
    const never = await open(owning(['orrin']));
    await press(never, 'button', 'Summon');
    expect(find(never, '.pool li', 'Corra')).toBeUndefined();
    expect(find(never, '.pool li', 'Orrin')!.textContent).toContain('with you');
    expect(find(never, '.pool li', 'Tamsin')!.textContent).toContain('in the pool');
    tidy();
    const called = await open(owning(['corra']));
    await press(called, 'button', 'Summon');
    expect(find(called, '.pool li', 'Corra')!.textContent).toContain('with you');
  });

  it('reveals one of the 12 with the old lines and one new line of words', async () => {
    const state = owning([]);
    const el = await open({ ...state, everOwned: CAST.map((h) => h.id).filter((id) => id !== 'hesper') });
    await press(el, 'button', 'Summon');
    await press(el, '.banner.standard button', 'Summon 1');
    const reveal = el.querySelector<HTMLElement>('.reveal')!;
    const hesper = castById('hesper')!;
    const muted = [...reveal.querySelectorAll('.muted')].map((n) => n.textContent);
    // Kill line: the separate kind line in CardWords for a hero with a trade and a voice.
    expect(muted.filter((t) => t === 'Human healer')).toHaveLength(1);
    expect(muted).toContain(`${hesper.trade}, ${hesper.town}`);
    expect(reveal.querySelector('q')!.textContent!.length).toBeGreaterThan(0);
    expect(muted).not.toContain(builtLine(hesper));
  });
});

// ----- the island's hover card -------------------------------------------------------

describe('the hover card with a roster hero', () => {
  it('shows the built line and no Talk button, and a hero with a voice keeps both', async () => {
    const el = await open(owning(['brannoc', 'tobin']));
    let card = await pinCard(el, 'Brannoc');
    clean(card, 'hover card');
    expect([...card.querySelectorAll('.muted')].map((n) => n.textContent)).toContain('Dwarf rune smith, three stars.');
    expect(count(card.textContent ?? '', 'Dwarf rune smith')).toBe(1);
    tidyLines(card.querySelectorAll('.muted'), 'hover card');
    expect(find(card, 'button', 'Open page')).toBeDefined();
    // Kill line: the hasVoice check around the Talk button on the hover card, src/ui/Hall.tsx.
    expect(find(card, 'button', 'Talk')).toBeUndefined();

    card = await pinCard(el, castById('tobin')!.name);
    expect(find(card, 'button', 'Talk')).toBeDefined();
    expect([...card.querySelectorAll('.muted')].map((n) => n.textContent)).toContain('Human sword');
    expect(card.querySelector('q')!.textContent).toBe(castById('tobin')!.sampleLine);
  });

  it('leads to no talk screen for a hero with no voice', async () => {
    const el = await open(owning(['brannoc']));
    const card = await pinCard(el, 'Brannoc');
    expect(find(card, 'button', 'Talk')).toBeUndefined();
    await press(card, 'button', 'Open page');
    expect(find(el, 'button', 'Talk')).toBeUndefined();
    expect(el.querySelector('.chat-screen')).toBeNull();
    expect(saved().flags.some((f) => f.startsWith('chat.'))).toBe(false);
  });
});

// ----- pictures ---------------------------------------------------------------------

describe('pictures', () => {
  it('in a list ask for the thumb, lazily and with a set size, then fall to the card, then to initials, and stop', async () => {
    const el = await open(owning(['brannoc']));
    await press(el, 'button', 'Roster');
    const img = find(el, '.tile', 'Brannoc')!.querySelector('img')!;
    // Kill line: pictureChain in src/ui/content.ts and the sized props in Portrait, src/ui/Hall.tsx.
    expect(img.getAttribute('src')).toMatch(/art\/characters\/brannoc\/thumb\.webp$/);
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('width')).toBe('312');
    expect(img.getAttribute('height')).toBe('468');
    // Kill line: the onError step in Portrait.
    await fail(img);
    expect(img.getAttribute('src')).toMatch(/art\/characters\/brannoc\/card\.webp$/);
    await fail(img);
    const initials = img.getAttribute('src')!;
    expect(initials).toMatch(/^data:image\/svg\+xml/);
    await fail(img);
    await fail(img);
    expect(img.getAttribute('src')).toBe(initials);
  });

  it('on the hero page ask for the card, then initials, with no lazy loading', async () => {
    const el = await open(owning(['brannoc']));
    await heroPage(el, 'Brannoc');
    const img = el.querySelector<HTMLImageElement>('.hero-page img.portrait')!;
    expect(img.getAttribute('src')).toMatch(/art\/characters\/brannoc\/card\.webp$/);
    expect(img.hasAttribute('loading')).toBe(false);
    await fail(img);
    expect(img.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
  });

  it('start again from the thumb when the same picture is reused for another hero', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const a = { id: 'brannoc', name: 'Brannoc', star: 3, named: true };
    const b = { id: 'ivo', name: 'Ivo', star: 3, named: true };
    try {
      await act(() => render(<Portrait hero={a} list />, host));
      const img = host.querySelector('img')!;
      await fail(img);
      await fail(img);
      expect(img.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
      // Kill line: the miss.id check in Portrait, src/ui/Hall.tsx.
      await act(() => render(<Portrait hero={b} list />, host));
      expect(host.querySelector('img')).toBe(img);
      expect(img.getAttribute('src')).toMatch(/art\/characters\/ivo\/thumb\.webp$/);
    } finally {
      await act(() => render(null, host));
      host.remove();
    }
  });

  it('in a list are told to load lazily before they are given a src', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    try {
      await act(() => render(<Portrait hero={{ id: 'brannoc', name: 'Brannoc', star: 3, named: true }} list />, host));
      const names = host.querySelector('img')!.getAttributeNames();
      // Kill line: the order of {...sized} and src in Portrait, src/ui/Hall.tsx. Preact sets props in
      // the order they are written, and a browser that sees src first starts the download at once.
      expect(names.indexOf('loading')).toBeGreaterThanOrEqual(0);
      expect(names.indexOf('loading')).toBeLessThan(names.indexOf('src'));
    } finally {
      await act(() => render(null, host));
      host.remove();
    }
  });

  it('for a spare hand go straight to initials and never ask for a file', async () => {
    const spare: HeroState = { ...makeHero('spare-0001', 'front', 1, { named: false, climber: false }), name: 'Odo the carter' };
    const el = await open(hall([spare], 1));
    await press(el, 'button', 'Roster');
    expect(find(el, '.tile', 'Odo')!.querySelector('img')!.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
  });
});

// ----- the style rules the pictures and names lean on ------------------------------------

describe('the style sheet', () => {
  // The test page does no layout, so these rules are read from the file itself.
  const css = readFileSync('src/style.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = (selector: string) => {
    const blocks = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((m) => m[1].split(',').some((s) => s.trim() === selector));
    return blocks.map((m) => m[2]).join(';');
  };

  it('keeps a sized list picture in its own shape', () => {
    // Kill line: img.portrait[height] { height: auto } in src/style.css.
    expect(rule('img.portrait[height]')).toMatch(/height:\s*auto/);
  });

  it('lets a long name of one word wrap inside its tile and card', () => {
    // Kill line: the overflow-wrap rule for names in src/style.css.
    for (const selector of ['.tile strong', '.pick strong', '.reveal-name', '.hover-text strong', '.job-who strong']) {
      expect(rule(selector), selector).toMatch(/overflow-wrap:\s*anywhere/);
    }
    // Kill line: .hover-text { min-width: 0 } in src/style.css, so the phone card does not grow past the screen.
    expect(rule('.hover-text')).toMatch(/min-width:\s*0/);
  });
});

// ----- the island screens with roster heroes -------------------------------------------

describe('the island screens with roster heroes', () => {
  it('the party screen places a roster hero and sends the climb, and the result card reads cleanly', async () => {
    const el = await open(owning(['maren', 'brin', 'sorren'], { highestFloor: 0 }));
    await press(el, '.door.open');
    clean(el, 'party screen');
    // Kill line: the list flag on the party pickers in Gate, src/ui/Climb.tsx.
    expect(find(el, '.pickable-roster .tile', 'Maren')!.querySelector('img')!.getAttribute('src')).toMatch(/maren\/thumb\.webp$/);
    await press(el, '.pickable-roster .tile', 'Maren');
    await press(el, '.pickable-roster .tile', 'Sorren');
    await press(el, '.pickable-roster .tile', 'Brin');
    await press(el, 'button', 'Send them through');
    expect(el.querySelector('.climb-screen')).not.toBeNull();
    expect(saved().climb!.heroes.map((h) => h.id).sort()).toEqual(['brin', 'maren', 'sorren']);
    clean(el, 'climb screen');
    await press(el, 'button', 'Skip');
    await press(el, 'button', 'See the result');
    expect(saved().lastResult).not.toBeNull();
    clean(el, 'result card');
    await press(el, 'button', 'Return to the Hall');
    expect(el.querySelector('.hall-screen')).not.toBeNull();
  });

  it('the party screen lists those staying behind and the trainees with thumbs', async () => {
    const el = await open(
      owning(['maren', 'brin', 'sorren'], { highestFloor: 0 }, (h) =>
        h.id === 'brin' ? { ...h, hurt: true } : h.id === 'sorren' ? { ...h, climber: false } : h,
      ),
    );
    await press(el, '.door.open');
    clean(el, 'party screen with the hurt and a trainee');
    // Kill line: the list flag on the staying behind Portrait in Gate, src/ui/Climb.tsx.
    listPicture(find(el, '.out-list li', 'Brin')?.querySelector('img'), 'brin', 'staying behind');
    // Kill line: the list flag on the trainee Portrait in Gate, src/ui/Climb.tsx.
    listPicture(find(el, '.tile.benched', 'Sorren')?.querySelector('img'), 'sorren', 'trainees');
  });

  it('the Training Ground takes a roster hero, and the list asks for thumbs', async () => {
    const el = await open(owning(['dalia', 'orrin'], { highestFloor: 2 }));
    await press(el, '.doors button', 'Training');
    expect(find(el, 'h2')!.textContent).toBe('Training Ground');
    clean(el, 'track');
    expect(find(el, '.job-list li', 'Dalia')!.querySelector('img')!.getAttribute('src')).toMatch(/thumb\.webp$/);
    await press(find(el, '.job-list li', 'Dalia')!, 'button', 'Train');
    expect(saved().roster.find((h) => h.id === 'dalia')!.job).toBe('training');
    clean(el, 'track after');
  });

  it('the Dining Hall shows race and class words where the trade stands', async () => {
    const el = await open(owning(['ivo', 'tobin'], { highestFloor: 4 }));
    await press(el, '.doors button', 'Dining Hall');
    clean(el, 'dining');
    // Kill line: kitchenWords in src/ui/Island.tsx.
    expect(find(el, '.job-list li', 'Ivo')!.querySelector('.job-who .muted')!.textContent).toBe('Resting · Horned folk alchemist');
    expect(find(el, '.job-list li', 'Tobin')!.querySelector('.job-who .muted')!.textContent).toBe('Resting · ' + castById('tobin')!.trade);
    // Kill line: the list flag on the Portrait in Dining, src/ui/Island.tsx.
    listPicture(find(el, '.job-list li', 'Ivo')!.querySelector('img'), 'ivo', 'dining');
    await press(find(el, '.job-list li', 'Ivo')!, 'button', 'Make Chef');
    expect(saved().roster.find((h) => h.id === 'ivo')!.job).toBe('cook');
  });

  it('the Binding House previews and confirms a binding between roster heroes', async () => {
    const el = await open(owning(['tavish', 'orrin', 'tamsin'], { highestFloor: 3 }));
    await press(el, '.doors button', 'Enhancement');
    clean(el, 'binding hosts');
    // Kill line: the list flag on Tile in src/ui/Binding.tsx.
    expect(find(el, '.tile', 'Tavish')!.querySelector('img')!.getAttribute('src')).toMatch(/tavish\/thumb\.webp$/);
    await press(el, '.tile', 'Tavish');
    // Kill line: the list flag on the host Portrait in the bind host row, src/ui/Binding.tsx.
    listPicture(el.querySelector<HTMLImageElement>('.bind-host img'), 'tavish', 'binding host');
    await press(el, '.tile', 'Orrin');
    const preview = el.querySelector<HTMLElement>('.bind-preview')!;
    expect(preview.textContent).toContain('Tavish gains');
    // Orrin has shown nothing, so the House does not name his skill.
    expect(preview.textContent).toContain('Inherit chance from Orrin: unknown.');
    clean(el, 'binding preview');
    await press(el, 'button', 'Enhance');
    // Kill line: the list flag on the donor Portrait on the confirm screen, src/ui/Binding.tsx.
    listPicture(find(el, '.tile', 'Orrin')?.querySelector('img'), 'orrin', 'confirm donors');
    await wait(1100);
    await press(el, 'button', 'Confirm');
    expect(el.textContent).toContain('Enhancement complete!');
    expect(el.textContent).toContain('Orrin. 3 notches. Bound into Tavish. Dead.');
    clean(el, 'binding done');
    expect(saved().ossuary.map((d) => d.id)).toEqual(['orrin']);
  });
});
