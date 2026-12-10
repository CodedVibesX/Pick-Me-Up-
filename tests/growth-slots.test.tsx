// @vitest-environment happy-dom
// Where the growth slots sit and what each is handed. Every pack's slots are swapped here for small marks that
// show their props, so each test proves a slot is placed where the skeleton says, with the game, the hero, the
// card, the dead record or the press it needs. The real stubs draw nothing: tests/growth-screens.test.tsx holds that.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { newGame } from '../src/engine/game';
import type { ClimbReport, GameState, ReportLine, RunState } from '../src/engine/types';
import { extraReportText } from '../src/ui/reportWords';
import { find, open, press, settled, tidy } from './dom';

type Props = Record<string, any>;

/** A mark that stands for one slot and writes what it was handed into its data fields. */
const mark = vi.hoisted(() => (h: (...a: any[]) => any, name: string) => (p: Props) =>
  h('i', {
    class: 'slot-mark',
    'data-slot': name,
    'data-game': p.game && Array.isArray(p.game.roster) ? 'yes' : 'no',
    'data-hero': p.hero?.id ?? '',
    'data-dead': p.dead?.id ?? '',
    'data-place': p.place?.id ?? '',
    'data-floor': p.outcome ? String(p.outcome.floor) : '',
    'data-card': p.report && p.outcome === p.report.outcome ? 'yes' : 'no',
    'data-home': Array.isArray(p.cameBack) ? p.cameBack.join(' ') : '',
    'data-press': typeof p.dispatch === 'function' ? 'yes' : 'no',
    'data-back': typeof p.onBack === 'function' ? 'yes' : 'no',
    'data-open-hero': typeof p.onHero === 'function' ? 'yes' : 'no',
  }),
);

vi.mock('../src/ui/Tempering', async (orig) => {
  const { h } = await import('preact');
  return {
    ...(await orig<object>()),
    TemperPanel: mark(h, 'TemperPanel'),
    RiseLine: mark(h, 'RiseLine'),
    WallNote: mark(h, 'WallNote'),
    TemperingView: mark(h, 'TemperingView'),
    temperingShut: () => true,
    reportText: (_g: GameState, l: ReportLine) => (l.kind === 'lit' ? 'Lit words.' : ''),
  };
});
vi.mock('../src/ui/StoneRun', async (orig) => {
  const { h } = await import('preact');
  return {
    ...(await orig<object>()),
    StonePurse: mark(h, 'StonePurse'),
    ResultStones: mark(h, 'ResultStones'),
    RunScreen: mark(h, 'RunScreen'),
    RunDoor: (p: Props) => h('button', { class: 'door open run-door', 'data-game': p.game ? 'yes' : 'no', onClick: p.onOpen }, 'Run door'),
    // Asked after tempering, so its words for 'lit' are never used.
    reportText: (_g: GameState, l: ReportLine) => (l.kind === 'lit' ? 'Run words for lit.' : l.kind === 'opens' ? 'Opens words.' : ''),
  };
});
vi.mock('../src/ui/Hallmarks', async (orig) => {
  const { h } = await import('preact');
  return { ...(await orig<object>()), HallmarkPanel: mark(h, 'HallmarkPanel'), PickerMarks: mark(h, 'PickerMarks'), ResultMarks: mark(h, 'ResultMarks') };
});
vi.mock('../src/ui/Gifts', async (orig) => {
  const { h } = await import('preact');
  return { ...(await orig<object>()), GiftPanel: mark(h, 'GiftPanel'), MoodTag: mark(h, 'MoodTag') };
});
vi.mock('../src/ui/Requests', async (orig) => {
  const { h } = await import('preact');
  return {
    ...(await orig<object>()),
    RequestNote: mark(h, 'RequestNote'),
    HallNotes: mark(h, 'HallNotes'),
    reportText: (_g: GameState, l: ReportLine) => (l.kind === 'request' ? 'Request words.' : ''),
  };
});
vi.mock('../src/ui/Buildings', async (orig) => {
  const { h } = await import('preact');
  return { ...(await orig<object>()), MendButton: mark(h, 'MendButton'), TrackUpgrade: mark(h, 'TrackUpgrade'), BuildingView: mark(h, 'BuildingView'), buildingShut: () => false };
});
vi.mock('../src/ui/SkillNotes', async (orig) => {
  const { h } = await import('preact');
  return { ...(await orig<object>()), ResultSkills: mark(h, 'ResultSkills') };
});

afterEach(tidy);

/** The settled first session at floor 6, so every door and place is open. */
const grown = (): GameState => ({ ...settled(true), highestFloor: 6, floorsKnown: [1, 2, 3, 4, 5, 6] });

const marks = (el: Element, slot: string) => [...el.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`)];
const one = (el: Element, slot: string): HTMLElement => {
  const all = marks(el, slot);
  expect(all, slot).toHaveLength(1);
  return all[0];
};

describe('the hero page slots', () => {
  it('places each slot once, with the game, the hero and a press where one is possible', async () => {
    const game = grown();
    const hero = game.roster.find((h) => h.named)!;
    const el = await open(game);
    await press(el, 'button', 'Roster');
    await press(el, '.roster .tile', hero.name);
    const page = el.querySelector('.hero-page')!;
    for (const slot of ['TemperPanel', 'HallmarkPanel', 'GiftPanel', 'RequestNote', 'MendButton']) {
      const m = one(page, slot);
      expect([m.dataset.game, m.dataset.hero, m.dataset.press], slot).toEqual(['yes', hero.id, 'yes']);
    }
    for (const slot of ['RiseLine', 'MoodTag']) {
      const m = one(page, slot);
      expect([m.dataset.game, m.dataset.hero], slot).toEqual(['yes', hero.id]);
    }
  });

  it('puts the rise under the four numbers and the Low Mood tag by the Mood meter', async () => {
    const game = grown();
    const hero = game.roster.find((h) => h.named)!;
    const el = await open(game);
    await press(el, 'button', 'Roster');
    await press(el, '.roster .tile', hero.name);
    expect(one(el, 'RiseLine').previousElementSibling!.matches('dl.numbers')).toBe(true);
    expect(one(el, 'MoodTag').previousElementSibling!.textContent).toContain('Mood');
  });
});

describe('the Hall slots', () => {
  it('puts the stone purse in the bar and the notes by the report strip, with a press and a way to a hero', async () => {
    const el = await open(grown());
    const purse = one(el, 'StonePurse');
    expect(purse.closest('header.bar')).not.toBeNull();
    expect(purse.dataset.game).toBe('yes');
    const notes = one(el, 'HallNotes');
    expect(notes.closest('.hall-screen')).not.toBeNull();
    expect([notes.dataset.press, notes.dataset.openHero]).toEqual(['yes', 'yes']);
  });

  it('draws the Daily Expedition door through RunDoor, which opens the run screen', async () => {
    const el = await open(grown());
    expect(find(el, '.doors .door', 'Daily Expedition')).toBeUndefined();
    await press(el, '.doors .run-door');
    const run = one(el, 'RunScreen');
    expect([run.dataset.press, run.dataset.back]).toEqual(['yes', 'yes']);
  });

  it('sends the measurers, the recovery house and the second ring to the building screen, and the Tempering House to its own', async () => {
    for (const [label, id] of [['Magic Hall', 'magic'], ['Recovery House', 'recovery'], ['Second Ring', 'scaffold']]) {
      const el = await open(grown());
      await press(el, 'button.place', label);
      const view = one(el, 'BuildingView');
      expect([view.dataset.place, view.dataset.press, view.dataset.back], label).toEqual([id, 'yes', 'yes']);
    }
    const el = await open(grown());
    await press(el, 'button.place', 'Promotion');
    expect(one(el, 'TemperingView').dataset.back).toBe('yes');
    // Craft Row is not a building of this wave: it keeps its sign.
    const again = await open(grown());
    await press(again, 'button.place', 'Craft Row');
    expect(marks(again, 'BuildingView')).toHaveLength(0);
  });

  it('asks the packs whether their places are drawn shut', async () => {
    const el = await open(grown());
    expect(find(el, 'button.place', 'Magic Hall')!.classList.contains('locked')).toBe(false);
    expect(find(el, 'button.place', 'Promotion')!.classList.contains('locked')).toBe(true);
    // Craft Row is no pack's place: it is drawn shut as it always was.
    expect(find(el, 'button.place', 'Craft Row')!.classList.contains('locked')).toBe(true);
  });
});

describe('a stone run under way', () => {
  const runOf = (game: GameState): RunState => ({ day: game.day, stone: 'ember', party: [game.roster.find((h) => h.named)!.id], part: 1, hurt: [], stones: 1, grew: [], lines: [], done: false });

  it('holds the screen as a climb does', async () => {
    const game = grown();
    const el = await open({ ...game, run: runOf(game) });
    expect(el.querySelector('.hall-screen')).toBeNull();
    one(el, 'RunScreen');
  });

  it('holds it before an unread result card too', async () => {
    const game = grown();
    const card: ClimbReport = {
      outcome: { floor: 6, cleared: false, retreated: true, standing: [], checks: [], mvp: null, xp: {}, grit: 0, keystones: 0, calledBack: true, outOfTime: false, shown: [], revealsFloor: false, hiddenFlag: null, firstClear: false },
      party: [], scout: false, wardenAside: false, ate: false,
    };
    const el = await open({ ...game, run: runOf(game), lastResult: card });
    one(el, 'RunScreen');
    expect(el.textContent).not.toContain('Return to the Hall');
  });
});

describe('the climb slots', () => {
  it('puts the Low Mood tag and the known marks on each row of the picker', async () => {
    const game = grown();
    const el = await open(game);
    await press(el, '.doors button', 'Rift Gate');
    const tiles = [...el.querySelectorAll<HTMLElement>('.pickable-roster .tile')];
    expect(tiles.length).toBeGreaterThan(0);
    for (const tile of tiles) {
      const name = tile.querySelector('strong')!.textContent;
      const id = game.roster.find((h) => h.name === name)!.id;
      expect(one(tile, 'MoodTag').dataset.hero).toBe(id);
      expect(one(tile, 'PickerMarks').dataset.hero).toBe(id);
    }
  });

  it('puts skills, hallmarks and stones on the result card, with the card and who came home', async () => {
    const game = grown();
    const [a, b] = game.roster.filter((h) => h.named);
    const card: ClimbReport = {
      outcome: { floor: 7, cleared: true, retreated: false, standing: [a.id], checks: [{ id: b.id, saves: [true], survived: true }], mvp: a.id, xp: {}, grit: 10, keystones: 0, calledBack: false, outOfTime: false, shown: [], revealsFloor: true, hiddenFlag: null, firstClear: true },
      party: [a, b].map((h) => ({ id: h.id, name: h.name, star: h.star, named: true })),
      scout: false, wardenAside: false, ate: false,
    };
    const el = await open({ ...game, lastResult: card });
    for (const slot of ['ResultSkills', 'ResultMarks', 'ResultStones']) {
      const m = one(el, slot);
      expect([m.dataset.game, m.dataset.floor, m.dataset.card, m.dataset.home], slot).toEqual(['yes', '7', 'yes', `${a.id} ${b.id}`]);
    }
  });
});

describe('the wall and the track', () => {
  it('puts a note on each row of the wall, with the dead record', async () => {
    const game = grown();
    expect(game.ossuary.length).toBeGreaterThan(0);
    const el = await open(game);
    await press(el, 'button', 'Hall of Rest');
    const rows = [...el.querySelectorAll('ol.wall li')];
    expect(rows).toHaveLength(game.ossuary.length);
    rows.forEach((row, i) => expect(one(row, 'WallNote').dataset.dead).toBe(game.ossuary[i].id));
  });

  it('puts the training ground level on the track screen, with a press', async () => {
    const el = await open(grown());
    await press(el, '.doors button', 'Training');
    expect(one(el, 'TrackUpgrade').dataset.press).toBe('yes');
  });
});

describe('the hall report', () => {
  it('asks the packs for the lines growth adds, in turn, and the first answer is said', async () => {
    const game = newGame(1);
    expect(extraReportText(game, { kind: 'lit' })).toBe('Lit words.');
    expect(extraReportText(game, { kind: 'opens', what: 'store' })).toBe('Opens words.');
    expect(extraReportText(game, { kind: 'requestLapsed', id: 'x' })).toBe('');
  });

  it('shows those words on the report screen', async () => {
    const game = grown();
    const id = game.roster.find((h) => h.named)!.id;
    const lines: ReportLine[] = [{ kind: 'lit' }, { kind: 'opens', what: 'run' }, { kind: 'request', id, ask: 'rest' }];
    const el = await open({ ...game, reports: [{ day: game.day, cause: 'clear', lines, complaint: null }] });
    await press(el, '.report-strip');
    for (const words of ['Lit words.', 'Opens words.', 'Request words.']) expect(el.textContent).toContain(words);
  });
});
