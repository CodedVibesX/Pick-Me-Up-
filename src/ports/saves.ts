// Where games are kept: three slots in the browser's storage, a pointer to the one a fresh page opens,
// and notes on when a backup was last taken. The storage is passed in, so tests can hand over one that
// fails. Nothing here draws a screen, and nothing here swallows a failure in silence: every write says
// whether it worked.

import { castById } from '../data/cast';
import { loadGame, saveGame } from '../engine/game';
import { seedRng } from '../engine/rng';
import type { GameState, SessionPhase } from '../engine/types';

export type Slot = 1 | 2 | 3;
export const SLOTS: readonly Slot[] = [1, 2, 3];

/** Game 1 keeps the key the game has always used, so every save made before slots is Game 1. */
export const SLOT_KEYS: Record<Slot, string> = {
  1: 'everyone-holds.autosave',
  2: 'everyone-holds.game2',
  3: 'everyone-holds.game3',
};
export const PLAYING_NAME = 'everyone-holds.playing';
export const BACKUPS_NAME = 'everyone-holds.backups';

/**
 * Text longer than this is refused before it is read. It is more than a browser keeps for a whole page,
 * so a game that could be stored here can always be read back, from its slot or from its backup.
 */
export const MAX_SAVE = 8 * 1024 * 1024;

/** The part of the browser's storage that this file uses. */
export interface KeyStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

// ----- reading a save ---------------------------------------------------------

export type ReadReason = 'empty' | 'too large' | 'cut short' | 'not a save' | 'newer' | 'damaged';
export type ReadResult = { ok: true; game: GameState } | { ok: false; reason: ReadReason };

/** The text as it is read: no byte order mark, no space at either end, no raw line break anywhere. */
export function cleanSave(text: string): string {
  return text.replace(/^\uFEFF/, '').trim().replace(/[\r\n]+/g, '');
}

/**
 * The one reader. The boot, the slot cards and the loading of a backup all use it.
 * It returns a game, or the reason there is none.
 */
export function readSave(text: string): ReadResult {
  const clean = cleanSave(typeof text === 'string' ? text : '');
  if (clean === '') return { ok: false, reason: 'empty' };
  if (clean.length > MAX_SAVE) return { ok: false, reason: 'too large' };
  let data: unknown;
  try {
    data = JSON.parse(clean);
  } catch {
    // A backup pasted from an email often has a greeting before it or a name after it. Read the save inside.
    const inner = saveInside(clean);
    if (inner !== null) return readSave(inner);
    return { ok: false, reason: /^\{\s*"version"\s*:/.test(clean) ? 'cut short' : 'not a save' };
  }
  if (!isPlain(data) || !('version' in data)) return { ok: false, reason: 'not a save' };
  if (typeof data.version === 'number' && data.version > 1) return { ok: false, reason: 'newer' };
  const game = loadGame(clean);
  if (!game) return { ok: false, reason: 'not a save' };
  if (damagedField(game) !== null) return { ok: false, reason: 'damaged' };
  return { ok: true, game };
}

/**
 * The part of a text that could be a save with words around it: from the first start of a save to the last
 * closing brace. Null when there is no such part, or when it is the whole text, so a read of it always ends.
 */
function saveInside(clean: string): string | null {
  const start = clean.search(/\{\s*"version"\s*:/);
  if (start < 0) return null;
  const end = clean.lastIndexOf('}');
  const inner = end > start ? clean.slice(start, end + 1) : clean.slice(start);
  return inner.length < clean.length ? inner : null;
}

// ----- the field table ------------------------------------------------------------

const PHASES: readonly SessionPhase[] = ['title', 'pickTutorial', 'firstTen', 'offer', 'hall'];
const ROLES: readonly string[] = ['front', 'back', 'medic', 'scout', 'caster'];
const COUNTS = ['grit', 'keystones', 'pity', 'tier', 'fillerCount', 'highestFloor', 'day', 'dormLevel'] as const;
const OBJECTS = ['buildings', 'pairBonds'] as const;
const LISTS = ['roster', 'ossuary', 'everOwned', 'flags', 'floorsKnown', 'lastSummon', 'reports'] as const;
const TEXT_OR_NULL = ['lastDailyPull', 'tutorialHero', 'lastSeenDate'] as const;
/** Lists of floor numbers from the floor system: second stages known, and bonuses paid. */
const FLOOR_LISTS = ['stagesKnown', 'cleanPaid'] as const;
const OBJECT_OR_NULL = ['climb', 'lastResult'] as const;
const STAT_NAMES = ['strength', 'intelligence', 'stamina', 'agility'] as const;
const HERO_COUNTS = ['level', 'xp', 'bond', 'fracture', 'scars', 'survivedClimbs', 'morale'] as const;

function isPlain(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

const isCount = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isStar = (v: unknown): boolean => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 5;
/** A star a hero can hold now: tempering takes it past the birth star, up to 7. */
const isNowStar = (v: unknown): boolean => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 7;

/** Why one hero on the roster could not be drawn, or null if it can. */
function damagedHero(h: unknown): string | null {
  if (!isPlain(h)) return 'not an object';
  if (typeof h.id !== 'string') return 'id';
  if (typeof h.name !== 'string') return 'name';
  if (!isNowStar(h.star)) return 'star';
  if (!isStar(h.birthStar)) return 'birthStar';
  if (typeof h.role !== 'string' || !ROLES.includes(h.role)) return 'role';
  if (typeof h.named !== 'boolean') return 'named';
  if (typeof h.climber !== 'boolean') return 'climber';
  for (const key of HERO_COUNTS) if (!isCount(h[key])) return key;
  if (!isPlain(h.stats)) return 'stats';
  const stats = h.stats;
  for (const key of STAT_NAMES) if (typeof stats[key] !== 'number' || !Number.isFinite(stats[key])) return 'stats.' + key;
  if (!Array.isArray(h.memory)) return 'memory';
  return null;
}

/**
 * The field table, checked after loadGame, written out by hand. It returns the name of the first field a
 * screen could not draw from, or null if every field is sound. loadGame has already filled what an older
 * save lacks, so a real old save passes.
 */
export function damagedField(game: unknown): string | null {
  if (!isPlain(game)) return 'game';
  const g = game;
  if (typeof g.phase !== 'string' || !PHASES.includes(g.phase as SessionPhase)) return 'phase';
  for (const key of COUNTS) if (!isCount(g[key])) return key;
  for (const key of OBJECTS) if (!isPlain(g[key])) return key;
  for (const key of LISTS) if (!Array.isArray(g[key])) return key;
  for (const key of TEXT_OR_NULL) if (g[key] !== null && typeof g[key] !== 'string') return key;
  if (typeof g.meal !== 'boolean') return 'meal';
  for (const key of OBJECT_OR_NULL) if (g[key] !== null && !isPlain(g[key])) return key;
  if (!isPlain(g.rng)) return 'rng';
  const rng = g.rng;
  const made = seedRng(0) as unknown as Record<string, unknown>;
  for (const key of Object.keys(made)) if (typeof rng[key] !== typeof made[key]) return 'rng.' + key;
  const roster = g.roster as unknown[];
  for (let i = 0; i < roster.length; i++) {
    const why = damagedHero(roster[i]);
    if (why) return `roster.${i}.${why}`;
  }
  // The wall, the pool list, the offer and the reports read these entries.
  if (!(g.everOwned as unknown[]).every((id) => typeof id === 'string')) return 'everOwned';
  if (!(g.flags as unknown[]).every((f) => typeof f === 'string')) return 'flags';
  if (!(g.floorsKnown as unknown[]).every((f) => typeof f === 'number')) return 'floorsKnown';
  for (const key of FLOOR_LISTS) if (!Array.isArray(g[key]) || !(g[key] as unknown[]).every((f) => Number.isInteger(f))) return key;
  const deadSound = (d: unknown) => isPlain(d) && typeof d.id === 'string' && typeof d.name === 'string' && isNowStar(d.star) && Array.isArray(d.party);
  if (!(g.ossuary as unknown[]).every(deadSound)) return 'ossuary';
  const pullSound = (r: unknown) => isPlain(r) && typeof r.heroId === 'string' && typeof r.name === 'string' && isStar(r.star) && typeof r.named === 'boolean';
  if (!(g.lastSummon as unknown[]).every(pullSound)) return 'lastSummon';
  return null;
}

// ----- the summary facts ----------------------------------------------------------

/** What a slot card says about a game, as numbers and a name. The words are made on the screen. */
export interface SummaryFacts {
  day: number;
  floor: number;
  people: number;
  named: number;
  /** The name of the first hero, or null when it is not known. */
  first: string | null;
}

export function summaryFacts(game: GameState): SummaryFacts {
  const first = game.tutorialHero ? (castById(game.tutorialHero)?.name ?? null) : null;
  return {
    day: game.day,
    floor: game.highestFloor,
    people: game.roster.length,
    named: game.roster.filter((h) => h.named).length,
    first,
  };
}

// ----- the mark and the backup notes ---------------------------------------------

/** A short mark of a text: its length and a simple hash. Two texts with the same mark are almost surely the same. */
export function markOf(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return text.length + '.' + (h >>> 0).toString(16);
}

/** When a backup of one slot was last taken: the date, the day of the game, and the mark of the text. */
export interface BackupNote {
  date: string;
  day: number;
  mark: string;
}

export type BackupNotes = Partial<Record<Slot, BackupNote>>;

function noteFrom(v: unknown): BackupNote | null {
  if (!isPlain(v)) return null;
  if (typeof v.date !== 'string' || !Number.isFinite(v.day) || typeof v.mark !== 'string') return null;
  return { date: v.date, day: v.day as number, mark: v.mark };
}

// ----- the pointer --------------------------------------------------------------------

/** The slot a pointer names. Missing or anything else means 1. */
export function slotFrom(text: string | null | undefined): Slot {
  return text === '2' ? 2 : text === '3' ? 3 : 1;
}

// ----- the store ------------------------------------------------------------------------

/** A storage that lives only as long as the page. Used when the browser gives no storage at all. */
export function memoryStorage(): KeyStore {
  const map = new Map<string, string>();
  return {
    getItem: (key) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key, value) => void map.set(key, String(value)),
    removeItem: (key) => void map.delete(key),
  };
}

/** What the store found in a slot. Reading never throws: a storage that fails reads as nothing there. */
export type Peek = { ok: true; text: string | null } | { ok: false };

export interface Store {
  /** False when the browser gives no storage, so games live only in this page. */
  kept: boolean;
  /** The text stored in a slot, or the fact that it could not be read. */
  peek(slot: Slot): Peek;
  /** The text stored in a slot, with a failed read as null. */
  text(slot: Slot): string | null;
  /** True if the text was stored. */
  write(slot: Slot, text: string): boolean;
  /** True if the slot is empty now. */
  erase(slot: Slot): boolean;
  /** The slot a fresh page opens. */
  playing(): Slot;
  setPlaying(slot: Slot): boolean;
  notes(): BackupNotes;
  setNote(slot: Slot, note: BackupNote): boolean;
  dropNote(slot: Slot): boolean;
}

/**
 * The store over a storage that is passed in. With null, it keeps everything in memory for this page,
 * and says so through kept.
 */
export function createStore(storage: KeyStore | null): Store {
  const kept = storage !== null;
  const s = storage ?? memoryStorage();
  const get = (key: string): Peek => {
    try {
      const text = s.getItem(key);
      return { ok: true, text: typeof text === 'string' ? text : null };
    } catch {
      return { ok: false };
    }
  };
  const set = (key: string, value: string): boolean => {
    try {
      s.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  };
  const remove = (key: string): boolean => {
    try {
      s.removeItem(key);
      return true;
    } catch {
      return false;
    }
  };
  const notes = (): BackupNotes => {
    const got = get(BACKUPS_NAME);
    if (!got.ok || got.text === null) return {};
    try {
      const data = JSON.parse(got.text) as unknown;
      if (!isPlain(data)) return {};
      const out: BackupNotes = {};
      for (const slot of SLOTS) {
        const note = noteFrom(data[slot]);
        if (note) out[slot] = note;
      }
      return out;
    } catch {
      return {};
    }
  };
  const writeNotes = (next: BackupNotes): boolean => set(BACKUPS_NAME, JSON.stringify(next));
  return {
    kept,
    peek: (slot) => get(SLOT_KEYS[slot]),
    text: (slot) => {
      const got = get(SLOT_KEYS[slot]);
      return got.ok ? got.text : null;
    },
    write: (slot, text) => set(SLOT_KEYS[slot], text),
    erase: (slot) => remove(SLOT_KEYS[slot]),
    playing: () => {
      const got = get(PLAYING_NAME);
      return slotFrom(got.ok ? got.text : null);
    },
    setPlaying: (slot) => set(PLAYING_NAME, String(slot)),
    notes,
    setNote: (slot, note) => writeNotes({ ...notes(), [slot]: note }),
    dropNote: (slot) => {
      const all = notes();
      if (!(slot in all)) return true;
      delete all[slot];
      return writeNotes(all);
    },
  };
}

// ----- the slot as a card sees it ----------------------------------------------------

/**
 * What one slot holds, as its card shows it. A game that has not reached the Hall counts as empty.
 * The slot being played is read from the live game in memory when there is one, never from storage.
 */
export type SlotInfo =
  | { kind: 'empty' }
  | { kind: 'game'; game: GameState; text: string }
  | { kind: 'unreadable'; text: string };

export function slotInfo(store: Store, slot: Slot, live?: GameState): SlotInfo {
  if (live) {
    try {
      return hasBegun(live) ? { kind: 'game', game: live, text: saveGame(live) } : { kind: 'empty' };
    } catch {
      return { kind: 'unreadable', text: store.text(slot) ?? '' };
    }
  }
  return infoOf(store.peek(slot));
}

/**
 * What a slot holds, from what a read of its key found. A read that failed is not taken as empty: the slot
 * may hold a game this page cannot see, so it reads as a game that cannot be read, with no text to back up.
 */
export function infoOf(peek: Peek): SlotInfo {
  if (!peek.ok) return { kind: 'unreadable', text: '' };
  const text = peek.text;
  try {
    if (text === null) return { kind: 'empty' };
    const read = readSave(text);
    if (read.ok) return hasBegun(read.game) ? { kind: 'game', game: read.game, text: saveGame(read.game) } : { kind: 'empty' };
    if (read.reason === 'empty') return { kind: 'empty' };
    return { kind: 'unreadable', text };
  } catch {
    return { kind: 'unreadable', text: text ?? '' };
  }
}

/** True if two reads of a slot found the same thing: the same text, or a failure both times. */
export function samePeek(a: Peek, b: Peek): boolean {
  if (!a.ok || !b.ok) return a.ok === b.ok;
  return a.text === b.text;
}

/**
 * A game has begun once its first ten heroes have been called: the warden's offer, and the Hall after it.
 * Before that it holds a title screen or one first hero, and counts as empty everywhere.
 */
export function hasBegun(game: GameState): boolean {
  return game.phase === 'hall' || game.phase === 'offer';
}

// ----- look before write ----------------------------------------------------------------

export type WriteResult = 'ok' | 'failed' | 'changed';

/**
 * The writer of the slot a page opened. It remembers the exact text it last read from or wrote to the slot.
 * Before each write it reads the slot again: if the stored text is neither that text nor the one about to be
 * written, someone else has changed it, and it does not write. If the read itself fails, it tries the write.
 */
export interface SlotWriter {
  write(text: string): WriteResult;
  /** The text this page last read from or wrote to its slot. */
  known(): string | null;
  /** True if the slot now holds something this page did not put there. */
  changedElsewhere(): boolean;
  /** True if the slot held this page's game and is empty now. */
  erasedElsewhere(): boolean;
}

export function slotWriter(store: Store, slot: Slot, known: string | null): SlotWriter {
  let last = known;
  return {
    write(text) {
      const now = store.peek(slot);
      // An emptied slot never blocks the write. If the browser lost its storage while this page was open,
      // the game in this page is the only copy left, and it is written back.
      if (now.ok && now.text !== null && now.text !== last && now.text !== text) return 'changed';
      if (!store.write(slot, text)) return 'failed';
      last = text;
      return 'ok';
    },
    known: () => last,
    changedElsewhere() {
      const now = store.peek(slot);
      return now.ok && now.text !== null && now.text !== last;
    },
    erasedElsewhere() {
      const now = store.peek(slot);
      return now.ok && now.text === null && last !== null;
    },
  };
}
