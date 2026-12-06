import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAST } from '../src/data/cast';
import { buildVoiceInput, keepEntries, sections } from '../src/ports/voicePrompt';

const files: Record<string, string> = {};
for (const name of readdirSync('heroes')) {
  if (name.endsWith('.md')) files[name.replace(/\.md$/, '')] = readFileSync('heroes/' + name, 'utf8');
}

const section = (file: string, heading: string) => sections(file).find((s) => s.heading === heading)?.body ?? '';

const input = (heroId: string, room: string[], fracture = 0) =>
  buildVoiceInput({ heroId, file: files[heroId], room, memory: ['Someone is dead.'], star: 1, level: 1, fracture, morale: 60, bond: 0, lastLines: [] });

describe('hero files', () => {
  it('exist for the whole cast and for nobody else', () => {
    expect(Object.keys(files).sort()).toEqual(CAST.map((h) => h.id).sort());
  });

  it('have every section the voice needs', () => {
    for (const id of Object.keys(files)) {
      const headings = sections(files[id]).map((s) => s.heading);
      for (const need of ['Persona', 'Voice', 'Sample lines', 'Why they think they are here', 'Private', 'Fracture', 'People']) {
        expect(headings, id + ' is missing ' + need).toContain(need);
      }
    }
  });

  it('have an entry for every other member of the cast', () => {
    for (const id of Object.keys(files)) {
      const people = section(files[id], 'People');
      for (const other of CAST.map((h) => h.id).filter((o) => o !== id)) {
        expect(keepEntries(people, [other]).trim().length, id + ' has no entry for ' + other).toBeGreaterThan(0);
      }
    }
  });

  it('have tagged lines for the stand in voice, with a death line that names the dead', () => {
    for (const id of Object.keys(files)) {
      const lines = section(files[id], 'Sample lines');
      for (const tag of ['[any]', '[old life]', '[why here]', '[after a death]', '[after a binding]', '[refusing]', '[glad]', '[to the Master]']) {
        expect(lines, id + ' has no ' + tag + ' line').toContain(tag);
      }
      const death = lines.split(/\r?\n/).filter((l) => l.includes('[after a death]'));
      expect(death.every((l) => l.includes('{dead}') && /\b(dead|died)\b/.test(l.replace('{dead}', ''))), id + ' softens a death').toBe(true);
    }
  });

  it('never use the app\'s bright words in a sample line', () => {
    for (const id of Object.keys(files)) {
      const lines = section(files[id], 'Sample lines').toLowerCase();
      for (const word of ['at rest', 'enhancement', 'enhance ', 'summon']) {
        expect(lines.includes(word), id + ' says "' + word + '"').toBe(false);
      }
    }
  });
});

describe('a voice call', () => {
  it('holds none of another hero\'s private past', () => {
    for (const a of Object.keys(files)) {
      for (const b of Object.keys(files)) {
        if (a === b) continue;
        const call = input(a, [b]);
        const secretLines = section(files[b], 'Private')
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l.length > 60);
        expect(secretLines.length).toBeGreaterThan(0);
        for (const line of secretLines) {
          expect(call.includes(line), a + "'s call holds a private line of " + b).toBe(false);
        }
      }
    }
  });

  it('holds a planted mark from its own file and not from anyone else', () => {
    const marked: Record<string, string> = { ...files, vida: files.vida.replace('## Private', '## Private\n\nPLANTED MARK 7731') };
    const own = buildVoiceInput({ heroId: 'vida', file: marked.vida, room: ['hesper'], memory: [], star: 1, level: 1, fracture: 0, morale: 60, bond: 0, lastLines: [] });
    const other = buildVoiceInput({ heroId: 'hesper', file: marked.hesper, room: ['vida'], memory: [], star: 1, level: 1, fracture: 0, morale: 60, bond: 0, lastLines: [] });
    expect(own).toContain('PLANTED MARK 7731');
    expect(other).not.toContain('PLANTED MARK 7731');
  });

  it('is handed only the entries for the people in the room', () => {
    const call = input('hesper', ['ambrose']);
    expect(call).toContain('### ambrose');
    expect(call).not.toContain('### vida');
    expect(call).not.toContain('### wenna');
  });

  it('is handed a shear variant only when it applies', () => {
    expect(input('tobin', [], 0)).not.toContain('### At 2');
    expect(input('tobin', [], 2)).toContain('### At 2');
    expect(input('tobin', [], 2)).not.toContain('### At 5');
    expect(input('tobin', [], 5)).toContain('### At 5');
    expect(input('tobin', [], 5)).not.toContain('### At 2');
  });

  it('keeps only the last twelve lines of talk', () => {
    const lastLines = Array.from({ length: 20 }, (_, i) => ({ who: 'Master', text: 'line ' + i }));
    const call = buildVoiceInput({ heroId: 'mave', file: files.mave, room: [], memory: [], star: 1, level: 1, fracture: 0, morale: 60, bond: 0, lastLines });
    expect(call).not.toContain('line 7\n');
    expect(call).toContain('line 8');
    expect(call).toContain('line 19');
  });
});
