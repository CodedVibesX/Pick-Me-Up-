// The cast importer. Turns the list and the pictures Grok writes into roster
// rows and web images.
//
//   node scripts/import-cast.mjs --dry     check, convert into the pending folder, make a picture sheet
//   node scripts/import-cast.mjs --write   after the owner approves the sheet: write roster.json and copy the art
//
// Other flags: --manifest, --cards, --roster, --art, --pending, --sheets,
// --overrides, --report, --fix-file, --signatures, --cast, --codes,
// --redraw-record, --ffmpeg, --font (each takes a path), --correct <id> (may repeat),
// and --allow-partial.
// The dry run changes nothing in src or public. The write only takes rows a
// dry run left in the pending folder.

import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, rmdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  CARD, SHEET_COLUMNS, THUMB, WEIGHT_CAP, findFont, hasFfmpeg, hashFile, makeArt, makeSheet, planSheets, sha256, webpProblem,
} from './import-cast/art.mjs';
import { plural, renderFixFile, renderReport } from './import-cast/report.mjs';
import {
  applyToRoster, checkPending, manifestEntries, overridesById, planImport, readCastText, waveFailure, warningsFor,
} from './import-cast/rows.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const PATH_FLAGS = {
  manifest: 'scratch/grok-art/out200/cast-manifest.json',
  cards: 'scratch/grok-art/out200/cards',
  roster: 'src/data/roster.json',
  art: 'public/art/characters',
  pending: 'scratch/cast200/pending',
  sheets: 'scratch/cast200/sheets',
  overrides: 'scratch/cast200/overrides.json',
  report: 'scratch/cast200/import-report.md',
  'fix-file': 'scratch/grok-art/fix-for-grok.md',
  signatures: 'src/data/signatures.json',
  cast: 'src/data/cast.ts',
  codes: 'src/data/codes.json',
  'redraw-record': 'scratch/cast200/redraw-src.json',
};

/** Reads the command line. Paths given are read from the current folder; defaults from the project folder. */
export function parseArgs(argv, cwd = process.cwd()) {
  const opts = { dry: false, write: false, allowPartial: false, correct: [], ffmpeg: 'ffmpeg', font: null, errors: [] };
  for (const [key, rel] of Object.entries(PATH_FLAGS)) opts[key] = path.resolve(ROOT, rel);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const [flag, inline] = a.includes('=') ? [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)] : [a, undefined];
    const name = flag.replace(/^--/, '');
    const value = () => (inline !== undefined ? inline : argv[++i]);
    if (flag === '--dry') opts.dry = true;
    else if (flag === '--write') opts.write = true;
    else if (flag === '--allow-partial') opts.allowPartial = true;
    else if (flag === '--correct') {
      const v = value();
      if (v) opts.correct.push(v);
      else opts.errors.push('--correct needs an id');
    } else if (flag === '--ffmpeg') opts.ffmpeg = value();
    else if (flag === '--font') {
      const v = value();
      // --font none makes sheets with no labels, with the text list beside them.
      if (v) opts.font = v === 'none' ? 'none' : path.resolve(cwd, v);
      else opts.errors.push('--font needs a path, or none');
    }
    else if (Object.hasOwn(PATH_FLAGS, name) && flag.startsWith('--')) {
      const v = value();
      if (v) opts[name] = path.resolve(cwd, v);
      else opts.errors.push(`${flag} needs a path`);
    } else opts.errors.push(`unknown flag ${a}`);
  }
  if (opts.dry === opts.write) opts.errors.push('give exactly one of --dry or --write');
  const clash = pendingClash(opts);
  if (clash) opts.errors.push(`--pending must be a folder of its own, apart from ${clash}`);
  return opts;
}

/** True when the path child is the folder parent or sits somewhere inside it. */
export function isInside(child, parent) {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/**
 * What the pending folder overlaps, or null. The importer clears pictures out of
 * the pending folder, so it must never be, hold or sit inside a folder with real
 * files in it: the live art, the cards, the roster's folder, or the project's
 * src and public folders.
 */
export function pendingClash(opts) {
  const { pending } = opts;
  const apart = [
    ['the art folder', opts.art],
    ['the cards folder', opts.cards],
    ['the project src folder', path.join(ROOT, 'src')],
    ['the project public folder', path.join(ROOT, 'public')],
  ];
  for (const [what, dir] of apart) if (isInside(pending, dir) || isInside(dir, pending)) return what;
  if (isInside(opts.roster, pending)) return 'the roster\'s folder';
  if (isInside(ROOT, pending)) return 'the project folder';
  return null;
}

/** A problem with an input file, told in one plain line, with exit code 2. */
class InputError extends Error {}

/** A path to show in the report: inside the project it is relative, outside only the file name, so no user folder is shown. */
function shownPath(file) {
  const rel = path.relative(ROOT, file);
  if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) return rel.split(path.sep).join('/');
  return path.basename(file);
}

function parseJson(file) {
  const text = readFileSync(file, 'utf8');
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new InputError(`${shownPath(file)} is not valid JSON: ${String(error.message).replace(/\.$/, '')}`);
  }
}

function readJson(file, fallback) {
  if (!existsSync(file)) return fallback;
  return parseJson(file);
}

function writeText(file, text) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}

function writeJson(file, value) {
  writeText(file, `${JSON.stringify(value, null, 2)}\n`);
}

function loadShared(opts) {
  return {
    codes: parseJson(opts.codes),
    cast: readCastText(readFileSync(opts.cast, 'utf8')),
    roster: readJson(opts.roster, []),
    signatures: readJson(opts.signatures, []),
    overrides: overridesById(readJson(opts.overrides, {})),
    redrawSrc: readJson(opts['redraw-record'], {}),
  };
}

/**
 * The source picture for an entry: the file it names, else <id> with a picture
 * extension in the cards folder. Grok may write file as the whole path from the
 * project folder, as cards/<id>.jpg, or as <id>.jpg, so only the file name is
 * looked up, in the cards folder.
 */
export function pictureFinder(opts) {
  return (entry) => {
    const tries = [];
    // Only the file name is used, and only inside the cards folder, so a list
    // can never point the importer at a picture anywhere else on the disk.
    if (typeof entry.file === 'string' && entry.file.trim()) {
      const file = entry.file.trim().split('\\').join('/');
      tries.push(path.join(opts.cards, path.posix.basename(file)));
    }
    for (const ext of ['jpg', 'jpeg', 'png', 'webp']) tries.push(path.join(opts.cards, `${entry.id}.${ext}`));
    return tries.find((f) => existsSync(f) && statSync(f).isFile()) ?? null;
  };
}

function sizeTree(dir, base = dir, out = new Map()) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) sizeTree(full, base, out);
    else out.set(path.relative(base, full).split(path.sep).join('/'), st.size);
  }
  return out;
}

/** Bytes of the whole hero art folder once the pending pictures are in place. */
function artWeight(artDir, pendingDir, ids) {
  const sizes = sizeTree(artDir);
  for (const id of ids) {
    for (const name of [CARD.name, THUMB.name]) {
      const f = path.join(pendingDir, id, name);
      if (existsSync(f)) sizes.set(`${id}/${name}`, statSync(f).size);
    }
  }
  let total = 0;
  for (const n of sizes.values()) total += n;
  return total;
}

function weightFailure(weight) {
  if (weight <= WEIGHT_CAP) return null;
  return {
    kind: 'weight', id: 'art', key: 'size',
    line: `art, size: all hero art would weigh ${(weight / 1048576).toFixed(1)} MB, over the cap of 56 MB. Fix: ask the builder to lower the caps or split the page.`,
  };
}

/**
 * Removes the two pictures a dry run makes for one hero in the pending folder,
 * then the folder itself only if nothing else is left in it. A link put there
 * is removed as a link, so nothing it points at is touched.
 */
export function clearHeroDir(dir) {
  let st;
  try {
    st = lstatSync(dir);
  } catch {
    return;
  }
  if (st.isSymbolicLink()) {
    rmSync(dir, { recursive: true, force: true });
    return;
  }
  if (!st.isDirectory()) return;
  for (const name of [CARD.name, THUMB.name]) rmSync(path.join(dir, name), { force: true });
  if (readdirSync(dir).length === 0) rmdirSync(dir);
}

/** The pending plan as a dry run leaves it: an object holding two lists. */
function planShapeOk(plan) {
  return Boolean(plan) && typeof plan === 'object' && !Array.isArray(plan) && Array.isArray(plan.items) && Array.isArray(plan.redraws);
}

/** Removes only what an earlier dry run put in the pending folder, never anything else. */
function clearPending(pendingDir) {
  const planFile = path.join(pendingDir, 'plan.json');
  const old = readJson(planFile, null);
  if (!old) return;
  const items = Array.isArray(old.items) ? old.items : [];
  const redraws = Array.isArray(old.redraws) ? old.redraws : [];
  const ids = [...items.map((i) => i?.row?.id), ...redraws.map((r) => r?.id)];
  for (const id of ids) {
    if (typeof id === 'string' && /^[a-z][a-z0-9]*$/.test(id)) clearHeroDir(path.join(pendingDir, id));
  }
  rmSync(planFile, { force: true });
}

/** The name the sheets of the next wave share: wave, then the place of its first new row. */
function stemFor(roster) {
  return `wave-${String(roster.length + 1).padStart(3, '0')}`;
}

/** The line in the sheet list that ties the approved sheet to the pending plan. */
const SEAL = 'Plan check: ';

/** Removes the sheets and sheet list an earlier dry run left under this name, so no stale sheet is shown. */
function clearSheets(sheetsDir, stem) {
  if (!existsSync(sheetsDir)) return;
  const own = new RegExp(`^${stem}(-\\d+)?\\.jpg$|^${stem}\\.txt$`);
  for (const name of readdirSync(sheetsDir)) if (own.test(name)) rmSync(path.join(sheetsDir, name), { force: true });
}

function dry(opts, log) {
  const shared = loadShared(opts);
  if (!existsSync(opts.manifest)) {
    log(`No list at ${shownPath(opts.manifest)}. Nothing to import.`);
    return 2;
  }
  const entries = manifestEntries(parseJson(opts.manifest));
  // An empty list, or one under a key the importer does not know, must not pass as a clean wave.
  if (entries.length === 0) {
    log(`The list at ${shownPath(opts.manifest)} has no rows. It must be an array, or hold one under characters, cast, entries, heroes or rows.`);
    return 2;
  }
  const plan = planImport({
    entries, ...shared, correct: opts.correct, pictureFor: pictureFinder(opts), hashOf: hashFile,
  });
  const failures = [...plan.failures];

  clearPending(opts.pending);
  const toConvert = [...plan.items.filter((i) => i.artChanged).map((i) => ({ id: i.row.id, source: i.source })), ...plan.redraws];
  const ffmpegOk = toConvert.length === 0 || hasFfmpeg(opts.ffmpeg);
  const art = [];
  const badArt = new Set();
  const redo = [];
  if (!ffmpegOk) {
    failures.push({ kind: 'art', id: 'ffmpeg', key: 'tool', line: 'ffmpeg, tool: ffmpeg could not be run, so no picture was converted. Fix: install ffmpeg or give its path with the ffmpeg flag.' });
    for (const t of toConvert) badArt.add(t.id);
  } else {
    for (const t of toConvert) {
      try {
        const made = makeArt(opts.ffmpeg, t.source, path.join(opts.pending, t.id));
        if (made.ok) {
          art.push({ id: t.id, card: made.card, thumb: made.thumb });
          if (made.shape) redo.push({ id: t.id, line: `${t.id}, picture: ${made.shape}. Fix: send the picture again at ${CARD.width} by ${CARD.height} or larger, in the shape 2 to 3.` });
        } else {
          badArt.add(t.id);
          failures.push({ kind: 'art', id: t.id, key: 'file', line: `${t.id}, file: ${made.problem}. Fix: send a simpler picture, with less fine detail or noise.` });
        }
      } catch (error) {
        badArt.add(t.id);
        failures.push({ kind: 'art', id: t.id, key: 'file', line: `${t.id}, file: the picture could not be read. Fix: send the picture again as a plain JPEG.` });
      }
    }
  }
  for (const id of badArt) clearHeroDir(path.join(opts.pending, id));

  const items = plan.items.filter((i) => !badArt.has(i.row.id));
  const redraws = plan.redraws.filter((r) => !badArt.has(r.id));
  const wave = waveFailure(items, opts.allowPartial);
  if (wave) failures.push(wave);
  const rosterAfter = applyToRoster(shared.roster, items);
  const weight = artWeight(opts.art, opts.pending, [...items.map((i) => i.row.id), ...redraws.map((r) => r.id)]);
  const heavy = weightFailure(weight);
  if (heavy) failures.push(heavy);

  // The sheets the owner approves on a phone: at most 20 heroes each, 5 across,
  // each thumb labelled with its id and star when a font file is found.
  const sheets = [];
  let sheetNote = '';
  const tiles = [
    ...items.filter((i) => i.artChanged).map((i) => ({ id: i.row.id, star: i.row.star })),
    ...redraws.map((r) => ({ id: r.id, star: r.star, redraw: true })),
  ];
  const stem = stemFor(shared.roster);
  clearSheets(opts.sheets, stem);
  const list = [];
  if (tiles.length > 0 && ffmpegOk) {
    const font = opts.font === 'none' ? null : findFont(opts.font, (f) => existsSync(f) && statSync(f).isFile());
    for (const page of planSheets(tiles, stem)) {
      const jpg = path.join(opts.sheets, page.name);
      makeSheet(opts.ffmpeg, page.tiles.map((t) => ({ ...t, file: path.join(opts.pending, t.id, THUMB.name) })), jpg, font);
      sheets.push({ path: shownPath(jpg), ids: page.tiles.map((t) => t.id) });
      page.tiles.forEach((t, i) => list.push(`${page.name}, row ${Math.floor(i / SHEET_COLUMNS) + 1}, place ${(i % SHEET_COLUMNS) + 1}: ${t.id}`));
    }
    if (!font) sheetNote = `No font file was found, so the sheets have no labels. The ids are in ${stem}.txt beside them. Give a font with the font flag to label them.`;
  }

  // The hash of each finished file goes in the plan, so the write can tell that
  // the pictures are still the ones on the approved sheet.
  const madeById = new Map(art.map((a) => [a.id, { card: a.card.sha, thumb: a.thumb.sha }]));
  const planWritten = items.length > 0 || redraws.length > 0;
  let seal = '';
  if (planWritten) {
    const planText = `${JSON.stringify({
      items: items.map((i) => ({ action: i.action, row: i.row, artChanged: i.artChanged, ...(i.artChanged ? { art: madeById.get(i.row.id) } : {}) })),
      redraws: redraws.map((r) => ({ id: r.id, src: r.src, art: madeById.get(r.id) })),
    }, null, 2)}\n`;
    writeText(path.join(opts.pending, 'plan.json'), planText);
    // The hash of the plan goes beside the sheet the owner approves. The write
    // takes the plan only while it still has this hash, so no row can be
    // changed, added or removed by hand between the sheet and the write.
    seal = sha256(Buffer.from(planText));
  }
  if (list.length > 0 || planWritten) {
    const head = list.length > 0 ? `Picture sheets for ${stem}, left to right, top to bottom:` : `No pictures to show for ${stem}.`;
    writeText(path.join(opts.sheets, `${stem}.txt`), [head, ...list, ...(seal ? [`${SEAL}${seal}`] : [])].join('\n') + '\n');
  }

  const report = renderReport({
    mode: 'dry', plan: { ...plan, items, redraws }, roster: rosterAfter, failures, codes: shared.codes,
    warnings: [
      ...warningsFor(rosterAfter, shared.signatures, plan.corrected, { unusedOverrides: plan.unusedOverrides, redraws }),
      ...redo.map((r) => `Picture to draw again: ${r.line}`),
    ],
    art, weight, weightCap: WEIGHT_CAP, sheets, sheetNote,
    written: planWritten
      ? `Nothing in src or public was changed. ${failures.length > 0 ? `${plural(items.length + redraws.length, 'hero', 'heroes')} passed and wait in the plan. The rows that failed are not in the plan: they are in the fix file. ` : ''}Run with --write once the owner approves the sheet. Plan check: ${seal.slice(0, 12)}.`
      : 'Nothing in src or public was changed. Nothing is left pending, so there is nothing to write.',
  });
  writeText(opts.report, report);
  writeText(opts['fix-file'], renderFixFile(failures, redo, path.basename(opts.manifest)));
  log(report);
  return failures.length === 0 ? 0 : 1;
}

function write(opts, log) {
  const shared = loadShared(opts);
  const planFile = path.join(opts.pending, 'plan.json');
  if (!existsSync(planFile)) {
    log('Nothing is pending. Run with --dry first, and write only after the owner approves the sheet.');
    return 1;
  }
  const planText = readFileSync(planFile);
  const pending = parseJson(planFile);
  // Anything but the two lists a dry run writes is refused before any check, so
  // nothing is copied and no row is dropped without a word.
  if (!planShapeOk(pending)) {
    log('Nothing was written. The pending plan is not as a dry run left it. Fix: run with --dry again.');
    return 1;
  }
  const failures = [];
  // The plan must be the very one whose hash sits beside the approved sheet.
  const sheetList = path.join(opts.sheets, `${stemFor(shared.roster)}.txt`);
  const sealLine = existsSync(sheetList) ? readFileSync(sheetList, 'utf8').split(/\r?\n/).find((l) => l.startsWith(SEAL)) : undefined;
  if (sealLine === undefined || sealLine.slice(SEAL.length).trim() !== sha256(planText)) {
    failures.push({
      kind: 'bad_plan', id: 'plan', key: 'sheet',
      line: 'plan, sheet: the pending plan is not the one on the approved sheet. Fix: run with --dry again, and show the owner the new sheet.',
    });
  }
  const checked = checkPending({
    items: pending.items, redraws: pending.redraws, codes: shared.codes, cast: shared.cast, roster: shared.roster, correct: opts.correct,
  });
  failures.push(...checked.failures);
  // Each picture must still be the file the dry run made and the owner saw on the sheet.
  const artOk = (id, hashes) => {
    for (const [key, size] of [['card', CARD], ['thumb', THUMB]]) {
      const file = path.join(opts.pending, id, size.name);
      if (!existsSync(file)) {
        failures.push({ kind: 'art', id, key: 'file', line: `${id}, file: the pending ${size.name} is missing. Fix: run with --dry again.` });
        return false;
      }
      const buffer = readFileSync(file);
      const want = hashes?.[key];
      if (typeof want !== 'string' || sha256(buffer) !== want) {
        failures.push({ kind: 'art', id, key: 'file', line: `${id}, file: the pending ${size.name} is not the one the dry run made. Fix: run with --dry again.` });
        return false;
      }
      const problem = webpProblem(buffer, size);
      if (problem) {
        failures.push({ kind: 'art', id, key: 'file', line: `${id}, file: ${problem}. Fix: run with --dry again.` });
        return false;
      }
    }
    return true;
  };
  const items = checked.items.filter((i) => !i.artChanged || artOk(i.row.id, i.art));
  const redraws = checked.redraws.filter((r) => artOk(r.id, r.art));
  const wave = waveFailure(items, opts.allowPartial);
  if (wave) failures.push(wave);
  const weight = artWeight(opts.art, opts.pending, [...items.filter((i) => i.artChanged).map((i) => i.row.id), ...redraws.map((r) => r.id)]);
  const heavy = weightFailure(weight);
  if (heavy) failures.push(heavy);

  const plan = { items, redraws, unchanged: [], fixes: [], kept: [], corrected: [], notDone: { planned: [], failed: [], other: [] } };
  if (failures.length > 0) {
    const report = renderReport({
      mode: 'write', plan, roster: shared.roster, failures, codes: shared.codes, warnings: [], art: [], weight, weightCap: WEIGHT_CAP,
      written: 'Nothing was written, because something failed.',
    });
    writeText(opts.report, report);
    log(report);
    return 1;
  }

  for (const id of [...items.filter((i) => i.artChanged).map((i) => i.row.id), ...redraws.map((r) => r.id)]) {
    const to = path.join(opts.art, id);
    mkdirSync(to, { recursive: true });
    for (const n of [CARD.name, THUMB.name]) copyFileSync(path.join(opts.pending, id, n), path.join(to, n));
  }
  const rosterAfter = applyToRoster(shared.roster, items);
  writeJson(opts.roster, rosterAfter);
  if (redraws.length > 0) {
    const record = { ...shared.redrawSrc };
    for (const r of redraws) record[r.id] = r.src;
    writeJson(opts['redraw-record'], record);
  }
  clearPending(opts.pending);

  const report = renderReport({
    mode: 'write', plan, roster: rosterAfter, failures, codes: shared.codes,
    warnings: warningsFor(rosterAfter, shared.signatures, [], { redraws }), art: [], weight, weightCap: WEIGHT_CAP,
    written: `Wrote ${items.length} rows to the roster and the art of ${items.filter((i) => i.artChanged).length + redraws.length} heroes.`,
  });
  writeText(opts.report, report);
  log(report);
  return 0;
}

/** Runs the importer. Returns the exit code. */
export function main(argv, log = console.log) {
  const opts = parseArgs(argv);
  if (opts.errors.length > 0) {
    for (const e of opts.errors) log(`Error: ${e}.`);
    log('Use --dry to check and convert, or --write to write what a dry run left pending.');
    return 2;
  }
  try {
    return opts.dry ? dry(opts, log) : write(opts, log);
  } catch (error) {
    if (!(error instanceof InputError)) throw error;
    log(`${error.message}.`);
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)));
