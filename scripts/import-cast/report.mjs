// The importer's report and the fix file for Grok. Both are short enough to
// be read aloud, and both are written in plain words with no dashes.

import { KINDS, STARS, countBy, groupFailures } from './rows.mjs';

const MB = 1024 * 1024;
/** Failure kinds that Grok can fix by changing the list. Art failures are picked one by one, see forGrok. */
export const GROK_KINDS = Object.keys(KINDS).filter((k) => !['wave', 'art', 'weight', 'bad_plan'].includes(k));

/**
 * True when Grok can fix this failure: a row problem it wrote, or a picture of
 * one hero. Not a missing ffmpeg, the wave, the weight, or anything the owner's
 * overrides caused.
 */
export function forGrok(f) {
  if (f.fromOverride) return false;
  if (GROK_KINDS.includes(f.kind)) return true;
  return f.kind === 'art' && f.id !== 'ffmpeg';
}

/** A count with its word, one or many: 1 hero, 2 heroes. */
export function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

function names(ids, most = 12) {
  if (ids.length === 0) return 'none';
  if (ids.length <= most) return ids.join(', ');
  return `${ids.slice(0, most).join(', ')} and ${ids.length - most} more`;
}

function counted(map, words) {
  const keys = Object.keys(map);
  if (keys.length === 0) return 'none';
  return keys.map((k) => `${words?.[k] ?? k} ${map[k]}`).join(', ');
}

/** Megabytes with one decimal. */
export function mb(bytes) {
  return `${(bytes / MB).toFixed(1)} MB`;
}

/**
 * The report as markdown.
 * s: { mode, plan, roster, failures, warnings, art, weight, weightCap, codes, sheet, written }
 */
export function renderReport(s) {
  const { plan } = s;
  const out = [];
  out.push(`# Cast import, ${s.mode === 'write' ? 'write' : 'dry run'}`);
  out.push('');
  out.push(s.failures.length === 0 ? 'Result: clear, nothing failed.' : `Result: ${s.failures.length} failed. See failures below.`);
  if (s.written) out.push(s.written);
  out.push('');
  out.push('## Counts');
  const fresh = plan.items.filter((i) => i.action === 'new').map((i) => i.row.id);
  const changed = plan.items.filter((i) => i.action === 'changed').map((i) => i.row.id);
  const done = fresh.length + changed.length + plan.redraws.length + plan.unchanged.length;
  out.push(`- In the list and done: ${done} passed checks. Planned: ${plan.notDone.planned.length} (${names(plan.notDone.planned)}). Failed at Grok: ${plan.notDone.failed.length} (${names(plan.notDone.failed)}).`);
  if (plan.notDone.other.length > 0) out.push(`- With no known status, skipped: ${names(plan.notDone.other)}.`);
  out.push(`- New: ${fresh.length} (${names(fresh)}). Changed: ${changed.length} (${names(changed)}). Redraws of the first heroes: ${plan.redraws.length} (${names(plan.redraws.map((r) => r.id))}).`);
  out.push(`- Skipped with no change: ${plan.unchanged.length}. Kept though not in the list: ${plan.kept.length} (${names(plan.kept)}).`);
  const live = s.roster;
  const byStar = countBy(live, 'star');
  out.push(`- Roster after this import: ${live.length}. By star: ${STARS.map((n) => `${n} star ${byStar[n] ?? 0}`).join(', ')}.`);
  out.push(`- By race: ${counted(countBy(live, 'race'), s.codes?.races)}.`);
  out.push(`- By class: ${counted(countBy(live, 'class'), s.codes?.classWords)}.`);
  out.push('');

  out.push(`## Fixed by itself: ${plan.fixes.length}`);
  for (const f of plan.fixes.slice(0, 20)) out.push(`- ${f}`);
  if (plan.fixes.length > 20) out.push(`- and ${plan.fixes.length - 20} more`);
  out.push('');

  out.push(`## Failures: ${s.failures.length}`);
  for (const g of groupFailures(s.failures)) {
    out.push(`### ${g.title}: ${g.count} (${names(g.ids)})`);
    for (const l of g.lines) out.push(`- ${l}`);
  }
  out.push('');

  out.push('## Warnings');
  for (const w of s.warnings) out.push(`- ${w}`);
  if (s.warnings.length === 0) out.push('- none');
  out.push('');

  out.push('## Art');
  const made = s.art ?? [];
  out.push(`- Pictures converted: ${made.length}.`);
  const low = made.filter((a) => a.card.quality !== 84 || a.thumb.quality !== 84);
  if (made.length > 0) {
    out.push(low.length === 0
      ? '- Quality 84 for every card and thumb.'
      : `- Quality stepped down for ${low.length}: ${low.map((a) => `${a.id} card ${a.card.quality} thumb ${a.thumb.quality}`).join(', ')}.`);
  }
  out.push(`- Page weight of all hero art: ${mb(s.weight)} of a cap of ${mb(s.weightCap)}.`);
  const sheets = s.sheets ?? [];
  sheets.forEach((sh, i) => {
    const which = sheets.length === 1 ? 'Picture sheet' : `Picture sheet ${i + 1} of ${sheets.length}`;
    out.push(`- ${which}: ${sh.path}, ${plural(sh.ids.length, 'hero', 'heroes')}, ${sh.ids[0]} to ${sh.ids[sh.ids.length - 1]}.`);
  });
  if (s.sheetNote) out.push(`- ${s.sheetNote}`);
  out.push('');
  return out.join('\n');
}

/**
 * The fix file for Grok: every failure it can fix, grouped by kind, one line
 * each, then the pictures that passed but should be drawn again.
 * redo: [{ id, line }]. listName is the file name of the list, as Grok knows it.
 */
export function renderFixFile(failures, redo = [], listName = 'cast-manifest.json') {
  const mine = failures.filter(forGrok);
  const out = ['# Fixes for the cast list', ''];
  if (mine.length === 0 && redo.length === 0) {
    out.push('Nothing to fix. Every done row passed.');
    out.push('');
    return out.join('\n');
  }
  const rows = new Set([...mine, ...redo].map((f) => f.id)).size;
  const problems = mine.length + redo.length;
  out.push(`${plural(problems, 'problem', 'problems')} in ${plural(rows, 'row', 'rows')}. Fix each one in ${listName} or in its picture, and keep status done. Do not change any other row.`);
  out.push('');
  for (const g of groupFailures(mine)) {
    out.push(`## ${g.title}: ${g.count}`);
    for (const l of g.lines) out.push(`- ${l}`);
    out.push('');
  }
  if (redo.length > 0) {
    out.push(`## Pictures to draw again: ${redo.length}`);
    for (const r of redo) out.push(`- ${r.line}`);
    out.push('');
  }
  return out.join('\n');
}
