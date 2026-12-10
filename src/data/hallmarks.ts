// The hallmarks as data. Empty until the hallmarks are written.
// In a fight a hallmark is a set of numbers copied into the climb when it starts. Every number is neutral at 0.

/** Numbers for the holder alone. */
export type HeroMod = 'soft' | 'holdBack' | 'outPlus' | 'takenCut' | 'chargeCut' | 'healPlus' | 'firstPlus' | 'deathPlus';

/** Numbers for the whole party. */
export type PartyMod = 'seeDark' | 'steepEase' | 'floodEase' | 'limitPlus' | 'chargeEase' | 'savePlus' | 'breakHeal' | 'noLow';

/** Every number for the holder alone, in one list. */
export const HERO_MODS: HeroMod[] = ['soft', 'holdBack', 'outPlus', 'takenCut', 'chargeCut', 'healPlus', 'firstPlus', 'deathPlus'];

/** Every number for the whole party, in one list. */
export const PARTY_MODS: PartyMod[] = ['seeDark', 'steepEase', 'floodEase', 'limitPlus', 'chargeEase', 'savePlus', 'breakHeal', 'noLow'];

/** One hallmark. */
export interface HallmarkDef {
  id: string;
  /** The app's name for it, on the hero page and the picker. */
  name: string;
  /** One plain sentence: what it does. */
  what: string;
  /** What the fight log says the first time it acts in a climb. "{name}" is the hero. The people's words. It never names the hallmark. */
  line: string;
  /** The hero whose own it is, if it is someone's own. */
  own?: string;
  /** Numbers for the holder alone. */
  hero?: Partial<Record<HeroMod, number>>;
  /** Numbers for the whole party. All but steepEase and noLow hold only while the holder stands. */
  party?: Partial<Record<PartyMod, number>>;
  /** If set, the numbers apply only on a floor with this rule. */
  onRule?: 'dark' | 'steep' | 'flooded' | 'narrow';
  /** If true, the hero numbers apply only while the holder is in a front slot. */
  inFront?: boolean;
  /** Acts outside the fight. The hallmark pack reads these itself. */
  outside?: 'run' | 'track';
}

export const HALLMARKS: HallmarkDef[] = [];
