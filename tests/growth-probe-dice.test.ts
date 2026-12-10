// A probe, not a rule: run it with PROBE=1. It plays the 40 recorded careful games with parts of growth switched
// off, and compares how each ends with the marks taken before growth existed (recorded-before-growth.json).
// PROBE_OFF names what is switched off, joined by commas: five (the five written skills that joined the fight),
// requests, low (Low Mood in the fight), marks (hallmarks), use (growth by use and the rank tables), lean.

import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { SKILL_PLAY, joinedLate } from '../src/data/skills';
import type { GameState } from '../src/engine/types';
import { carefulGame } from './campaign';
import { withoutNewFields } from './growthFields';

const OFF = new Set((process.env.PROBE_OFF ?? '').split(',').filter(Boolean));

vi.mock('../src/engine/requests', async (orig) => {
  const m = await orig<typeof import('../src/engine/requests')>();
  const off = (process.env.PROBE_OFF ?? '').split(',').includes('requests');
  return off ? { ...m, requestsOnDay: (state: GameState) => ({ state, lines: [] }) } : m;
});
vi.mock('../src/engine/mood', async (orig) => {
  const m = await orig<typeof import('../src/engine/mood')>();
  const off = (process.env.PROBE_OFF ?? '').split(',').includes('low');
  return off ? { ...m, lowInFight: () => false } : m;
});
vi.mock('../src/engine/hallmarks', async (orig) => {
  const m = await orig<typeof import('../src/engine/hallmarks')>();
  const off = (process.env.PROBE_OFF ?? '').split(',').includes('marks');
  return off ? { ...m, awake: () => false, hallmarksOf: () => [], noStrain: () => false, runEase: () => 0 } : m;
});
vi.mock('../src/engine/skillGrowth', async (orig) => {
  const m = await orig<typeof import('../src/engine/skillGrowth')>();
  const off = (process.env.PROBE_OFF ?? '').split(',').includes('use');
  return off ? { ...m, growthAwake: () => false, afterClimbSkills: (state: GameState) => ({ state, grew: [] }) } : m;
});
vi.mock('../src/engine/lean', async (orig) => {
  const m = await orig<typeof import('../src/engine/lean')>();
  const off = (process.env.PROBE_OFF ?? '').split(',').includes('lean');
  return off ? { ...m, leanOf: () => null } : m;
});

const NEW_LINES = new Set(['opens', 'lit', 'request', 'requestLapsed']);

/** JSON with sorted keys, as the recorded run makes it. */
function sortedJson(value: unknown): string {
  return JSON.stringify(value, (_k, v) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(v).sort()) out[k] = (v as Record<string, unknown>)[k];
    return out;
  });
}

/** The mark of a game as it was taken before growth: the growth fields, report lines and flags left out. */
function markBefore(state: GameState): string {
  const g = withoutNewFields(state) as GameState;
  g.reports = g.reports.map((r) => ({ ...r, lines: r.lines.filter((l) => !NEW_LINES.has(l.kind)) }));
  g.flags = g.flags.filter((f) => !f.startsWith('mark.') && !f.startsWith('tempering.'));
  const text = sortedJson(g);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return text.length + '.' + (h >>> 0).toString(16).padStart(8, '0');
}

describe.skipIf(!process.env.PROBE)('probe: the recorded games against the marks taken before growth', () => {
  it('plays them with the parts named in PROBE_OFF switched off', () => {
    if (OFF.has('five')) for (const id of Object.keys(SKILL_PLAY)) if (joinedLate(id)) delete SKILL_PLAY[id];
    const before = JSON.parse(readFileSync('tests/fixtures/recorded-before-growth.json', 'utf8')) as { marks: string[] };
    const now: string[] = [];
    for (let seed = 1; seed <= 40; seed++) now.push(markBefore(carefulGame(seed, 150)));
    const same = now.filter((m, i) => m === before.marks[i]).length;
    const differ = now.map((m, i) => (m === before.marks[i] ? 0 : i + 1)).filter((n) => n > 0);
    process.stdout.write(`PROBE off [${[...OFF].join(', ')}]: ${same} of 40 games end as before growth. Games that differ: ${differ.join(' ')}\n`);
    expect(now.length).toBe(40);
  }, 600_000);
});
