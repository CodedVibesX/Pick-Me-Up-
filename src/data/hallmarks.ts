// The hallmarks as data: one of their own for each of the 12 written heroes, and a few that anyone can be offered.
import type { Role } from '../engine/types';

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
  /** For a run hallmark: points off each one's chance to be hurt on a Daily Expedition. */
  ease?: number;
  /** If set, only a hero of one of these roles can be offered it. */
  roles?: Role[];
}

// Every number below is a draft for the tuner. The units are those of the fight: hundredths for blows and heals,
// points for saves, rounds for the limit, and 1 to switch a rule off. Keep `what` in step with the numbers.
export const HALLMARKS: HallmarkDef[] = [
  // ----- one of their own for each of the 12, each on a rule of the game that their own skills do not answer -----
  {
    id: 'dark_sense', own: 'hesper', name: 'Dark Sense',
    what: 'While she stands, the dark rule does not apply.',
    line: '{name} smells them in the dark and points.',
    party: { seeDark: 1 },
  },
  {
    id: 'blow_warning', own: 'tobin', name: 'Blow Warning',
    what: 'While he stands, a keeper\'s heavy blow lands 20 in 100 softer on everyone.',
    line: '{name} hears the stone tick and shouts in time.',
    party: { chargeEase: 20 },
  },
  {
    id: 'long_breath', own: 'mave', name: 'Long Breath',
    what: 'While she stands, each stage lasts 1 round longer before the party must fall back.',
    line: '{name} sets a slow pace and keeps them at it a little longer.',
    party: { limitPlus: 1 },
  },
  {
    // The id stays as it was, so a save that has seen it still knows it.
    id: 'first_move', own: 'vida', name: 'Quick Eyes',
    what: 'Blows on her land 10 in 100 softer.',
    line: '{name} reads the blow before it comes.',
    hero: { takenCut: 10 },
  },
  {
    id: 'lifts_low_mood', own: 'ambrose', name: 'Lifts Low Mood',
    what: 'Nobody in his party fights worse for Low Mood.',
    line: '{name} calls the step, and the ones with no heart fall in with it.',
    party: { noLow: 1 },
  },
  {
    id: 'easy_climb', own: 'joss', name: 'Easy Climb',
    what: 'On a steep floor the party arrives with full breath.',
    line: '{name} rigged a line on the way up. Nobody is winded.',
    party: { steepEase: 1 },
  },
  {
    id: 'sure_gear', own: 'kit', name: 'Sure Gear',
    what: 'On a Daily Expedition with him, each one takes 3 off the chance to be hurt.',
    line: '{name} checks every catch and strap before they set out.',
    outside: 'run', ease: 3,
  },
  {
    id: 'better_saves', own: 'noemi', name: 'Better Saves',
    what: 'If she is standing at the end, each one who fell gets 5 more on each save.',
    line: '{name} kneels by the fallen and keeps them breathing.',
    party: { savePlus: 5 },
  },
  {
    id: 'break_mend', own: 'pella', name: 'Break Mend',
    what: 'At the break of a boss floor, the most hurt one standing gets 20 in 100 of their health back.',
    line: '{name} catches the one who is falling and sets them down easy.',
    party: { breakHeal: 20 },
  },
  {
    id: 'no_strain', own: 'everard', name: 'No Strain',
    what: 'Pushed training never strains him.',
    line: '{name} measures each step at the track and never overreaches.',
    outside: 'track',
  },
  {
    id: 'narrow_guard', own: 'fergus', name: 'Narrow Guard',
    what: 'In front on a narrow floor, blows on him land 20 in 100 softer.',
    line: '{name} fills the gap with his shield and lets it hit.',
    hero: { takenCut: 20 }, onRule: 'narrow', inFront: true,
  },
  {
    id: 'clean_water', own: 'wenna', name: 'Flood Healing',
    what: 'While she stands, the water takes 1 in 6 of each heal, not 3 in 10.',
    line: '{name} tastes the water and salts every cut before it can sour.',
    party: { floodEase: 1 },
  },

  // ----- ones that anyone can be offered -----
  {
    id: 'heavy_hand', name: 'Heavy Hand',
    what: 'Their own blows land 5 in 100 harder.',
    line: '{name} puts a little more behind each blow.',
    hero: { outPlus: 5 },
  },
  {
    id: 'thick_skin', name: 'Thick Skin',
    what: 'Blows on them land 5 in 100 softer.',
    line: '{name} takes the hit and barely feels it.',
    hero: { takenCut: 5 },
  },
  {
    id: 'kind_hands', name: 'Kind Hands',
    what: 'Their heals give 8 in 100 more. Medics only.',
    line: '{name} gives a little more with each heal.',
    hero: { healPlus: 8 }, roles: ['medic'],
  },
  {
    id: 'quick_start', name: 'Quick Start',
    what: 'They act before everyone in round 1 of each stage, but blows on them land 5 in 100 harder.',
    line: '{name} is moving before anyone else is ready.',
    hero: { firstPlus: 1, takenCut: -5 },
  },
  {
    id: 'own_way', name: 'Own Way',
    what: 'Their own blows land 8 in 100 harder, but they do not join a Focus order.',
    line: '{name} picks a fight of their own and hits it hard.',
    hero: { outPlus: 8, holdBack: 1 },
  },
  {
    id: 'braced', name: 'Braced',
    what: 'A keeper\'s heavy blow lands 15 in 100 softer on them, but their own blows land 4 in 100 softer.',
    line: '{name} sets both feet before the big one lands.',
    hero: { chargeCut: 15, outPlus: -4 },
  },
];

