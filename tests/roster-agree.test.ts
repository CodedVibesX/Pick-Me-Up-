// The importer and the game must agree on what a roster row may be.
// The importer is plain Node and cannot read the game's TypeScript, so it keeps its own copy of a few lists.
// These tests fail when a copy drifts, and when the importer would take a row that the game's own check refuses.

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import codes from '../src/data/codes.json';
import { HERO_ID, talentLetter, type RosterRow } from '../src/data/roster';
import { SPARE_GIVEN } from '../src/engine/summon';
import { THUMB_SIZE, WARDEN } from '../src/ui/content';
import { CARD, SHEET_TILE, THUMB, webpDimensions, webpHasMetadata, webpProblem } from '../scripts/import-cast/art.mjs';
import { CAST } from '../src/data/cast';
import rosterRows from '../src/data/roster.json';
import {
  ID_PATTERN, NAME_PATTERN, SPARE_GIVEN as IMPORTER_SPARE, WARDEN_GIVEN, checkPending, keptFirstName, planImport, readCastText, talentOf,
} from '../scripts/import-cast/rows.mjs';
import original from './fixtures/original-cast.json';
import { fileProblems } from './fixtures/rosterChecks';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cast = readCastText(readFileSync(path.join(ROOT, 'src/data/cast.ts'), 'utf8'));
const writtenIds = original.map((h) => h.id);
const writtenNames = original.map((h) => h.name);

type Entry = Record<string, unknown>;
interface Failure {
  id: string;
  kind: string;
  line: string;
}

function entry(id: string, extra: Entry = {}): Entry {
  return { id, name: `${id[0].toUpperCase()}${id.slice(1)} Vale`, star: 3, race: 'human', class: 'sword', role: 'front', accent: '#334455', status: 'done', ...extra };
}

function plan(entries: Entry[]) {
  return planImport({
    entries, codes, cast, roster: [], overrides: {}, correct: [], signatures: [],
    pictureFor: (e: Entry) => `pics/${e.id}.jpg`,
    hashOf: (p: string) => Buffer.from(path.basename(p, '.jpg')).toString('hex').padEnd(12, '0').slice(0, 12),
  });
}

describe('the lists the importer keeps a copy of', () => {
  it('has the same spare hand names as the game', () => {
    // Kill line: SPARE_GIVEN in scripts/import-cast/rows.mjs, and SPARE_GIVEN in src/engine/summon.ts.
    expect(IMPORTER_SPARE).toEqual(SPARE_GIVEN);
  });

  it('has the warden under the name the game calls him', () => {
    // Kill line: WARDEN_GIVEN in scripts/import-cast/rows.mjs.
    expect(WARDEN.welcome).toContain(`Warden ${WARDEN_GIVEN}`);
  });

  it('makes the small picture at the size the lists say it has, in the shape of a card', () => {
    // Kill line: THUMB in scripts/import-cast/art.mjs, and THUMB_SIZE in src/ui/content.ts.
    expect({ width: THUMB.width, height: THUMB.height }).toEqual(THUMB_SIZE);
    expect(THUMB.width * CARD.height).toBe(THUMB.height * CARD.width);
    expect(SHEET_TILE.width * CARD.height).toBe(SHEET_TILE.height * CARD.width);
  });

  it('reads an id and a name by the same patterns, and gives the same talent letter', () => {
    // Kill line: ID_PATTERN, NAME_PATTERN and talentOf in rows.mjs; HERO_ID and talentLetter in src/data/roster.ts.
    expect(ID_PATTERN.source).toBe(HERO_ID.source);
    for (const name of ['Cato Vale', 'Sable of the Reeds', 'Ysolde', 'Zoë Marsh', 'Cato-Vale', 'Cato  Vale', ' Cato', 'Cato Vale 2', '']) {
      expect(NAME_PATTERN.test(name), name).toBe(/^[A-Za-z]+( [A-Za-z]+)*$/.test(name));
    }
    for (const id of ['a', 'cato', 'brannoc', 'ysolde', 'zz9', 'teodric', 'sable', 'orrin', 'tamsin']) expect(talentOf(id), id).toBe(talentLetter(id));
  });
});

describe('the pictures the game ships', () => {
  const art = (id: string, name: string) => path.join(ROOT, 'public/art/characters', id, name);

  it('each of the 12 has a card and a small picture at the size the lists expect', () => {
    // Kill line: the thumb.webp files under public/art/characters, and THUMB in scripts/import-cast/art.mjs.
    for (const id of writtenIds) {
      expect(existsSync(art(id, CARD.name)), id + ' has no card').toBe(true);
      expect(webpDimensions(readFileSync(art(id, CARD.name))), id + ' card').toEqual({ width: CARD.width, height: CARD.height });
      expect(existsSync(art(id, THUMB.name)), id + ' has no small picture').toBe(true);
      expect(webpProblem(readFileSync(art(id, THUMB.name)), THUMB), id + ' small picture').toBeNull();
    }
  });

  it('every hero the importer wrote has both pictures, inside the caps and with no metadata', () => {
    // Kill line: the art folders the importer copies in its write, next to the rows of src/data/roster.json.
    for (const row of rosterRows as { id: string }[]) {
      for (const size of [CARD, THUMB]) {
        expect(existsSync(art(row.id, size.name)), `${row.id} has no ${size.name}`).toBe(true);
        expect(webpProblem(readFileSync(art(row.id, size.name)), size), `${row.id} ${size.name}`).toBeNull();
      }
    }
    // No picture of the 12 carries a camera or editor block either.
    for (const id of writtenIds) for (const size of [CARD, THUMB]) expect(webpHasMetadata(readFileSync(art(id, size.name))), `${id} ${size.name}`).toBe(false);
    expect(CAST.length).toBe(writtenIds.length + (rosterRows as unknown[]).length);
  });
});

describe('a row the importer takes passes the game\'s own check', () => {
  const classes = Object.keys(codes.classes);
  const races = Object.keys(codes.races);
  const many: Entry[] = [];
  for (let i = 0; i < 60; i++) {
    const cls = classes[i % classes.length];
    const id = `hero${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}`;
    many.push(entry(id, {
      name: [`${id[0].toUpperCase()}${id.slice(1)} Vale`, `${id} of the reeds`, `${id.toUpperCase()}`][i % 3],
      star: 3 + (i % 3), race: races[i % races.length], class: cls, role: (codes.classes as Record<string, string>)[cls],
      accent: ['#334455', '#ABCDEF', 'abcdef'][i % 3], ...(i % 4 === 0 ? { age: 20 + i } : {}),
    }));
  }

  it('for sixty rows over every class, race and star, written the loose ways Grok may write them', () => {
    // Kill line: readEntry and planImport in scripts/import-cast/rows.mjs against rowProblems in tests/fixtures/rosterChecks.ts.
    const p = plan(many);
    expect((p.failures as Failure[]).map((f) => f.line)).toEqual([]);
    expect(p.items.length).toBe(60);
    const rows = p.items.map((i: { row: unknown }) => i.row as RosterRow);
    expect(fileProblems(rows, [], writtenIds, writtenNames)).toEqual([]);
    // And the write would take the same rows.
    const again = checkPending({ items: p.items.map((i: { row: unknown }) => ({ row: i.row as RosterRow, artChanged: true })), redraws: [], codes, cast, roster: [], correct: [] });
    expect(again.failures).toEqual([]);
    expect(again.items.length).toBe(60);
  });
});

describe('a name the game keeps is refused by both', () => {
  const good: RosterRow = { id: 'cato', name: 'Cato Vale', star: 3, race: 'human', class: 'sword', accent: '#334455', talent: 'a', artStar: 3, src: 'abcdef012345' };

  it.each([
    ['Bryn Vale', 'spare hands'], ['quill', 'spare hands'], ['Tam of the Oak', 'spare hands'], ['Sorrel Vane', 'the warden'], ['sorrel', 'the warden'],
  ])('%s: the dry run sends it back with a fix, the write refuses it, and so does the game\'s check', (name, why) => {
    // Kill line: keptFirstName in rows.mjs, and its two callers, planImport and checkPending.
    const p = plan([entry('cato', { name })]);
    expect(p.items).toEqual([]);
    const f = (p.failures as Failure[]).find((x) => x.id === 'cato');
    expect(f?.kind).toBe('duplicate_name');
    expect(f?.line).toContain(why);
    expect(f?.line).toMatch(/Fix: give this character another first name\.$/);
    const shown = name.split(' ').map((w, i) => (i > 0 && ['of', 'the'].includes(w) ? w : w[0].toUpperCase() + w.slice(1))).join(' ');
    const stored = checkPending({ items: [{ row: { ...good, name: shown }, artChanged: true }], redraws: [], codes, cast, roster: [], correct: [] });
    expect(stored.items).toEqual([]);
    expect((stored.failures as Failure[])[0].line).toContain(why);
    expect(fileProblems([{ ...good, name: shown }], [], writtenIds, writtenNames)).not.toEqual([]);
  });

  it.each([['Kit Stone'], ['Hesper'], ['wenna vale']])('%s: a first name of the twelve is refused by both', (name) => {
    // Kill line: castFirstNames in planImport in rows.mjs, and writtenFirst in fileProblems in tests/fixtures/rosterChecks.ts.
    expect(plan([entry('cato', { name })]).items).toEqual([]);
    const shown = name.split(' ').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
    expect(fileProblems([{ ...good, name: shown }], [], writtenIds, writtenNames).join(' ')).toContain('first name of one of the 12');
  });

  it.each([['Zoë Marsh'], ['Cato-Vale'], ['Cato Vale 2'], ['Céline']])('%s: a name with a mark that is not A to Z is refused by both', (name) => {
    // Kill line: NAME_PATTERN in rows.mjs, used by readEntry and isNameOk.
    const p = plan([entry('cato', { name })]);
    expect(p.items).toEqual([]);
    expect((p.failures as Failure[])[0].kind).toBe('bad_name');
    expect((p.failures as Failure[])[0].line).toContain('the letters A to Z');
    expect(fileProblems([{ ...good, name }], [], writtenIds, writtenNames)).not.toEqual([]);
  });

  it('a name that only starts like a kept one is fine for both', () => {
    // Kill line: keptFirstName compares the whole first word, not its start.
    for (const name of ['Tamsin Vale', 'Brynna Vale', 'Sorrelle Vale', 'Unara']) {
      expect(keptFirstName(name), name).toBeNull();
      expect(plan([entry('cato', { name })]).items.length, name).toBe(1);
      expect(fileProblems([{ ...good, name }], [], writtenIds, writtenNames), name).toEqual([]);
    }
  });
});

describe('an age', () => {
  it.each([[19, false], [20, true], [70, true], [12.5, false], ['19', false], ['20', true], [2, false]])('of %j is taken: %s', (age, ok) => {
    // Kill line: the age check in readEntry in scripts/import-cast/rows.mjs. Every hero in the game is 20 or older.
    const p = plan([entry('cato', { age })]);
    expect(p.items.length).toBe(ok ? 1 : 0);
    if (ok) expect((p.items[0].row as RosterRow).age).toBe(Number(age));
    else expect((p.failures as Failure[])[0].kind).toBe('bad_age');
  });
});
