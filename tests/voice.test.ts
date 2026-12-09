import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAST } from '../src/data/cast';
import { ORIGINAL_TAGS } from '../src/data/roster';
import { MOMENTS, sampleLines, speak, speakOnly } from '../src/ports/voice';
import { buildVoiceInput, keepEntries, sections } from '../src/ports/voicePrompt';

// A voice file is optional for a hero. These are rules every file that exists must keep, so they hold for
// 12 files or 200. The checks that compare files with each other run on the 12 written heroes, who all have one.

const files: Record<string, string> = {};
for (const name of readdirSync('heroes')) {
  if (name.endsWith('.md')) files[name.replace(/\.md$/, '')] = readFileSync('heroes/' + name, 'utf8');
}

/** The 12 written heroes. Each of them has a full voice file. */
const WRITTEN = Object.keys(ORIGINAL_TAGS);

const section = (file: string, heading: string) => sections(file).find((s) => s.heading === heading)?.body ?? '';

// Lines are read with the game's own reader, so the test sees exactly the lines and tags the game would say.
const tagsIn = (heroId: string) => sampleLines(heroId).map((l) => l.moment);

const frontId = (file: string) => /^---\r?\n[\s\S]*?^id:\s*(\S+)\s*$/m.exec(file)?.[1];

const input = (heroId: string, room: string[], fracture = 0) =>
  buildVoiceInput({ heroId, file: files[heroId], room, memory: ['Someone is dead.'], star: 1, level: 1, fracture, morale: 60, bond: 0, lastLines: [] });

describe('hero files', () => {
  it('each name a real hero id, and say the same id inside', () => {
    const ids = new Set(CAST.map((h) => h.id));
    for (const id of Object.keys(files)) {
      expect(ids.has(id), id + '.md is not a hero in the cast').toBe(true);
      // Kill line: a file with no front matter id, or another id, fails here.
      expect(frontId(files[id]), id + '.md does not say its own id').toBe(id);
    }
  });

  it('exist for each of the 12 written heroes', () => {
    for (const id of WRITTEN) expect(Object.keys(files), id + ' has no voice file').toContain(id);
  });

  it('use only the tags the voice knows', () => {
    const known = MOMENTS.map((m) => m.toLowerCase());
    for (const id of Object.keys(files)) {
      const tags = tagsIn(id);
      expect(tags.length, id + ' has no tagged lines').toBeGreaterThan(0);
      for (const tag of tags) expect(known, id + ' uses an unknown tag [' + tag + ']').toContain(tag);
    }
  });

  it('have a death line that names the dead', () => {
    for (const id of Object.keys(files)) {
      // Kill line: sampleLines in src/ports/voice.ts lowercases a tag, so [After a death] is said after a
      // death too. Reading through it means a line in any case has to name the dead.
      const death = sampleLines(id).filter((l) => l.moment === 'after a death').map((l) => l.text);
      expect(death.length, id + ' has no [after a death] line').toBeGreaterThan(0);
      for (const l of death) expect(l.includes('{dead}') && /\b(dead|died)\b/.test(l.replace('{dead}', '')), id + ' softens a death: ' + l).toBe(true);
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

  it('of the 12 written heroes have every section the voice needs, and the eight everyday tags', () => {
    for (const id of WRITTEN) {
      const headings = sections(files[id]).map((s) => s.heading);
      for (const need of ['Persona', 'Voice', 'Sample lines', 'Why they think they are here', 'Private', 'Fracture', 'People']) {
        expect(headings, id + ' is missing ' + need).toContain(need);
      }
      const lines = section(files[id], 'Sample lines');
      for (const tag of ['[any]', '[old life]', '[why here]', '[after a death]', '[after a binding]', '[refusing]', '[glad]', '[to the Master]']) {
        expect(lines, id + ' has no ' + tag + ' line').toContain(tag);
      }
    }
  });

  it('of the 12 written heroes have an entry for each of the other eleven', () => {
    for (const id of WRITTEN) {
      const people = section(files[id], 'People');
      for (const other of WRITTEN.filter((o) => o !== id)) {
        expect(keepEntries(people, [other]).trim().length, id + ' has no entry for ' + other).toBeGreaterThan(0);
      }
    }
  });
});

describe('a voice call', () => {
  it('holds none of another hero\'s private past, among the 12 written heroes', () => {
    for (const a of WRITTEN) {
      for (const b of WRITTEN) {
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

describe('the stand in voice', () => {
  it('says a line written for the moment asked, for every moment and every one of the 12', () => {
    // Kill line: tagOf in speak and speakOnly, src/ports/voice.ts. A file's tags are read in small letters,
    // so a moment with a capital in it, such as "to the Master", must be matched the same way.
    let checked = 0;
    for (const id of WRITTEN) {
      const lines = sampleLines(id);
      for (const moment of MOMENTS) {
        const written = lines.filter((l) => l.moment === moment.toLowerCase()).map((l) => l.text.split('{dead}').join('They'));
        if (written.length === 0) {
          expect(speakOnly({ heroId: id, moment, turn: 0 }), id + ', ' + moment).toBeNull();
          continue;
        }
        for (let turn = 0; turn < written.length; turn++) {
          expect(written, id + ', ' + moment).toContain(speak({ heroId: id, moment, turn }, 'given'));
          expect(written, id + ', ' + moment).toContain(speakOnly({ heroId: id, moment, turn }));
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('answers the Master with the lines written for the Master', () => {
    // Kill line: tagOf in speak, src/ports/voice.ts. Before it, these lines were never said and an everyday line came out.
    for (const id of WRITTEN) {
      const own = sampleLines(id).filter((l) => l.moment === 'to the master').map((l) => l.text);
      expect(own.length, id).toBeGreaterThan(0);
      const said = new Set(own.map((_, turn) => speak({ heroId: id, moment: 'to the Master', turn }, '')));
      expect(said, id).toEqual(new Set(own));
    }
  });

  it('falls back to an everyday line, and then to the words it was given', () => {
    // Kill line: the two fallbacks in speak, src/ports/voice.ts.
    expect(speak({ heroId: 'nobody at all', moment: 'any', turn: 0 }, 'given')).toBe('given');
    expect(speakOnly({ heroId: 'nobody at all', moment: 'any', turn: 0 })).toBeNull();
    const quiet = MOMENTS.find((m) => !sampleLines('tobin').some((l) => l.moment === m.toLowerCase()));
    expect(quiet).toBeDefined();
    const everyday = sampleLines('tobin').filter((l) => l.moment === 'any').map((l) => l.text);
    expect(everyday).toContain(speak({ heroId: 'tobin', moment: quiet!, turn: 0 }, 'given'));
  });
});
