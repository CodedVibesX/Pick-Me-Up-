// Pure rules of the cast importer: reading the manifest, reading each entry into
// a roster row, checking it, applying the owner's overrides, the lock on rows
// already in the game, and the append only update of the roster.
// Nothing here touches the disk, so every rule can be tested from fixture rows.

import { CLASS_ALIASES, RACE_ALIASES, readAccent, readCode } from './aliases.mjs';

/** The stars a hero may have. A card may still have been drawn at any star from 1 to 5: see ART_STARS. */
export const STARS = [3, 4, 5];
/** The stars a card may have been drawn at. A card drawn at another star than the hero's is listed to redraw. */
export const ART_STARS = [1, 2, 3, 4, 5];
/** The planned number of heroes at each star, for a warning only. */
export const STAR_PLAN = { 3: 165, 4: 25, 5: 10 };
export const ID_PATTERN = /^[a-z][a-z0-9]*$/;
/** The longest id a row may take, so the id still fits under its thumb on the picture sheet. */
export const ID_MAX = 14;
/** The src of a row: the first 12 characters of the sha256 of its source picture. */
export const SRC_PATTERN = /^[0-9a-f]{12}$/;
export const ACCENT_PATTERN = /^#[0-9a-f]{6}$/;
/** The statuses a manifest entry may have. Only done is imported. */
export const STATUSES = ['done', 'planned', 'failed'];
/** Ids no row may take: the kit prefix, and the warden's art folder. */
export const RESERVED_IDS = ['cls', 'warden'];
/** The only keys a row may change once it is in the roster. */
export const LOCK_FREE = ['race', 'accent', 'artStar', 'src'];
/** Keys compared by the lock. Any other key is either free or kept from the roster. */
export const LOCKED_KEYS = ['name', 'star', 'class', 'talent', 'age'];
/** Keys an owner override may set. */
export const OVERRIDE_KEYS = ['name', 'star', 'race', 'class', 'accent', 'age', 'talent'];
/** Key order of a written roster row. */
export const ROW_ORDER = ['id', 'name', 'star', 'race', 'class', 'accent', 'talent', 'artStar', 'src', 'age', 'signature', 'retired'];

/** Failure kinds, each with the heading the report uses. */
export const KINDS = {
  bad_status: 'Status not done, planned or failed',
  bad_id: 'Id not allowed',
  duplicate_id: 'Id used twice in the list',
  bad_redraw: 'Redraw not written as true',
  taken_id: 'Id taken by a first hero',
  redraw_name: 'Redraw with a different name',
  redraw_unknown: 'Redraw of a hero that is not one of the first twelve',
  bad_name: 'Name not allowed',
  duplicate_name: 'Name already used',
  bad_star: 'Star out of range',
  unknown_race: 'Unknown race',
  unknown_class: 'Unknown class',
  role_mismatch: 'Role does not match the class',
  bad_accent: 'Accent not a hex color',
  bad_age: 'Age not allowed',
  bad_talent: 'Talent not a or b',
  missing_picture: 'Picture missing',
  same_picture: 'Same picture as another hero',
  locked: 'Locked hero changed',
  wave: 'Wave misses a star',
  art: 'Art could not be made',
  weight: 'Art too heavy',
  bad_plan: 'Pending plan not as a dry run left it',
};

/**
 * Given names the game gives to spare hands. A hero with one could stand in the Hall beside a spare hand
 * of the same name. A test keeps this list in step with SPARE_GIVEN in src/engine/summon.ts.
 */
export const SPARE_GIVEN = ['Odo', 'Bryn', 'Calla', 'Dunn', 'Effie', 'Garrick', 'Hale', 'Ilsa', 'Jory', 'Kerr', 'Lowen', 'Maud', 'Nell', 'Perrin', 'Quill', 'Reeve', 'Sorley', 'Tam', 'Una', 'Wick', 'Yarrow', 'Zell'];
/** The warden's name. A test keeps it in step with WARDEN in src/ui/content.ts. */
export const WARDEN_GIVEN = 'Sorrel';

/** Why the game keeps a first name for itself, or null when a hero may take it. */
export function keptFirstName(name) {
  const first = String(name).split(' ')[0].toLowerCase();
  if (SPARE_GIVEN.some((g) => g.toLowerCase() === first)) return 'the game gives that first name to its spare hands';
  if (WARDEN_GIVEN.toLowerCase() === first) return 'that is the name of the warden';
  return null;
}

/** A name: words of the letters A to Z, joined by single spaces. The game's own check asks the same. */
export const NAME_PATTERN = /^[A-Za-z]+( [A-Za-z]+)*$/;

/** Small joining words that stay lower case inside a name, as in Sable of the Reeds. */
export const JOINING_WORDS = ['of', 'the', 'and', 'in', 'on', 'at', 'by', 'from', 'under', 'over', 'to'];

const keepsLower = (w, i) => i > 0 && JOINING_WORDS.includes(w);

/** True when a name is letters in words joined by single spaces, each word starting with a capital but a joining word inside the name. */
export function isNameOk(name) {
  if (typeof name !== 'string' || !NAME_PATTERN.test(name)) return false;
  return name.split(' ').every((w, i) => keepsLower(w, i) || w[0] === w[0].toUpperCase());
}

/** Each word of a name with its first letter made a capital, the rest left as written. A joining word inside the name stays as it is. */
export function capitalWords(name) {
  return name.split(' ').map((w, i) => (keepsLower(w, i) ? w : w[0].toUpperCase() + w.slice(1))).join(' ');
}

const FIX_NEW_CHARACTER = 'make a new character instead, or ask the builder for a correction';

/** The talent letter: the sum of the character codes of the id, odd is b, even is a. */
export function talentOf(id) {
  let sum = 0;
  for (const ch of id) sum += ch.codePointAt(0);
  return sum % 2 === 1 ? 'b' : 'a';
}

/**
 * Reads the ids, names and stars of the first heroes from the text of
 * src/data/cast.ts, without loading TypeScript. Skill ids always hold an
 * underscore, so only hero ids match the pattern. The star is the first one
 * after the name and before the next id, so a skill's numbers are never read.
 */
export function readCastText(text) {
  const out = [];
  const seen = new Set();
  const re = /["']?id["']?\s*:\s*["']([^"']+)["']\s*,\s*["']?name["']?\s*:\s*["']([^"']+)["']/g;
  const matches = [...text.matchAll(re)];
  matches.forEach((m, i) => {
    const [, id, name] = m;
    if (!ID_PATTERN.test(id) || seen.has(id)) return;
    seen.add(id);
    const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
    const starMatch = /["']?star["']?\s*:\s*(\d+)/.exec(text.slice(m.index + m[0].length, end));
    const star = starMatch ? Number(starMatch[1]) : undefined;
    out.push({ id, name, ...(isStar(star) ? { star } : {}) });
  });
  return out;
}

/** The list of entries in a manifest, whether it is an array or an object holding one. */
export function manifestEntries(json) {
  if (Array.isArray(json)) return json;
  if (json && typeof json === 'object') {
    for (const key of ['characters', 'cast', 'entries', 'heroes', 'rows']) {
      if (Array.isArray(json[key])) return json[key];
    }
  }
  return [];
}

/**
 * Splits manifest entries by status. Only "done" is imported; the rest are only
 * counted and named. A status in other case or with spaces, such as "Done", is
 * read and listed as fixed. A status that is none of the three goes to unknown,
 * so it can be sent back to Grok rather than skipped in silence.
 */
export function splitByStatus(entries) {
  const done = [];
  const planned = [];
  const failed = [];
  const other = [];
  const unknown = [];
  const fixes = [];
  for (const e of entries) {
    if (!e || typeof e !== 'object') continue;
    const label = typeof e.id === 'string' && e.id ? e.id : '(no id)';
    const status = typeof e.status === 'string' ? e.status.trim().toLowerCase() : e.status;
    if (STATUSES.includes(status) && status !== e.status) fixes.push(`${label}, status: ${shown(e.status)} read as ${status}`);
    if (status === 'done') done.push(e);
    else if (status === 'planned') planned.push(label);
    else if (status === 'failed') failed.push(label);
    else {
      other.push(label);
      unknown.push({ id: label, status: e.status });
    }
  }
  return { done, planned, failed, other, unknown, fixes };
}

/** The owner's overrides as a map from id to the keys it sets. An array of rows or an object by id both work. */
export function overridesById(json) {
  const out = {};
  if (Array.isArray(json)) {
    for (const o of json) if (o && typeof o.id === 'string') out[o.id] = { ...o };
  } else if (json && typeof json === 'object') {
    for (const [id, o] of Object.entries(json)) if (o && typeof o === 'object') out[id] = { ...o };
  }
  for (const o of Object.values(out)) delete o.id;
  return out;
}

function line(id, key, problem, fix) {
  return `${id}, ${key}: ${problem}. Fix: ${fix}.`;
}

function fail(kind, id, key, problem, fix) {
  return { kind, id, key, line: line(id, key, problem, fix) };
}

function shown(value) {
  if (value === undefined) return 'nothing';
  return JSON.stringify(value);
}

/**
 * Reads one manifest entry (with the owner's override laid over it) into a
 * candidate row. Only known keys are read, so "look", "prompt" and anything
 * else Grok writes never travel further. Returns the candidate, the aliases it
 * applied as plain lines, and the failures it found.
 */
export function readEntry(entry, codes, override = {}) {
  const id = entry.id;
  const fixes = [];
  const failures = [];
  const merged = { ...entry };
  for (const key of OVERRIDE_KEYS) if (Object.hasOwn(override, key)) merged[key] = override[key];
  // An owner's class change makes the role follow the class, so the old role is dropped.
  if (Object.hasOwn(override, 'class')) delete merged.role;

  const out = { id };

  const spaced = typeof merged.name === 'string' ? merged.name.trim().replace(/\s+/g, ' ') : merged.name;
  if (typeof spaced !== 'string' || !NAME_PATTERN.test(spaced)) {
    failures.push(fail('bad_name', id, 'name', `${shown(merged.name)} must be the letters A to Z and spaces only`,
      'write the name with the letters A to Z and single spaces, with no accents, dashes or other marks'));
  } else {
    if (spaced !== merged.name) fixes.push(`${id}, name: extra spaces taken out`);
    // A name is shown as a proper name, so each word starts with a capital.
    const name = capitalWords(spaced);
    if (name !== spaced) fixes.push(`${id}, name: ${shown(spaced)} read as ${name}`);
    out.name = name;
  }

  let star = merged.star;
  if (typeof star === 'string' && /^\s*[1-5]\s*$/.test(star)) {
    fixes.push(`${id}, star: ${shown(star)} read as ${Number(star)}`);
    star = Number(star);
  }
  if (!isStar(star)) {
    failures.push(fail('bad_star', id, 'star', `${shown(merged.star)} is not a star of 3, 4 or 5`, 'set star to 3, 4 or 5'));
  } else out.star = star;

  // The star the card was drawn at is Grok's star, before any owner override.
  let drawn = entry.star;
  if (typeof drawn === 'string' && /^\s*[1-5]\s*$/.test(drawn)) drawn = Number(drawn);
  out.artStar = isArtStar(drawn) ? drawn : out.star;

  const race = readCode(merged.race, codes.races, RACE_ALIASES, codes.races);
  if (!race) {
    failures.push(fail('unknown_race', id, 'race', `${shown(merged.race)} is not a known race`,
      `use one of ${Object.keys(codes.races).join(', ')}`));
  } else {
    if (race.fixed) fixes.push(`${id}, race: ${shown(merged.race)} read as ${race.code}`);
    out.race = race.code;
  }

  const cls = readCode(merged.class, codes.classes, CLASS_ALIASES, codes.classWords);
  if (!cls) {
    failures.push(fail('unknown_class', id, 'class', `${shown(merged.class)} is not a known class`,
      `use one of ${Object.keys(codes.classes).join(', ')}`));
  } else {
    if (cls.fixed) fixes.push(`${id}, class: ${shown(merged.class)} read as ${cls.code}`);
    out.class = cls.code;
    const role = codes.classes[cls.code];
    if (merged.role === undefined || merged.role === null || merged.role === '') {
      // Role is not stored in a row; the class sets it. A missing role is no fault.
    } else if (typeof merged.role !== 'string' || merged.role.trim().toLowerCase() !== role) {
      failures.push(fail('role_mismatch', id, 'role', `${shown(merged.role)} does not fit class ${cls.code}, which is ${role}`,
        `set role to ${role}, or pick a class that fits the role`));
    }
  }

  const accent = readAccent(merged.accent);
  if (!accent) {
    failures.push(fail('bad_accent', id, 'accent', `${shown(merged.accent)} is not a hex color`, 'write the accent as a hex color like #b5651d'));
  } else {
    if (accent.fixed) fixes.push(`${id}, accent: ${shown(merged.accent)} read as ${accent.hex}`);
    out.accent = accent.hex;
  }

  if (merged.age !== undefined && merged.age !== null && merged.age !== '') {
    let age = merged.age;
    if (typeof age === 'string' && /^\s*\d+\s*$/.test(age)) {
      fixes.push(`${id}, age: ${shown(age)} read as ${Number(age)}`);
      age = Number(age);
    }
    // Every hero in the game is an adult, as the summon tests already require.
    if (!Number.isInteger(age) || age < 20) {
      failures.push(fail('bad_age', id, 'age', `${shown(merged.age)} is not a whole number of 20 or more`, 'give an age of 20 or more, or leave age out'));
    } else out.age = age;
  }

  if (Object.hasOwn(override, 'talent')) {
    if (override.talent !== 'a' && override.talent !== 'b') {
      failures.push(fail('bad_talent', id, 'talent', `${shown(override.talent)} is not a or b`, 'set talent in the overrides to a or b'));
    } else out.talent = override.talent;
  }

  // A failure on a key the owner's override set is the owner's to fix, not Grok's.
  for (const f of failures) if (Object.hasOwn(override, f.key)) f.fromOverride = true;

  return { candidate: out, fixes, failures };
}

/**
 * Lays a row's keys out in the written order, dropping anything unknown.
 * @param {Record<string, any>} row
 * @returns {Record<string, any>}
 */
export function orderRow(row) {
  const out = {};
  for (const key of ROW_ORDER) if (row[key] !== undefined) out[key] = row[key];
  return out;
}

const lower = (s) => String(s).toLowerCase();

/** Full names already used, lower case, to the id that holds each: the first heroes and the roster. */
function takenNameMap(cast, roster, skipId) {
  const out = new Map();
  for (const h of cast) out.set(lower(h.name), h.id);
  for (const r of roster) if (typeof r.name === 'string' && r.id !== skipId) out.set(lower(r.name), r.id);
  return out;
}

/** The first word of each first hero's name, lower case, to that hero. The plan keeps these names for the twelve. */
function firstNameMap(cast) {
  const out = new Map();
  for (const h of cast) out.set(lower(h.name.split(' ')[0]), h);
  return out;
}

/** A hero's star: 3, 4 or 5. */
const isStar = (n) => STARS.includes(n);
/** The star a card was drawn at: 1 to 5. */
const isArtStar = (n) => ART_STARS.includes(n);

/**
 * Every way a stored row breaks the shape of a roster row. Used on the pending
 * plan before a write, because that file sits on disk between the dry run and
 * the write and may have been changed by hand.
 */
export function rowProblems(row, codes) {
  const bad = (kind, key, problem) => fail(kind, typeof row?.id === 'string' ? row.id : shown(row?.id), key, problem, FIX_PLAN);
  if (!row || typeof row !== 'object') return [bad('bad_plan', 'row', 'a pending row is not an object')];
  const out = [];
  if (typeof row.id !== 'string' || !ID_PATTERN.test(row.id) || row.id.length > ID_MAX || RESERVED_IDS.includes(row.id)) out.push(bad('bad_id', 'id', `${shown(row.id)} is not an id a row may take`));
  if (!isNameOk(row.name)) out.push(bad('bad_name', 'name', `${shown(row.name)} is not a name of capitalised words`));
  if (!isStar(row.star)) out.push(bad('bad_star', 'star', `${shown(row.star)} is not a star of 3, 4 or 5`));
  if (!isArtStar(row.artStar)) out.push(bad('bad_star', 'artStar', `${shown(row.artStar)} is not a star from 1 to 5`));
  if (typeof row.race !== 'string' || !Object.hasOwn(codes.races, row.race)) out.push(bad('unknown_race', 'race', `${shown(row.race)} is not a race code`));
  if (typeof row.class !== 'string' || !Object.hasOwn(codes.classes, row.class)) out.push(bad('unknown_class', 'class', `${shown(row.class)} is not a class code`));
  if (typeof row.accent !== 'string' || !ACCENT_PATTERN.test(row.accent)) out.push(bad('bad_accent', 'accent', `${shown(row.accent)} is not a hex color`));
  if (row.talent !== 'a' && row.talent !== 'b') out.push(bad('bad_talent', 'talent', `${shown(row.talent)} is not a or b`));
  if (typeof row.src !== 'string' || !SRC_PATTERN.test(row.src)) out.push(bad('bad_plan', 'src', `${shown(row.src)} is not a picture hash`));
  if (row.age !== undefined && (!Number.isInteger(row.age) || row.age < 20)) out.push(bad('bad_age', 'age', `${shown(row.age)} is not a whole number of 20 or more`));
  if (row.retired !== undefined && typeof row.retired !== 'boolean') out.push(bad('bad_plan', 'retired', `${shown(row.retired)} is not true or false`));
  return out;
}

const FIX_PLAN = 'run with --dry again, and do not change the pending plan by hand';

/**
 * Checks the pending plan again just before a write: every row's shape, the
 * taken ids and names, the lock against the roster as it is now, and that a row
 * whose picture did not change keeps the picture it had. Pure; the art files
 * are checked by the caller.
 *
 * input: { items, redraws, codes, cast, roster, correct }
 * Returns { items (each with action), redraws, failures }.
 */
export function checkPending(input) {
  const { codes, cast, roster, correct = [] } = input;
  const items = Array.isArray(input.items) ? input.items : [];
  const redraws = Array.isArray(input.redraws) ? input.redraws : [];
  const correctSet = new Set(correct);
  const castById = new Map(cast.map((h) => [h.id, h]));
  const castFirstNames = firstNameMap(cast);
  const rosterById = new Map(roster.map((r) => [r.id, r]));
  const failures = [];
  const okItems = [];
  const seen = new Set();
  const pendingNames = new Map();

  for (const item of items) {
    const row = item?.row;
    const problems = rowProblems(row, codes);
    if (problems.length > 0) {
      failures.push(...problems);
      continue;
    }
    const { id } = row;
    const planFail = (kind, key, problem, fix = FIX_PLAN) => failures.push(fail(kind, id, key, problem, fix));
    if (castById.has(id)) {
      planFail('taken_id', 'id', `id ${id} is taken by ${castById.get(id).name}`);
      continue;
    }
    if (seen.has(id)) {
      planFail('duplicate_id', 'id', 'this id is in the pending plan more than once');
      continue;
    }
    seen.add(id);

    const taken = takenNameMap(cast, roster, id);
    const holder = taken.get(lower(row.name)) ?? pendingNames.get(lower(row.name));
    const firstHero = castFirstNames.get(lower(row.name.split(' ')[0]));
    if (holder !== undefined) {
      planFail('duplicate_name', 'name', `${row.name} is already the name of ${holder}`);
      continue;
    }
    if (firstHero) {
      planFail('duplicate_name', 'name', `${row.name} uses the first name of ${firstHero.name}, one of the first twelve`);
      continue;
    }
    const kept = keptFirstName(row.name);
    if (kept) {
      planFail('duplicate_name', 'name', `${row.name} cannot be used, because ${kept}`);
      continue;
    }

    const before = rosterById.get(id);
    if (!before) {
      if (item.artChanged !== true) {
        planFail('bad_plan', 'file', 'a new hero must come with a new picture');
        continue;
      }
      // A dry run never writes these on a new hero: a signature comes from its
      // own file, and only the builder retires a hero already in the game.
      const extra = ['signature', 'retired'].filter((k) => row[k] !== undefined);
      if (extra.length > 0) {
        for (const k of extra) planFail('bad_plan', k, `a new hero cannot come with ${k} in the pending plan`);
        continue;
      }
    } else {
      // The roster may have moved since the dry run, so the lock is checked again.
      // Every key that is not free must be just as it is in the roster.
      if (!correctSet.has(id)) {
        const bad = ROW_ORDER.filter((k) => !LOCK_FREE.includes(k) && JSON.stringify(row[k]) !== JSON.stringify(before[k]));
        if (bad.length > 0) {
          for (const k of bad) {
            planFail('locked', k, `this hero is already in the game, so ${k} cannot change`, FIX_NEW_CHARACTER);
          }
          continue;
        }
      }
      if (item.artChanged !== true && (row.src !== before.src || row.artStar !== before.artStar)) {
        planFail('bad_plan', 'src', 'the picture did not change, so src and artStar must stay as they are in the roster');
        continue;
      }
    }
    pendingNames.set(lower(row.name), id);
    okItems.push({ ...item, row, action: before ? 'changed' : 'new' });
  }

  const okRedraws = [];
  const seenRedraws = new Set();
  for (const r of redraws) {
    const id = typeof r?.id === 'string' ? r.id : shown(r?.id);
    if (!castById.has(id)) {
      failures.push(fail('redraw_unknown', id, 'redraw', 'a pending redraw is not one of the first twelve', FIX_PLAN));
      continue;
    }
    if (typeof r.src !== 'string' || !SRC_PATTERN.test(r.src)) {
      failures.push(fail('bad_plan', id, 'src', `${shown(r.src)} is not a picture hash`, FIX_PLAN));
      continue;
    }
    if (seenRedraws.has(id)) {
      failures.push(fail('duplicate_id', id, 'id', 'this redraw is in the pending plan more than once', FIX_PLAN));
      continue;
    }
    seenRedraws.add(id);
    okRedraws.push(r);
  }
  return { items: okItems, redraws: okRedraws, failures };
}

/**
 * Plans one import. Pure: the caller passes in how to find a picture and how to
 * hash it. Returns what would be written, and every failure with its fix line.
 *
 * input: {
 *   entries,      manifest entries (any status)
 *   codes,        the contents of src/data/codes.json
 *   cast,         [{ id, name }] for the first heroes
 *   roster,       current rows of roster.json
 *   overrides,    map from id to override keys
 *   signatures,   rows of signatures.json
 *   correct,      ids let through the lock
 *   pictureFor,   (entry) => path or null
 *   hashOf,       (path) => first 12 characters of the sha256
 *   redrawSrc,    map from first hero id to the src of its last imported redraw
 * }
 */
export function planImport(input) {
  const { entries, codes, cast, roster, overrides = {}, correct = [], pictureFor, hashOf, redrawSrc = {} } = input;
  const correctSet = new Set(correct);
  const { done, planned, failed, other, unknown, fixes: statusFixes } = splitByStatus(entries);
  const castById = new Map(cast.map((h) => [h.id, h]));
  const rosterById = new Map(roster.map((r) => [r.id, r]));
  const seenIds = new Set();
  const takenNames = takenNameMap(cast, roster);
  const castFirstNames = firstNameMap(cast);

  const items = [];
  const redraws = [];
  const unchanged = [];
  const failures = [];
  const fixes = [...statusFixes];
  const corrected = [];
  const usedOverrides = new Set();

  // Who holds each picture: the roster, the redraws already imported, then each
  // row of this list in order. A later hero drawn from a picture someone else
  // holds would look the same in the game, so it fails and goes back to Grok.
  const srcHolder = new Map();
  for (const r of roster) if (typeof r.src === 'string' && !srcHolder.has(r.src)) srcHolder.set(r.src, r.id);
  for (const [heroId, src] of Object.entries(redrawSrc)) if (typeof src === 'string' && !srcHolder.has(src)) srcHolder.set(src, heroId);
  const samePicture = (id, src) => {
    const holder = srcHolder.get(src);
    if (holder !== undefined && holder !== id) {
      failures.push(fail('same_picture', id, 'picture', `the same picture as ${holder}`, `draw a picture of its own for ${id}`));
      return true;
    }
    srcHolder.set(src, id);
    return false;
  };

  for (const u of unknown) {
    failures.push(fail('bad_status', u.id, 'status', `${shown(u.status)} is not done, planned or failed`, 'set status to done, planned or failed'));
  }

  // An id that is in the list more than once fails on every copy, since there
  // is no way to know which copy was meant.
  const idCount = new Map();
  for (const e of done) if (typeof e.id === 'string') idCount.set(e.id, (idCount.get(e.id) ?? 0) + 1);

  for (const entry of done) {
    const rawId = entry.id;
    const id = typeof rawId === 'string' ? rawId : shown(rawId);
    if (typeof rawId !== 'string' || !ID_PATTERN.test(rawId)) {
      failures.push(fail('bad_id', id, 'id', `${shown(rawId)} must be lowercase letters and digits, starting with a letter, with no spaces, dashes or underscores`,
        'use the first name in lowercase letters'));
      continue;
    }
    if (rawId.length > ID_MAX) {
      failures.push(fail('bad_id', id, 'id', `${shown(rawId)} is longer than ${ID_MAX} letters, so it cannot be read on the picture sheet`,
        'use a shorter first name'));
      continue;
    }
    if (RESERVED_IDS.includes(rawId)) {
      failures.push(fail('bad_id', id, 'id', `${shown(rawId)} is kept for the game itself`, 'give this character another first name'));
      continue;
    }
    const firstCopy = !seenIds.has(id);
    seenIds.add(id);
    if (idCount.get(id) > 1) {
      // One line for the id, however many copies, so Grok reads it as one problem.
      if (firstCopy) {
        failures.push(fail('duplicate_id', id, 'id', `this id is in the list ${idCount.get(id)} times, so no copy is taken`,
          'give each of them its own first name, or remove the extra entries'));
      }
      continue;
    }
    if (entry.redraw !== undefined && entry.redraw !== null && typeof entry.redraw !== 'boolean') {
      failures.push(fail('bad_redraw', id, 'redraw', `${shown(entry.redraw)} is not true or false`,
        'write redraw as true, with no quotes, or leave it out'));
      continue;
    }

    // The first heroes: art only, and only as a redraw that keeps the name.
    const first = castById.get(id);
    if (entry.redraw === true || first) {
      if (!first) {
        failures.push(fail('redraw_unknown', id, 'redraw', 'redraw is only for the first twelve heroes', 'remove redraw, or use the id of one of the first twelve'));
        continue;
      }
      if (entry.redraw !== true) {
        failures.push(fail('taken_id', id, 'id', `id ${id} is taken by ${first.name}`, 'give this character another first name'));
        continue;
      }
      if (entry.name !== first.name) {
        failures.push(fail('redraw_name', id, 'name', `a redraw must keep the name ${first.name}, not ${shown(entry.name)}`, `set name to ${first.name}`));
        continue;
      }
      const source = pictureFor(entry);
      if (!source) {
        failures.push(fail('missing_picture', id, 'file', 'no picture was found for this id', 'write the picture into the cards folder and name it in file'));
        continue;
      }
      const src = hashOf(source);
      if (redrawSrc[id] === src) {
        unchanged.push(id);
        continue;
      }
      if (samePicture(id, src)) continue;
      // The star is only for the label on the picture sheet, and it is the
      // hero's own star, so the owner judges the card against the right frame.
      // A redraw changes no row.
      const wrote = typeof entry.star === 'string' && /^\s*\d+\s*$/.test(entry.star) ? Number(entry.star) : entry.star;
      redraws.push({
        id, name: first.name, source, src,
        ...(isStar(first.star) ? { star: first.star } : {}),
        ...(wrote !== undefined && wrote !== null && wrote !== '' && wrote !== first.star ? { wroteStar: entry.star } : {}),
      });
      continue;
    }

    // Own keys only, so an id such as constructor never picks up a built in value.
    const override = Object.hasOwn(overrides, id) ? overrides[id] : {};
    if (Object.hasOwn(overrides, id)) usedOverrides.add(id);
    const read = readEntry(entry, codes, override);
    fixes.push(...read.fixes);
    const rowFailures = [...read.failures];
    const c = read.candidate;

    if (c.name !== undefined) {
      const holder = takenNames.get(lower(c.name));
      const firstHero = castFirstNames.get(lower(c.name.split(' ')[0]));
      let clash = null;
      if (holder !== undefined && holder !== id) {
        clash = fail('duplicate_name', id, 'name', `${c.name} is already the name of ${holder}`, 'give this character another name');
      } else if (firstHero) {
        clash = fail('duplicate_name', id, 'name', `${c.name} uses the first name of ${firstHero.name}, one of the first twelve`,
          'give this character another first name');
      } else if (keptFirstName(c.name)) {
        clash = fail('duplicate_name', id, 'name', `${c.name} cannot be used, because ${keptFirstName(c.name)}`, 'give this character another first name');
      }
      if (clash) {
        if (Object.hasOwn(override, 'name')) clash.fromOverride = true;
        rowFailures.push(clash);
      }
    }

    const source = pictureFor(entry);
    if (!source) {
      rowFailures.push(fail('missing_picture', id, 'file', 'no picture was found for this id', 'write the picture into the cards folder and name it in file'));
    }

    if (rowFailures.length > 0) {
      failures.push(...rowFailures);
      continue;
    }

    const row = orderRow({ ...c, talent: c.talent ?? talentOf(id), src: hashOf(source) });

    const before = rosterById.get(id);
    if (!before) {
      if (samePicture(id, row.src)) continue;
      takenNames.set(lower(row.name), id);
      items.push({ action: 'new', row, source, artChanged: true });
      continue;
    }
    takenNames.set(lower(row.name), id);

    // The lock: a hero in the roster may already be in a save.
    const isCorrected = correctSet.has(id);
    const lockFailures = [];
    for (const key of LOCKED_KEYS) {
      if (key === 'age' && (row.age === undefined || before.age === undefined)) continue;
      if (row[key] !== before[key]) {
        const f = fail('locked', id, key,
          `this hero is already in the game, so ${key} cannot change from ${shown(before[key])} to ${shown(row[key])}`, FIX_NEW_CHARACTER);
        if (Object.hasOwn(override, key)) f.fromOverride = true;
        lockFailures.push(f);
      }
    }
    if (lockFailures.length > 0 && !isCorrected) {
      failures.push(...lockFailures);
      continue;
    }
    if (lockFailures.length > 0) corrected.push(id);

    const artChanged = row.src !== before.src;
    const next = isCorrected ? { ...before, ...row } : { ...before, race: row.race, accent: row.accent };
    if (artChanged) {
      next.src = row.src;
      next.artStar = row.artStar;
    } else {
      // The card was not redrawn, so the star it was drawn at stays.
      next.src = before.src;
      next.artStar = before.artStar;
    }
    const merged = orderRow(next);
    if (JSON.stringify(merged) === JSON.stringify(orderRow(before))) {
      unchanged.push(id);
      continue;
    }
    if (artChanged && samePicture(id, merged.src)) continue;
    items.push({ action: 'changed', row: merged, source, artChanged });
  }

  const kept = roster.filter((r) => !seenIds.has(r.id)).map((r) => r.id);
  const unusedOverrides = Object.keys(overrides).filter((id) => !usedOverrides.has(id));
  return { items, redraws, unchanged, failures, fixes, kept, corrected, unusedOverrides, notDone: { planned, failed, other } };
}

/**
 * The roster after an import: rows already there stay where they are, changed
 * rows are replaced in place, new rows go at the end in list order. Nothing is
 * sorted and nothing is removed.
 */
export function applyToRoster(roster, items) {
  const out = roster.map((r) => ({ ...r }));
  const index = new Map(out.map((r, i) => [r.id, i]));
  for (const item of items) {
    const row = orderRow(item.row);
    const at = index.get(row.id);
    if (at === undefined) {
      index.set(row.id, out.length);
      out.push(row);
    } else {
      out[at] = row;
    }
  }
  return out;
}

/** Stars a wave of new heroes does not cover. A wave with no new heroes misses nothing. */
export function missingStars(items) {
  const fresh = items.filter((i) => i.action === 'new');
  if (fresh.length === 0) return [];
  const have = new Set(fresh.map((i) => i.row.star));
  return STARS.filter((s) => !have.has(s));
}

/** The failure for a wave that misses a star, or null. */
export function waveFailure(items, allowPartial) {
  if (allowPartial) return null;
  const missing = missingStars(items);
  if (missing.length === 0) return null;
  return fail('wave', 'wave', 'star', `this wave has no new hero at ${missing.join(', ')} star`,
    'add heroes at those stars to the wave, or run again with allow partial if the owner says so');
}

/**
 * Warnings on the roster as it would be after the import.
 * more: { unusedOverrides, redraws } where redraws are [{ id, src }] for the first heroes.
 */
export function warningsFor(roster, signatures, corrected = [], more = {}) {
  const out = [];
  const counts = countBy(roster.filter((r) => !r.retired), 'star');
  const starLine = STARS.map((s) => `${counts[s] ?? 0} of ${STAR_PLAN[s]} at ${s} star`).join(', ');
  out.push(`Star counts against the plan: ${starLine}.`);
  const over = STARS.filter((s) => (counts[s] ?? 0) > STAR_PLAN[s]);
  if (over.length > 0) out.push(`More heroes than planned at ${over.join(', ')} star.`);
  const signed = new Set((signatures ?? []).map((s) => s.id));
  const unsigned = roster.filter((r) => r.star >= 4 && !signed.has(r.id)).map((r) => r.id);
  if (unsigned.length > 0) out.push(`${unsigned.length} four or five star with no signature: ${unsigned.join(', ')}.`);
  const redraw = roster.filter((r) => r.artStar !== undefined && r.artStar !== r.star).map((r) => r.id);
  if (redraw.length > 0) out.push(`${redraw.length} drawn at another star, to redraw: ${redraw.join(', ')}.`);
  if (corrected.length > 0) out.push(`Corrected past the lock: ${corrected.join(', ')}. A correction needs a load repair, so ask the builder before a push.`);
  // Two heroes drawn from the same source picture would look the same in the game.
  const bySrc = new Map();
  for (const r of [...roster, ...(more.redraws ?? [])]) {
    if (typeof r.src !== 'string') continue;
    bySrc.set(r.src, [...(bySrc.get(r.src) ?? []), r.id]);
  }
  for (const ids of bySrc.values()) {
    if (ids.length > 1) out.push(`Same picture for ${ids.join(' and ')}. One of them needs its own picture.`);
  }
  for (const r of more.redraws ?? []) {
    if (r.wroteStar === undefined || !isStar(r.star)) continue;
    out.push(`The list gives the redraw ${r.id} the star ${JSON.stringify(r.wroteStar)}, but ${r.id} is ${r.star} star. The sheet shows ${r.star} star.`);
  }
  const unused = more.unusedOverrides ?? [];
  if (unused.length > 0) out.push(`Overrides that match no done row in the list: ${unused.join(', ')}.`);
  return out;
}

/** Counts of rows by one key. */
export function countBy(rows, key) {
  const out = {};
  for (const r of rows) {
    const k = r[key];
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

/** Failures grouped by kind, in the order of KINDS, each with its ids and lines. */
export function groupFailures(failures) {
  const groups = [];
  for (const kind of Object.keys(KINDS)) {
    const these = failures.filter((f) => f.kind === kind);
    if (these.length === 0) continue;
    groups.push({ kind, title: KINDS[kind], count: these.length, ids: [...new Set(these.map((f) => f.id))], lines: these.map((f) => f.line) });
  }
  return groups;
}
