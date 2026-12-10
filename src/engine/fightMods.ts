// The numbers a fight reads from hallmarks and from Low Mood. They are built once, when a climb starts, and kept in
// the climb's scratch, so nothing outside can change a fight under way. A missing key reads as 0, and 0 always means
// no change, so a climb saved by an older build plays on exactly as before.
//
// Keys in scratch: h{i}_m_<name> for a number of hero i alone, p_<name> for a party number, and p_<name>_by for the
// hero who gives it, as the hero's index plus one, or 0 for nobody.

import { HALLMARKS, HERO_MODS, PARTY_MODS, type HallmarkDef, type HeroMod, type PartyMod } from '../data/hallmarks';
import type { FloorDef } from './floors';
import { awake, hallmarksOf } from './hallmarks';
import { lowInFight } from './mood';
import type { ClimbState, GameState, HeroState } from './types';

/** What Low Mood gives a hero: their own blows a tenth softer, and they do not join a Focus order. */
export const LOW_MOOD_MODS: Partial<Record<HeroMod, number>> = { soft: 1, holdBack: 1 };

/** Party numbers that hold whatever happens to the one who gives them. Every other party number ends when the giver is down. */
export const PARTY_MODS_ALWAYS: PartyMod[] = ['steepEase', 'noLow'];

/** The numbers one hero brings to a fight. */
export interface FightMods {
  /** Numbers for the hero alone, from hallmarks. Low Mood is not in here. */
  hero: Partial<Record<HeroMod, number>>;
  /** Numbers for the whole party, from hallmarks. */
  party: Partial<Record<PartyMod, number>>;
  /** True if the hero starts with Low Mood. The fight adds LOW_MOOD_MODS unless someone in the party lifts it. */
  low: boolean;
  /** The hallmark ids awake for this hero in this fight. */
  marks: string[];
}

/** Nothing at all: the numbers of a hero before floor 6 is cleared. */
export const NO_MODS: FightMods = { hero: {}, party: {}, low: false, marks: [] };

/** True if the slot is in the front row. */
function inFrontSlot(slot: number): boolean {
  return slot <= 1;
}

/** True if this hallmark's numbers apply on this floor. */
function fitsFloor(def: HallmarkDef, floor: FloorDef): boolean {
  return !def.onRule || def.onRule === floor.rule;
}

/** True if this hallmark's hero numbers apply to a hero in this slot. */
function fitsSlot(def: HallmarkDef, slot: number): boolean {
  return !def.inFront || inFrontSlot(slot);
}

function sumInto<K extends string>(into: Partial<Record<K, number>>, from: Partial<Record<K, number>> | undefined, names: K[]): void {
  if (!from) return;
  for (const k of names) {
    const v = from[k] ?? 0;
    if (typeof v === 'number' && Number.isFinite(v) && v !== 0) into[k] = (into[k] ?? 0) + v;
  }
}

/**
 * The numbers one hero brings to a fight on this floor, from the slot they stand in. Before floor 6 is cleared it
 * gives nothing at all: no hallmark until they wake, and no Low Mood until its own floor. The table is the real one
 * unless a test gives its own.
 */
export function fightModsOf(state: GameState, hero: HeroState, floor: FloorDef, slot: number, table: HallmarkDef[] = HALLMARKS): FightMods {
  // Low Mood keeps to its own floor in mood.ts, and hallmarks to theirs, so each rule is held by its own check.
  if (!awake(state)) return { hero: {}, party: {}, low: lowInFight(state, hero), marks: [] };
  const marks = [...new Set(hallmarksOf(state, hero))];
  const out: FightMods = { hero: {}, party: {}, low: lowInFight(state, hero), marks };
  for (const id of marks) {
    const def = table.find((d) => d.id === id);
    if (!def || !fitsFloor(def, floor)) continue;
    if (fitsSlot(def, slot)) sumInto(out.hero, def.hero, HERO_MODS);
    sumInto(out.party, def.party, PARTY_MODS);
  }
  return out;
}

/** What a party brings to a fight, ready for the climb. */
export interface PartyMods {
  /** The keys to add to the climb's scratch. Only numbers that are not 0 are here. */
  scratch: Record<string, number>;
  /** The hallmark ids awake for each hero, in party order. */
  marks: string[][];
  /** True for each hero, in party order, whose Low Mood is left in force. */
  low: boolean[];
  /** The party index of the one who lifted someone's Low Mood, or -1 if nobody's was lifted. */
  lifted: number;
}

/**
 * The numbers of a whole party, in party order. A party number does not add up between two who give it: the larger
 * one holds, from the first who gives it. A party with noLow keeps nobody's Low Mood.
 */
export function partyModsOf(state: GameState, party: { hero: HeroState; slot: number }[], floor: FloorDef, table: HallmarkDef[] = HALLMARKS): PartyMods {
  const each = party.map((p) => fightModsOf(state, p.hero, floor, p.slot, table));
  const scratch: Record<string, number> = {};
  const best: Partial<Record<PartyMod, { v: number; by: number }>> = {};
  each.forEach((m, i) => {
    for (const k of PARTY_MODS) {
      const v = m.party[k] ?? 0;
      if (v !== 0 && (!best[k] || v > best[k]!.v)) best[k] = { v, by: i + 1 };
    }
  });
  for (const k of PARTY_MODS) {
    const b = best[k];
    if (!b) continue;
    scratch[`p_${k}`] = b.v;
    scratch[`p_${k}_by`] = b.by;
  }
  const lifting = (best.noLow?.v ?? 0) > 0;
  const lifted = lifting && each.some((m) => m.low) ? best.noLow!.by - 1 : -1;
  const low = each.map((m) => m.low && !lifting);
  each.forEach((m, i) => {
    const nums: Partial<Record<HeroMod, number>> = { ...m.hero };
    if (low[i]) sumInto(nums, LOW_MOOD_MODS, HERO_MODS);
    for (const k of HERO_MODS) {
      const v = nums[k] ?? 0;
      if (v !== 0) scratch[`h${i}_m_${k}`] = v;
    }
  });
  return { scratch, marks: each.map((m) => m.marks), low, lifted };
}

// ----- reading the numbers in a fight -------------------------------------------

function read(c: ClimbState, key: string): number {
  const v = c.scratch[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

/** A number of hero i alone. 0 if the climb has none. */
export function heroMod(c: ClimbState, i: number, name: HeroMod): number {
  return read(c, `h${i}_m_${name}`);
}

/** The party index of the one who gives a party number, or -1 for nobody. */
export function partyGiver(c: ClimbState, name: PartyMod): number {
  const by = read(c, `p_${name}_by`);
  return by > 0 && c.heroes[by - 1] ? by - 1 : -1;
}

/**
 * A party number as it holds now. Every party number but steepEase and noLow holds only while the one who gives it
 * stands: once they are down it reads as 0.
 */
export function partyMod(c: ClimbState, name: PartyMod): number {
  const v = read(c, `p_${name}`);
  if (v === 0 || PARTY_MODS_ALWAYS.includes(name)) return v;
  const by = partyGiver(c, name);
  return by >= 0 && c.heroes[by].downed ? 0 : v;
}

/**
 * Which of hero i's hallmarks gives this number, by the hallmark table. Null when none does, as for a number that
 * comes from Low Mood alone.
 */
export function markSource(c: ClimbState, i: number, scope: 'hero' | 'party', name: HeroMod | PartyMod, rule: FloorDef['rule'], table: HallmarkDef[] = HALLMARKS): HallmarkDef | null {
  const h = c.heroes[i];
  for (const id of h?.marks ?? []) {
    const def = table.find((d) => d.id === id);
    if (!def || (def.onRule && def.onRule !== rule)) continue;
    if (scope === 'hero') {
      if (def.inFront && !inFrontSlot(h.slot)) continue;
      if ((def.hero?.[name as HeroMod] ?? 0) !== 0) return def;
    } else if ((def.party?.[name as PartyMod] ?? 0) !== 0) {
      return def;
    }
  }
  return null;
}
