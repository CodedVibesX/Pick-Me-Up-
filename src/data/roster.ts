// Heroes from the roster file. src/data/roster.json is written only by the importer, one row per hero.
// A row becomes a HeroDef here: the class sets the role and the kit, and the star sets how many skills it gets.
// This file never imports cast.ts, so cast.ts can import it without a cycle.

import type { HeroDef, Role, SkillDef } from '../engine/types';
import codes from './codes.json';
import signatureFile from './signatures.json';
import { KITS, kitId, signatureEntry, type Signature } from './kits';

/** One hero as the importer writes it. */
export interface RosterRow {
  id: string;
  name: string;
  star: number;
  race: string;
  class: string;
  /** A colour like #b5651d. */
  accent: string;
  talent: 'a' | 'b';
  /** The star the card was drawn at. */
  artStar: number;
  /** The first 12 characters of the sha256 of the source picture. */
  src: string;
  age?: number;
  /** The importer may note a signature here. The game reads signatures from signatures.json only. */
  signature?: unknown;
  /** A retired hero stays in the cast so old saves load, but is never pulled again. */
  retired?: boolean;
  /** Art only rows for the 12. They never reach roster.json. */
  redraw?: boolean;
}

/** Class code to fight role, from the shared codes file. */
export const CLASS_ROLE: Record<string, Role> = codes.classes as Record<string, Role>;
/** Class code to the words a screen shows. */
export const CLASS_WORDS: Record<string, string> = codes.classWords;
/** Race code to the words a screen shows. */
export const RACE_WORDS: Record<string, string> = codes.races;

/** A hero id: lower case letters and digits, starting with a letter. No underscore, so a kit id can never clash. */
export const HERO_ID = /^[a-z][a-z0-9]*$/;

/**
 * Race and class for the 12 written heroes, kept here so their entries in cast.ts stay exactly as written.
 * Their fights do not change: they keep their own skills, and no rule reads race or class.
 */
export const ORIGINAL_TAGS: Record<string, { race: string; heroClass: string }> = {
  hesper: { race: 'human', heroClass: 'healer' },
  tobin: { race: 'human', heroClass: 'sword' },
  mave: { race: 'human', heroClass: 'archer' },
  vida: { race: 'human', heroClass: 'rogue' },
  ambrose: { race: 'human', heroClass: 'knight' },
  joss: { race: 'human', heroClass: 'ranger' },
  kit: { race: 'human', heroClass: 'crossbow' },
  noemi: { race: 'human', heroClass: 'healer' },
  pella: { race: 'human', heroClass: 'mage' },
  everard: { race: 'human', heroClass: 'rune_smith' },
  fergus: { race: 'human', heroClass: 'knight' },
  wenna: { race: 'human', heroClass: 'alchemist' },
};

/** Race and class of any hero: from its own fields, or from ORIGINAL_TAGS for the 12. */
export function tagsOf(def: HeroDef): { race?: string; heroClass?: string } {
  const tags = ORIGINAL_TAGS[def.id];
  return { race: def.race ?? tags?.race, heroClass: def.heroClass ?? tags?.heroClass };
}

/**
 * The talent letter the importer writes when a row first appears: add up the character codes of the id.
 * An odd sum gives b, an even sum gives a. After that the letter in the row is what counts.
 */
export function talentLetter(id: string): 'a' | 'b' {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return sum % 2 === 1 ? 'b' : 'a';
}

/** Every signature in signatures.json, by hero id. */
export const SIGNATURES: Map<string, Signature> = new Map((signatureFile as Signature[]).map((s) => [s.id, s]));

function skillOf(id: string): SkillDef {
  const kit = KITS[id];
  if (!kit) throw new Error(`No kit skill ${id}`);
  return { ...kit.def };
}

/** The plain line for a roster row whose star is not a hero's star, with how to fix it. */
export function starProblem(row: { id: string; star: unknown }): string | null {
  const star = row.star;
  if (Number.isInteger(star) && (star as number) >= 3 && (star as number) <= 5) return null;
  return `star of ${row.id} is ${String(star)}: a hero is 3, 4 or 5 star. Set the star in the row to 3, 4 or 5.`;
}

/**
 * The skills a roster hero holds, by star. Three star: the talent and B. Four and five star: the talent, B and
 * an exclusive, which is the hero's signature when one is written, else C. A star under 3 is no hero's star.
 */
export function ladderOf(row: RosterRow, _role?: Role): SkillDef[] {
  if (!(row.star >= 3)) throw new Error(`Roster row ${row.id}: ${starProblem(row)}`);
  const talent = skillOf(kitId(row.class, row.talent));
  const second = skillOf(kitId(row.class, 'B'));
  if (row.star === 3) return [talent, second];
  const sig = SIGNATURES.get(row.id);
  return [talent, second, sig ? { ...signatureEntry(sig).def } : skillOf(kitId(row.class, 'C'))];
}

/** Builds a HeroDef from a roster row. A row with an unknown class is an error, so a bad file fails loudly in the tests. */
export function fromRoster(row: RosterRow): HeroDef {
  const role = CLASS_ROLE[row.class];
  if (!role) throw new Error(`Roster row ${row.id} has an unknown class: ${row.class}`);
  const def: HeroDef = {
    id: row.id,
    name: row.name,
    star: row.star,
    role,
    tutorialPick: false,
    skills: ladderOf(row, role),
    race: row.race,
    heroClass: row.class,
    accent: row.accent,
  };
  if (row.age !== undefined) def.age = row.age;
  if (row.retired) def.retired = true;
  return def;
}
