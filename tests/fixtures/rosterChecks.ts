// The row checks the plan asks for, in the tests so package.json does not change.
// Run on the real roster file in kits.test.ts and on the fixture in roster.test.ts.
// The importer's own pure rules run here as well, so a row the importer would refuse can never sit in the file unseen.

import codes from '../../src/data/codes.json';
import { SIGNATURE_EFFECTS, type Signature } from '../../src/data/kits';
import { HERO_ID, type RosterRow } from '../../src/data/roster';
import { SPARE_GIVEN } from '../../src/engine/summon';
import { keptFirstName, rowProblems as importerRowProblems } from '../../scripts/import-cast/rows.mjs';

/** What is wrong with one row, or nothing. takenIds are the ids already in the cast before this row. */
export function rowProblems(row: RosterRow, takenIds: Set<string>, takenNames: Set<string>): string[] {
  const out: string[] = [];
  if (!HERO_ID.test(row.id) || row.id === 'cls') out.push(`id ${row.id} does not fit the pattern`);
  if (takenIds.has(row.id)) out.push(`id ${row.id} is taken`);
  if (!/^[A-Za-z]+( [A-Za-z]+)*$/.test(row.name)) out.push(`name of ${row.id} is not letters and spaces`);
  if (takenNames.has(row.name.toLowerCase())) out.push(`name of ${row.id} is taken`);
  // A spare hand with the same given name could stand in the Hall beside this hero.
  const given = row.name.split(' ')[0].toLowerCase();
  if (SPARE_GIVEN.some((g) => g.toLowerCase() === given)) out.push(`name of ${row.id} is a spare hand's given name`);
  if (!Number.isInteger(row.star) || row.star < 1 || row.star > 5) out.push(`star of ${row.id} is not 1 to 5`);
  if (!(row.race in codes.races)) out.push(`race of ${row.id} is not a code`);
  if (!(row.class in codes.classes)) out.push(`class of ${row.id} is not a code`);
  if (!/^#[0-9a-f]{6}$/i.test(row.accent)) out.push(`accent of ${row.id} is not #rrggbb`);
  if (row.talent !== 'a' && row.talent !== 'b') out.push(`talent of ${row.id} is not a or b`);
  if (row.redraw) out.push(`row ${row.id} is a redraw and must not be in the roster`);
  return out;
}

/** What is wrong with one signature, or nothing. stars maps a roster id to its star. */
export function signatureProblems(sig: Signature, stars: Map<string, number>): string[] {
  const out: string[] = [];
  const star = stars.get(sig.id);
  if (star === undefined) out.push(`signature ${sig.id} names no roster hero`);
  else if (star < 4) out.push(`signature ${sig.id} is on a ${star} star`);
  if (!(sig.effect in SIGNATURE_EFFECTS)) out.push(`signature ${sig.id} has an effect off the menu`);
  if (!sig.line.includes('{name}')) out.push(`signature ${sig.id} has no {name} in its line`);
  return out;
}

/** Runs the checks over a whole file, in order, as the importer would. */
export function fileProblems(rows: RosterRow[], sigs: Signature[], writtenIds: string[], writtenNames: string[]): string[] {
  const ids = new Set(writtenIds);
  const names = new Set(writtenNames.map((n) => n.toLowerCase()));
  const writtenFirst = new Set(writtenNames.map((n) => n.split(' ')[0].toLowerCase()));
  const out: string[] = [];
  for (const row of rows) {
    out.push(...rowProblems(row, ids, names));
    // The importer's rules: the shape of a stored row, and the first names the game keeps.
    out.push(...(importerRowProblems(row, codes) as { line: string }[]).map((f) => `importer: ${f.line}`));
    const given = String(row.name).split(' ')[0].toLowerCase();
    if (writtenFirst.has(given)) out.push(`name of ${row.id} uses the first name of one of the 12`);
    const kept = keptFirstName(String(row.name));
    if (kept && !SPARE_GIVEN.some((g) => g.toLowerCase() === given)) out.push(`name of ${row.id} cannot be used, because ${kept}`);
    ids.add(row.id);
    names.add(row.name.toLowerCase());
  }
  const stars = new Map(rows.map((r) => [r.id, r.star]));
  const seen = new Set<string>();
  for (const sig of sigs) {
    if (seen.has(sig.id)) out.push(`signature ${sig.id} is written twice`);
    seen.add(sig.id);
    out.push(...signatureProblems(sig, stars));
  }
  return out;
}
