import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { dashLines } from '../scripts/guard.mjs';
import { CLASS_ALIASES, CSS_COLORS, RACE_ALIASES, readAccent } from '../scripts/import-cast/aliases.mjs';
import {
  CARD, FONT_PLACES, LABEL_HEIGHT, QUALITIES, SHEET_COLUMNS, SHEET_MAX, THUMB, findFont, hashFile, labelLines, makeSheet, parseSourceSize,
  planSheets, shapeProblem, stepQuality, webpDimensions, webpHasMetadata, webpProblem,
} from '../scripts/import-cast/art.mjs';
import { clearHeroDir, isInside, parseArgs, pendingClash, pictureFinder } from '../scripts/import-cast.mjs';
import { plural, renderFixFile, renderReport } from '../scripts/import-cast/report.mjs';
import {
  ID_MAX, applyToRoster, capitalWords, checkPending, groupFailures, isNameOk, manifestEntries, missingStars, overridesById, planImport, readCastText,
  rowProblems, splitByStatus, talentOf, waveFailure, warningsFor,
} from '../scripts/import-cast/rows.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const codes = JSON.parse(readFileSync(path.join(ROOT, 'src/data/codes.json'), 'utf8'));
const cast = readCastText(readFileSync(path.join(ROOT, 'src/data/cast.ts'), 'utf8'));
const fixture = (name: string) => JSON.parse(readFileSync(path.join(ROOT, 'tests/fixtures/import', name), 'utf8'));

type Row = Record<string, unknown>;

/** A good manifest entry; extra keys override it. */
function entry(id: string, extra: Row = {}): Row {
  return {
    id, name: `${id[0].toUpperCase()}${id.slice(1)} Test`, star: 3, race: 'human', class: 'sword', role: 'front',
    accent: '#334455', status: 'done', look: 'secret look', prompt: 'secret prompt', ...extra,
  };
}

/** One import plan with a fake picture finder: every id has a picture except those listed. */
function plan(entries: Row[], opts: { roster?: Row[]; overrides?: Record<string, Row>; correct?: string[]; noPicture?: string[]; hash?: (id: string) => string } = {}) {
  const hash = opts.hash ?? ((id: string) => `h${id}`.padEnd(12, '0').slice(0, 12));
  return planImport({
    entries,
    codes,
    cast,
    roster: opts.roster ?? [],
    overrides: opts.overrides ?? {},
    correct: opts.correct ?? [],
    signatures: [],
    pictureFor: (e: Row) => ((opts.noPicture ?? []).includes(e.id as string) ? null : `pics/${e.id}.jpg`),
    hashOf: (p: string) => hash(path.basename(p, '.jpg')),
  });
}

const kindsOf = (p: ReturnType<typeof plan>, id: string) => p.failures.filter((f: { id: string }) => f.id === id).map((f: { kind: string }) => f.kind);
const lineOf = (p: ReturnType<typeof plan>, id: string) => p.failures.find((f: { id: string }) => f.id === id)?.line ?? '';

describe('reading the first heroes from cast.ts', () => {
  it('finds the twelve ids and names, and no skill ids', () => {
    // Kill line: rows.mjs readCastText, the ID_PATTERN filter that drops skill ids.
    expect(cast.map((h: { id: string }) => h.id)).toEqual(
      ['hesper', 'tobin', 'mave', 'vida', 'ambrose', 'joss', 'kit', 'noemi', 'pella', 'everard', 'fergus', 'wenna']);
    expect(cast.find((h: { id: string }) => h.id === 'kit')?.name).toBe('Kit Crane');
  });
});

describe('each kind of bad row is refused with its fix line', () => {
  const p = planImport({
    entries: manifestEntries(fixture('manifest.json')),
    codes, cast, roster: [], signatures: [],
    overrides: overridesById(fixture('overrides.json')),
    pictureFor: (e: Row) => (e.id === 'tam' ? null : `pics/${e.id}.jpg`),
    hashOf: (f: string) => `h${path.basename(f)}`.slice(0, 12),
  });

  it.each([
    ['Bad_Id', 'bad_id'], ['cls', 'bad_id'], ['kit', 'taken_id'], ['mave', 'redraw_name'], ['nora', 'redraw_unknown'],
    ['lina', 'duplicate_name'], ['oto', 'bad_star'], ['pim', 'unknown_race'], ['quin', 'unknown_class'], ['rua', 'role_mismatch'],
    ['sol', 'bad_accent'], ['tam', 'missing_picture'], ['uma', 'duplicate_name'], ['vex', 'bad_name'],
  ])('%s fails as %s, with the id, the key and a fix', (id, kind) => {
    // Kill line: rows.mjs planImport and readEntry, the check that pushes each kind.
    expect(kindsOf(p, id)).toContain(kind);
    const l = p.failures.find((f: { id: string; kind: string }) => f.id === id && f.kind === kind)!.line;
    expect(l.startsWith(`${id}, `)).toBe(true);
    expect(l).toContain('Fix: ');
  });

  it('says whose id a taken id is', () => {
    // Kill line: rows.mjs taken_id failure, "id ... is taken by ...".
    expect(lineOf(p, 'kit')).toBe('kit, id: id kit is taken by Kit Crane. Fix: give this character another first name.');
  });

  it('refuses every copy of an id used twice in the list, with one line for the id', () => {
    // Kill line: rows.mjs planImport, "if (idCount.get(id) > 1)", which takes no copy, and "if (firstCopy)", which names the id once.
    expect(p.failures.filter((f: { id: string; kind: string }) => f.id === 'gus' && f.kind === 'duplicate_id')).toHaveLength(1);
    expect(lineOf(p, 'gus')).toContain('this id is in the list 2 times, so no copy is taken');
    expect(p.items.filter((i: { row: Row }) => i.row.id === 'gus')).toHaveLength(0);
  });

  it('passes the good rows and a redraw that keeps the name', () => {
    // Kill line: rows.mjs planImport, "items.push({ action: 'new', ... })" and "redraws.push(...)".
    expect(p.items.map((i: { row: Row }) => i.row.id)).toEqual(['ana', 'ben', 'cal', 'dov', 'eli', 'fey']);
    expect(p.redraws.map((r: { id: string }) => r.id)).toEqual(['hesper']);
  });

  it('counts and names planned and failed rows without importing them', () => {
    // Kill line: rows.mjs splitByStatus, only status done is imported.
    expect(p.notDone.planned).toEqual(['wil']);
    expect(p.notDone.failed).toEqual(['xan']);
    expect(p.items.some((i: { row: Row }) => i.row.id === 'wil' || i.row.id === 'xan')).toBe(false);
  });

  it('groups failures by kind with a count and the ids', () => {
    // Kill line: rows.mjs groupFailures.
    const g = groupFailures(p.failures).find((x: { kind: string }) => x.kind === 'duplicate_name')!;
    expect(g.count).toBe(2);
    expect(g.ids).toEqual(['lina', 'uma']);
  });

  it('a name is checked against a roster hero too', () => {
    // Kill line: rows.mjs takenNames filled from the roster.
    const q = plan([entry('zia', { name: 'Old Name' })], { roster: [{ id: 'old', name: 'Old Name', star: 3 }] });
    expect(kindsOf(q, 'zia')).toEqual(['duplicate_name']);
  });

  it('a star of 0, 1, 2, 6 or a word is out of range, with a fix line, and 3, 4 and 5 pass', () => {
    // Kill line: rows.mjs readEntry, "!isStar(star)", and STARS.
    for (const star of [0, 1, 2, '2', 6, 'three', 2.5]) expect(kindsOf(plan([entry('ann', { star })]), 'ann')).toEqual(['bad_star']);
    expect(lineOf(plan([entry('ann', { star: 1 })]), 'ann')).toBe('ann, star: 1 is not a star of 3, 4 or 5. Fix: set star to 3, 4 or 5.');
    for (const star of [3, 4, 5, '4']) expect(kindsOf(plan([entry('ann', { star })]), 'ann')).toEqual([]);
  });

  it('a card drawn at one or two stars is taken, and listed to redraw', () => {
    // Kill line: rows.mjs readEntry, "isArtStar(drawn)", and warningsFor, the redraw line.
    const p = plan([entry('ann', { star: 1 })], { overrides: { ann: { star: 3 } } });
    expect(p.failures).toEqual([]);
    expect(p.items[0].row).toMatchObject({ star: 3, artStar: 1 });
    expect(warningsFor([p.items[0].row], [])).toContain('1 drawn at another star, to redraw: ann.');
  });

  it('a redraw of one of the twelve with a different name is refused', () => {
    // Kill line: rows.mjs "entry.name !== first.name".
    const q = plan([{ id: 'kit', name: 'Kit Stone', redraw: true, status: 'done' }]);
    expect(kindsOf(q, 'kit')).toEqual(['redraw_name']);
    expect(lineOf(q, 'kit')).toContain('set name to Kit Crane');
  });
});

describe('aliases', () => {
  it.each(Object.entries(CLASS_ALIASES))('class word %s is read as %s and listed as fixed', (word, code) => {
    // Kill line: aliases.mjs CLASS_ALIASES and readCode.
    const p = plan([entry('ann', { class: word, role: codes.classes[code] })]);
    expect(p.failures).toEqual([]);
    expect(p.items[0].row.class).toBe(code);
    expect(p.fixes.some((f: string) => f.startsWith('ann, class: ') && f.endsWith(`read as ${code}`))).toBe(true);
  });

  it.each(Object.entries(RACE_ALIASES))('race word %s is read as %s and listed as fixed', (word, code) => {
    // Kill line: aliases.mjs RACE_ALIASES and readCode.
    const p = plan([entry('ann', { race: word })]);
    expect(p.failures).toEqual([]);
    expect(p.items[0].row.race).toBe(code);
    expect(p.fixes).toContain(`ann, race: ${JSON.stringify(word)} read as ${code}`);
  });

  it.each([
    ['class', 'priest', 'healer'], ['class', 'Healer or Priest', 'healer'], ['class', 'knight with shield', 'knight'],
    ['class', 'crossbow or thrower', 'crossbow'], ['class', 'Ranger or tracker', 'ranger'],
    ['race', 'foxfolk', 'beast'], ['race', 'wolf folk', 'beast'], ['race', 'beast people', 'beast'],
    ['race', 'half giant', 'half_giant'], ['race', 'half-giant', 'half_giant'], ['race', 'dragonkin', 'dragon_kin'],
  ])('the plan names %s word %s, read as %s', (key, word, code) => {
    // Kill line: aliases.mjs, the entry for this word in CLASS_ALIASES or RACE_ALIASES. The plan's list is pinned here, apart from the table.
    const role = key === 'class' ? { role: codes.classes[code] } : {};
    const p = plan([entry('ann', { [key]: word, ...role })]);
    expect(p.failures).toEqual([]);
    expect(p.items[0].row[key]).toBe(code);
    expect(p.fixes).toContain(`ann, ${key}: ${JSON.stringify(word)} read as ${code}`);
  });

  it('half giant with a dash and display words are read too', () => {
    // Kill line: aliases.mjs readCode, the fold to a code and the loop over display words.
    for (const [word, code] of [['Half-Giant', 'half_giant'], ['Dark elf', 'dark_elf'], ['Rune smith', 'rune_smith']]) {
      const key = code === 'rune_smith' ? 'class' : 'race';
      const p = plan([entry('ann', { [key]: word, ...(key === 'class' ? { role: 'caster' } : {}) })]);
      expect(p.items[0].row[key]).toBe(code);
    }
  });

  it('a code written right is not listed as fixed', () => {
    // Kill line: aliases.mjs readCode, "return { code: value, fixed: false }".
    expect(plan([entry('ann')]).fixes).toEqual([]);
  });

  it.each(Object.entries(CSS_COLORS))('color name %s is read as %s', (name, hex) => {
    // Kill line: aliases.mjs CSS_COLORS and readAccent.
    expect(readAccent(name)).toEqual({ hex, fixed: true });
  });

  it('accents in other hex forms are read and listed', () => {
    // Kill line: aliases.mjs readAccent, the six and three digit hex branches.
    expect(readAccent('#AABBCC')).toEqual({ hex: '#aabbcc', fixed: true });
    expect(readAccent('abc')).toEqual({ hex: '#aabbcc', fixed: true });
    expect(readAccent('Dark Red')).toEqual({ hex: '#8b0000', fixed: true });
    expect(readAccent('#b5651d')).toEqual({ hex: '#b5651d', fixed: false });
    expect(readAccent('shiny')).toBeNull();
    const p = plan([entry('ann', { accent: 'teal' })]);
    expect(p.items[0].row.accent).toBe('#008080');
    expect(p.fixes).toContain('ann, accent: "teal" read as #008080');
  });
});

describe('the lock on rows already in the roster', () => {
  const locked = { id: 'ann', name: 'Ann Test', star: 3, race: 'human', class: 'sword', accent: '#334455', talent: 'b', artStar: 3, src: 'hann00000000' };

  it.each([
    ['name', { name: 'Ann Other' }],
    ['star', { star: 4 }],
    ['class', { class: 'knight' }],
  ])('refuses a change of %s with the fix line', (key, change) => {
    // Kill line: rows.mjs LOCKED_KEYS loop in planImport.
    const p = plan([entry('ann', { star: 3, ...change })], { roster: [locked] });
    expect(kindsOf(p, 'ann')).toEqual(['locked']);
    expect(lineOf(p, 'ann')).toContain(`ann, ${key}: this hero is already in the game`);
    expect(lineOf(p, 'ann')).toContain('Fix: make a new character instead, or ask the builder for a correction.');
    expect(p.items).toEqual([]);
  });

  it('refuses a change of talent', () => {
    // Kill line: rows.mjs LOCKED_KEYS, the entry 'talent'.
    const p = plan([entry('ann', { star: 3 })], { roster: [locked], overrides: { ann: { talent: 'a' } } });
    expect(kindsOf(p, 'ann')).toEqual(['locked']);
    expect(lineOf(p, 'ann')).toContain('ann, talent: ');
  });

  it('lets race, accent, artStar and src change', () => {
    // Kill line: rows.mjs the merge "{ ...before, race, accent }" with src and artStar when the art changed.
    const p = plan([entry('ann', { star: 3, race: 'elf', accent: '#ffffff' })],
      { roster: [{ ...locked, star: 3, artStar: 1 }], hash: () => 'newsrc000000' });
    expect(p.failures).toEqual([]);
    expect(p.items).toHaveLength(1);
    expect(p.items[0].action).toBe('changed');
    expect(p.items[0].row).toEqual({ ...locked, race: 'elf', accent: '#ffffff', src: 'newsrc000000', artStar: 3 });
    expect(p.items[0].artChanged).toBe(true);
  });

  it('keeps the old artStar when the picture did not change', () => {
    // Kill line: rows.mjs planImport, "next.artStar = before.artStar" when the art did not change.
    const p = plan([entry('ann', { star: 3, race: 'elf' })], { roster: [{ ...locked, artStar: 1 }] });
    expect(p.items[0].row.artStar).toBe(1);
    expect(p.items[0].artChanged).toBe(false);
  });

  it('skips a row that did not change', () => {
    // Kill line: rows.mjs planImport, "unchanged.push(id)" when the merged row equals the roster row.
    const p = plan([entry('ann', { star: 3 })], { roster: [locked] });
    expect(p.items).toEqual([]);
    expect(p.unchanged).toEqual(['ann']);
  });

  it('keeps a retired flag the builder set', () => {
    // Kill line: rows.mjs planImport, the merge "{ ...before, ... }" that carries retired.
    const p = plan([entry('ann', { star: 3, race: 'elf' })], { roster: [{ ...locked, retired: true }] });
    expect(p.items[0].row.retired).toBe(true);
  });

  it('lets one named id through with correct', () => {
    // Kill line: rows.mjs "lockFailures.length > 0 && !isCorrected".
    const p = plan([entry('ann', { star: 4 })], { roster: [locked], correct: ['ann'] });
    expect(p.failures).toEqual([]);
    expect(p.items[0].row.star).toBe(4);
    expect(p.corrected).toEqual(['ann']);
    expect(warningsFor([p.items[0].row], [], p.corrected).join(' ')).toContain('A correction needs a load repair');
  });
});

describe('owner overrides', () => {
  it('apply to a row not yet in the roster, and artStar stays the star it was drawn at', () => {
    // Kill line: rows.mjs readEntry, the loop over OVERRIDE_KEYS, and artStar from entry.star.
    const p = plan([entry('ann', { star: 3 })], { overrides: { ann: { star: 4, race: 'elf' } } });
    expect(p.failures).toEqual([]);
    expect(p.items[0].row).toMatchObject({ star: 4, race: 'elf', artStar: 3 });
  });

  it('a class change makes the role follow', () => {
    // Kill line: rows.mjs readEntry, "if (Object.hasOwn(override, 'class')) delete merged.role".
    const p = plan([entry('ann', { class: 'sword', role: 'front' })], { overrides: { ann: { class: 'healer' } } });
    expect(p.failures).toEqual([]);
    expect(p.items[0].row.class).toBe('healer');
  });

  it('may set the talent before entry', () => {
    // Kill line: rows.mjs readEntry, "out.talent = override.talent".
    const p = plan([entry('ann')], { overrides: { ann: { talent: 'a' } } });
    expect(p.items[0].row.talent).toBe('a');
  });

  it('are refused by the lock once the row is in the roster', () => {
    // Kill line: rows.mjs LOCKED_KEYS loop, which runs after the override is laid over.
    const roster = [{ id: 'ann', name: 'Ann Test', star: 3, race: 'human', class: 'sword', accent: '#334455', talent: 'b', artStar: 3, src: 'hann00000000' }];
    const p = plan([entry('ann')], { roster, overrides: { ann: { star: 4 } } });
    expect(kindsOf(p, 'ann')).toEqual(['locked']);
  });

  it('the fixture overrides apply', () => {
    // Kill line: rows.mjs overridesById, reading an object keyed by id.
    const p = planImport({
      entries: manifestEntries(fixture('manifest.json')), codes, cast, roster: [], signatures: [],
      overrides: overridesById(fixture('overrides.json')),
      pictureFor: (e: Row) => `pics/${e.id}.jpg`, hashOf: (f: string) => `h${path.basename(f)}`.padEnd(12, '0').slice(0, 12),
    });
    const byId = new Map(p.items.map((i: { row: Row }) => [i.row.id, i.row]));
    expect(byId.get('fey')).toMatchObject({ star: 4, artStar: 3 });
    expect(byId.get('ben')).toMatchObject({ race: 'half_giant' });
  });
});

describe('order and retirement', () => {
  const roster = [
    { id: 'zed', name: 'Zed Test', star: 3, race: 'human', class: 'sword', accent: '#000000', talent: 'a', artStar: 3, src: 'hzed00000000' },
    { id: 'abe', name: 'Abe Test', star: 3, race: 'human', class: 'sword', accent: '#000000', talent: 'a', artStar: 3, src: 'habe00000000' },
  ];

  it('appends new rows in list order and never sorts', () => {
    // Kill line: rows.mjs applyToRoster, "out.push(row)" for a new id.
    const p = plan([entry('cal'), entry('bob'), entry('abe', { name: 'Abe Test', accent: '#ffffff' })], { roster });
    const after = applyToRoster(roster, p.items);
    expect(after.map((r: Row) => r.id)).toEqual(['zed', 'abe', 'cal', 'bob']);
    expect(after[1].accent).toBe('#ffffff');
  });

  it('keeps and reports a row gone from the list', () => {
    // Kill line: rows.mjs "kept = roster.filter(...)" and applyToRoster keeping every row.
    const p = plan([entry('cal')], { roster });
    expect(p.kept).toEqual(['zed', 'abe']);
    expect(applyToRoster(roster, p.items).map((r: Row) => r.id)).toEqual(['zed', 'abe', 'cal']);
    const text = renderReport({
      mode: 'dry', plan: p, roster: applyToRoster(roster, p.items), failures: [], warnings: [], art: [], weight: 0, weightCap: 1, codes,
    });
    expect(text).toContain('Kept though not in the list: 2 (zed, abe)');
  });

  it('keeps a row whose entry is now marked failed', () => {
    // Kill line: rows.mjs splitByStatus, "failed.push(label)", and kept from the roster.
    const p = plan([{ ...entry('zed'), status: 'failed' }], { roster });
    expect(p.kept).toContain('zed');
    expect(p.notDone.failed).toEqual(['zed']);
  });
});

describe('the talent letter', () => {
  it('is the parity of the sum of the character codes', () => {
    // Kill line: rows.mjs talentOf, "sum % 2 === 1 ? 'b' : 'a'".
    expect(talentOf('ana')).toBe('a'); // 97 + 110 + 97 = 304
    expect(talentOf('bo')).toBe('b'); // 98 + 111 = 209
  });

  it('is written into a new row', () => {
    // Kill line: rows.mjs planImport, "talent: c.talent ?? talentOf(id)".
    const p = plan([entry('ana'), entry('bo')]);
    expect(p.items.map((i: { row: Row }) => i.row.talent)).toEqual(['a', 'b']);
  });
});

describe('waves', () => {
  const wave = (stars: number[]) => plan(stars.map((star, i) => entry(`h${'abcdefghij'[i]}`, { star }))).items;

  it('a wave missing a star is refused without allow partial', () => {
    // Kill line: rows.mjs waveFailure and missingStars.
    expect(missingStars(wave([3, 4]))).toEqual([5]);
    expect(missingStars(wave([4, 5]))).toEqual([3]);
    expect(waveFailure(wave([3, 4]), false)?.line).toContain('no new hero at 5 star');
    expect(waveFailure(wave([3, 4]), true)).toBeNull();
    // A wave of 3, 4 and 5 asks for no one and two stars.
    expect(waveFailure(wave([3, 4, 5]), false)).toBeNull();
  });

  it('a wave of only redraws or changes misses nothing', () => {
    // Kill line: rows.mjs missingStars, "if (fresh.length === 0) return []".
    expect(waveFailure([], false)).toBeNull();
  });
});

describe('look and prompt', () => {
  it('never reach a roster row', () => {
    // Kill line: rows.mjs readEntry builds the row from known keys only, and orderRow drops the rest.
    const p = plan([entry('ann', { secretKey: 1, file: 'cards/ann.jpg' })]);
    const text = JSON.stringify(applyToRoster([], p.items));
    expect(text).not.toContain('look');
    expect(text).not.toContain('prompt');
    expect(text).not.toContain('secret');
    expect(Object.keys(p.items[0].row)).toEqual(['id', 'name', 'star', 'race', 'class', 'accent', 'talent', 'artStar', 'src']);
  });
});

describe('warnings', () => {
  it('names star counts, unsigned high stars and a star that differs from artStar', () => {
    // Kill line: rows.mjs warningsFor.
    const rows = [
      { id: 'a', star: 4, artStar: 4 }, { id: 'b', star: 5, artStar: 4 }, { id: 'c', star: 3, artStar: 3 },
    ];
    const w = warningsFor(rows, [{ id: 'a' }]).join('\n');
    // Kill line: STAR_PLAN in rows.mjs.
    expect(w).toContain('Star counts against the plan: 1 of 165 at 3 star, 1 of 25 at 4 star, 1 of 10 at 5 star.');
    expect(w).toContain('1 four or five star with no signature: b.');
    expect(w).toContain('1 drawn at another star, to redraw: b.');
  });
});

describe('quality steps', () => {
  it('steps down from 84 until the file is under the cap', () => {
    // Kill line: art.mjs stepQuality, "if (size < cap) return".
    const tried: number[] = [];
    const got = stepQuality((q: number) => { tried.push(q); return q > 72 ? 200 : 100; }, 150);
    expect(tried).toEqual([84, 80, 76, 72]);
    expect(got).toEqual({ quality: 72, size: 100, ok: true });
  });

  it('fails only when quality 60 still misses', () => {
    // Kill line: art.mjs stepQuality, "return { quality, size, ok: false }" after the last quality.
    const got = stepQuality(() => 999, 150);
    expect(got.ok).toBe(false);
    expect(got.quality).toBe(60);
    expect(QUALITIES[0]).toBe(84);
    expect(QUALITIES.at(-1)).toBe(60);
    expect(CARD.cap).toBe(180 * 1024);
    expect(THUMB.cap).toBe(45 * 1024);
  });
});

describe('report and fix file', () => {
  const p = planImport({
    entries: manifestEntries(fixture('manifest.json')), codes, cast, roster: [], signatures: [],
    overrides: overridesById(fixture('overrides.json')),
    pictureFor: (e: Row) => (e.id === 'tam' ? null : `pics/${e.id}.jpg`), hashOf: (f: string) => `h${path.basename(f)}`.padEnd(12, '0').slice(0, 12),
  });
  const roster = applyToRoster([], p.items);
  const report = renderReport({
    mode: 'dry', plan: p, roster, failures: p.failures, warnings: warningsFor(roster, []), art: [], weight: 1048576, weightCap: 56 * 1048576, codes,
  });
  const fix = renderFixFile(p.failures);

  it('have no dash between words', () => {
    // Kill line: the plain words in report.mjs and the fix lines in rows.mjs. The guard's own dash rule is the judge.
    // The bad name in the fixture is quoted back as written, so that one line is left out here.
    const clean = (t: string) => t.split('\n').filter((l) => !l.includes('Vex-Ra')).join('\n');
    expect(dashLines(clean(report), 'markdown')).toEqual([]);
    expect(dashLines(clean(fix), 'markdown')).toEqual([]);
  });

  it('the fix file groups every row failure with a count', () => {
    // Kill line: report.mjs renderFixFile.
    expect(fix).toContain('## Unknown race: 1');
    expect(fix).toContain('## Name already used: 2');
    expect(fix).toContain('- kit, id: id kit is taken by Kit Crane. Fix: give this character another first name.');
  });

  it('the report counts by star, race and class and lists what it fixed', () => {
    // Kill line: report.mjs renderReport, the By star, By race and Fixed by itself lines.
    expect(report).toContain('By star: 3 star 3, 4 star 2, 5 star 1.');
    expect(report).toContain('By race: Human 1, Half giant 1');
    expect(report).toContain('## Fixed by itself: 1');
    expect(report).toContain('Page weight of all hero art: 1.0 MB');
  });
});

describe('names, statuses and redraw flags', () => {
  it.each([['Kit'], ['Hesper'], ['Kit Stone'], ['kit marlow']])('a new hero may not take the first name of one of the twelve: %s', (name) => {
    // Kill line: rows.mjs planImport, "castFirstNames.get(lower(c.name.split(' ')[0]))".
    const q = plan([entry('kitt', { name })]);
    expect(kindsOf(q, 'kitt')).toEqual(['duplicate_name']);
    expect(lineOf(q, 'kitt')).toContain('uses the first name of');
    expect(q.items).toEqual([]);
  });

  it('a name like Kitty that only starts with a first hero name is fine', () => {
    // Kill line: rows.mjs planImport, the first name is compared whole, not as a prefix.
    expect(plan([entry('kitty', { name: 'Kitty Vale' })]).failures).toEqual([]);
  });

  it('a lowercase name is given capitals and listed as fixed', () => {
    // Kill line: rows.mjs readEntry, "const name = capitalWords(spaced)" and its fix line.
    const q = plan([entry('tamsin', { name: 'tamsin de vere' })]);
    expect(q.failures).toEqual([]);
    expect(q.items[0].row.name).toBe('Tamsin De Vere');
    expect(q.fixes).toContain('tamsin, name: "tamsin de vere" read as Tamsin De Vere');
  });

  it('status Done in another case is read as done and listed as fixed', () => {
    // Kill line: rows.mjs splitByStatus, "e.status.trim().toLowerCase()".
    const q = plan([entry('yara', { status: ' Done ' })]);
    expect(q.items.map((i: { row: Row }) => i.row.id)).toEqual(['yara']);
    expect(q.fixes).toContain('yara, status: " Done " read as done');
  });

  it('a status that is none of the three fails, so it reaches the fix file', () => {
    // Kill line: rows.mjs planImport, the bad_status failure for each unknown status.
    const q = plan([entry('yara', { status: 'finished' }), entry('zane', { status: undefined })]);
    expect(kindsOf(q, 'yara')).toEqual(['bad_status']);
    expect(kindsOf(q, 'zane')).toEqual(['bad_status']);
    expect(lineOf(q, 'yara')).toBe('yara, status: "finished" is not done, planned or failed. Fix: set status to done, planned or failed.');
    expect(renderFixFile(q.failures)).toContain('- yara, status: ');
    expect(splitByStatus([{ id: 'a', status: 'wip' }]).other).toEqual(['a']);
  });

  it.each([['true'], [1], ['yes'], ['false']])('redraw written as %j gets the fix to write true with no quotes', (redraw) => {
    // Kill line: rows.mjs planImport, "typeof entry.redraw !== 'boolean'".
    const q = plan([{ id: 'noemi', name: 'Noemi Fallow', redraw, status: 'done' }]);
    expect(kindsOf(q, 'noemi')).toEqual(['bad_redraw']);
    expect(lineOf(q, 'noemi')).toContain('Fix: write redraw as true, with no quotes, or leave it out.');
    expect(q.redraws).toEqual([]);
  });

  it('a redraw written as true still passes', () => {
    // Kill line: rows.mjs planImport, "redraws.push({ id, name: first.name, source, src })".
    expect(plan([{ id: 'hesper', name: 'Hesper Callow', redraw: true, status: 'done' }]).redraws).toHaveLength(1);
  });
});

describe('failures the owner caused stay out of the fix file', () => {
  const locked = { id: 'kitt', name: 'Kitt Vale', star: 3, race: 'human', class: 'sword', accent: '#334455', talent: 'b', artStar: 3, src: 'hkitt0000000' };

  it('a talent override on a locked hero is in the report and not in the fix file', () => {
    // Kill line: rows.mjs planImport, "if (Object.hasOwn(override, key)) f.fromOverride = true", and report.mjs forGrok.
    const q = plan([entry('kitt', { name: 'Kitt Vale', star: 3 })], { roster: [locked], overrides: { kitt: { talent: 'a' } } });
    expect(q.failures).toHaveLength(1);
    expect(q.failures[0]).toMatchObject({ kind: 'locked', fromOverride: true });
    expect(renderFixFile(q.failures)).toContain('Nothing to fix');
    const text = renderReport({ mode: 'dry', plan: q, roster: [locked], failures: q.failures, warnings: [], art: [], weight: 0, weightCap: 1, codes });
    expect(text).toContain('kitt, talent: this hero is already in the game');
  });

  it('a bad star from an override is the owner\'s, a bad star from Grok is Grok\'s', () => {
    // Kill line: rows.mjs readEntry, the loop that marks failures on keys the override set.
    const owner = plan([entry('ann')], { overrides: { ann: { star: 9 } } });
    expect(owner.failures[0]).toMatchObject({ kind: 'bad_star', fromOverride: true });
    expect(renderFixFile(owner.failures)).toContain('Nothing to fix');
    const grok = plan([entry('ann', { star: 9 })]);
    expect((grok.failures[0] as { fromOverride?: boolean }).fromOverride).toBeUndefined();
    expect(renderFixFile(grok.failures)).toContain('ann, star: 9 is not a star');
  });

  it('a name from an override that clashes is the owner\'s', () => {
    // Kill line: rows.mjs planImport, "if (Object.hasOwn(override, 'name')) clash.fromOverride = true".
    const q = plan([entry('ann')], { overrides: { ann: { name: 'Kit' } } });
    expect(q.failures[0]).toMatchObject({ kind: 'duplicate_name', fromOverride: true });
  });
});

describe('the fix file names pictures', () => {
  const art = { kind: 'art', id: 'lunet', key: 'file', line: 'lunet, file: card.webp is 230 KB at quality 60, over the cap of 180 KB. Fix: send a simpler picture, with less fine detail or noise.' };
  const tool = { kind: 'art', id: 'ffmpeg', key: 'tool', line: 'ffmpeg, tool: ffmpeg could not be run. Fix: install ffmpeg.' };

  it('a list where only a picture fails does not say nothing to fix', () => {
    // Kill line: report.mjs forGrok, "f.kind === 'art' && f.id !== 'ffmpeg'".
    const text = renderFixFile([art]);
    expect(text).not.toContain('Nothing to fix');
    expect(text).toContain('## Art could not be made: 1');
    expect(text).toContain(`- ${art.line}`);
  });

  it('a missing ffmpeg is the builder\'s, not Grok\'s', () => {
    // Kill line: report.mjs forGrok, the id ffmpeg left out.
    expect(renderFixFile([tool])).toContain('Nothing to fix');
  });

  it('pictures to draw again are listed, and alone they still make a fix', () => {
    // Kill line: report.mjs renderFixFile, "mine.length === 0 && redo.length === 0" and the redo section.
    const text = renderFixFile([], [{ id: 'kessan', line: 'kessan, picture: 1600 by 400 is not in the shape 2 to 3. Fix: send it again.' }]);
    expect(text).not.toContain('Nothing to fix');
    expect(text).toContain('## Pictures to draw again: 1');
    expect(text).toContain('- kessan, picture: 1600 by 400');
  });
});

describe('the shape of a source picture', () => {
  it.each([
    [{ width: 832, height: 1248 }, null],
    [{ width: 1664, height: 2496 }, null],
    [{ width: 1000, height: 1400 }, 'not in the shape 2 to 3'],
    [{ width: 1600, height: 400 }, 'not in the shape 2 to 3'],
    [{ width: 52, height: 78 }, 'narrower than 832'],
    [{ width: 800, height: 1200 }, 'narrower than 832'],
  ])('%j gives %s', (dims, want) => {
    // Kill line: art.mjs shapeProblem, "Math.abs(off) > SHAPE_SLACK" and "width < CARD.width".
    const got = shapeProblem(dims);
    if (want === null) expect(got).toBeNull();
    else expect(got).toContain(want);
  });

  it('a shape within 5 percent of 2 to 3 passes', () => {
    // Kill line: art.mjs SHAPE_SLACK.
    expect(shapeProblem({ width: 870, height: 1248 })).toBeNull();
    expect(shapeProblem({ width: 880, height: 1248 })).toContain('shape');
  });

  it('reads the size from the stream line of ffmpeg', () => {
    // Kill line: art.mjs parseSourceSize.
    const stderr = "Input #0, image2, from 'a.jpg':\n  Duration: 00:00:00.04\n  Stream #0:0: Video: mjpeg (Baseline), yuvj444p(pc, bt470bg/unknown/unknown), 1600x400 [SAR 1:1 DAR 4:1], 25 fps\n";
    expect(parseSourceSize(stderr)).toEqual({ width: 1600, height: 400 });
    expect(parseSourceSize('a.jpg: Invalid data found when processing input')).toBeNull();
  });
});

describe('overrides and pictures named in the warnings', () => {
  it('an override for an id not in the list is named', () => {
    // Kill line: rows.mjs warningsFor, the unusedOverrides line, fed from planImport's unusedOverrides.
    const q = plan([entry('ann')], { overrides: { ghost: { star: 4 }, ann: { star: 4 } } });
    expect(q.unusedOverrides).toEqual(['ghost']);
    expect(warningsFor([], [], [], { unusedOverrides: q.unusedOverrides })).toContain('Overrides that match no done row in the list: ghost.');
  });

  it('two heroes with the same picture are named', () => {
    // Kill line: rows.mjs warningsFor, the bySrc map.
    const w = warningsFor([{ id: 'aldo', src: 'd21cdc2366c4' }, { id: 'brannoc', src: 'd21cdc2366c4' }], []);
    expect(w).toContain('Same picture for aldo and brannoc. One of them needs its own picture.');
    expect(warningsFor([], [], [], { redraws: [{ id: 'hesper', src: 'aaa' }, { id: 'tobin', src: 'aaa' }] }).join(' ')).toContain('hesper and tobin');
    expect(warningsFor([{ id: 'a', src: 'x' }, { id: 'b', src: 'y' }], []).join(' ')).not.toContain('Same picture');
  });
});

describe('the write checks the pending plan again', () => {
  const good = { id: 'cato', name: 'Cato Vale', star: 3, race: 'human', class: 'sword', accent: '#334455', talent: 'a', artStar: 3, src: 'abcdef012345' };
  const brannoc = { id: 'brannoc', name: 'Brannoc', star: 3, race: 'dwarf', class: 'rune_smith', accent: '#b5651d', talent: 'a', artStar: 3, src: '3f9a1c0b77de' };
  const check = (items: Row[], opts: { roster?: Row[]; redraws?: Row[]; correct?: string[] } = {}) =>
    checkPending({ items, redraws: opts.redraws ?? [], codes, cast, roster: opts.roster ?? [], correct: opts.correct ?? [] });

  it('passes a good new row and a good change', () => {
    // Kill line: rows.mjs checkPending, "okItems.push({ ...item, row, action })".
    const r = check([{ row: good, artChanged: true }, { row: { ...brannoc, race: 'elf' }, artChanged: false }], { roster: [brannoc] });
    expect(r.failures).toEqual([]);
    expect(r.items.map((i: { action: string }) => i.action)).toEqual(['new', 'changed']);
  });

  it('refuses the rows the checker put in by hand', () => {
    // Kill line: rows.mjs rowProblems, and checkPending "item.artChanged !== true" for a new row and the src check for a changed row.
    const bad = { id: 'Bad-Id', name: 'x-y', star: 9, race: 'orc', class: 'paladin', accent: 'red', talent: 'z', src: 'nope' };
    const r = check([{ row: bad, artChanged: false }, { row: { ...brannoc, src: 'zzz' }, artChanged: false }], { roster: [brannoc] });
    expect(r.items).toEqual([]);
    expect(new Set(r.failures.filter((f: { id: string }) => f.id === 'Bad-Id').map((f: { key: string }) => f.key)))
      .toEqual(new Set(['id', 'name', 'star', 'race', 'class', 'accent', 'talent', 'src', 'artStar']));
    expect(r.failures.some((f: { id: string; key: string }) => f.id === 'brannoc' && f.key === 'src')).toBe(true);
  });

  it.each([
    ['id', { id: 'cls' }], ['id', { id: 'a_b' }], ['name', { name: 'cato vale' }], ['name', { name: 'Cato-Vale' }], ['star', { star: 0 }],
    ['artStar', { artStar: 6 }], ['race', { race: 'Dwarf' }], ['class', { class: 'rune smith' }], ['accent', { accent: '#ABCDEF' }],
    ['talent', { talent: 'c' }], ['src', { src: 'abcdef01234' }], ['age', { age: 12 }], ['retired', { retired: 'yes' }],
  ])('a stored row with a bad %s is refused', (key, change) => {
    // Kill line: rows.mjs rowProblems, the check on this key.
    expect(rowProblems({ ...good, ...change }, codes).map((f: { key: string }) => f.key)).toContain(key);
  });

  it('a good stored row has no problems', () => {
    // Kill line: rows.mjs rowProblems, each check passes a good row.
    expect(rowProblems(good, codes)).toEqual([]);
    expect(rowProblems({ ...good, age: 30, retired: true }, codes)).toEqual([]);
  });

  it('a new row with no new picture is refused', () => {
    // Kill line: rows.mjs checkPending, "if (item.artChanged !== true)" for a row not in the roster.
    expect(check([{ row: good, artChanged: false }]).failures[0].line).toContain('a new hero must come with a new picture');
  });

  it('a changed row with no new picture must keep src and artStar', () => {
    // Kill line: rows.mjs checkPending, "row.src !== before.src || row.artStar !== before.artStar".
    expect(check([{ row: { ...brannoc, src: '000000000000' }, artChanged: false }], { roster: [brannoc] }).items).toEqual([]);
    expect(check([{ row: { ...brannoc, artStar: 1 }, artChanged: false }], { roster: [brannoc] }).items).toEqual([]);
    expect(check([{ row: { ...brannoc, src: '000000000000', artStar: 1 }, artChanged: true }], { roster: [brannoc] }).items).toHaveLength(1);
  });

  it.each([['name', { name: 'Brannoc Hale' }], ['star', { star: 4 }], ['class', { class: 'mage' }], ['talent', { talent: 'b' }], ['retired', { retired: false }]])(
    'a change of %s to a hero in the roster is refused unless corrected', (key, change) => {
      // Kill line: rows.mjs checkPending, the lock over every key that is not in LOCK_FREE.
      const r = check([{ row: { ...brannoc, ...change }, artChanged: false }], { roster: [{ ...brannoc, retired: key === 'retired' ? true : undefined }] });
      expect(r.failures.map((f: { kind: string; key: string }) => `${f.kind} ${f.key}`)).toContain(`locked ${key}`);
      if (key !== 'retired') expect(check([{ row: { ...brannoc, ...change }, artChanged: false }], { roster: [brannoc], correct: ['brannoc'] }).failures).toEqual([]);
    });

  it('a pending row may not take an id or a first name of the twelve, or a name in use', () => {
    // Kill line: rows.mjs checkPending, the castById, castFirstNames and takenNameMap checks.
    expect(check([{ row: { ...good, id: 'kit' }, artChanged: true }]).failures[0].kind).toBe('taken_id');
    expect(check([{ row: { ...good, name: 'Hesper' }, artChanged: true }]).failures[0].kind).toBe('duplicate_name');
    expect(check([{ row: { ...good, name: 'Brannoc' }, artChanged: true }], { roster: [brannoc] }).failures[0].kind).toBe('duplicate_name');
    const twice = check([{ row: good, artChanged: true }, { row: { ...good, id: 'cata' }, artChanged: true }]);
    expect(twice.items).toHaveLength(1);
    expect(twice.failures[0].kind).toBe('duplicate_name');
    expect(check([{ row: good, artChanged: true }, { row: good, artChanged: true }]).failures[0].kind).toBe('duplicate_id');
  });

  it('a pending redraw must be one of the twelve with a picture hash', () => {
    // Kill line: rows.mjs checkPending, the redraw loop.
    expect(check([], { redraws: [{ id: 'hesper', src: 'abcdef012345' }] }).redraws).toHaveLength(1);
    expect(check([], { redraws: [{ id: 'cato', src: 'abcdef012345' }] }).failures[0].kind).toBe('redraw_unknown');
    expect(check([], { redraws: [{ id: 'hesper', src: 'zzz' }] }).failures[0].kind).toBe('bad_plan');
  });
});

/** A WebP header with a VP8X chunk of the given size, plus any extra chunks. */
function fakeWebp(width: number, height: number, extra: [string, number][] = []) {
  const chunk = (name: string, length: number) => {
    const b = Buffer.alloc(8 + length + (length % 2));
    b.write(name, 0, 'ascii');
    b.writeUInt32LE(length, 4);
    return b;
  };
  const vp8x = chunk('VP8X', 10);
  vp8x.writeUIntLE(width - 1, 12, 3);
  vp8x.writeUIntLE(height - 1, 15, 3);
  const body = Buffer.concat([Buffer.from('WEBP', 'ascii'), vp8x, ...extra.map(([n, l]) => chunk(n, l))]);
  const head = Buffer.alloc(8);
  head.write('RIFF', 0, 'ascii');
  head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

describe('a finished picture is checked before it is copied', () => {
  it.each([
    ['a good card', fakeWebp(832, 1248), CARD, null],
    ['a good thumb', fakeWebp(312, 468), THUMB, null],
    ['a JPEG', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), CARD, 'is not a WebP'],
    ['a card at the wrong size', fakeWebp(800, 1248), CARD, 'is 800 by 1248, not 832 by 1248'],
    ['a card over the cap', fakeWebp(832, 1248, [['ALPH', 200 * 1024]]), CARD, 'over the cap of 180 KB'],
    ['a card with an EXIF block', fakeWebp(832, 1248, [['EXIF', 20]]), CARD, 'holds a metadata block'],
  ])('%s', (_name, buffer, size, want) => {
    // Kill line: art.mjs webpProblem, each of its four checks.
    const got = webpProblem(buffer as Buffer, size as typeof CARD);
    if (want === null) expect(got).toBeNull();
    else expect(got).toContain(want);
  });
});

describe('picture sheets for a phone', () => {
  const tiles = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `h${i + 1}`, star: (i % 5) + 1 }));

  it('a font flag is tried first, then the known places in order, and none found gives null', () => {
    // Kill line: art.mjs findFont, "[flag, ...FONT_PLACES]" and "exists(f)".
    expect(FONT_PLACES).toEqual([
      'C:/Windows/Fonts/arial.ttf', 'C:/Windows/Fonts/segoeui.ttf',
      '/System/Library/Fonts/Supplemental/Arial.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    ]);
    expect(findFont('my/font.ttf', () => true)).toBe('my/font.ttf');
    expect(findFont('my/font.ttf', (f: string) => f !== 'my/font.ttf')).toBe(FONT_PLACES[0]);
    expect(findFont(null, (f: string) => f === FONT_PLACES[1] || f === FONT_PLACES[3])).toBe(FONT_PLACES[1]);
    expect(findFont(null, (f: string) => f === FONT_PLACES[3])).toBe(FONT_PLACES[3]);
    expect(findFont('missing.ttf', () => false)).toBeNull();
  });

  it.each([[1, ['wave-001.jpg'], [1]], [20, ['wave-001.jpg'], [20]], [21, ['wave-001-1.jpg', 'wave-001-2.jpg'], [20, 1]],
    [45, ['wave-001-1.jpg', 'wave-001-2.jpg', 'wave-001-3.jpg'], [20, 20, 5]]])(
    '%i heroes make the sheets %j', (n, names, sizes) => {
      // Kill line: art.mjs planSheets, the step of SHEET_MAX and the name of one sheet or of many.
      expect(SHEET_MAX).toBe(20);
      expect(SHEET_COLUMNS).toBe(5);
      const pages = planSheets(tiles(n), 'wave-001');
      expect(pages.map((p: { name: string }) => p.name)).toEqual(names);
      expect(pages.map((p: { tiles: unknown[] }) => p.tiles.length)).toEqual(sizes);
      expect(pages.flatMap((p: { tiles: { id: string }[] }) => p.tiles.map((t) => t.id))).toEqual(tiles(n).map((t) => t.id));
    });

  it('a label is the id over the star, with redraw for one of the first heroes, and only letters, digits and spaces', () => {
    // Kill line: art.mjs labelLines.
    expect(labelLines({ id: 'brannoc', star: 3 })).toEqual(['brannoc', '3 star']);
    expect(labelLines({ id: 'hesper', star: 2, redraw: true })).toEqual(['hesper', '2 star redraw']);
    expect(labelLines({ id: 'kit', redraw: true })).toEqual(['kit', 'redraw']);
    expect(labelLines({ id: "a'b:c,d\\e%f" })).toEqual(['abcdef', '']);
  });

  it('a redraw is labelled with the hero\'s own star, and a different star in the list is a warning', () => {
    // Kill line: rows.mjs planImport, "...(isStar(first.star) ? { star: first.star } : {})" and wroteStar on a redraw; warningsFor, the redraw star line.
    expect(cast.find((h: { id: string }) => h.id === 'ambrose')?.star).toBe(3);
    const right = plan([{ id: 'ambrose', name: cast.find((h: { id: string }) => h.id === 'ambrose')!.name, star: 3, redraw: true, status: 'done' }]);
    expect(right.redraws[0].star).toBe(3);
    expect(right.redraws[0].wroteStar).toBeUndefined();
    expect(warningsFor([], [], [], { redraws: right.redraws }).join(' ')).not.toContain('The list gives the redraw');
    const wrong = plan([{ id: 'ambrose', name: cast.find((h: { id: string }) => h.id === 'ambrose')!.name, star: 5, redraw: true, status: 'done' }]);
    expect(wrong.redraws[0].star).toBe(3);
    expect(wrong.redraws[0].wroteStar).toBe(5);
    expect(warningsFor([], [], [], { redraws: wrong.redraws })).toContain('The list gives the redraw ambrose the star 5, but ambrose is 3 star. The sheet shows 3 star.');
    expect(labelLines({ id: 'ambrose', star: wrong.redraws[0].star, redraw: true })).toEqual(['ambrose', '3 star redraw']);
    // A star written as text of the right number is no mismatch.
    expect(plan([{ id: 'hesper', name: 'Hesper Callow', star: '3', redraw: true, status: 'done' }]).redraws[0].wroteStar).toBeUndefined();
    // A redraw that still carries an old one star is a mismatch, and is never refused.
    const old = plan([{ id: 'hesper', name: 'Hesper Callow', star: 1, redraw: true, status: 'done' }]);
    expect(old.failures).toEqual([]);
    expect(old.redraws[0]).toMatchObject({ star: 3, wroteStar: 1 });
  });

  it('the report lists every sheet, and says when there are no labels', () => {
    // Kill line: report.mjs renderReport, the loop over sheets and the sheetNote line.
    const q = plan([]);
    const base = { mode: 'dry', plan: q, roster: [], failures: [], warnings: [], art: [], weight: 0, weightCap: 1, codes };
    const two = renderReport({ ...base, sheets: [{ path: 'scratch/cast200/sheets/wave-001-1.jpg', ids: tiles(20).map((t) => t.id) }, { path: 'scratch/cast200/sheets/wave-001-2.jpg', ids: ['h21'] }] });
    expect(two).toContain('- Picture sheet 1 of 2: scratch/cast200/sheets/wave-001-1.jpg, 20 heroes, h1 to h20.');
    expect(two).toContain('- Picture sheet 2 of 2: scratch/cast200/sheets/wave-001-2.jpg, 1 hero, h21 to h21.');
    const note = renderReport({ ...base, sheets: [{ path: 'wave-001.jpg', ids: ['h1'] }], sheetNote: 'No font file was found.' });
    expect(note).toContain('- Picture sheet: wave-001.jpg, 1 hero, h1 to h1.');
    expect(note).toContain('- No font file was found.');
  });
});

describe('the list in the form Grok writes it', () => {
  it.each([['Sable of the Reeds'], ['Brannoc Ironhand'], ['Odile Marrow of the Hill']])('%s is a good name and is not changed', (name) => {
    // Kill line: rows.mjs isNameOk and capitalWords, "keepsLower" for a joining word inside a name.
    expect(isNameOk(name)).toBe(true);
    expect(capitalWords(name)).toBe(name);
    const q = plan([entry('ann', { name })]);
    expect(q.failures).toEqual([]);
    expect(q.items[0].row.name).toBe(name);
    expect(q.fixes).toEqual([]);
  });

  it('a joining word is only lower case inside a name, never first', () => {
    // Kill line: rows.mjs keepsLower, "i > 0".
    expect(isNameOk('of the Reeds')).toBe(false);
    expect(capitalWords('of the reeds')).toBe('Of the Reeds');
    expect(isNameOk('Sable Reeds tall')).toBe(false);
  });

  it('reads the fixture: a bare array, three ways to name a file, redraws of the first heroes and no age key', () => {
    // Kill line: import-cast.mjs pictureFinder, the cards folder lookup by file name; rows.mjs manifestEntries for a bare array.
    const entries = fixture('grok-manifest.json');
    expect(Array.isArray(entries)).toBe(true);
    for (const e of entries) {
      expect(Object.keys(e).filter((k) => k !== 'redraw').sort()).toEqual(
        ['accent', 'class', 'file', 'id', 'look', 'name', 'prompt', 'race', 'role', 'star', 'status'].sort());
    }
    const dir = mkdtempSync(path.join(os.tmpdir(), 'import-cast-grok-'));
    temps.push(dir);
    const cards = path.join(dir, 'cards');
    mkdirSync(cards);
    for (const e of entries) writeFileSync(path.join(cards, `${e.id}.jpg`), `picture of ${e.id}`);
    const find = pictureFinder({ cards, manifest: path.join(dir, 'cast-manifest.json') });
    for (const e of entries) expect(find(e)).toBe(path.join(cards, `${e.id}.jpg`));
    expect(find({ id: 'nobody', file: 'cards/nobody.jpg' })).toBeNull();
    // A file whose name is not the id is found only through the file key, in each of the three forms.
    writeFileSync(path.join(cards, 'zed card.jpg'), 'picture of zed');
    for (const file of ['scratch/grok-art/out200/cards/zed card.jpg', 'cards/zed card.jpg', 'zed card.jpg']) {
      expect(find({ id: 'zed', file })).toBe(path.join(cards, 'zed card.jpg'));
    }

    const q = planImport({
      entries: manifestEntries(entries), codes, cast, roster: [], overrides: {}, correct: [], signatures: [], pictureFor: find, hashOf: hashFile,
    });
    expect(q.failures).toEqual([]);
    expect(q.fixes).toEqual([]);
    expect(q.items.map((i: { row: Row }) => i.row.id)).toEqual(['brannoc', 'sable', 'odile', 'teodric', 'ysolde']);
    expect(missingStars(q.items)).toEqual([]);
    // The sheet shows each redraw at the hero's own star, whatever star the list wrote.
    expect(q.redraws.map((r: { id: string; star?: number }) => `${r.id} ${r.star}`)).toEqual(['hesper 3', 'kit 3']);
    expect(q.redraws.map((r: { wroteStar?: unknown }) => r.wroteStar)).toEqual([undefined, 1]);
    expect(q.notDone).toEqual({ planned: ['garrow'], failed: ['lisette'], other: [] });
    const text = JSON.stringify(applyToRoster([], q.items));
    for (const word of ['look', 'prompt', 'role', 'file', 'status', 'redraw']) expect(text).not.toContain(`"${word}"`);
    expect(q.items[1].row.name).toBe('Sable of the Reeds');
  });
});

// ----- the command line, on inputs that need no ffmpeg ---------------------------

describe('the command line refuses a list it cannot use, with one plain line', () => {
  const script = path.join(ROOT, 'scripts/import-cast.mjs');
  const runIn = (dir: string, manifest: string, roster = '[]') => {
    writeFileSync(path.join(dir, 'm.json'), manifest);
    writeFileSync(path.join(dir, 'roster.json'), roster);
    return spawnSync(process.execPath, [script, '--dry', '--manifest', 'm.json', '--cards', 'cards', '--roster', 'roster.json', '--art', 'art',
      '--pending', 'pending', '--sheets', 'sheets', '--overrides', 'o.json', '--report', 'report.md', '--fix-file', 'fix.md',
      '--signatures', 's.json', '--redraw-record', 'r.json'], { cwd: dir, encoding: 'utf8', windowsHide: true });
  };
  const fresh = () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'import-cast-cli-'));
    temps.push(dir);
    return dir;
  };

  it.each([['an empty list', '[]'], ['a list under a key it does not know', '{"characterList":[{"id":"ana","status":"done"}]}']])('%s exits 2', (_name, text) => {
    // Kill line: import-cast.mjs dry, "if (entries.length === 0)".
    const r = runIn(fresh(), text);
    expect(r.status).toBe(2);
    expect(r.stdout).toContain('The list at m.json has no rows. It must be an array, or hold one under characters, cast, entries, heroes or rows.');
    expect(r.stdout).not.toContain('Result: clear');
  });

  it.each([['the list', '[{"id":"ana",}', '[]', 'm.json'], ['the roster', '[]', '{bad', 'roster.json']])('%s that is not JSON exits 2 with no stack', (_name, m, roster, file) => {
    // Kill line: import-cast.mjs parseJson, the catch that throws InputError, and main's catch that returns 2.
    const r = runIn(fresh(), m, roster);
    expect(r.status).toBe(2);
    expect(r.stderr).toBe('');
    expect(r.stdout.startsWith(`${file} is not valid JSON: `)).toBe(true);
    expect(r.stdout.trimEnd().split('\n')).toHaveLength(1);
    expect(r.stdout.trimEnd().endsWith('.')).toBe(true);
    expect(r.stdout).not.toMatch(/\n\s+at /);
  });
});

// ----- end to end, with ffmpeg -------------------------------------------------

const hasFfmpeg = spawnSync('ffmpeg', ['-version'], { windowsHide: true }).status === 0;
// Say so out loud: without ffmpeg the tests that make real pictures are skipped, and a quiet skip looks like a pass.
if (!hasFfmpeg) console.warn('ffmpeg was not found, so the importer tests that make real pictures are skipped.');
const temps: string[] = [];
afterAll(() => { for (const t of temps) rmSync(t, { recursive: true, force: true }); });

/**
 * A JPEG made by ffmpeg, with an EXIF block put in by hand so the strip can be
 * seen, and a comment holding the file name, so no two pictures are the same file.
 */
function makeJpeg(file: string, size: string) {
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `testsrc=size=${size}`, '-frames:v', '1', file], { windowsHide: true });
  expect(r.status).toBe(0);
  const jpg = readFileSync(file);
  const tiff = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]);
  const head = Buffer.from([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 0xff]);
  const note = Buffer.from(path.basename(file), 'utf8');
  const comment = Buffer.concat([Buffer.from([0xff, 0xfe, (note.length + 2) >> 8, (note.length + 2) & 0xff]), note]);
  writeFileSync(file, Buffer.concat([jpg.subarray(0, 2), head, body, comment, jpg.subarray(2)]));
}

describe.skipIf(!hasFfmpeg)('end to end with ffmpeg', () => {
  it('a dry run then a write make the files, and a second run converts nothing', () => {
    // Kill line: import-cast.mjs dry and write, the copy of pending art and "writeJson(opts.roster, rosterAfter)".
    const dir = mkdtempSync(path.join(os.tmpdir(), 'import-cast-'));
    temps.push(dir);
    const cards = path.join(dir, 'cards');
    mkdirSync(cards);
    const ids = ['ana', 'bo', 'cyd', 'dov', 'eli'];
    ids.forEach((id) => makeJpeg(path.join(cards, `${id}.jpg`), '832x1248'));
    makeJpeg(path.join(cards, 'hesper.jpg'), '1000x1400');
    const roles: Record<string, string> = { sword: 'front', healer: 'medic', archer: 'back', mage: 'caster', rogue: 'scout' };
    const classes = ['sword', 'healer', 'archer', 'mage', 'rogue'];
    const manifest = [
      ...ids.map((id, i) => ({
        id, name: `${id[0].toUpperCase()}${id.slice(1)} Vale`, star: [3, 3, 3, 4, 5][i], race: i === 0 ? 'Half-Giant' : 'elf',
        class: classes[i], role: roles[classes[i]], accent: i === 0 ? 'teal' : '#123456',
        look: 'a look that must not travel', prompt: 'a prompt that must not travel', file: `cards/${id}.jpg`, status: 'done',
      })),
      { id: 'hesper', name: 'Hesper Callow', redraw: true, file: 'cards/hesper.jpg', status: 'done' },
    ];
    writeFileSync(path.join(dir, 'cast-manifest.json'), JSON.stringify(manifest));
    const flags = [
      '--manifest', 'cast-manifest.json', '--cards', 'cards', '--roster', 'roster.json', '--art', 'art',
      '--pending', 'pending', '--sheets', 'sheets', '--overrides', 'overrides.json', '--report', 'report.md',
      '--fix-file', 'fix.md', '--signatures', 'signatures.json', '--redraw-record', 'redraws.json',
    ];
    const script = path.join(ROOT, 'scripts/import-cast.mjs');
    const run = (...args: string[]) => spawnSync(process.execPath, [script, ...args, ...flags], { cwd: dir, encoding: 'utf8', windowsHide: true });

    // A write with nothing pending refuses.
    expect(run('--write').status).toBe(1);

    const first = run('--dry');
    expect(first.stderr).toBe('');
    expect(first.status).toBe(0);
    expect(existsSync(path.join(dir, 'roster.json'))).toBe(false);
    expect(existsSync(path.join(dir, 'art'))).toBe(false);
    expect(existsSync(path.join(dir, 'sheets', 'wave-001.jpg'))).toBe(true);
    expect(readFileSync(path.join(dir, 'sheets', 'wave-001.txt'), 'utf8')).toContain('wave-001.jpg, row 2, place 1: hesper');
    // hesper's source is 1000 by 1400, not the shape 2 to 3, so it is named as a picture to draw again, and nothing else is.
    const firstFix = readFileSync(path.join(dir, 'fix.md'), 'utf8');
    expect(firstFix).toContain('## Pictures to draw again: 1');
    expect(firstFix).toContain('- hesper, picture: 1000 by 1400 is not in the shape 2 to 3');
    expect(firstFix).toContain('1 problem in 1 row. Fix each one in cast-manifest.json or in its picture');
    const dryReport = readFileSync(path.join(dir, 'report.md'), 'utf8');
    // The sheet is outside the project, so only its file name is shown, never a user folder.
    expect(dryReport).toContain('- Picture sheet: wave-001.jpg, 6 heroes, ana to hesper.');
    expect(dryReport).not.toContain('No font file was found');
    for (const home of [os.homedir(), os.homedir().split(path.sep).join('/')]) expect(dryReport).not.toContain(home);
    expect(dryReport).toContain('Pictures converted: 6.');
    expect(dryReport).toContain('ana, race: "Half-Giant" read as half_giant');

    const second = run('--write');
    expect(second.status).toBe(0);
    const roster = JSON.parse(readFileSync(path.join(dir, 'roster.json'), 'utf8'));
    expect(roster.map((r: Row) => r.id)).toEqual(ids);
    expect(roster[0]).toMatchObject({ race: 'half_giant', accent: '#008080', talent: 'a', artStar: 3 });
    const rosterText = readFileSync(path.join(dir, 'roster.json'), 'utf8');
    expect(rosterText).not.toContain('look');
    expect(rosterText).not.toContain('prompt');
    expect(rosterText).not.toContain('hesper');

    for (const id of [...ids, 'hesper']) {
      const card = readFileSync(path.join(dir, 'art', id, 'card.webp'));
      const thumb = readFileSync(path.join(dir, 'art', id, 'thumb.webp'));
      expect(webpDimensions(card)).toEqual({ width: 832, height: 1248 });
      expect(webpDimensions(thumb)).toEqual({ width: 312, height: 468 });
      expect(card.length).toBeLessThan(CARD.cap);
      expect(thumb.length).toBeLessThan(THUMB.cap);
      expect(webpHasMetadata(card)).toBe(false);
      expect(webpHasMetadata(thumb)).toBe(false);
    }
    const src = createHashOf(path.join(cards, 'ana.jpg'));
    expect(roster[0].src).toBe(src);
    expect(JSON.parse(readFileSync(path.join(dir, 'redraws.json'), 'utf8')).hesper).toBe(createHashOf(path.join(cards, 'hesper.jpg')));
    expect(readdirSync(path.join(dir, 'pending'))).toEqual([]);

    const cardTime = statSync(path.join(dir, 'art', 'ana', 'card.webp')).mtimeMs;
    const third = run('--dry');
    expect(third.status).toBe(0);
    const again = readFileSync(path.join(dir, 'report.md'), 'utf8');
    expect(again).toContain('Pictures converted: 0.');
    expect(again).toContain('Skipped with no change: 6.');
    expect(existsSync(path.join(dir, 'pending', 'plan.json'))).toBe(false);
    expect(statSync(path.join(dir, 'art', 'ana', 'card.webp')).mtimeMs).toBe(cardTime);
  }, 120_000);

  it('bad pictures reach the fix file, and a write refuses a pending plan or picture changed by hand', () => {
    // Kill line: import-cast.mjs dry, the art failure lines and redo list; write, checkPending and artOk before any copy.
    const dir = mkdtempSync(path.join(os.tmpdir(), 'import-cast-'));
    temps.push(dir);
    const cards = path.join(dir, 'cards');
    mkdirSync(cards);
    const good = ['ana', 'bo', 'cyd', 'dov', 'eli'];
    good.forEach((id) => makeJpeg(path.join(cards, `${id}.jpg`), '832x1248'));
    makeJpeg(path.join(cards, 'kessan.jpg'), '1600x400');
    makeJpeg(path.join(cards, 'morrow.jpg'), '52x78');
    writeFileSync(path.join(cards, 'ulric.jpg'), 'this is not a picture');
    const ids = [...good, 'kessan', 'morrow', 'ulric'];
    const manifest = ids.map((id, i) => ({
      id, name: `${id[0].toUpperCase()}${id.slice(1)} Vale`, star: 3 + (i % 3), race: 'elf', class: 'sword', role: 'front',
      accent: '#123456', file: `cards/${id}.jpg`, status: 'done',
    }));
    writeFileSync(path.join(dir, 'cast-manifest.json'), JSON.stringify(manifest));
    writeFileSync(path.join(dir, 'overrides.json'), JSON.stringify({ ghost: { star: 4 } }));
    const flags = [
      '--manifest', 'cast-manifest.json', '--cards', 'cards', '--roster', 'roster.json', '--art', 'art',
      '--pending', 'pending', '--sheets', 'sheets', '--overrides', 'overrides.json', '--report', 'report.md',
      '--fix-file', 'fix.md', '--signatures', 'signatures.json', '--redraw-record', 'redraws.json',
    ];
    const script = path.join(ROOT, 'scripts/import-cast.mjs');
    const run = (...args: string[]) => spawnSync(process.execPath, [script, ...args, ...flags], { cwd: dir, encoding: 'utf8', windowsHide: true });

    expect(run('--dry', '--font', 'none').status).toBe(1);
    // With no font the sheet has no labels, and the report says where the ids are.
    // Kill line: import-cast.mjs dry, the sheetNote when no font is found.
    expect(readFileSync(path.join(dir, 'report.md'), 'utf8')).toContain('No font file was found, so the sheets have no labels. The ids are in wave-001.txt beside them.');
    const fix = readFileSync(path.join(dir, 'fix.md'), 'utf8');
    expect(fix).toContain('- ulric, file: the picture could not be read. Fix: send the picture again as a plain JPEG.');
    expect(fix).toContain('- kessan, picture: 1600 by 400 is not in the shape 2 to 3');
    expect(fix).toContain('- morrow, picture: 52 by 78 is narrower than 832, so the card is blown up and looks soft.');
    for (const l of fix.split('\n').filter((x) => x.startsWith('- '))) expect(l.endsWith('.')).toBe(true);
    const report = readFileSync(path.join(dir, 'report.md'), 'utf8');
    expect(report).toContain('Overrides that match no done row in the list: ghost.');
    expect(report).toContain('Picture to draw again: kessan, picture:');
    // A dry run that turned a row down still leaves a plan, so the report says the plan holds only what passed.
    // Kill line: import-cast.mjs dry, the written line when failures and a plan come together.
    expect(report).toContain('7 heroes passed and wait in the plan. The rows that failed are not in the plan: they are in the fix file.');

    const planFile = path.join(dir, 'pending', 'plan.json');
    const plan0Text = readFileSync(planFile, 'utf8');
    const plan0 = JSON.parse(plan0Text);
    expect(plan0.items[0].art.card).toMatch(/^[0-9a-f]{64}$/);

    // A row put in by hand, and a src changed by hand, are refused, and nothing is written.
    const tampered = structuredClone(plan0);
    tampered.items.push({ action: 'new', row: { id: 'Bad-Id', name: 'x-y', star: 9, race: 'orc', class: 'paladin', accent: 'red', talent: 'z', src: 'nope' }, artChanged: false });
    tampered.items[0].row.src = 'zzz';
    writeFileSync(planFile, JSON.stringify(tampered));
    const w1 = run('--write', '--allow-partial');
    expect(w1.status).toBe(1);
    expect(w1.stdout).toContain('Nothing was written');
    expect(w1.stdout).toContain('Bad-Id, id: ');
    expect(w1.stdout).toContain('ana, src: ');
    expect(existsSync(path.join(dir, 'roster.json'))).toBe(false);
    expect(existsSync(path.join(dir, 'art'))).toBe(false);

    // A picture swapped in the pending folder is refused too.
    writeFileSync(planFile, plan0Text);
    writeFileSync(path.join(dir, 'pending', 'bo', 'card.webp'), readFileSync(path.join(cards, 'bo.jpg')));
    const w2 = run('--write', '--allow-partial');
    expect(w2.status).toBe(1);
    expect(w2.stdout).toContain('bo, file: the pending card.webp is not the one the dry run made.');
    expect(w2.stdout).not.toContain('not the one on the approved sheet');
    expect(existsSync(path.join(dir, 'roster.json'))).toBe(false);
    expect(existsSync(path.join(dir, 'art'))).toBe(false);
  }, 120_000);
});

const font = findFont(null, (f: string) => existsSync(f));

/** The share of pixels darker than mid grey in one box of a picture, read with ffmpeg. */
function darkShare(file: string, x: number, y: number, w: number, h: number) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `crop=${w}:${h}:${x}:${y},format=gray`, '-f', 'rawvideo', '-'], { windowsHide: true, maxBuffer: 1 << 26 });
  expect(r.status).toBe(0);
  const px = r.stdout as Buffer;
  let dark = 0;
  for (const v of px) if (v < 128) dark++;
  return dark / px.length;
}

/** Width and height of a picture, read with ffmpeg. */
function sizeOf(file: string) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', file], { encoding: 'utf8', windowsHide: true });
  return parseSourceSize(r.stderr);
}

describe.skipIf(!hasFfmpeg || !font)('a labelled sheet, with ffmpeg and a font', () => {
  it('writes the id and star under each thumb, 5 across, with a font from a folder whose name has spaces and a mark', () => {
    // Kill line: art.mjs makeSheet, the pad and drawtext filters, the copy of the font, and "tile=${cols}x${rows}".
    const dir = mkdtempSync(path.join(os.tmpdir(), 'import-cast-sheet-'));
    temps.push(dir);
    const odd = path.join(dir, 'Pick Me (x) & y!', 'my font');
    mkdirSync(odd, { recursive: true });
    const fontCopy = path.join(odd, `a font!${path.extname(font!)}`);
    writeFileSync(fontCopy, readFileSync(font!));
    const thumbs: { file: string; id: string; star: number }[] = [];
    const colours = ['red', 'blue', 'green', 'orange', 'purple', 'teal', 'olive'];
    colours.forEach((c, i) => {
      const file = path.join(odd, `t${i}.png`);
      expect(spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=c=${c}:s=208x312`, '-frames:v', '1', file], { windowsHide: true }).status).toBe(0);
      thumbs.push({ file, id: `hero${i}`, star: (i % 5) + 1 });
    });

    const labelled = path.join(odd, 'labelled.jpg');
    expect(makeSheet('ffmpeg', thumbs, labelled, fontCopy)).toBe(true);
    // 5 across and 2 down, each tile a thumb and a label strip, with 6 pixels between.
    expect(sizeOf(labelled)).toEqual({ width: 5 * 208 + 6 * 6, height: 2 * (312 + LABEL_HEIGHT) + 3 * 6 });
    // The strip under the first and the seventh thumb holds dark text; the gap after the seventh is plain white.
    expect(darkShare(labelled, 6, 6 + 312, 208, LABEL_HEIGHT)).toBeGreaterThan(0.02);
    expect(darkShare(labelled, 6 + 214, 6 + 376 + 6 + 312, 208, LABEL_HEIGHT)).toBeGreaterThan(0.02);
    // The id sits in the top half of the strip and the star in the bottom half, so each line is seen alone.
    // Kill line: art.mjs makeSheet, "if (bottom) vf += ..." for the star line, and the id line above it.
    expect(darkShare(labelled, 6, 6 + 312 + 2, 208, 30)).toBeGreaterThan(0.02);
    expect(darkShare(labelled, 6, 6 + 312 + 34, 208, 28)).toBeGreaterThan(0.02);
    expect(darkShare(labelled, 6 + 214 * 3, 6 + 376 + 6, 208, 312)).toBeLessThan(0.01);

    const plain = path.join(odd, 'plain.jpg');
    expect(makeSheet('ffmpeg', thumbs, plain, null)).toBe(true);
    expect(sizeOf(plain)).toEqual({ width: 5 * 208 + 6 * 6, height: 2 * 312 + 3 * 6 });
  }, 60_000);

  it('a dry run of 21 heroes makes two labelled sheets and lists both', () => {
    // Kill line: import-cast.mjs dry, the loop over planSheets, "makeSheet(... font)" and the sheet list in the report.
    const dir = mkdtempSync(path.join(os.tmpdir(), 'import-cast-21-'));
    temps.push(dir);
    const cards = path.join(dir, 'cards');
    mkdirSync(cards);
    const ids = Array.from({ length: 21 }, (_, i) => `hero${String.fromCharCode(97 + i)}`);
    ids.forEach((id, i) => {
      expect(spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=c=0x${(i * 11).toString(16).padStart(2, '0')}4080:s=832x1248`, '-frames:v', '1', path.join(cards, `${id}.jpg`)], { windowsHide: true }).status).toBe(0);
    });
    const manifest = ids.map((id, i) => ({
      id, name: `${id[0].toUpperCase()}${id.slice(1)} Vale`, star: 3 + (i % 3), race: 'elf', class: 'sword', role: 'front', accent: '#123456',
      look: 'x', prompt: 'y', file: `scratch/grok-art/out200/cards/${id}.jpg`, status: 'done',
    }));
    writeFileSync(path.join(dir, 'cast-manifest.json'), JSON.stringify(manifest));
    const flags = [
      '--manifest', 'cast-manifest.json', '--cards', 'cards', '--roster', 'roster.json', '--art', 'art',
      '--pending', 'pending', '--sheets', 'sheets', '--overrides', 'overrides.json', '--report', 'report.md',
      '--fix-file', 'fix.md', '--signatures', 'signatures.json', '--redraw-record', 'redraws.json',
    ];
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/import-cast.mjs'), '--dry', ...flags], { cwd: dir, encoding: 'utf8', windowsHide: true });
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
    const report = readFileSync(path.join(dir, 'report.md'), 'utf8');
    expect(report).toContain('- Picture sheet 1 of 2: wave-001-1.jpg, 20 heroes, heroa to herot.');
    expect(report).toContain('- Picture sheet 2 of 2: wave-001-2.jpg, 1 hero, herou to herou.');
    expect(report).not.toContain('No font file was found');
    expect(sizeOf(path.join(dir, 'sheets', 'wave-001-1.jpg'))).toEqual({ width: 1076, height: 4 * 376 + 5 * 6 });
    expect(sizeOf(path.join(dir, 'sheets', 'wave-001-2.jpg'))).toEqual({ width: 208 + 12, height: 376 + 12 });
    expect(readFileSync(path.join(dir, 'sheets', 'wave-001.txt'), 'utf8')).toContain('wave-001-2.jpg, row 1, place 1: herou');
  }, 180_000);
});

function createHashOf(file: string) {
  return createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 12);
}

// ----- the third round of checks ------------------------------------------------

/** The flags every command line test passes, each a path inside its own temp folder. */
const CLI_FLAGS = [
  '--manifest', 'cast-manifest.json', '--cards', 'cards', '--roster', 'roster.json', '--art', 'art',
  '--pending', 'pending', '--sheets', 'sheets', '--overrides', 'overrides.json', '--report', 'report.md',
  '--fix-file', 'fix.md', '--signatures', 'signatures.json', '--redraw-record', 'redraws.json',
];
const SCRIPT = path.join(ROOT, 'scripts/import-cast.mjs');
const runCli = (dir: string, ...args: string[]) =>
  spawnSync(process.execPath, [SCRIPT, ...args, ...CLI_FLAGS], { cwd: dir, encoding: 'utf8', windowsHide: true });
const tempDir = (tag: string) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), `import-cast-${tag}-`));
  temps.push(dir);
  return dir;
};
const put = (file: string, text: string | Buffer) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
};

describe('the first heroes\' stars are read from cast.ts', () => {
  it('every one of the twelve has its star, and a skill\'s star is never taken for a hero\'s', () => {
    // Kill line: rows.mjs readCastText, the star read between the name and the next id.
    expect(cast.every((h: { star?: number }) => Number.isInteger(h.star))).toBe(true);
    expect(cast.find((h: { id: string }) => h.id === 'hesper')?.star).toBe(3);
    expect(cast.find((h: { id: string }) => h.id === 'wenna')?.star).toBe(5);
    const text = '{ "id": "ab", "name": "A B", skills: [{ "id": "ab_x", "name": "X", "star": 5 }] }, { "id": "cd", "name": "C D", "star": 3 }';
    expect(readCastText(text)).toEqual([{ id: 'ab', name: 'A B' }, { id: 'cd', name: 'C D', star: 3 }]);
  });
});

describe('the same picture for two heroes fails the later one', () => {
  const hashes: Record<string, string> = { ana: 'aaaaaaaaaaaa', bea: 'aaaaaaaaaaaa', cy: 'cccccccccccc', hesper: 'cccccccccccc', dot: 'dddddddddddd', eve: 'eeeeeeeeeeee' };
  const hash = (id: string) => hashes[id] ?? `h${id}`.padEnd(12, '0').slice(0, 12);

  it('a later new hero with the picture of an earlier one fails, with a fix line for Grok', () => {
    // Kill line: rows.mjs planImport, samePicture "holder !== id", called before "items.push({ action: 'new' ... })".
    const q = plan([entry('ana'), entry('bea')], { hash });
    expect(q.items.map((i: { row: Row }) => i.row.id)).toEqual(['ana']);
    expect(kindsOf(q, 'bea')).toEqual(['same_picture']);
    expect(lineOf(q, 'bea')).toBe('bea, picture: the same picture as ana. Fix: draw a picture of its own for bea.');
    const fix = renderFixFile(q.failures);
    expect(fix).not.toContain('Nothing to fix');
    expect(fix).toContain('## Same picture as another hero: 1');
  });

  it('a picture a roster hero or an imported redraw holds fails too, and a redraw is checked the same way', () => {
    // Kill line: rows.mjs planImport, srcHolder filled from the roster and from redrawSrc, and samePicture before "redraws.push".
    const inRoster = { id: 'old', name: 'Old Test', star: 3, race: 'human', class: 'sword', accent: '#334455', talent: 'b', artStar: 3, src: 'dddddddddddd' };
    expect(kindsOf(plan([entry('dot')], { hash, roster: [inRoster] }), 'dot')).toEqual(['same_picture']);
    const fromRedraw = planImport({
      entries: [entry('eve')], codes, cast, roster: [], signatures: [], redrawSrc: { tobin: 'eeeeeeeeeeee' },
      pictureFor: (e: Row) => `pics/${e.id}.jpg`, hashOf: (f: string) => hash(path.basename(f, '.jpg')),
    });
    expect(kindsOf(fromRedraw, 'eve')).toEqual(['same_picture']);
    const redraw = plan([entry('cy'), { id: 'hesper', name: 'Hesper Callow', redraw: true, status: 'done' }], { hash });
    expect(redraw.redraws).toEqual([]);
    expect(lineOf(redraw, 'hesper')).toContain('the same picture as cy');
    // A hero in the roster given a new picture that another hero already holds fails too.
    // Kill line: rows.mjs planImport, "if (artChanged && samePicture(id, merged.src)) continue".
    const other = { ...inRoster, id: 'bee', name: 'Bee Test', talent: 'a', src: 'bbbbbbbbbbbb' };
    const swap = plan([entry('bee', { name: 'Bee Test' })], { roster: [inRoster, other], hash: () => 'dddddddddddd' });
    expect(kindsOf(swap, 'bee')).toEqual(['same_picture']);
    expect(swap.items).toEqual([]);
    // A hero keeps its own picture without a word.
    expect(plan([entry('old', { name: 'Old Test', race: 'elf' })], { roster: [inRoster], hash: () => 'dddddddddddd' }).failures).toEqual([]);
  });
});

describe('ids, overrides and pictures', () => {
  it(`an id longer than ${ID_MAX} letters fails with a fix, at the dry run and at the write`, () => {
    // Kill line: rows.mjs planImport, "rawId.length > ID_MAX", and rowProblems, "row.id.length > ID_MAX".
    expect(ID_MAX).toBe(14);
    const long = 'abcdefghijklmno';
    const q = plan([entry(long), entry(long.slice(0, 14))]);
    expect(kindsOf(q, long)).toEqual(['bad_id']);
    expect(lineOf(q, long)).toContain('Fix: use a shorter first name.');
    expect(q.items.map((i: { row: Row }) => i.row.id)).toEqual([long.slice(0, 14)]);
    const good = { id: long, name: 'Cato Vale', star: 3, race: 'human', class: 'sword', accent: '#334455', talent: 'a', artStar: 3, src: 'abcdef012345' };
    expect(rowProblems(good, codes).map((f: { key: string }) => f.key)).toEqual(['id']);
    expect(rowProblems({ ...good, id: long.slice(0, 14) }, codes)).toEqual([]);
  });

  it('a hero with the id constructor keeps its own name, and no override is taken from a built in value', () => {
    // Kill line: rows.mjs planImport, "Object.hasOwn(overrides, id) ? overrides[id] : {}" and the same test before usedOverrides.add.
    const q = plan([entry('constructor')]);
    expect(q.failures).toEqual([]);
    expect(q.items[0].row.name).toBe('Constructor Test');
    expect(q.unusedOverrides).toEqual([]);
  });

  it('a file outside the cards folder is never read, only a file of that name inside it', () => {
    // Kill line: import-cast.mjs pictureFinder, only "path.join(opts.cards, path.posix.basename(file))" is tried for the file key.
    const dir = tempDir('find');
    const cards = path.join(dir, 'cards');
    put(path.join(dir, 'elsewhere', 'secret.png'), 'a picture outside');
    mkdirSync(cards);
    const find = pictureFinder({ cards, manifest: path.join(dir, 'lists', 'cast-manifest.json') });
    expect(find({ id: 'zed', file: path.join(dir, 'elsewhere', 'secret.png') })).toBeNull();
    expect(find({ id: 'zed', file: '../elsewhere/secret.png' })).toBeNull();
    expect(find({ id: 'zed', file: 'elsewhere/secret.png' })).toBeNull();
    put(path.join(cards, 'secret.png'), 'a picture inside');
    expect(find({ id: 'zed', file: path.join(dir, 'elsewhere', 'secret.png') })).toBe(path.join(cards, 'secret.png'));
  });
});

describe('the write takes only what a dry run left', () => {
  const good = { id: 'cato', name: 'Cato Vale', star: 3, race: 'human', class: 'sword', accent: '#334455', talent: 'a', artStar: 3, src: 'abcdef012345' };

  it.each([['signature', { signature: 'Big Blast' }], ['retired', { retired: true }]])('a new hero with %s in the pending plan is refused', (key, change) => {
    // Kill line: rows.mjs checkPending, the "signature" and "retired" check on a row not in the roster.
    const r = checkPending({ items: [{ row: { ...good, ...change }, artChanged: true }], redraws: [], codes, cast, roster: [], correct: [] });
    expect(r.items).toEqual([]);
    expect(r.failures.map((f: { kind: string; key: string }) => `${f.kind} ${f.key}`)).toEqual([`bad_plan ${key}`]);
  });

  it.each([
    ['items null', { items: null, redraws: [] }], ['items an object', { items: { a: 1 }, redraws: [] }], ['the plan an array', []],
    ['the plan empty', {}], ['redraws null', { items: [], redraws: null }],
  ])('a plan with %s is refused, and nothing is written', (_name, planJson) => {
    // Kill line: import-cast.mjs write, "if (!planShapeOk(pending))" before any check or copy.
    const dir = tempDir('shape');
    put(path.join(dir, 'pending', 'plan.json'), JSON.stringify(planJson));
    put(path.join(dir, 'pending', 'hesper', 'card.webp'), 'card');
    const r = runCli(dir, '--write');
    expect(r.status).toBe(1);
    expect(r.stderr).toBe('');
    expect(r.stdout).toContain('Nothing was written. The pending plan is not as a dry run left it. Fix: run with --dry again.');
    expect(r.stdout).not.toContain('Result: clear');
    expect(existsSync(path.join(dir, 'roster.json'))).toBe(false);
    expect(existsSync(path.join(dir, 'art'))).toBe(false);
  });

  it('a dry run clears an old plan whose lists are broken, with no stack', () => {
    // Kill line: import-cast.mjs clearPending, "Array.isArray(old.items) ? old.items : []".
    const dir = tempDir('oldplan');
    put(path.join(dir, 'pending', 'plan.json'), JSON.stringify({ items: { a: 1 }, redraws: 'x' }));
    put(path.join(dir, 'cast-manifest.json'), JSON.stringify([entry('ana')]));
    const r = runCli(dir, '--dry');
    expect(r.stderr).toBe('');
    expect(r.status).toBe(1);
    expect(existsSync(path.join(dir, 'pending', 'plan.json'))).toBe(false);
  });
});

describe('the pending folder is kept apart from real files', () => {
  const base = (dir: string, extra: string[]) => parseArgs(['--dry', '--art', 'art', '--cards', 'cards', '--roster', 'data/roster.json', '--pending', 'pending', ...extra], dir);

  it('a pending folder of its own passes', () => {
    // Kill line: import-cast.mjs pendingClash, "return null" when nothing overlaps.
    const dir = tempDir('apart');
    expect(base(dir, []).errors).toEqual([]);
    expect(pendingClash(parseArgs(['--dry']))).toBeNull();
    expect(isInside(path.join(dir, 'a', 'b'), path.join(dir, 'a'))).toBe(true);
    expect(isInside(path.join(dir, 'ab'), path.join(dir, 'a'))).toBe(false);
  });

  it.each([
    ['the art folder', ['--pending', 'art']], ['the art folder', ['--pending', 'art/inner']], ['the art folder', ['--art', 'pending/art']],
    ['the cards folder', ['--pending', 'cards']], ['the roster\'s folder', ['--pending', 'data']], ['the art folder', ['--pending', '.']],  ])('a pending folder that overlaps %s is refused', (what, extra) => {
    // Kill line: import-cast.mjs pendingClash, the check for this folder, and parseArgs pushing its error.
    const dir = tempDir('clash');
    expect(base(dir, extra).errors).toContain(`--pending must be a folder of its own, apart from ${what}`);
  });

  it.each([['src', 'the project src folder'], ['public/art', 'the project public folder'], ['.', 'the project src folder']])(
    'a pending folder at %s in the project is refused', (rel, what) => {
      // Kill line: import-cast.mjs pendingClash, the project src and public folders.
      const dir = tempDir('proj');
      expect(parseArgs(['--dry', '--art', 'art', '--cards', 'cards', '--roster', 'roster.json', '--pending', path.join(ROOT, rel)], dir).errors)
        .toContain(`--pending must be a folder of its own, apart from ${what}`);
    });

  it('the command line refuses pending equal to art, and the live art is kept', () => {
    // Kill line: import-cast.mjs main, the errors from parseArgs, which return 2 before any file is touched.
    const dir = tempDir('samedir');
    put(path.join(dir, 'art', 'hesper', 'card.webp'), 'live card');
    put(path.join(dir, 'art', 'plan.json'), JSON.stringify({ items: [], redraws: [{ id: 'hesper' }] }));
    put(path.join(dir, 'cast-manifest.json'), JSON.stringify([entry('ana')]));
    const r = spawnSync(process.execPath, [SCRIPT, '--dry', ...CLI_FLAGS, '--pending', 'art'], { cwd: dir, encoding: 'utf8', windowsHide: true });
    expect(r.status).toBe(2);
    expect(r.stdout).toContain('Error: --pending must be a folder of its own, apart from the art folder.');
    expect(readFileSync(path.join(dir, 'art', 'hesper', 'card.webp'), 'utf8')).toBe('live card');
  });

  it('clearing a hero takes only the two pictures, and the folder only when it is then empty', () => {
    // Kill line: import-cast.mjs clearHeroDir, the loop over CARD.name and THUMB.name and "readdirSync(dir).length === 0".
    const dir = tempDir('clear');
    for (const n of ['card.webp', 'thumb.webp', 'notes.txt']) put(path.join(dir, 'keepme', n), n);
    for (const n of ['card.webp', 'thumb.webp']) put(path.join(dir, 'gone', n), n);
    clearHeroDir(path.join(dir, 'keepme'));
    clearHeroDir(path.join(dir, 'gone'));
    clearHeroDir(path.join(dir, 'never'));
    expect(readdirSync(path.join(dir, 'keepme'))).toEqual(['notes.txt']);
    expect(existsSync(path.join(dir, 'gone'))).toBe(false);
  });

  it('a dry run never deletes a file it did not make, even one a plan names', () => {
    // Kill line: import-cast.mjs clearPending, "clearHeroDir(path.join(pendingDir, id))" in place of a whole folder delete.
    const dir = tempDir('keepme');
    put(path.join(dir, 'pending', 'plan.json'), JSON.stringify({ items: [{ row: { id: 'keepme' } }, null], redraws: [{ id: 'hesper' }] }));
    put(path.join(dir, 'pending', 'keepme', 'notes.txt'), 'mine');
    put(path.join(dir, 'pending', 'keepme', 'card.webp'), 'old card');
    put(path.join(dir, 'pending', 'hesper', 'thumb.webp'), 'old thumb');
    put(path.join(dir, 'cast-manifest.json'), JSON.stringify([entry('ana')]));
    const r = runCli(dir, '--dry');
    expect(r.stderr).toBe('');
    expect(readFileSync(path.join(dir, 'pending', 'keepme', 'notes.txt'), 'utf8')).toBe('mine');
    expect(existsSync(path.join(dir, 'pending', 'keepme', 'card.webp'))).toBe(false);
    expect(existsSync(path.join(dir, 'pending', 'hesper'))).toBe(false);
  });
});

describe('words in the report and the fix file', () => {
  it('a count of one takes the word for one', () => {
    // Kill line: report.mjs plural, "n === 1 ? one : many".
    expect(plural(1, 'hero', 'heroes')).toBe('1 hero');
    expect(plural(2, 'hero', 'heroes')).toBe('2 heroes');
    expect(plural(0, 'row', 'rows')).toBe('0 rows');
    const two = renderFixFile([], [{ id: 'kessan', line: 'kessan, picture: a. Fix: b.' }, { id: 'lisa', line: 'lisa, picture: a. Fix: b.' }]);
    expect(two).toContain('2 problems in 2 rows.');
  });

  it('the fix file names the list by its own file name', () => {
    // Kill line: report.mjs renderFixFile, "Fix each one in ${listName}", fed from import-cast.mjs "path.basename(opts.manifest)".
    expect(renderFixFile([], [{ id: 'kessan', line: 'kessan, picture: a. Fix: b.' }], 'wave3.json')).toContain('1 problem in 1 row. Fix each one in wave3.json or in its picture');
  });

  it('same picture and nothing left pending, from the command line with no ffmpeg', () => {
    // Kill line: import-cast.mjs dry, the same picture line in the fix file, the list name, and "planWritten ?" for the write hint.
    const dir = tempDir('nowrite');
    put(path.join(dir, 'cards', 'ana.jpg'), 'one picture');
    put(path.join(dir, 'cards', 'bea.jpg'), 'one picture');
    put(path.join(dir, 'my list.json'), JSON.stringify([entry('ana'), entry('bea')]));
    const r = spawnSync(process.execPath, [SCRIPT, '--dry', ...CLI_FLAGS, '--manifest', 'my list.json', '--ffmpeg', path.join(dir, 'no ffmpeg here')],
      { cwd: dir, encoding: 'utf8', windowsHide: true });
    expect(r.stderr).toBe('');
    expect(r.status).toBe(1);
    const fix = readFileSync(path.join(dir, 'fix.md'), 'utf8');
    expect(fix).toContain('- bea, picture: the same picture as ana. Fix: draw a picture of its own for bea.');
    expect(fix).toContain('Fix each one in my list.json or in its picture');
    const report = readFileSync(path.join(dir, 'report.md'), 'utf8');
    expect(report).toContain('Nothing is left pending, so there is nothing to write.');
    expect(report).not.toContain('Run with --write');
  });

  it('old sheets under the same name are cleared, and other files are kept', () => {
    // Kill line: import-cast.mjs clearSheets, the pattern for stem.jpg, stem-N.jpg and stem.txt.
    const dir = tempDir('stale');
    for (const n of ['wave-001-1.jpg', 'wave-001-2.jpg', 'wave-001.jpg', 'wave-001.txt', 'wave-002.jpg', 'keep.jpg', 'wave-0011.jpg']) put(path.join(dir, 'sheets', n), 'old');
    put(path.join(dir, 'cast-manifest.json'), JSON.stringify([entry('ana')]));
    expect(runCli(dir, '--dry').stderr).toBe('');
    expect(readdirSync(path.join(dir, 'sheets')).sort()).toEqual(['keep.jpg', 'wave-0011.jpg', 'wave-002.jpg']);
  });
});

describe.skipIf(!hasFfmpeg)('the write takes only the plan on the approved sheet', () => {
  it('a hand edit, a forged row, a star edit or a changed roster is refused; the plan as left is written', () => {
    // Kill line: import-cast.mjs dry, the seal written beside the sheet; write, "sealLine.slice(SEAL.length).trim() !== sha256(planText)".
    const dir = tempDir('seal');
    const ids = ['ana', 'bo', 'cyd', 'dov', 'eli'];
    mkdirSync(path.join(dir, 'cards'));
    ids.forEach((id) => makeJpeg(path.join(dir, 'cards', `${id}.jpg`), '832x1248'));
    const manifest = ids.map((id, i) => ({
      id, name: `${id[0].toUpperCase()}${id.slice(1)} Vale`, star: [3, 3, 3, 4, 5][i], race: 'elf', class: 'sword', role: 'front', accent: '#123456',
      file: `cards/${id}.jpg`, status: 'done',
    }));
    put(path.join(dir, 'cast-manifest.json'), JSON.stringify(manifest));
    const dry = runCli(dir, '--dry', '--font', 'none');
    expect(dry.stderr).toBe('');
    expect(dry.status).toBe(0);
    const planFile = path.join(dir, 'pending', 'plan.json');
    const planText = readFileSync(planFile, 'utf8');
    const seal = createHash('sha256').update(planText).digest('hex');
    expect(readFileSync(path.join(dir, 'sheets', 'wave-001.txt'), 'utf8')).toContain(`Plan check: ${seal}`);
    expect(readFileSync(path.join(dir, 'report.md'), 'utf8')).toContain(`Plan check: ${seal.slice(0, 12)}.`);

    const refused = (edit: (p: { items: { row: Row; art?: unknown; artChanged: boolean; action: string }[] }) => void, ...flags: string[]) => {
      const p = JSON.parse(planText);
      edit(p);
      writeFileSync(planFile, `${JSON.stringify(p, null, 2)}\n`);
      const r = runCli(dir, '--write', ...flags);
      expect(r.status).toBe(1);
      expect(r.stdout).toContain('plan, sheet: the pending plan is not the one on the approved sheet. Fix: run with --dry again, and show the owner the new sheet.');
      expect(existsSync(path.join(dir, 'roster.json'))).toBe(false);
      expect(existsSync(path.join(dir, 'art'))).toBe(false);
    };
    refused((p) => { p.items[1].row.name = 'Totally Other'; });
    refused((p) => { p.items[1].row.class = 'mage'; });
    refused((p) => { p.items[1].row.talent = p.items[1].row.talent === 'a' ? 'b' : 'a'; });
    refused((p) => { p.items[0].row.star = 5; }, '--allow-partial');
    // A row made from a copied pending folder and copied hashes.
    for (const n of ['card.webp', 'thumb.webp']) put(path.join(dir, 'pending', 'zzzq', n), readFileSync(path.join(dir, 'pending', 'ana', n)));
    refused((p) => { p.items.push({ ...p.items[0], row: { ...p.items[0].row, id: 'zzzq', name: 'Zzzq Vale' } }); });
    rmSync(path.join(dir, 'pending', 'zzzq'), { recursive: true });

    // The roster moved since the sheet was made, so the sheet is not the one for this write.
    writeFileSync(planFile, planText);
    put(path.join(dir, 'roster.json'), JSON.stringify([{ id: 'old', name: 'Old Vale', star: 3, race: 'elf', class: 'sword', accent: '#123456', talent: 'a', artStar: 3, src: '000000000000' }]));
    const moved = runCli(dir, '--write');
    expect(moved.status).toBe(1);
    expect(moved.stdout).toContain('not the one on the approved sheet');
    rmSync(path.join(dir, 'roster.json'));

    const ok = runCli(dir, '--write');
    expect(ok.stderr).toBe('');
    expect(ok.status).toBe(0);
    expect(JSON.parse(readFileSync(path.join(dir, 'roster.json'), 'utf8')).map((r: Row) => r.id)).toEqual(ids);
  }, 120_000);
});
