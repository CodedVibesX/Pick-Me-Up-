// Who speaks for a hero. For now a stand in that reads tagged lines out of that hero's own file.
// One call speaks as one hero and is handed only that hero's file. A real model can replace this later
// without the screens changing.

const files = import.meta.glob('../../heroes/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** Every tag a sample line may carry. A line with any other tag is never said. */
export const MOMENTS = [
  'any', 'old life', 'why here', 'after a death', 'after a binding', 'refusing', 'glad', 'to the Master',
  // A hero file may also hold lines for these three. Nothing else is ever said in their place.
  'grieving', 'worn down', 'carrying',
] as const;

export type Moment = (typeof MOMENTS)[number];

export interface VoiceRequest {
  heroId: string;
  moment: Moment;
  /** The name to say where a line has the {dead} token. */
  dead?: string;
  /** Any number. The same number gives the same line. */
  turn: number;
}

function fileFor(heroId: string): string | undefined {
  const key = Object.keys(files).find((k) => k.endsWith('/' + heroId + '.md'));
  return key ? files[key] : undefined;
}

/** Tagged sample lines from a hero file, such as "- [any] Sit down, lamb." */
export function sampleLines(heroId: string): { moment: string; text: string }[] {
  const text = fileFor(heroId);
  if (!text) return [];
  const start = text.indexOf('## Sample lines');
  if (start < 0) return [];
  const rest = text.slice(start + 15);
  const end = rest.indexOf('\n## ');
  const block = end < 0 ? rest : rest.slice(0, end);
  const out: { moment: string; text: string }[] = [];
  for (const raw of block.split(/\r?\n/)) {
    const m = /^\s*[-*]\s*\[([^\]]+)\]\s*(.+)$/.exec(raw);
    if (m) out.push({ moment: m[1].trim().toLowerCase(), text: m[2].trim().replace(/^"|"$/g, '') });
  }
  return out;
}

/**
 * A moment as its tag reads once a file is loaded. sampleLines stores every tag in small letters,
 * so a moment with a capital in it, such as "to the Master", has to be matched the same way.
 */
const tagOf = (moment: Moment): string => moment.toLowerCase();

export function hasVoice(heroId: string): boolean {
  return sampleLines(heroId).length > 0;
}

/**
 * One line for exactly this moment, or nothing. Used where an everyday line would be wrong,
 * such as the hour after a death. A hero whose file has no line for the moment stays silent.
 */
export function speakOnly(request: VoiceRequest): string | null {
  const pool = sampleLines(request.heroId).filter((l) => l.moment === tagOf(request.moment));
  if (pool.length === 0) return null;
  const line = pool[Math.abs(request.turn) % pool.length].text;
  return line.split('{dead}').join(request.dead ?? 'They');
}

/** The stand in voice: one line, in character, from that hero's own file. */
export function speak(request: VoiceRequest, fallback: string): string {
  const all = sampleLines(request.heroId);
  let pool = all.filter((l) => l.moment === tagOf(request.moment));
  if (pool.length === 0) pool = all.filter((l) => l.moment === 'any');
  if (pool.length === 0) return fallback;
  const line = pool[Math.abs(request.turn) % pool.length].text;
  return line.split('{dead}').join(request.dead ?? 'They');
}
