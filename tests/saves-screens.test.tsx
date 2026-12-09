// @vitest-environment happy-dom
// Saves on the page, driven the way a player drives it. The edges of the page (download, copy, the date)
// are fakes, so no test presses the real download link. Each test of a rule names the code it guards on a
// line that starts with "Kill line:".

import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CAST } from '../src/data/cast';
import { newGame, saveGame } from '../src/engine/game';
import type { GameState, HeroState } from '../src/engine/types';
import { BACKUPS_NAME, MAX_SAVE, PLAYING_NAME, SLOT_KEYS, createStore, hasBegun, markOf, readSave, type KeyStore } from '../src/ports/saves';
import { App, type AppProps } from '../src/ui/App';
import { SAVES, TITLE } from '../src/ui/content';
import { Boundary, RawTexts } from '../src/ui/Saves';
import { STORE, find, open, press, reopen, saved, settled, slotKey, tidy, wait } from './dom';
import { giant, play } from './helpers';

// ----- the page with fakes at its edges ---------------------------------------------

let host: HTMLElement | null = null;

async function unmount(): Promise<void> {
  if (!host) return;
  const el = host;
  host = null;
  await act(() => render(null, el));
  el.remove();
}

/** Open the page with these edges. Left out, the storage is the browser's own. */
async function mount(props: AppProps = {}): Promise<HTMLElement> {
  await unmount();
  const el = document.createElement('div');
  document.body.appendChild(el);
  await act(() => render(<App {...props} />, el));
  host = el;
  return el;
}

afterEach(async () => {
  await unmount();
  await tidy();
  vi.restoreAllMocks();
});

const TODAY = '2026-12-09';

/** Fakes for the edges, with what they were asked to do. */
function edges(copyWorks = true) {
  const downloads: { name: string; text: string }[] = [];
  const copies: string[] = [];
  return {
    downloads,
    copies,
    props: {
      download: (name: string, text: string) => void downloads.push({ name, text }),
      copy: async (text: string) => {
        copies.push(text);
        return copyWorks;
      },
      today: () => TODAY,
    },
  };
}

/** A storage over a map, where the keys named in failGet, failSet or failRemove refuse that step. */
class Shelf implements KeyStore {
  map = new Map<string, string>();
  failGet = new Set<string>();
  failSet = new Set<string>();
  failRemove = new Set<string>();
  getItem(key: string): string | null {
    if (this.failGet.has(key)) throw new Error('read refused');
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  setItem(key: string, value: string): void {
    if (this.failSet.has(key)) throw new Error('quota');
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    if (this.failRemove.has(key)) throw new Error('remove refused');
    this.map.delete(key);
  }
}

const card = (el: HTMLElement, slot: number): HTMLElement => {
  const c = el.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
  if (!c) throw new Error('No card for Game ' + slot);
  return c;
};

async function typeInto(box: HTMLTextAreaElement, text: string): Promise<void> {
  await act(() => {
    box.value = text;
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

/** Paste a text into the load panel of a slot and press Read it. */
async function pasteBackup(el: HTMLElement, slot: number, text: string): Promise<void> {
  const c = card(el, slot);
  if (!c.querySelector('.load-panel')) await press(c, 'button', SAVES.loadHere);
  await typeInto(card(el, slot).querySelector<HTMLTextAreaElement>('textarea.paste-text')!, text);
  await press(card(el, slot), 'button', SAVES.readIt);
}

/** A game in the Hall that a test can tell apart by its grit and a flag. */
const marked = (grit: number, extra: Partial<GameState> = {}): GameState => ({ ...settled(), grit, flags: [...settled().flags, 'marker.' + grit], ...extra });

const openSaves = (el: HTMLElement) => press(el, 'button.saves-door', 'Saves');

/**
 * Wait until a check holds, for the few steps that finish after a promise (a copy, a file read). It waits on
 * what the page shows, not on a fixed time, so a slow run cannot fail it. After 3 seconds it gives up.
 */
async function until(check: () => boolean): Promise<void> {
  for (let i = 0; i < 600 && !check(); i++) await wait(5);
}

const says = (el: HTMLElement, text: string) => () => (el.textContent ?? '').includes(text);

// ----- opening Saves ------------------------------------------------------------------------

describe('opening Saves', () => {
  it('opens from the Hall footer, shows three cards, and Back goes home', async () => {
    const el = await open(settled());
    // Kill line: the saves door and its note in the Hall footer in src/ui/App.tsx.
    expect(find(el, '.doors .saves-note')!.textContent).toBe('Game 1, no backup yet');
    await openSaves(el);
    expect(find(el, 'h2')!.textContent).toBe('Saves');
    expect(el.textContent).toContain(SAVES.intro);
    expect(el.querySelectorAll('.save-card')).toHaveLength(3);
    expect(card(el, 1).textContent).toContain('Playing now');
    expect(card(el, 1).textContent).toContain(`Day 1. No floor cleared yet. 11 on the island, ${settled().roster.filter((h) => h.named).length} of them named. Started with Tobin Rudd.`);
    expect(card(el, 2).textContent).toContain('Empty.');
    expect(card(el, 2).textContent).not.toContain('Playing now');
    expect(el.textContent).not.toContain(SAVES.noStorage);
    await press(el, 'button', 'Back');
    expect(el.querySelector('.hall-screen')).not.toBeNull();
  });

  for (const [phase, state] of [
    ['title', () => newGame(7)],
    ['pickTutorial', () => play(newGame(7), [{ type: 'begin' }])],
    ['firstTen', () => play(newGame(7), [{ type: 'begin' }, { type: 'pickTutorial', id: 'tobin' }])],
    ['offer', () => play(newGame(7), [{ type: 'begin' }, { type: 'pickTutorial', id: 'tobin' }, { type: 'pull', banner: 'standard', count: 10 }])],
  ] as const) {
    it(`opens from the corner on the ${phase} screen, and the stored phase stays what it was`, async () => {
      const el = await open(state());
      expect(saved().phase).toBe(phase);
      const corner = find(el, 'button.corner-saves', 'Saves')!;
      // Kill line: the corner button beside the screens before the Hall in src/ui/App.tsx.
      expect(corner).toBeDefined();
      expect(corner.closest('.title-screen')).toBeNull();
      if (phase === 'title') expect(corner.parentElement).toBe(el.querySelector('.title-screen')!.parentElement);
      await press(el, 'button.corner-saves');
      expect(find(el, 'h2')!.textContent).toBe('Saves');
      // A game counts as empty until its first ten heroes are called. On the offer it holds eleven people.
      if (phase === 'offer') {
        expect(card(el, 1).textContent).toContain('11 on the island');
        expect(find(card(el, 1), 'button', SAVES.makeBackup)).toBeDefined();
      } else {
        expect(card(el, 1).textContent).toContain('Empty.');
        expect(find(card(el, 1), 'button', SAVES.makeBackup)).toBeUndefined();
      }
      expect(card(el, 1).textContent).toContain('Playing now');
      expect(saved().phase).toBe(phase);
      await press(el, 'button', 'Back');
      expect(saved().phase).toBe(phase);
      expect(find(el, 'button.corner-saves')).toBeDefined();
      if (phase === 'title') expect(el.querySelector('.title-screen')).not.toBeNull();
    });
  }

  it('keeps no corner button on the Hall, and no Saves door before it', async () => {
    const el = await open(settled());
    expect(find(el, '.corner-saves')).toBeUndefined();
    const title = await open(newGame(7));
    expect(find(title, '.saves-door')).toBeUndefined();
  });

  it('never remounts the game when Saves opens and closes', async () => {
    // Kill line: the saves branch of the game part, which keeps the same key in src/ui/App.tsx.
    const shelf = new Shelf();
    shelf.map.set(SLOT_KEYS[1], saveGame(settled()));
    shelf.failSet.add(SLOT_KEYS[1]);
    const el = await mount({ storage: shelf, ...edges().props });
    // The write on opening failed. That fact lives only in the game part, so a remount would forget it.
    expect(find(el, 'button.save-failed')).toBeDefined();
    await openSaves(el);
    await press(el, 'button', 'Back');
    expect(find(el, 'button.save-failed')).toBeDefined();
  });
});

// ----- new games and other games -------------------------------------------------------

describe('a new game in an empty slot', () => {
  it('starts in Game 2 and leaves the stored text of Game 1 byte for byte the same', async () => {
    let el = await open(settled());
    // The snapshot is taken while Game 1 is playing.
    const before = localStorage.getItem(STORE);
    expect(before).not.toBeNull();
    await openSaves(el);
    // Kill line: startHere in src/ui/Saves.tsx.
    await press(card(el, 2), 'button', SAVES.startHere);
    expect(el.querySelector('.title-screen')).not.toBeNull();
    expect(localStorage.getItem(PLAYING_NAME)).toBe('2');
    await press(el, '.title-screen');
    await press(el, '.pick');
    expect(saved(2).phase).toBe('firstTen');
    expect(localStorage.getItem(STORE)).toBe(before);
    el = await reopen();
    // A fresh page follows the pointer to Game 2.
    expect(el.querySelector('.banner.standard')).not.toBeNull();
    expect(localStorage.getItem(STORE)).toBe(before);
  });

  it('says all three are in use when no slot is empty', async () => {
    localStorage.setItem(slotKey(2), saveGame(marked(200)));
    localStorage.setItem(slotKey(3), saveGame(marked(300)));
    const el = await open(settled());
    await openSaves(el);
    // Kill line: allInUse in src/ui/Saves.tsx.
    expect(el.textContent).toContain(SAVES.allInUse);
    expect(find(el, 'button', SAVES.startHere)).toBeUndefined();
  });

  it('starts over a game that never reached the Hall with no second press', async () => {
    localStorage.setItem(slotKey(3), saveGame(play(newGame(9), [{ type: 'begin' }])));
    const el = await open(settled());
    await openSaves(el);
    expect(card(el, 3).textContent).toContain('Empty.');
    await press(card(el, 3), 'button', SAVES.startHere);
    expect(el.querySelector('.title-screen')).not.toBeNull();
    expect(saved(3).phase).toBe('title');
  });
});

describe('playing another game', () => {
  it('switches to Game 2, opens its Hall with a toast, and writes only there', async () => {
    localStorage.setItem(slotKey(2), saveGame(marked(4321, { day: 4 })));
    const el = await open(settled());
    const one = localStorage.getItem(STORE);
    await openSaves(el);
    expect(card(el, 2).textContent).toContain('Day 4.');
    // Kill line: play in src/ui/Saves.tsx and replace in src/ui/App.tsx.
    await press(card(el, 2), 'button', SAVES.play);
    expect(el.querySelector('.hall-screen')).not.toBeNull();
    expect(find(el, '.toast')!.textContent).toBe('Now playing Game 2. Day 4.');
    expect(localStorage.getItem(PLAYING_NAME)).toBe('2');
    expect(find(el, '.doors .saves-note')!.textContent).toBe('Game 2, no backup yet');
    await press(el, 'button', 'Free daily summon');
    expect(saved(2).flags).toContain('marker.4321');
    expect(saved(2).lastDailyPull).not.toBeNull();
    expect(localStorage.getItem(STORE)).toBe(one);
  });

  it('opens Game 1 when the pointer holds anything but 1, 2 or 3', async () => {
    localStorage.setItem(PLAYING_NAME, '7');
    localStorage.setItem(slotKey(2), saveGame(marked(4321)));
    const el = await open(marked(1111));
    expect(el.querySelector('.hall-screen')!.textContent).toContain('1111');
  });

  it('writes only to the slot it opened, even when the pointer moves under it', async () => {
    // Kill line: the slot held in the root of src/ui/App.tsx, read from the pointer once.
    localStorage.setItem(PLAYING_NAME, '2');
    localStorage.setItem(slotKey(2), saveGame(marked(2222)));
    const el = await reopen();
    expect(el.querySelector('.hall-screen')!.textContent).toContain('2222');
    // Another tab points fresh pages at Game 3.
    localStorage.setItem(PLAYING_NAME, '3');
    await press(el, 'button', 'Free daily summon');
    expect(saved(2).lastDailyPull).not.toBeNull();
    expect(localStorage.getItem(slotKey(3))).toBeNull();
    expect(localStorage.getItem(STORE)).toBeNull();
  });
});

// ----- erasing -----------------------------------------------------------------------------------

describe('erasing', () => {
  it('takes two presses, with one confirm open at a time and No, go back first', async () => {
    localStorage.setItem(slotKey(2), saveGame(marked(200)));
    localStorage.setItem(slotKey(3), saveGame(marked(300)));
    const el = await open(settled());
    await openSaves(el);
    // Erase is last on its card, on a row of its own, in the danger style.
    const row = card(el, 2).querySelector('.erase-row')!;
    expect(row.querySelectorAll('button')).toHaveLength(1);
    expect(card(el, 2).lastElementChild).toBe(row);
    expect(row.querySelector('button')!.className).toContain('danger');
    await press(card(el, 2), 'button', SAVES.erase);
    expect(card(el, 2).textContent).toContain('Erase Game 2? Day 1.');
    expect(card(el, 2).textContent).toContain('Everyone in it is gone for good.');
    expect(card(el, 2).textContent).not.toContain('This is the game you are playing.');
    const buttons = [...card(el, 2).querySelectorAll('.erase-confirm button')].map((b) => b.textContent);
    expect(buttons).toEqual(['No, go back', 'Erase Game 2 for good']);
    expect(localStorage.getItem(slotKey(2))).not.toBeNull();
    // Kill line: the single open state in src/ui/Saves.tsx.
    await press(card(el, 3), 'button', SAVES.erase);
    expect(el.querySelectorAll('.confirm')).toHaveLength(1);
    expect(card(el, 2).querySelector('.erase-confirm')).toBeNull();
    await press(card(el, 3), 'button', 'Erase Game 3 for good');
    expect(localStorage.getItem(slotKey(3))).toBeNull();
    expect(localStorage.getItem(slotKey(2))).not.toBeNull();
    expect(card(el, 3).textContent).toContain('Empty.');
    expect(find(el, 'h2')!.textContent).toBe('Saves');
  });

  it('leaves the slot being played holding a new game on the title screen', async () => {
    const el = await open(settled());
    await openSaves(el);
    await press(card(el, 1), 'button', SAVES.erase);
    expect(card(el, 1).textContent).toContain('This is the game you are playing.');
    // Kill line: the erase of the slot being played in src/ui/Saves.tsx.
    await press(card(el, 1), 'button', 'Erase Game 1 for good');
    expect(el.textContent).toContain('Game 1 was erased. It is empty now.');
    expect(card(el, 1).textContent).toContain('Empty.');
    expect(localStorage.getItem(STORE)).toBeNull();
    await press(el, 'button', 'Back');
    expect(el.querySelector('.title-screen')).not.toBeNull();
    await press(el, '.title-screen');
    expect(saved().phase).toBe('pickTutorial');
    expect(saved().roster).toHaveLength(0);
  });
});

// ----- loading a backup ------------------------------------------------------------------------

describe('loading a backup', () => {
  it('reads a pasted backup into an empty slot and stays on Saves', async () => {
    const el = await open(settled());
    await openSaves(el);
    const backup = saveGame(marked(777, { day: 3 }));
    // A backup that went through an email client comes back with line breaks in it.
    await pasteBackup(el, 2, backup.match(/.{1,76}/g)!.join('\n'));
    expect(card(el, 2).textContent).toContain('Found a game: Day 3.');
    // Kill line: put in src/ui/Saves.tsx, which stores saveGame of the game readSave returned.
    await press(card(el, 2), 'button', 'Put it in Game 2');
    expect(el.textContent).toContain('Done. Game 2 now holds that backup.');
    expect(localStorage.getItem(slotKey(2))).toBe(saveGame((readSave(backup) as { game: GameState }).game));
    expect(card(el, 2).textContent).toContain('Day 3.');
    expect(find(el, 'h2')!.textContent).toBe('Saves');
  });

  it('asks a second time before it replaces a game in another slot', async () => {
    localStorage.setItem(slotKey(2), saveGame(marked(200, { day: 4 })));
    const el = await open(settled());
    await openSaves(el);
    await pasteBackup(el, 2, saveGame(marked(888)));
    await press(card(el, 2), 'button', 'Put it in Game 2');
    // Kill line: the replace confirm in Load in src/ui/Saves.tsx.
    expect(card(el, 2).textContent).toContain('Game 2 holds a game: Day 4.');
    expect(card(el, 2).textContent).toContain('It will be replaced and cannot be brought back.');
    expect(saved(2).grit).toBe(200);
    const buttons = [...card(el, 2).querySelectorAll('.replace-confirm button')].map((b) => b.textContent);
    expect(buttons).toEqual(['No, go back', 'Replace Game 2 for good']);
    await press(card(el, 2), '.replace-confirm button', 'No, go back');
    expect(saved(2).grit).toBe(200);
    await press(card(el, 2), 'button', 'Put it in Game 2');
    await press(card(el, 2), 'button', 'Replace Game 2 for good');
    expect(saved(2).grit).toBe(888);
  });

  it('into the slot being played opens that game, and the old game never writes again', async () => {
    const el = await open(marked(1111));
    await openSaves(el);
    await pasteBackup(el, 1, saveGame(marked(4242, { day: 5 })));
    await press(card(el, 1), 'button', 'Put it in Game 1');
    await press(card(el, 1), 'button', 'Replace Game 1 for good');
    // Kill line: the remount in replace in src/ui/App.tsx.
    expect(el.querySelector('.hall-screen')).not.toBeNull();
    expect(find(el, '.toast')!.textContent).toBe('Now playing Game 1. Day 5.');
    expect(saved().flags).toContain('marker.4242');
    await openSaves(el);
    await press(el, 'button', 'Back');
    await press(el, 'button', 'Free daily summon');
    expect(saved().flags).toContain('marker.4242');
    expect(saved().flags).not.toContain('marker.1111');
    expect(saved().grit).not.toBe(1111);
  });

  it('into an empty slot being played needs no second press', async () => {
    const el = await open(newGame(7));
    await press(el, 'button.corner-saves');
    await pasteBackup(el, 1, saveGame(marked(4545)));
    await press(card(el, 1), 'button', 'Put it in Game 1');
    expect(el.querySelector('.hall-screen')).not.toBeNull();
    expect(saved().flags).toContain('marker.4545');
  });

  it('says why a text is refused, and changes nothing', async () => {
    localStorage.setItem(slotKey(2), saveGame(marked(200)));
    const el = await open(settled());
    await openSaves(el);
    const good = saveGame(marked(999));
    const cases: [string, string][] = [
      ['', SAVES.reasons.empty],
      ['Dear diary', SAVES.reasons['not a save']],
      [good.slice(0, -1), SAVES.reasons['cut short']],
      [good.replace('"version":1', '"version":2'), SAVES.reasons.newer],
      [good.replace('"grit":999', '"grit":-5'), SAVES.reasons.damaged],
    ];
    for (const [text, line] of cases) {
      // Kill line: the reason line in Load in src/ui/Saves.tsx.
      await pasteBackup(el, 2, text);
      expect(find(card(el, 2), '.read-reason')!.textContent).toBe(line);
      expect(find(card(el, 2), 'button', 'Put it in')).toBeUndefined();
    }
    expect(saved(2).grit).toBe(200);
  });

  it('reads a file, and refuses one that is too large before reading it', async () => {
    const el = await open(settled());
    await openSaves(el);
    await press(card(el, 2), 'button', SAVES.loadHere);
    const input = card(el, 2).querySelector<HTMLInputElement>('input[type="file"]')!;
    // Any file can be chosen: the chooser does not filter by type.
    expect(input.hasAttribute('accept')).toBe(false);
    const choose = async (file: File, shows: string) => {
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      await act(() => void input.dispatchEvent(new Event('change', { bubbles: true })));
      await until(says(card(el, 2), shows));
    };
    const big = new File(['x'.repeat(MAX_SAVE + 1)], 'big.txt');
    const read = vi.spyOn(big, 'text');
    // Kill line: the file.size check in Load in src/ui/Saves.tsx.
    await choose(big, SAVES.reasons['too large']);
    expect(find(card(el, 2), '.read-reason')!.textContent).toBe(SAVES.reasons['too large']);
    expect(read).not.toHaveBeenCalled();
    await choose(new File(['\uFEFF' + saveGame(marked(616))], 'backup.json'), SAVES.found);
    expect(card(el, 2).textContent).toContain('Found a game: Day 1.');
    await press(card(el, 2), 'button', 'Put it in Game 2');
    expect(saved(2).grit).toBe(616);
  });
});

// ----- making a backup ------------------------------------------------------------------------

describe('making a backup', () => {
  it('saves a file named from the title, asks if it came, and notes the backup only on yes', async () => {
    const fake = edges();
    const el = await mount(fake.props);
    expect(el.querySelector('.title-screen')).not.toBeNull();
    await unmount();
    localStorage.setItem(STORE, saveGame(settled()));
    const page = await mount(fake.props);
    await openSaves(page);
    await press(card(page, 1), 'button', SAVES.makeBackup);
    await press(card(page, 1), 'button', SAVES.asFile);
    expect(fake.downloads).toHaveLength(1);
    expect(fake.downloads[0].name).toBe(TITLE + ' game 1 day 1.txt');
    expect(page.textContent).not.toContain('.txt');
    expect(card(page, 1).textContent).toContain(SAVES.fileAsk);
    await press(card(page, 1), 'button', SAVES.fileNo);
    expect(card(page, 1).textContent).toContain(SAVES.afterNoFile);
    // Kill line: the note written only after the player has the text, in src/ui/Saves.tsx.
    expect(localStorage.getItem(BACKUPS_NAME)).toBeNull();
    await press(card(page, 1), 'button', SAVES.asFile);
    await press(card(page, 1), 'button', SAVES.fileYes);
    const note = JSON.parse(localStorage.getItem(BACKUPS_NAME)!)[1];
    expect(note).toEqual({ date: TODAY, day: 1, mark: markOf(fake.downloads[1].text) });
    expect(card(page, 1).textContent).toContain('Backup last taken on 9 December, at day 1.');
    expect(card(page, 1).textContent).not.toContain(SAVES.changedSince);
    await press(page, 'button', 'Back');
    expect(find(page, '.saves-note')!.textContent).toBe('Game 1, backup from day 1');
    // A move after the backup: the card says the game has changed since.
    await press(page, 'button', 'Free daily summon');
    while (page.querySelector('.reveal')) await press(page, '.reveal');
    await openSaves(page);
    expect(card(page, 1).textContent).toContain(SAVES.changedSince);
  });

  it('copies the text, or shows it selected and says the browser would not copy it', async () => {
    localStorage.setItem(STORE, saveGame(settled()));
    const works = edges(true);
    let el = await mount(works.props);
    await openSaves(el);
    await press(card(el, 1), 'button', SAVES.makeBackup);
    await press(card(el, 1), 'button', SAVES.copyText);
    await until(says(card(el, 1), SAVES.copied));
    expect(works.copies).toHaveLength(1);
    expect(card(el, 1).textContent).toContain(SAVES.copied);
    expect(JSON.parse(localStorage.getItem(BACKUPS_NAME)!)[1].mark).toBe(markOf(works.copies[0]));

    localStorage.removeItem(BACKUPS_NAME);
    const refuses = edges(false);
    el = await mount(refuses.props);
    await openSaves(el);
    await press(card(el, 1), 'button', SAVES.makeBackup);
    await press(card(el, 1), 'button', SAVES.copyText);
    await until(says(card(el, 1), SAVES.copyRefused));
    // Kill line: the fallback to the selected box in Backup in src/ui/Saves.tsx.
    expect(card(el, 1).textContent).toContain(SAVES.copyRefused);
    const box = card(el, 1).querySelector<HTMLTextAreaElement>('textarea.save-text')!;
    expect(box.value).toBe(refuses.copies[0]);
    expect(localStorage.getItem(BACKUPS_NAME)).toBeNull();
  });

  it('uses the browser copy on the selected box when the clipboard says no', async () => {
    localStorage.setItem(STORE, saveGame(settled()));
    const exec = vi.fn(() => true);
    (document as unknown as { execCommand: unknown }).execCommand = exec;
    try {
      const el = await mount(edges(false).props);
      await openSaves(el);
      await press(card(el, 1), 'button', SAVES.makeBackup);
      await press(card(el, 1), 'button', SAVES.copyText);
      await until(says(card(el, 1), SAVES.copied));
      // Kill line: copySelected in src/ui/Saves.tsx.
      expect(exec).toHaveBeenCalledWith('copy');
      expect(card(el, 1).textContent).toContain(SAVES.copied);
      expect(localStorage.getItem(BACKUPS_NAME)).not.toBeNull();
    } finally {
      delete (document as unknown as { execCommand?: unknown }).execCommand;
    }
  });

  it('shows the text in a box of six rows that selects all of it, and ignores edits', async () => {
    const live = settled();
    const el = await open(live);
    await openSaves(el);
    await press(card(el, 1), 'button', SAVES.makeBackup);
    await press(card(el, 1), 'button', SAVES.showText);
    const box = card(el, 1).querySelector<HTMLTextAreaElement>('textarea.save-text')!;
    expect(box.getAttribute('rows')).toBe('6');
    expect(box.hasAttribute('readonly')).toBe(false);
    // Kill line: the backup text in Backup, which is the save text and nothing around it.
    expect(readSave(box.value).ok).toBe(true);
    expect(box.value).toBe(localStorage.getItem(STORE));
    const text = box.value;
    await typeInto(box, 'junk');
    expect(box.value).toBe(text);
    // The box already has the focus, so only the button itself can select the text again.
    box.focus();
    box.setSelectionRange(0, 0);
    expect(box.selectionEnd).toBe(0);
    // Kill line: el.select() in selectBox in src/ui/Saves.tsx.
    await press(card(el, 1), 'button', SAVES.selectAll);
    expect(box.selectionStart).toBe(0);
    expect(box.selectionEnd).toBe(text.length);
  });

  it('is saveGame of the game on screen, even when every write throws', async () => {
    const start = settled();
    const shelf = new Shelf();
    shelf.map.set(SLOT_KEYS[1], saveGame(start));
    const fake = edges(true);
    for (const key of Object.values(SLOT_KEYS)) shelf.failSet.add(key);
    shelf.failSet.add(BACKUPS_NAME);
    shelf.failSet.add(PLAYING_NAME);
    const el = await mount({ storage: shelf, ...fake.props });
    // The page turned its visit into a move, and then rested the idle. Neither was kept.
    await press(el, 'button', 'Roster');
    await press(el, 'button', 'Rest the idle');
    await press(el, 'button', 'Back');
    const expected = saveGame(play(start, [{ type: 'returnTo', today: TODAY }, { type: 'restTheIdle' }]));
    expect(shelf.map.get(SLOT_KEYS[1])).toBe(saveGame(start));
    // Kill line: live={game} passed to Saves in src/ui/App.tsx, and the live branch of slotInfo.
    await press(el, 'button.save-failed');
    await press(card(el, 1), 'button', SAVES.makeBackup);
    await press(card(el, 1), 'button', SAVES.showText);
    expect(card(el, 1).querySelector<HTMLTextAreaElement>('textarea.save-text')!.value).toBe(expected);
    await press(card(el, 1), 'button', SAVES.asFile);
    expect(fake.downloads[0].text).toBe(expected);
    await press(card(el, 1), 'button', SAVES.copyText);
    await until(says(card(el, 1), SAVES.copied));
    expect(fake.copies[0]).toBe(expected);
  });

  it('drops the note before an erase, before a new game, and before a loaded backup is written', async () => {
    const note = { date: '2026-12-01', day: 2, mark: '1.a' };
    localStorage.setItem(slotKey(2), saveGame(marked(200)));
    localStorage.setItem(BACKUPS_NAME, JSON.stringify({ 1: note, 2: note, 3: note }));
    const el = await open(settled());
    await openSaves(el);
    const notes = () => Object.keys(JSON.parse(localStorage.getItem(BACKUPS_NAME)!));
    // Kill line: each store.dropNote call in src/ui/Saves.tsx.
    await pasteBackup(el, 2, saveGame(marked(201)));
    await press(card(el, 2), 'button', 'Put it in Game 2');
    await press(card(el, 2), 'button', 'Replace Game 2 for good');
    expect(notes()).toEqual(['1', '3']);
    await press(card(el, 2), 'button', SAVES.erase);
    await press(card(el, 2), 'button', 'Erase Game 2 for good');
    localStorage.setItem(BACKUPS_NAME, JSON.stringify({ 1: note, 2: note, 3: note }));
    await press(card(el, 1), 'button', SAVES.erase);
    await press(card(el, 1), 'button', 'Erase Game 1 for good');
    expect(notes()).toEqual(['2', '3']);
    await press(card(el, 3), 'button', SAVES.startHere);
    expect(notes()).toEqual(['2']);
  });
});

// ----- writes that fail --------------------------------------------------------------------------

describe('a write that fails', () => {
  /** Game 1 cannot be written. Game 2 holds a game and can be. */
  async function failing() {
    const shelf = new Shelf();
    shelf.map.set(SLOT_KEYS[1], saveGame(marked(1111)));
    shelf.map.set(SLOT_KEYS[2], saveGame(marked(2222, { day: 4 })));
    shelf.failSet.add(SLOT_KEYS[1]);
    const el = await mount({ storage: shelf, ...edges().props });
    return { shelf, el };
  }

  it('is said on the Hall, with a way to Saves', async () => {
    const { el } = await failing();
    // Kill line: setFailed in commit in src/ui/App.tsx.
    expect(find(el, 'button.save-failed')!.textContent).toBe(SAVES.failedWrite);
    await press(el, 'button.save-failed');
    expect(find(el, 'h2')!.textContent).toBe('Saves');
  });

  it('is not said when the write worked', async () => {
    const el = await open(settled());
    await press(el, 'button', 'Free daily summon');
    expect(find(el, 'button.save-failed')).toBeUndefined();
    await press(el, 'button.reveal');
    await press(el, 'button', 'Roster');
    expect(el.querySelector('.save-failed')).toBeNull();
  });

  it('is said on every other screen too, where the strip of the Hall cannot be seen', async () => {
    const { el } = await failing();
    // The Hall says it in its own strip, once.
    expect(el.querySelectorAll('.save-failed')).toHaveLength(1);
    expect(el.querySelector('p.save-failed.away')).toBeNull();
    await press(el, 'button', 'Roster');
    // Kill line: the failed line beside the screen in the game part of src/ui/App.tsx.
    expect(el.querySelector('.hall-screen')).toBeNull();
    expect(find(el, 'p.save-failed.away')!.textContent).toBe(SAVES.failedAway);
    await press(el, 'button', 'Back');
    expect(el.querySelector('p.save-failed.away')).toBeNull();
    // Saves says it in its own words, so the line stays away there as well.
    await openSaves(el);
    expect(el.querySelector('p.save-failed.away')).toBeNull();
  });

  it('asks for a backup before playing another game, and goes on when told to', async () => {
    const { shelf, el } = await failing();
    await openSaves(el);
    // Kill line: guard in src/ui/Saves.tsx.
    await press(card(el, 2), 'button', SAVES.play);
    expect(card(el, 2).textContent).toContain("Game 1's last moves are not kept in this browser. Make a backup first.");
    expect(el.querySelector('.hall-screen')).toBeNull();
    await press(card(el, 2), '.unsaved-ask button', SAVES.makeBackup);
    expect(card(el, 1).querySelector('.backup-panel')).not.toBeNull();
    expect(el.querySelectorAll('.unsaved-ask')).toHaveLength(0);
    await press(card(el, 2), 'button', SAVES.play);
    await press(card(el, 2), 'button', SAVES.goOn);
    expect(el.querySelector('.hall-screen')!.textContent).toContain('2222');
    expect(shelf.map.get(PLAYING_NAME)).toBe('2');
    // Game 2 can be written, so the line is gone with the old game.
    expect(find(el, 'button.save-failed')).toBeUndefined();
  });

  it('asks before a new game, an erase or a load on the slot being played', async () => {
    const { el } = await failing();
    await openSaves(el);
    await press(card(el, 3), 'button', SAVES.startHere);
    expect(card(el, 3).querySelector('.unsaved-ask')).not.toBeNull();
    await press(card(el, 1), 'button', SAVES.erase);
    expect(el.querySelectorAll('.unsaved-ask')).toHaveLength(1);
    // The ask sits where the Erase button was.
    expect(card(el, 1).lastElementChild!.className).toContain('unsaved-ask');
    await press(card(el, 1), 'button', SAVES.goOn);
    expect(card(el, 1).querySelector('.erase-confirm')).not.toBeNull();
    await press(card(el, 1), 'button', SAVES.goBack);
    await press(card(el, 1), 'button', SAVES.loadHere);
    expect(card(el, 1).querySelector('.unsaved-ask')).not.toBeNull();
    expect(card(el, 1).querySelector('.load-panel')).toBeNull();
    await press(card(el, 1), 'button', SAVES.goOn);
    expect(card(el, 1).querySelector('.load-panel')).not.toBeNull();
    // Another slot's erase or load does not touch the live game, so it does not ask.
    await press(card(el, 2), 'button', SAVES.erase);
    expect(card(el, 2).querySelector('.erase-confirm')).not.toBeNull();
  });

  it('says there is no room when a loaded backup cannot be kept, and changes nothing', async () => {
    const { shelf, el } = await failing();
    shelf.failSet.add(SLOT_KEYS[3]);
    await openSaves(el);
    await pasteBackup(el, 3, saveGame(marked(333)));
    await press(card(el, 3), 'button', 'Put it in Game 3');
    // Kill line: onNoRoom in src/ui/Saves.tsx.
    expect(el.textContent).toContain(SAVES.noRoom);
    expect(shelf.map.has(SLOT_KEYS[3])).toBe(false);
  });
});

// ----- another tab -------------------------------------------------------------------------------

describe('a game changed in another tab', () => {
  it('stops this tab before it writes over the newer text', async () => {
    const el = await open(marked(1111));
    const other = saveGame(marked(5555));
    localStorage.setItem(STORE, other);
    // Kill line: the 'changed' branch of commit in src/ui/App.tsx.
    await press(el, 'button', 'Free daily summon');
    expect(el.textContent).toContain(SAVES.changedElsewhere);
    expect(el.querySelector('.hall-screen')).toBeNull();
    expect(localStorage.getItem(STORE)).toBe(other);
    await press(el, 'button', SAVES.title);
    expect(card(el, 1).textContent).toContain('Day 1.');
    await press(el, 'button', 'Back');
    await press(el, 'button', SAVES.loadNewest);
    expect(el.querySelector('.hall-screen')!.textContent).toContain('5555');
    await press(el, 'button', 'Free daily summon');
    expect(saved().flags).toContain('marker.5555');
  });

  it('says so as soon as the browser reports the change', async () => {
    const el = await open(marked(1111));
    // A change to another key says nothing.
    await act(() => void window.dispatchEvent(new StorageEvent('storage', { key: slotKey(2) })));
    expect(el.querySelector('.hall-screen')).not.toBeNull();
    localStorage.setItem(STORE, saveGame(marked(5555)));
    // Kill line: the storage listener in the game part in src/ui/App.tsx.
    await act(() => void window.dispatchEvent(new StorageEvent('storage', { key: STORE })));
    expect(el.textContent).toContain(SAVES.changedElsewhere);
  });
});

describe('a game erased in another tab', () => {
  it('stops this tab, so its next move does not bring the game back', async () => {
    const el = await open(marked(4242));
    localStorage.removeItem(STORE);
    // Kill line: erasedElsewhere in the storage listener of the game part in src/ui/App.tsx.
    await act(() => void window.dispatchEvent(new StorageEvent('storage', { key: STORE })));
    expect(el.textContent).toContain(SAVES.changedElsewhere);
    expect(el.querySelector('.hall-screen')).toBeNull();
    expect(localStorage.getItem(STORE)).toBeNull();
    // The newest state of the slot is an empty one, so a new game starts there.
    await press(el, 'button', SAVES.loadNewest);
    expect(el.querySelector('.title-screen')).not.toBeNull();
    expect(localStorage.getItem(STORE)).toBeNull();
  });

  it('is not mistaken for a slot that was empty all along', async () => {
    // A page that has never stored its game has nothing that another tab could have erased.
    localStorage.clear();
    const el = await mount();
    await act(() => void window.dispatchEvent(new StorageEvent('storage', { key: STORE })));
    expect(el.textContent).not.toContain(SAVES.changedElsewhere);
    expect(el.querySelector('.title-screen')).not.toBeNull();
  });
});

// ----- what cannot be read or drawn ---------------------------------------------------------------

describe('a save that cannot be read', () => {
  it('opens Saves with no live game and never writes over it until Erase is pressed twice', async () => {
    const raw = '{"version":1,"roster":[';
    localStorage.setItem(STORE, raw);
    localStorage.setItem(slotKey(2), saveGame(marked(2222)));
    const el = await reopen();
    // Kill line: the unreadable branch of boot in src/ui/App.tsx.
    expect(find(el, 'h2')!.textContent).toBe('Saves');
    expect(find(el, 'button', 'Back')).toBeUndefined();
    expect(card(el, 1).textContent).toContain(SAVES.unreadable);
    expect(find(card(el, 1), 'button', SAVES.loadHere)).toBeUndefined();
    expect(localStorage.getItem(STORE)).toBe(raw);
    await press(card(el, 1), 'button', SAVES.makeBackup);
    await press(card(el, 1), 'button', SAVES.showText);
    expect(card(el, 1).querySelector<HTMLTextAreaElement>('textarea.save-text')!.value).toBe(raw);
    await press(card(el, 1), 'button', SAVES.erase);
    expect(localStorage.getItem(STORE)).toBe(raw);
    await press(card(el, 1), 'button', 'Erase Game 1 for good');
    expect(localStorage.getItem(STORE)).toBeNull();
    expect(el.textContent).toContain('Game 1 was erased. It is empty now.');
    await press(el, 'button', 'Back');
    expect(el.querySelector('.title-screen')).not.toBeNull();
  });

  it('treats a damaged save the same way, and lets another game be played', async () => {
    const damaged = saveGame(settled()).replace('"grit":', '"grit":-');
    localStorage.setItem(STORE, damaged);
    localStorage.setItem(slotKey(2), saveGame(marked(2222)));
    const el = await reopen();
    expect(card(el, 1).textContent).toContain(SAVES.unreadable);
    await press(card(el, 2), 'button', SAVES.play);
    expect(el.querySelector('.hall-screen')!.textContent).toContain('2222');
    expect(localStorage.getItem(STORE)).toBe(damaged);
  });
});

describe('a game that throws while it is drawn', () => {
  /** A result card the loader lets through but the screen cannot draw. */
  const broken = (): GameState =>
    ({
      ...settled(),
      lastResult: {
        outcome: { floor: 1, cleared: true, retreated: false, standing: [], checks: [], mvp: null, xp: {}, grit: 0, keystones: 0, calledBack: false, outOfTime: false, shown: 5, revealsFloor: false, hiddenFlag: null, firstClear: false },
        party: [],
        scout: false,
        wardenAside: false,
        ate: false,
      },
    }) as unknown as GameState;

  it('shows the rescue line on Saves, and another game opens fresh', async () => {
    const text = saveGame(broken());
    expect(readSave(text).ok).toBe(true);
    localStorage.setItem(slotKey(2), saveGame(marked(2222)));
    const el = await open(broken());
    // Kill line: the Boundary around the game part in src/ui/App.tsx.
    expect(el.textContent).toContain(SAVES.rescue);
    expect(find(el, 'h2')!.textContent).toBe('Saves');
    expect(find(card(el, 1), 'button', SAVES.makeBackup)).toBeDefined();
    expect(find(card(el, 1), 'button', SAVES.play)).toBeUndefined();
    await press(card(el, 2), 'button', SAVES.play);
    expect(el.querySelector('.hall-screen')!.textContent).toContain('2222');
    expect(localStorage.getItem(STORE)).toBe(text);
  });

  it('falls back to the raw text of each slot if the Saves screen itself throws', async () => {
    const shelf = new Shelf();
    shelf.map.set(SLOT_KEYS[1], 'first raw');
    shelf.map.set(SLOT_KEYS[3], 'third raw');
    const Throws = (): never => {
      throw new Error('cannot draw');
    };
    const el = document.createElement('div');
    document.body.appendChild(el);
    // Kill line: the RawTexts fallback in src/ui/Saves.tsx.
    await act(() => render(<Boundary fallback={() => <RawTexts store={createStore(shelf)} />}>{<Throws />}</Boundary>, el));
    const boxes = [...el.querySelectorAll<HTMLTextAreaElement>('textarea')].map((b) => b.value);
    expect(boxes).toEqual(['first raw', '', 'third raw']);
    await act(() => render(null, el));
    el.remove();
  });
});

// ----- storage that is missing ------------------------------------------------------------------

describe('a browser that keeps no saves', () => {
  it('plays in memory and Saves says so', async () => {
    // Kill line: the memory storage chosen for null in createStore, and store.kept on the Saves screen.
    const el = await mount({ storage: null, ...edges().props });
    await press(el, '.title-screen');
    await press(el, 'button.corner-saves');
    expect(el.textContent).toContain(SAVES.noStorage);
    await press(el, 'button', 'Back');
    expect(el.querySelectorAll('.pick')).toHaveLength(3);
    expect(localStorage.length).toBe(0);
  });

  it('does not crash when reading window.localStorage throws', async () => {
    // Kill line: the try in browserStorage in src/ui/App.tsx.
    const denied = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('denied');
    });
    try {
      const el = await mount(edges().props);
      expect(el.querySelector('.title-screen')).not.toBeNull();
      await press(el, 'button.corner-saves');
      expect(el.textContent).toContain(SAVES.noStorage);
      await press(el, 'button', 'Back');
      await press(el, '.title-screen');
      expect(el.querySelectorAll('.pick')).toHaveLength(3);
      expect(denied).toHaveBeenCalled();
    } finally {
      denied.mockRestore();
    }
  });
});

// ----- the line when a game cannot go on ----------------------------------------------------------

describe('a game that cannot go on', () => {
  it('names Saves in the Hall, and that button is there', async () => {
    const spare: HeroState = { ...giant('spare-0001', 'front'), named: false, climber: false, name: 'Odo the carter' };
    const state: GameState = { ...newGame(1), phase: 'hall', dormLevel: 2, roster: [spare], fillerCount: 1, everOwned: CAST.map((h) => h.id) };
    let el = await open(state);
    await press(el, '.door.open');
    // Kill line: the last line of noLeader in src/ui/Climb.tsx.
    expect(el.textContent).toContain('This game cannot go on. Open Saves in the Hall to start a new one.');
    el = await reopen();
    expect(find(el, 'footer.doors button', 'Saves')).toBeDefined();
    await openSaves(el);
    expect(find(el, 'button', SAVES.startHere)).toBeDefined();
  });
});

describe('a step left over from the old game', () => {
  it('cannot reach a game that was switched to', async () => {
    localStorage.setItem(slotKey(2), saveGame(marked(2222)));
    const el = await open(marked(1111));
    await openSaves(el);
    await press(card(el, 2), 'button', SAVES.play);
    // Kill line: the key on the game part in src/ui/App.tsx. A ref to the newest state of Game 1 must not survive.
    await press(el, 'button', 'Free daily summon');
    expect(saved(2).flags).toContain('marker.2222');
    expect(saved(2).flags).not.toContain('marker.1111');
    expect(saved(1).lastDailyPull).toBeNull();
  });
});

// ----- fixes after the first check --------------------------------------------------------------

describe('another tab writes to a slot while Saves is open', () => {
  it('does not start a new game over a game put in an Empty slot', async () => {
    const el = await open(settled());
    await openSaves(el);
    expect(card(el, 2).textContent).toContain('Empty.');
    // Another tab puts a game in Game 2, and this page is not told.
    const other = saveGame(marked(6262));
    localStorage.setItem(slotKey(2), other);
    // Kill line: unchanged in startHere in src/ui/Saves.tsx.
    await press(card(el, 2), 'button', SAVES.startHere);
    expect(localStorage.getItem(slotKey(2))).toBe(other);
    expect(localStorage.getItem(PLAYING_NAME)).toBeNull();
    expect(el.textContent).toContain(SAVES.changedOther(2));
    expect(find(el, 'h2')!.textContent).toBe('Saves');
    // The cards are drawn again, so the next press sees the game that is there now.
    expect(card(el, 2).textContent).toContain('Day 1.');
    expect(find(card(el, 2), 'button', SAVES.startHere)).toBeUndefined();
  });

  it('does not load a backup over a game put in the slot while the load panel is open', async () => {
    const el = await open(settled());
    await openSaves(el);
    await pasteBackup(el, 2, saveGame(marked(888)));
    const other = saveGame(marked(6262));
    localStorage.setItem(slotKey(2), other);
    // Kill line: unchanged in put in src/ui/Saves.tsx.
    await press(card(el, 2), 'button', 'Put it in Game 2');
    expect(localStorage.getItem(slotKey(2))).toBe(other);
    expect(el.textContent).not.toContain(SAVES.loaded(2));
    expect(el.textContent).toContain(SAVES.changedOther(2));
  });

  it('does not erase a slot that another tab changed after its card was drawn', async () => {
    localStorage.setItem(slotKey(2), saveGame(marked(200)));
    const el = await open(settled());
    await openSaves(el);
    await press(card(el, 2), 'button', SAVES.erase);
    const other = saveGame(marked(6262));
    localStorage.setItem(slotKey(2), other);
    // Kill line: unchanged in erase in src/ui/Saves.tsx.
    await press(card(el, 2), 'button', 'Erase Game 2 for good');
    expect(localStorage.getItem(slotKey(2))).toBe(other);
    expect(el.textContent).toContain(SAVES.changedOther(2));
  });

  it('draws the cards again when the browser reports a change', async () => {
    const el = await open(settled());
    await openSaves(el);
    localStorage.setItem(slotKey(2), saveGame(marked(6262, { day: 3 })));
    // Kill line: the storage listener in Saves in src/ui/Saves.tsx.
    await act(() => void window.dispatchEvent(new StorageEvent('storage', { key: slotKey(2) })));
    expect(card(el, 2).textContent).toContain('Day 3.');
    expect(find(card(el, 2), 'button', SAVES.startHere)).toBeUndefined();
  });
});

describe('the toast after a switch, a start or a load', () => {
  it('names the day the game is on after its first visit turns a day', async () => {
    const shelf = new Shelf();
    shelf.map.set(SLOT_KEYS[1], saveGame(marked(1111, { lastSeenDate: TODAY })));
    shelf.map.set(SLOT_KEYS[2], saveGame(marked(2222, { day: 4, lastSeenDate: '2026-12-01' })));
    const el = await mount({ storage: shelf, ...edges().props });
    await openSaves(el);
    expect(card(el, 2).textContent).toContain('Day 4.');
    await press(card(el, 2), 'button', SAVES.play);
    const day = readSave(shelf.map.get(SLOT_KEYS[2])!);
    expect(day.ok && day.game.day).toBe(5);
    // Kill line: the toast made from latest.current.day in the game part in src/ui/App.tsx.
    expect(find(el, '.toast')!.textContent).toBe('Now playing Game 2. Day 5.');
  });

  it('names the day after a backup with an old date is loaded into the game being played', async () => {
    const shelf = new Shelf();
    shelf.map.set(SLOT_KEYS[1], saveGame(marked(1111, { lastSeenDate: TODAY })));
    const el = await mount({ storage: shelf, ...edges().props });
    await openSaves(el);
    await pasteBackup(el, 1, saveGame(marked(4242, { day: 5, lastSeenDate: '2026-12-01' })));
    await press(card(el, 1), 'button', 'Put it in Game 1');
    await press(card(el, 1), 'button', 'Replace Game 1 for good');
    // Kill line: the toast made from latest.current.day in the game part in src/ui/App.tsx.
    expect(find(el, '.toast')!.textContent).toBe('Now playing Game 1. Day 6.');
  });

  it('says which game is playing after Start a new game here', async () => {
    const el = await open(settled());
    await openSaves(el);
    // Kill line: nowPlaying passed from startHere in src/ui/Saves.tsx.
    await press(card(el, 2), 'button', SAVES.startHere);
    expect(el.querySelector('.title-screen')).not.toBeNull();
    expect(find(el, '.toast')!.textContent).toBe('Now playing Game 2. Day 1.');
  });
});

describe('a slot whose key cannot be read', () => {
  it('opens Saves at boot, and the first tap cannot write over the game there', async () => {
    const shelf = new Shelf();
    const real = saveGame(marked(1111));
    shelf.map.set(SLOT_KEYS[1], real);
    shelf.failGet.add(SLOT_KEYS[1]);
    const el = await mount({ storage: shelf, ...edges().props });
    // Kill line: the failed peek in boot in src/ui/App.tsx.
    expect(el.querySelector('.title-screen')).toBeNull();
    expect(find(el, 'h2')!.textContent).toBe('Saves');
    // Kill line: the failed read in infoOf in src/ports/saves.ts.
    expect(card(el, 1).textContent).toContain(SAVES.unreadable);
    expect(find(card(el, 1), 'button', SAVES.loadHere)).toBeUndefined();
    expect(find(card(el, 1), 'button', SAVES.startHere)).toBeUndefined();
    // There is no text to back up.
    expect(find(card(el, 1), 'button', SAVES.makeBackup)).toBeUndefined();
    expect(shelf.map.get(SLOT_KEYS[1])).toBe(real);
  });
});

describe('the failed write line', () => {
  it('goes away once a write works again', async () => {
    const shelf = new Shelf();
    shelf.map.set(SLOT_KEYS[1], saveGame(settled()));
    const el = await mount({ storage: shelf, ...edges().props });
    expect(find(el, 'button.save-failed')).toBeUndefined();
    shelf.failSet.add(SLOT_KEYS[1]);
    await press(el, 'button', 'Roster');
    await press(el, 'button', 'Rest the idle');
    await press(el, 'button', 'Back');
    expect(find(el, 'button.save-failed')).toBeDefined();
    shelf.failSet.clear();
    await press(el, 'button', 'Free daily summon');
    while (el.querySelector('.reveal')) await press(el, '.reveal');
    // Kill line: setFailed(result === 'failed') in commit in src/ui/App.tsx.
    expect(find(el, 'button.save-failed')).toBeUndefined();
  });
});

describe('the card of the game being played before the Hall', () => {
  it('reads Empty and offers no new game in its own slot', async () => {
    const el = await open(play(newGame(7), [{ type: 'begin' }]));
    await press(el, 'button.corner-saves');
    expect(card(el, 1).textContent).toContain('Empty.');
    // Kill line: !current in canStart in src/ui/Saves.tsx.
    expect(find(card(el, 1), 'button', SAVES.startHere)).toBeUndefined();
    expect(find(card(el, 2), 'button', SAVES.startHere)).toBeDefined();
  });
});

describe('the last fallback inside the page', () => {
  it('shows the raw text of each slot when the Saves screen throws', async () => {
    const raw = '{"version":1,"roster":[';
    localStorage.setItem(STORE, raw);
    const intro = Object.getOwnPropertyDescriptor(SAVES, 'intro')!;
    Object.defineProperty(SAVES, 'intro', {
      configurable: true,
      get() {
        throw new Error('cannot draw');
      },
    });
    try {
      const el = await reopen();
      // Kill line: the RawTexts fallback of savesWithNoGame in src/ui/App.tsx.
      expect(el.textContent).toContain(SAVES.rawTitle);
      const boxes = [...el.querySelectorAll<HTMLTextAreaElement>('textarea')].map((b) => b.value);
      expect(boxes).toEqual([raw, '', '']);
    } finally {
      Object.defineProperty(SAVES, 'intro', intro);
    }
  });
});

describe('a backup note when the change fails', () => {
  const note = { date: '2026-12-01', day: 2, mark: '1.a' };

  it('is put back when a loaded backup cannot be kept', async () => {
    const shelf = new Shelf();
    shelf.map.set(SLOT_KEYS[1], saveGame(settled()));
    shelf.map.set(SLOT_KEYS[2], saveGame(marked(200)));
    shelf.map.set(BACKUPS_NAME, JSON.stringify({ 2: note }));
    shelf.failSet.add(SLOT_KEYS[2]);
    const el = await mount({ storage: shelf, ...edges().props });
    await openSaves(el);
    await pasteBackup(el, 2, saveGame(marked(201)));
    await press(card(el, 2), 'button', 'Put it in Game 2');
    await press(card(el, 2), 'button', 'Replace Game 2 for good');
    expect(el.textContent).toContain(SAVES.noRoom);
    // Kill line: setNote in replacing in src/ui/Saves.tsx.
    expect(JSON.parse(shelf.map.get(BACKUPS_NAME)!)).toEqual({ 2: note });
    expect(card(el, 2).textContent).toContain('Backup last taken on 1 December, at day 2.');
  });

  it('is put back when an erase is refused', async () => {
    const shelf = new Shelf();
    shelf.map.set(SLOT_KEYS[1], saveGame(settled()));
    shelf.map.set(SLOT_KEYS[2], saveGame(marked(200)));
    shelf.map.set(BACKUPS_NAME, JSON.stringify({ 2: note }));
    shelf.failRemove.add(SLOT_KEYS[2]);
    const el = await mount({ storage: shelf, ...edges().props });
    await openSaves(el);
    await press(card(el, 2), 'button', SAVES.erase);
    await press(card(el, 2), 'button', 'Erase Game 2 for good');
    expect(el.textContent).toContain(SAVES.notChanged);
    // Kill line: setNote in replacing in src/ui/Saves.tsx.
    expect(JSON.parse(shelf.map.get(BACKUPS_NAME)!)).toEqual({ 2: note });
  });
});

describe('the ask before unkept moves are lost', () => {
  it('names the game its backup button backs up', async () => {
    const shelf = new Shelf();
    shelf.map.set(SLOT_KEYS[1], saveGame(marked(1111)));
    shelf.map.set(SLOT_KEYS[2], saveGame(marked(2222)));
    shelf.failSet.add(SLOT_KEYS[1]);
    const el = await mount({ storage: shelf, ...edges().props });
    await openSaves(el);
    await press(card(el, 2), 'button', SAVES.play);
    // Kill line: makeBackupOf in Ask in src/ui/Saves.tsx.
    expect(find(card(el, 2), '.unsaved-ask button.primary')!.textContent).toBe('Make a backup of Game 1');
  });
});

describe('the rescue', () => {
  it('has a Back that opens the game again', async () => {
    const broken = {
      ...settled(),
      lastResult: { outcome: { floor: 1, cleared: true, retreated: false, standing: [], checks: [], mvp: null, xp: {}, grit: 0, keystones: 0, calledBack: false, outOfTime: false, shown: 5, revealsFloor: false, hiddenFlag: null, firstClear: false }, party: [], scout: false, wardenAside: false, ate: false },
    } as unknown as GameState;
    const el = await open(broken);
    expect(el.textContent).toContain(SAVES.rescue);
    // Kill line: the onBack given to the rescue in src/ui/App.tsx.
    await press(el, '.saves .panel-head button', 'Back');
    // The game is opened again. It still cannot be drawn, so the rescue shows again, and nothing was written.
    expect(el.textContent).toContain(SAVES.rescue);
    expect(localStorage.getItem(STORE)).toBe(saveGame(broken));
  });
});

// ----- fixes after the second check --------------------------------------------------------------

describe('another tab changes the game being played while Saves is open', () => {
  it('does not load a backup over it, and says so', async () => {
    const el = await open(marked(1111));
    await openSaves(el);
    await pasteBackup(el, 1, saveGame(marked(4242)));
    await press(card(el, 1), 'button', 'Put it in Game 1');
    // Another tab stores a newer game in Game 1, and this page is not told.
    const other = saveGame(marked(9999));
    localStorage.setItem(STORE, other);
    // Kill line: the known text check for the slot being played in unchanged in src/ui/Saves.tsx.
    await press(card(el, 1), 'button', 'Replace Game 1 for good');
    expect(localStorage.getItem(STORE)).toBe(other);
    expect(el.textContent).toContain(SAVES.changedElsewhere);
    expect(el.querySelector('.hall-screen')).toBeNull();
    // Load the newest opens the game the other tab stored.
    await press(el, 'button', SAVES.loadNewest);
    expect(el.querySelector('.hall-screen')!.textContent).toContain('9999');
  });

  it('does not erase it, and says so', async () => {
    const el = await open(marked(1111));
    await openSaves(el);
    await press(card(el, 1), 'button', SAVES.erase);
    const other = saveGame(marked(9999));
    localStorage.setItem(STORE, other);
    // Kill line: the known text check for the slot being played in unchanged in src/ui/Saves.tsx.
    await press(card(el, 1), 'button', 'Erase Game 1 for good');
    expect(localStorage.getItem(STORE)).toBe(other);
    expect(el.textContent).toContain(SAVES.changedElsewhere);
    expect(el.textContent).not.toContain(SAVES.erased(1));
  });

  it('still loads and erases when nothing else has changed it', async () => {
    const el = await open(marked(1111));
    await openSaves(el);
    // A move of this page's own is not a change from somewhere else.
    await press(el, 'button', 'Back');
    const before = localStorage.getItem(STORE);
    await press(el, 'button', 'Roster');
    await press(el, 'button', 'Rest the idle');
    await press(el, 'button', 'Back');
    expect(localStorage.getItem(STORE)).not.toBe(before);
    await openSaves(el);
    await press(card(el, 1), 'button', SAVES.erase);
    await press(card(el, 1), 'button', 'Erase Game 1 for good');
    expect(localStorage.getItem(STORE)).toBeNull();
    expect(el.textContent).toContain(SAVES.erased(1));
  });
});

describe('a storage where every read throws', () => {
  it('plays in memory, and the stored text is never touched', async () => {
    const shelf = new Shelf();
    const real = saveGame(marked(1111));
    shelf.map.set(SLOT_KEYS[1], real);
    shelf.getItem = () => {
      throw new Error('read refused');
    };
    const el = await mount({ storage: shelf, ...edges().props });
    // Kill line: readable in src/ui/App.tsx.
    expect(el.querySelector('.title-screen')).not.toBeNull();
    await press(el, 'button.corner-saves');
    expect(el.textContent).toContain(SAVES.noStorage);
    expect(el.textContent).not.toContain(SAVES.unreadable);
    await press(el, 'button', 'Back');
    await press(el, '.title-screen');
    expect(el.querySelectorAll('.pick')).toHaveLength(3);
    expect(shelf.map.get(SLOT_KEYS[1])).toBe(real);
    expect(shelf.map.size).toBe(1);
  });

  it('still opens Saves when only the key of the slot fails', async () => {
    const shelf = new Shelf();
    shelf.map.set(SLOT_KEYS[1], saveGame(marked(1111)));
    shelf.failGet.add(SLOT_KEYS[1]);
    const el = await mount({ storage: shelf, ...edges().props });
    expect(find(el, 'h2')!.textContent).toBe('Saves');
    expect(el.textContent).not.toContain(SAVES.noStorage);
  });
});

describe('three rules on the Saves screen', () => {
  it('gives an Empty card no Erase', async () => {
    localStorage.setItem(slotKey(2), saveGame(marked(200)));
    const el = await open(settled());
    await openSaves(el);
    expect(card(el, 3).textContent).toContain('Empty.');
    // Kill line: canErase in src/ui/Saves.tsx.
    expect(card(el, 3).querySelector('button.danger')).toBeNull();
    expect(card(el, 2).querySelector('button.danger')).not.toBeNull();
  });

  it('says all three are in use only when none is empty', async () => {
    const el = await open(settled());
    await openSaves(el);
    // Kill line: SLOTS.every in allInUse in src/ui/Saves.tsx.
    expect(el.textContent).not.toContain(SAVES.allInUse);
    expect(el.querySelector('.all-in-use')).toBeNull();
  });

  it('selects all of the backup text when the box takes the focus', async () => {
    const el = await open(settled());
    await openSaves(el);
    await press(card(el, 1), 'button', SAVES.makeBackup);
    await press(card(el, 1), 'button', SAVES.showText);
    const box = card(el, 1).querySelector<HTMLTextAreaElement>('textarea.save-text')!;
    (document.activeElement as HTMLElement | null)?.blur();
    box.setSelectionRange(0, 0);
    expect(box.selectionEnd).toBe(0);
    // Kill line: onFocus select on the backup box in src/ui/Saves.tsx.
    await act(() => box.focus());
    expect(box.selectionStart).toBe(0);
    expect(box.selectionEnd).toBe(box.value.length);
    expect(box.value.length).toBeGreaterThan(0);
  });
});

describe('a new text in the load panel', () => {
  it('drops the old read, so Put it in stores only what was read from the box now', async () => {
    const el = await open(settled());
    await openSaves(el);
    await pasteBackup(el, 2, saveGame(marked(777)));
    expect(find(card(el, 2), 'button', 'Put it in Game 2')).toBeDefined();
    // Kill line: forget in the paste onInput of Load in src/ui/Saves.tsx.
    await typeInto(card(el, 2).querySelector<HTMLTextAreaElement>('textarea.paste-text')!, saveGame(marked(888)));
    expect(find(card(el, 2), 'button', 'Put it in Game 2')).toBeUndefined();
    expect(card(el, 2).textContent).not.toContain(SAVES.found);
    await press(card(el, 2), 'button', SAVES.readIt);
    await press(card(el, 2), 'button', 'Put it in Game 2');
    expect(saved(2).grit).toBe(888);
  });
});

// ----- found by the coordinator in a real browser -------------------------------------------------

describe('a browser that loses its storage while the page is open', () => {
  it('writes the game back on the next move, and shows no notice', async () => {
    const el = await open(marked(4242));
    localStorage.clear();
    // Kill line: the now.text !== null part of the check in slotWriter in src/ports/saves.ts.
    await press(el, 'button', 'Free daily summon');
    expect(el.textContent).not.toContain(SAVES.changedElsewhere);
    expect(saved().flags).toContain('marker.4242');
    expect(saved().lastSummon.length).toBeGreaterThan(0);
  });

  it('says nothing when the browser reports that the key is gone', async () => {
    const el = await open(marked(4242));
    localStorage.clear();
    // Kill line: the now.text !== null part of changedElsewhere in slotWriter in src/ports/saves.ts.
    await act(() => void window.dispatchEvent(new StorageEvent('storage', { key: null })));
    expect(el.textContent).not.toContain(SAVES.changedElsewhere);
    expect(el.querySelector('.hall-screen')).not.toBeNull();
  });
});

describe('a game that has called its first ten heroes', () => {
  const atOffer = () => play(newGame(7), [{ type: 'begin' }, { type: 'pickTutorial', id: 'tobin' }, { type: 'pull', banner: 'standard', count: 10 }]);

  it('counts as a game, not as empty, in a slot that is not being played', async () => {
    // Kill line: hasBegun in src/ports/saves.ts, used by slotInfo.
    expect(atOffer().phase).toBe('offer');
    expect(hasBegun(atOffer())).toBe(true);
    for (const early of [newGame(7), play(newGame(7), [{ type: 'begin' }]), play(newGame(7), [{ type: 'begin' }, { type: 'pickTutorial', id: 'tobin' }])]) expect(hasBegun(early), early.phase).toBe(false);
    localStorage.setItem(slotKey(2), saveGame(atOffer()));
    const el = await open(settled());
    await openSaves(el);
    expect(card(el, 2).textContent).toContain('11 on the island');
    expect(find(card(el, 2), 'button', SAVES.play)).toBeDefined();
    expect(find(card(el, 2), 'button', SAVES.startHere)).toBeUndefined();
    expect(find(card(el, 2), 'button', SAVES.erase)).toBeDefined();
    // Loading a backup over it asks a second time.
    await pasteBackup(el, 2, saveGame(marked(7777)));
    await press(card(el, 2), 'button', 'Put it in Game 2');
    expect(card(el, 2).textContent).toContain(SAVES.replaceWarning);
    expect(loadedFlags(2)).not.toContain('marker.7777');
  });

  it('opens again on the offer when it is played', async () => {
    localStorage.setItem(slotKey(2), saveGame(atOffer()));
    const el = await open(settled());
    await openSaves(el);
    await press(card(el, 2), 'button', SAVES.play);
    expect(localStorage.getItem(PLAYING_NAME)).toBe('2');
    expect(el.querySelector('.hall-screen')).toBeNull();
    expect(saved(2).phase).toBe('offer');
  });
});

const loadedFlags = (slot: 1 | 2 | 3): string[] => saved(slot).flags;

describe('the Hall with no storage at all', () => {
  it('says that this browser is not keeping saves, and the line opens Saves', async () => {
    const el = await mount({ storage: null, ...edges().props });
    await press(el, '.title-screen');
    await press(el, '.pick', 'Tobin Rudd');
    await press(el, '.banner.standard button', 'Summon 10');
    for (let i = 0; i < 12 && el.querySelector('.reveal'); i++) await press(el, '.reveal');
    await press(el, 'button', 'No');
    expect(el.querySelector('.hall-screen')).not.toBeNull();
    // Kill line: the !store.kept part of the line at the top of the Hall in src/ui/App.tsx.
    expect(find(el, 'button.save-failed')!.textContent).toBe(SAVES.noStorage);
    await press(el, 'button.save-failed');
    expect(find(el, 'h2')!.textContent).toBe('Saves');
  });
});

describe('the way to Saves in the Hall footer', () => {
  it('is one door that holds its own note', async () => {
    const el = await open(settled());
    // Kill line: the saves door in the Hall footer in src/ui/App.tsx. The note sits inside the button, so they cannot drift apart on a phone.
    const door = find(el, '.doors button.door.saves-door')!;
    expect(door.querySelector('em.saves-note')!.textContent).toBe('Game 1, no backup yet');
    expect(door.textContent).toBe('Saves Game 1, no backup yet');
  });
});
