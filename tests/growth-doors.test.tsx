// @vitest-environment happy-dom
// The doors of the places that work, in the Hall footer, and the smaller things a player reads around them: the lit
// house in its order, the one press gift on the roster, who stays home from a run, the track's sentence, a best rank
// of 0, the lit line that names who is ready, Vida's own hallmark, and press targets a finger can hit.

import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { HALLMARKS } from '../src/data/hallmarks';
import { temperOnDay } from '../src/engine/tempering';
import type { GameState, HeroState } from '../src/engine/types';
import { BUILDING_WORDS } from '../src/ui/Buildings';
import { GIFT_WORDS } from '../src/ui/Gifts';
import { reportStrip } from '../src/ui/Island';
import { extraReportText } from '../src/ui/reportWords';
import { RUN_WORDS } from '../src/ui/StoneRun';
import { TEMPER_WORDS } from '../src/ui/Tempering';
import { find, open, press, saved, settled, tidy } from './dom';

afterEach(tidy);

const TODAY = new Date().toISOString().slice(0, 10);
const text = (el: HTMLElement | null | undefined) => el?.textContent ?? '';

/** The settled first session on this floor, with the date held so no day turns on open. */
function game(floor: number, extra: Partial<GameState> = {}, change: (h: HeroState) => HeroState = (h) => h): GameState {
  const s = settled(true);
  return {
    ...s,
    highestFloor: floor,
    floorsKnown: Array.from({ length: floor }, (_, i) => i + 1),
    grit: 20000,
    keystones: 200,
    day: 4,
    lastSeenDate: TODAY,
    lastDailyPull: TODAY,
    roster: s.roster.map(change),
    ...extra,
  };
}

const doorText = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('.doors .door')].map((d) => d.textContent ?? '');
const door = (el: HTMLElement, label: string) => find(el, '.doors button.door', label);

describe('the doors of the places that work', () => {
  it('are not there before their floors', async () => {
    const el = await open(game(4, {}, (h) => (h.role === 'caster' ? { ...h, named: false } : h)));
    expect(door(el, 'Promotion')).toBeUndefined();
    expect(door(el, 'Recovery House')).toBeUndefined();
    expect(door(el, 'Second Ring')).toBeUndefined();
  });

  it('the Magic Hall has no door before floor 5, even while a measurer lives, and has one from floor 5', async () => {
    const s = game(4);
    expect(s.roster.some((h) => h.named && h.role === 'caster')).toBe(true);
    let el = await open(s);
    expect(door(el, 'Magic Hall')).toBeUndefined();
    el = await open(game(5));
    expect(text(door(el, 'Magic Hall'))).toContain(BUILDING_WORDS.hallDoor(0));
    await press(el, '.doors button.door', 'Magic Hall');
    expect(find(el, 'button', 'Make a catalyst')).toBeDefined();
  });

  it('from floor 5 the Tempering House and the Magic Hall have doors, also with no measurer', async () => {
    const s = game(5, { catalysts: 2 });
    const none = { ...s, roster: s.roster.filter((h) => !(h.named && h.role === 'caster')) };
    const el = await open(none);
    expect(text(door(el, 'Promotion'))).toContain(TEMPER_WORDS.doorCatalysts(2));
    expect(text(door(el, 'Magic Hall'))).toContain(BUILDING_WORDS.hallDoor(2));
    await press(el, '.doors button.door', 'Promotion');
    expect(text(el)).toContain(TEMPER_WORDS.shut);
    expect(find(el, 'button', 'Keystones')).toBeDefined();
  });

  it('the Promotion door names a hero who is ready, and says when a card waits', async () => {
    const ready = game(6, { stones: { ember: 1, tide: 1, gale: 1 }, catalysts: 1 }, (h) => (h.id === 'tobin' ? { ...h, level: 5, skillRanks: { ...h.skillRanks, tobin_set_wedge: 2 } } : h));
    let el = await open(ready);
    expect(text(door(el, 'Promotion'))).toContain(TEMPER_WORDS.doorReady('Tobin Rudd'));
    const card = { ...ready, temperCard: { id: 'tobin', from: 3, to: 4, rose: 1, offer: [], first: true, wardenAside: false } };
    el = await open(card);
    expect(text(door(el, 'Promotion'))).toContain(TEMPER_WORDS.doorCard);
  });

  it('from floor 8 the Recovery House has a door that counts the hurt, and opens the mend', async () => {
    let el = await open(game(8));
    expect(text(door(el, 'Recovery House'))).toContain(BUILDING_WORDS.recoveryDoor(0));
    el = await open(game(8, {}, (h) => (h.id === 'tobin' ? { ...h, hurt: true } : h)));
    expect(text(door(el, 'Recovery House'))).toContain(BUILDING_WORDS.recoveryDoor(1));
    await press(el, '.doors button.door', 'Recovery House');
    await press(el, '.mend-list button', 'Mend');
    expect(saved().roster.find((h) => h.id === 'tobin')!.hurt).toBe(false);
  });

  it('from floor 10 the Second Ring has a door with its price, until it is bought', async () => {
    let el = await open(game(10));
    expect(text(door(el, 'Second Ring'))).toContain(BUILDING_WORDS.ringDoor(12000));
    await press(el, '.doors button.door', 'Second Ring');
    await press(el, 'button', 'Buy the Second Ring');
    el = await open(saved());
    expect(door(el, 'Second Ring')).toBeUndefined();
    expect(doorText(el).some((t) => t.includes('Recovery House'))).toBe(true);
  });
});

describe('the lit house', () => {
  it('puts the one who can be promoted first, and folds each of the others to one line that opens', async () => {
    // Tobin is far down the roster: make him ready and look where he is drawn.
    const s = game(6, { stones: { ember: 1, tide: 1, gale: 1 }, catalysts: 1 }, (h) => (h.id === 'tobin' ? { ...h, level: 5, skillRanks: { ...h.skillRanks, tobin_set_wedge: 2 } } : h));
    const roster = [...s.roster.filter((h) => h.id !== 'tobin'), s.roster.find((h) => h.id === 'tobin')!];
    const el = await open({ ...s, roster });
    await press(el, 'button.place', 'Promotion');
    const rows = [...el.querySelectorAll<HTMLElement>('.temper-hero')];
    expect(text(rows[0])).toContain('Tobin Rudd');
    expect(rows[0].classList.contains('folded')).toBe(false);
    expect(rows[0].querySelector('button')!.textContent).toBe(TEMPER_WORDS.promote);
    const folded = rows.slice(1);
    expect(folded.length).toBeGreaterThan(0);
    for (const r of folded) {
      expect(r.classList.contains('folded')).toBe(true);
      expect(r.querySelector('details')).not.toBeNull();
      expect(text(r.querySelector('summary'))).toMatch(/to go\./);
    }
  });
});

describe('the hero page before floor 5', () => {
  it('shows no Promotion panel and no Hallmarks panel', async () => {
    const el = await open(game(4));
    await press(el, 'button', 'Roster');
    await press(el, '.roster .tile', 'Tobin');
    expect(el.querySelector('.temper-panel')).toBeNull();
    expect(el.querySelector('.hallmarks')).toBeNull();
  });

  it('shows no Hallmarks panel before floor 5 even for a hero who holds one, and shows it from floor 5', async () => {
    const holds = (floor: number) => game(floor, {}, (h) => (h.id === 'tobin' ? { ...h, star: 4, hallmarks: ['heavy_hand'] } : h));
    let el = await open(holds(4));
    await press(el, 'button', 'Roster');
    await press(el, '.roster .tile', 'Tobin');
    expect(el.querySelector('.hallmarks')).toBeNull();
    el = await open(holds(5));
    await press(el, 'button', 'Roster');
    await press(el, '.roster .tile', 'Tobin');
    expect(el.querySelector('.hallmarks')).not.toBeNull();
  });

  it('from floor 5 shows the panel, says where stones and catalysts come from, and why a best rank is 0', async () => {
    const el = await open(game(5, {}, (h) => (h.id === 'tobin' ? { ...h, skillRanks: Object.fromEntries(Object.keys(h.skillRanks).map((k) => [k, 0])) } : h)));
    await press(el, 'button', 'Roster');
    await press(el, '.roster .tile', 'Tobin');
    const panel = el.querySelector<HTMLElement>('.temper-panel')!;
    expect(text(panel)).toContain('Best skill rank: 0 now');
    expect(text(panel)).toContain(TEMPER_WORDS.rankUnseen);
    expect(text(panel)).toContain(TEMPER_WORDS.fromStones);
    expect(text(panel)).toContain(TEMPER_WORDS.fromCatalysts('Magic Hall'));
  });
});

describe('the one press gift on the roster list', () => {
  /** Tobin likes iron, and the player has found that out. */
  const known = (extra: Partial<GameState> = {}, tobin: Partial<HeroState> = {}) =>
    game(6, extra, (h) => (h.id === 'tobin' ? { ...h, giftsKnown: ['iron'], morale: 50, ...tobin } : h));

  it('is not there for a hero whose liking is not known, nor before the store opens', async () => {
    let el = await open(game(6));
    await press(el, 'button', 'Roster');
    expect(el.querySelector('.quick-gift')).toBeNull();
    el = await open({ ...known(), highestFloor: 4 });
    await press(el, 'button', 'Roster');
    expect(el.querySelector('.quick-gift')).toBeNull();
  });

  it('gives the cheapest liked thing in one press, with its price on it', async () => {
    const s = known();
    const el = await open(s);
    await press(el, 'button', 'Roster');
    const button = el.querySelector<HTMLButtonElement>('.quick-gift button')!;
    expect(button.textContent).toBe(GIFT_WORDS.quick('a good whetstone', '800 Grit'));
    await press(el, '.quick-gift button');
    const after = saved();
    expect(after.grit).toBe(s.grit - 800);
    const tobin = after.roster.find((h) => h.id === 'tobin')!;
    expect(tobin.morale).toBeGreaterThan(50);
    expect(tobin.giftDay).toBe(s.day);
    // Today's gift is spent: the button is off and says so.
    expect(el.querySelector<HTMLButtonElement>('.quick-gift button')!.disabled).toBe(true);
    expect(text(el.querySelector('.quick-gift'))).toContain(GIFT_WORDS.quickToday);
  });

  it('picks the cheaper of two known liked kinds', async () => {
    const el = await open(known({}, { giftsKnown: ['iron', 'cloth'] }));
    await press(el, 'button', 'Roster');
    expect(el.querySelector('.quick-gift button')!.textContent).toBe(GIFT_WORDS.quick('clean boiled linen', '300 Grit'));
  });

  it('is off, and says why, when the price cannot be paid', async () => {
    const el = await open(known({ grit: 799 }));
    await press(el, 'button', 'Roster');
    expect(el.querySelector<HTMLButtonElement>('.quick-gift button')!.disabled).toBe(true);
    expect(text(el.querySelector('.quick-gift'))).toContain(GIFT_WORDS.short);
  });

  it('leaves the tile a press that opens the hero page', async () => {
    const el = await open(known());
    await press(el, 'button', 'Roster');
    await press(el, '.roster .tile', 'Tobin');
    expect(el.querySelector('.hero-page')).not.toBeNull();
  });
});

describe('who stays home from a run', () => {
  it('says it in the app words, and a grieving hero is not on the list', async () => {
    const s = game(6, { runDay: 0 }, (h) => (h.id === 'tobin' ? { ...h, refusing: [{ why: 'grief', over: 'Someone' }] } : h));
    const el = await open(s);
    await press(el, '.doors .run-door');
    expect(text(el)).toContain(RUN_WORDS.whoStays);
    expect(RUN_WORDS.whoStays).not.toMatch(/worn down|sheared/);
    expect(RUN_WORDS.whoStays).toContain('taking a break');
    expect([...el.querySelectorAll('.run-pick .tile')].some((t) => (t.textContent ?? '').includes('Tobin'))).toBe(false);
  });
});

describe('the words around Promotion', () => {
  it('the track says the best rank of one skill counts', () => {
    expect(TEMPER_WORDS.trackHint).toContain('best rank');
    expect(TEMPER_WORDS.trackHint).not.toMatch(/Every skill rank/);
  });

  it('the lit line of the report names the hero who is ready', () => {
    const s = game(6, { stones: { ember: 1, tide: 1, gale: 1 }, catalysts: 1 }, (h) => (h.id === 'tobin' ? { ...h, level: 5, skillRanks: { ...h.skillRanks, tobin_set_wedge: 2 } } : h));
    const turned = temperOnDay(s, s, 'away');
    expect(turned.lines).toEqual([{ kind: 'lit', id: 'tobin' }]);
    expect(extraReportText(s, turned.lines[0])).toBe(TEMPER_WORDS.litFor('Tobin Rudd'));
    // A line from a save made before it named anyone still reads.
    expect(extraReportText(s, { kind: 'lit' })).toBe(TEMPER_WORDS.lit);
    const strip = reportStrip({ ...s, reports: [{ day: 4, cause: 'away', lines: turned.lines, complaint: null }] });
    expect(strip).toContain(TEMPER_WORDS.litStrip);
    expect(strip).not.toContain('a new place opened');
  });
});

describe("Vida's own hallmark", () => {
  it('is no longer a first move, which a scout already has, but a tenth off each blow on her, said plainly', () => {
    const vida = HALLMARKS.find((d) => d.own === 'vida')!;
    expect(vida.hero).toEqual({ takenCut: 10 });
    expect(vida.party).toBeUndefined();
    expect(vida.what).toBe('Blows on her land 10 in 100 softer.');
    expect(vida.line).toBe('{name} reads the blow before it comes.');
  });
});

describe('press targets', () => {
  /** True when a CSS file gives these selectors a min height of 44 px. */
  const sized = (file: string, selector: string) => {
    const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const rule = css.split('}').find((r) => r.split('{')[0].split(',').map((x) => x.trim()).includes(selector));
    return !!rule && /min-height:\s*44px/.test(rule);
  };

  it('the small buttons of the new screens are 44 px high', () => {
    expect(sized('src/ui/css/tempering.css', '.temper-buy button')).toBe(true);
    expect(sized('src/ui/css/tempering.css', '.card-waits')).toBe(true);
    expect(sized('src/ui/css/gifts.css', '.gift-panel button')).toBe(true);
    expect(sized('src/ui/css/gifts.css', '.quick-gift button')).toBe(true);
    expect(sized('src/ui/css/buildings.css', '.building button')).toBe(true);
    expect(sized('src/ui/css/buildings.css', '.mend button')).toBe(true);
    expect(sized('src/ui/css/buildings.css', '.track-upgrade button')).toBe(true);
    expect(sized('src/ui/css/requests.css', '.request-card button')).toBe(true);
  });
});
