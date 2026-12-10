// @vitest-environment happy-dom
// The screens of the growth skeleton: with every pack still a stub, each screen draws exactly as it did before.
// Also the words of the packs, the number words, the track's places as the training ground sets them, and the
// one CSS file of each pack.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { dashLines } from '../scripts/guard.mjs';
import { LEVEL_CAP } from '../src/engine/leveling';
import type { GameState } from '../src/engine/types';
import { COMING_SOON, PLACES, starWords } from '../src/ui/content';
import { ALL_WORDS } from '../src/ui/words';
import { find, open, press, settled, tidy } from './dom';
import { captureScreens } from './screenCapture';

const KEPT = 'tests/fixtures/screens-before.json';

afterEach(tidy);

describe('the screens with every growth slot empty', () => {
  it('draw the hero page, the Hall, the picker, the result card, the wall and the track as before', async () => {
    // Kill line: any slot in src/ui/App.tsx, Climb.tsx or Island.tsx that draws something, or a screen that moved.
    // The kept markup was drawn by the build before the slots, with the date held still.
    const now = await captureScreens();
    if (process.env.WRITE_SCREENS === '1') writeFileSync(KEPT, JSON.stringify(now, null, 1) + '\n');
    const before = JSON.parse(readFileSync(KEPT, 'utf8')) as Record<string, string>;
    expect(Object.keys(now).sort()).toEqual(Object.keys(before).sort());
    for (const name of Object.keys(before)) expect(now[name], name).toBe(before[name]);
  }, 60000);
});

describe('the words of the growth packs', () => {
  function sentences(value: unknown): string[] {
    if (typeof value === 'string') return [value];
    if (typeof value === 'function') {
      const fn = value as (...args: unknown[]) => unknown;
      return [[], [7], [7, 8, 9], ['Ana and Bo', 10], ['the test task']].flatMap((args) => {
        try {
          return sentences(fn(...args));
        } catch {
          return [];
        }
      });
    }
    if (value && typeof value === 'object') return Object.values(value).flatMap(sentences);
    return [];
  }

  it('holds one words object for each pack', () => {
    expect(Object.keys(ALL_WORDS).sort()).toEqual(['buildings', 'gifts', 'hallmarks', 'requests', 'run', 'skills', 'tempering']);
  });

  it('no sentence has a hyphen between words or a dash, and none uses the other word for a hallmark', () => {
    // Kill line: every string and every string a function returns in ALL_WORDS in src/ui/words.ts.
    expect(dashLines(['back', 'up'].join('-'), 'message')).toEqual([1]);
    const all = sentences(ALL_WORDS);
    expect(all.length).toBeGreaterThan(2);
    const banned = new RegExp(['en', 'grav'].join(''), 'i');
    for (const s of all) {
      expect(dashLines(s, 'message'), s).toEqual([]);
      expect(s, s).not.toMatch(banned);
    }
  });
});

describe('stars up to seven', () => {
  it('says seven in words', () => {
    expect([starWords(6), starWords(7)]).toEqual(['six stars', 'seven stars']);
  });

  it('prints the level cap of a seven star hero on the hero page', async () => {
    const game = settled();
    const hero = game.roster.find((h) => h.named)!;
    const el = await open({ ...game, roster: game.roster.map((h) => (h.id === hero.id ? { ...h, star: 7 } : h)) });
    await press(el, 'button', 'Roster');
    await press(el, '.roster .tile', hero.name);
    expect(LEVEL_CAP[7]).toBe(100);
    expect(el.querySelector('.hero-facts')!.textContent).toContain(`Level ${hero.level} of 100`);
    expect(el.querySelectorAll('.hero-facts .stars .pip')).toHaveLength(7);
  });
});

describe("the track's places", () => {
  const trained = (level: number): GameState => {
    const s = settled();
    return { ...s, highestFloor: 6, buildings: { ...s.buildings, training: level } };
  };

  it('are counted from the training ground on the footer door and on the track screen', async () => {
    // Kill line: trackPlaces in the Training door of src/ui/App.tsx and in Track in src/ui/Island.tsx.
    let el = await open(trained(1));
    expect(find(el, '.doors button', 'Training')!.textContent).toContain('0 of 3');
    el = await open(trained(3));
    expect(find(el, '.doors button', 'Training')!.textContent).toContain('0 of 5');
    await press(el, '.doors button', 'Training');
    expect(el.textContent).toContain('Up to 5 heroes.');
    expect(el.textContent).toContain('Places taken: 0 of 5.');
  });
});

describe('the island places of growth', () => {
  it('send the measurers, the recovery house and the second ring to the building screen', () => {
    const opens = Object.fromEntries(PLACES.map((p) => [p.id, p.opens]));
    expect([opens.magic, opens.recovery, opens.scaffold, opens.tempering, opens.craft]).toEqual(['building', 'building', 'building', 'tempering', 'locked']);
  });

  it('keep their signs until their floor is cleared, then open for business', async () => {
    // Kill line: placeOpen in src/ui/Buildings.tsx.
    // The buildings are built now: once open, each shows its own screen in place of the coming soon line.
    for (const [label, floor, note, after] of [['Recovery House', 8, 'Opens after floor 8.', 'Mend one hurt hero a day'], ['Second Ring', 10, 'Tier 2. Opens after floor 10, for a price.', 'Buy the Second Ring: 12000 Grit']] as const) {
      let el = await open({ ...settled(), highestFloor: floor - 1 });
      await press(el, 'button.place', label);
      expect(el.textContent, label).toContain(note);
      el = await open({ ...settled(), highestFloor: floor });
      await press(el, 'button.place', label);
      expect(el.textContent, label).toContain(after);
      expect(el.textContent, label).not.toContain(COMING_SOON);
      expect(el.textContent, label).not.toContain(note);
    }
  });
});

describe('the CSS of each pack', () => {
  it('is one file of its own under src/ui/css, imported by the pack screen file', () => {
    // Vitest loads every one of these, since the screens import them. The production build is checked by npm run check.
    const packs: [string, string][] = [
      ['Tempering', 'tempering'], ['StoneRun', 'stoneRun'], ['Hallmarks', 'hallmarks'], ['Gifts', 'gifts'],
      ['Requests', 'requests'], ['Buildings', 'buildings'], ['SkillNotes', 'skillNotes'],
    ];
    for (const [file, css] of packs) {
      expect(existsSync(`src/ui/css/${css}.css`), css).toBe(true);
      expect(readFileSync(`src/ui/${file}.tsx`, 'utf8'), file).toContain(`import './css/${css}.css';`);
    }
  });
});
