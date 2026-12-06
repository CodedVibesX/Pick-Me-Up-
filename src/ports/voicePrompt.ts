// Builds what one voice call is allowed to see. One call speaks as one hero.
// It is handed that hero's own file, and from the People section only the entries
// for the people in the room. It is never handed anyone else's file.

export interface VoiceInput {
  heroId: string;
  /** The full text of heroes/<heroId>.md. */
  file: string;
  /** Ids of the other people in the room. */
  room: string[];
  /** Durable facts this hero carries. */
  memory: string[];
  star: number;
  level: number;
  fracture: number;
  morale: number;
  bond: number;
  /** The last lines of this conversation, oldest first. Only the last 12 are used. */
  lastLines: { who: string; text: string }[];
  /** One sentence on what must happen in a story scene, and what must not be said. */
  beat?: string;
}

/** Cuts a hero file into its level two sections, keyed by heading. The text before the first heading is under "". */
export function sections(file: string): { heading: string; body: string }[] {
  const out: { heading: string; body: string }[] = [];
  let heading = '';
  let body: string[] = [];
  for (const line of file.split(/\r?\n/)) {
    const m = /^## (.+)$/.exec(line);
    if (m) {
      out.push({ heading, body: body.join('\n') });
      heading = m[1].trim();
      body = [];
    } else {
      body.push(line);
    }
  }
  out.push({ heading, body: body.join('\n') });
  return out;
}

/** Keeps only the level three entries whose heading is in the list. */
export function keepEntries(body: string, keep: string[]): string {
  const kept: string[] = [];
  let on = false;
  for (const line of body.split(/\r?\n/)) {
    const m = /^### (.+)$/.exec(line);
    if (m) on = keep.includes(m[1].trim().toLowerCase());
    if (on) kept.push(line);
  }
  return kept.join('\n');
}

export function buildVoiceInput(input: VoiceInput): string {
  const parts: string[] = [];
  for (const s of sections(input.file)) {
    if (s.heading === 'People') {
      const entries = keepEntries(s.body, input.room.map((id) => id.toLowerCase()));
      if (entries.trim()) parts.push('## People in the room\n' + entries);
    } else if (s.heading === 'Fracture') {
      // Only the variant that applies now is handed over.
      const which = input.fracture >= 5 ? ['at 5'] : input.fracture >= 2 ? ['at 2'] : [];
      const entries = keepEntries(s.body, which);
      if (entries.trim()) parts.push('## How shear has changed their voice\n' + entries);
    } else if (s.heading === '') {
      parts.push(s.body);
    } else {
      parts.push('## ' + s.heading + '\n' + s.body);
    }
  }
  parts.push('## Now\nStar ' + input.star + ', level ' + input.level + ', shear ' + input.fracture + ' of 5, mood ' + input.morale + ' of 100, bond ' + input.bond + ' of 5.');
  if (input.memory.length) parts.push('## What they remember\n' + input.memory.map((m) => '- ' + m).join('\n'));
  if (input.lastLines.length) {
    parts.push('## The last lines\n' + input.lastLines.slice(-12).map((l) => l.who + ': ' + l.text).join('\n'));
  }
  if (input.beat) parts.push('## The beat\n' + input.beat);
  parts.push('Reply with one line of speech from this person and nothing else.');
  return parts.join('\n\n');
}
