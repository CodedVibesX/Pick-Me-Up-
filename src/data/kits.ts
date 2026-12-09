// The shared skill kits, one per class, and the two shared passives.
// A hero from the roster file gets its skills from here, by class and star, so a new hero needs no new code.
// Every effect is one of the presets below, which are numbers the game already uses for the 12 written heroes.
// Names and lines say only what the move does, in plain words, until the owner settles the world.
//
// In a line: {name} is the user, {target} is the enemy or the ally, {n} is the number.
// A first line only ever gets {name}, because it is said before the move lands.
//
// This file imports nothing from src/data, so skills.ts and roster.ts can both read it without a cycle.

import type { Role, SkillDef, SkillEffect } from '../engine/types';

/** Same shape as SkillPlay in skills.ts. Declared here so this file does not import skills.ts. */
export interface KitPlay {
  effect: SkillEffect;
  line: string;
  first?: string;
  /** For a brace only: the line when it holds someone up. {name} laid it, {target} is held up. */
  held?: string;
}

export interface KitEntry {
  def: SkillDef;
  play: KitPlay;
}

/** The only effects a kit or a signature may use. Each one is already in play for one of the 12. */
export const PRESETS = {
  strike: { kind: 'strike', power: 2.6 },
  sure_strike: { kind: 'strike', power: 2.4, sure: true },
  heal: { kind: 'heal', power: 1.6 },
  light_heal: { kind: 'heal', power: 1.5 },
  stagger: { kind: 'stagger', power: 2.0, turns: 1 },
  hold: { kind: 'stagger', power: 0, turns: 2 },
  mark: { kind: 'mark', power: 1.8, bonus: 0.3 },
  guard: { kind: 'guard', cut: 0.2 },
  watch: { kind: 'watch' },
  brace: { kind: 'brace' },
  save: { kind: 'save' },
  knot: { kind: 'knot' },
} as const satisfies Record<string, SkillEffect>;

export type PresetName = keyof typeof PRESETS;

/** One sentence per preset, for the hero page. A shared id therefore reads the same on every hero. */
const PRESET_WHAT: Record<PresetName, string> = {
  strike: 'A heavy hit on one enemy.',
  sure_strike: 'A hit on one enemy that cannot miss.',
  heal: 'Heals the most hurt ally.',
  light_heal: 'Heals the most hurt ally a little.',
  stagger: 'A hit that makes one enemy lose its next turn.',
  hold: 'Once a climb, when an ally is under half health, the biggest enemy loses its next two turns. It does no damage.',
  mark: 'A hit that leaves one enemy open, so every hero hits it harder until the next round ends.',
  guard: 'The front row takes less until the next round ends.',
  watch: 'Blows aimed at the most hurt ally land on the user until the next round ends.',
  brace: 'Once a climb, when an ally is close to falling, nobody can be knocked down until the round ends.',
  save: 'Once a climb, when another ally is knocked down, they are as likely to live as if a medic stood by.',
  knot: 'Once a climb, the first other ally who would be knocked down stays up with 1 health.',
};

/** A fresh copy, so no two skills share one effect object. */
function effectOf(preset: PresetName): SkillEffect {
  return { ...PRESETS[preset] } as SkillEffect;
}

type Slot = 'a' | 'b' | 'B' | 'C';

/** One kit skill as written: [name, preset, line]. */
type Row = [name: string, preset: PresetName, line: string];

/**
 * The line the first time a hidden skill is used. It only names the skill, because kit lines say what a move does
 * and nothing more. Only the talents and the shared passives get one. A hero born at three stars starts with those unseen.
 */
export function firstLine(skillName: string): string {
  return `{name} shows a skill nobody had seen: ${skillName}.`;
}

/** The 13 classes. a and b are the two talents a hero may be born with, B is the three star skill, C the fallback exclusive. */
const KIT_TABLE: Record<string, Record<Slot, Row>> = {
  // ----- front -----
  sword: {
    a: ['Hard Cut', 'strike', '{name} brings the blade down hard on {target} for {n}.'],
    b: ['Pommel Knock', 'stagger', '{name} knocks {target} back with the hilt for {n}. It staggers.'],
    B: ['Opening Cut', 'mark', '{name} cuts {target} open for {n}. Everyone can see the gap now.'],
    C: ['Pinning Blade', 'hold', '{name} pins {target} in place with the blade.'],
  },
  knight: {
    a: ['Shield Wall', 'guard', '{name} raises the shield and the front row closes up. They take less for a while.'],
    b: ['Shield Bash', 'stagger', '{name} slams the shield into {target} for {n}. It staggers.'],
    B: ['Cover', 'watch', '{name} steps in front of {target} with the shield up.'],
    C: ['Stand Fast', 'knot', '{target} should be down. {name} holds them up behind the shield.'],
  },
  lancer: {
    a: ['Long Thrust', 'sure_strike', '{name} drives the lance into {target} for {n}.'],
    b: ['Sweep Aside', 'stagger', '{name} sweeps {target} off its feet with the shaft for {n}. It staggers.'],
    B: ['Lance Line', 'guard', '{name} sets the lance point out in front of the line. The front row takes less for a while.'],
    C: ['Charge', 'strike', '{name} charges {target} for {n}.'],
  },
  berserker: {
    a: ['Wild Swing', 'strike', '{name} swings wildly and hits {target} for {n}.'],
    b: ['Rend', 'mark', '{name} tears into {target} for {n}. It is open to everyone now.'],
    B: ['Crushing Blow', 'stagger', '{name} crushes {target} for {n}. It staggers.'],
    C: ['Roar', 'guard', '{name} roars and the enemies hang back. The front row takes less for a while.'],
  },
  // ----- back -----
  archer: {
    a: ['True Shot', 'sure_strike', '{name} looses a careful arrow into {target} for {n}.'],
    b: ['Marking Arrow', 'mark', '{name} puts an arrow in a weak place on {target} for {n}. Everyone can see it now.'],
    B: ['Heavy Arrow', 'strike', '{name} draws to the full and hits {target} for {n}.'],
    C: ['Pinning Shot', 'hold', '{name} pins {target} where it stands.'],
  },
  crossbow: {
    a: ['Knockback Bolt', 'stagger', '{name} hits {target} with a heavy bolt for {n}. It staggers.'],
    b: ['Steady Bolt', 'sure_strike', '{name} rests the crossbow and puts a bolt in {target} for {n}.'],
    B: ['Weak Point Bolt', 'mark', '{name} puts a bolt in the weak point of {target} for {n}. Everyone can see it now.'],
    C: ['Cover Fire', 'guard', '{name} keeps up a steady fire. The front row takes less for a while.'],
  },
  // ----- caster -----
  mage: {
    a: ['Force Bolt', 'strike', '{name} hurls a bolt of force at {target} for {n}.'],
    b: ['Jolt', 'stagger', '{name} jolts {target} for {n}. It staggers.'],
    B: ['Revealing Light', 'mark', '{name} lights up {target} for {n}. Everyone can see where to hit.'],
    C: ['Binding Spell', 'hold', '{name} binds {target} in place with a spell.'],
  },
  summoner: {
    a: ['Summoned Hound', 'sure_strike', '{name} sends a summoned hound at {target}. It bites for {n}.'],
    b: ['Summoned Ram', 'stagger', '{name} sends a summoned ram into {target} for {n}. It staggers.'],
    B: ['Summoned Swarm', 'mark', '{name} sends a swarm at {target} for {n}. It is open to everyone now.'],
    C: ['Summoned Chains', 'hold', '{name} calls up chains that hold {target} still.'],
  },
  rune_smith: {
    a: ['Ward Rune', 'guard', '{name} cuts a ward rune in front of the line. The front row takes less for a while.'],
    b: ['Weak Rune', 'mark', '{name} burns a rune into {target} for {n}. Everyone can see the weak place now.'],
    B: ['Blast Rune', 'sure_strike', '{name} sets off a rune under {target} for {n}.'],
    C: ['Holding Rune', 'hold', '{name} lays a holding rune under {target}. It cannot move.'],
  },
  // ----- medic -----
  healer: {
    a: ['Mend Wounds', 'light_heal', '{name} binds up {target}. {n} back.'],
    b: ['Ward', 'guard', '{name} puts a ward over the front row. They take less for a while.'],
    B: ['Reach the Fallen', 'save', '{name} gets to {target} in time.'],
    C: ['Deep Heal', 'heal', '{name} heals {target} deeply. {n} back.'],
  },
  alchemist: {
    a: ['Healing Draught', 'light_heal', '{name} pours a healing draught over {target}. {n} back.'],
    b: ['Sleeping Draught', 'hold', '{name} throws a sleeping draught at {target}. It stops.'],
    B: ['Reviving Draught', 'save', '{name} gets a draught into {target} where they fell.'],
    C: ['Flash Flask', 'stagger', '{name} throws a flask at {target} for {n}. It staggers.'],
  },
  // ----- scout -----
  rogue: {
    a: ['Find the Gap', 'mark', '{name} finds a gap in {target} and cuts it for {n}. Everyone can see the gap now.'],
    b: ['Sure Stab', 'sure_strike', '{name} slips in close and stabs {target} for {n}.'],
    B: ['Hamstring', 'stagger', '{name} cuts low at {target} for {n}. It staggers.'],
    C: ['Back Stab', 'strike', '{name} stabs {target} from behind for {n}.'],
  },
  ranger: {
    a: ['Trip Line', 'stagger', '{name} trips {target} for {n}. It staggers.'],
    b: ['Sure Shot', 'sure_strike', '{name} takes a steady shot at {target} for {n}.'],
    B: ['Tracking Mark', 'mark', '{name} marks {target} for {n}. Everyone can see where to hit.'],
    C: ['Rope Clear', 'save', '{name} gets a rope to {target} and pulls them clear.'],
  },
};

/**
 * The held line of a signature brace, which has only one line of its own.
 * No class kit has a brace: in the balance probes a brace cost its maker a turn for one round of cover and left
 * every kit that held one well under the heroes of the same star and seat, so the kits use hold, knot or save.
 */
const SIGNATURE_HELD = '{target} should be down. What {name} set holds.';

/** The two shared passives. One id each, so two heroes holding the same one share one trigger a climb. */
const PASSIVE_TABLE: Record<'knot' | 'save', Row> = {
  knot: ['Hold Up', 'knot', '{target} should be down. {name} keeps them standing.'],
  save: ['Quick Aid', 'save', '{name} gets to {target} in time.'],
};

/** Which shared passive each role was given at two stars. Nobody is born with one any more, but a save may hold one through a binding. */
export const PASSIVE_FOR_ROLE: Record<Role, string> = {
  front: 'cls_p_knot',
  scout: 'cls_p_knot',
  medic: 'cls_p_save',
  back: 'cls_p_save',
  caster: 'cls_p_save',
};

/** The class codes that have a kit, in the order of src/data/codes.json. */
export const KIT_CLASSES: string[] = Object.keys(KIT_TABLE);

export function kitId(heroClass: string, slot: Slot): string {
  return `cls_${heroClass}_${slot}`;
}

function entry(id: string, kind: SkillDef['kind'], row: Row, hides: boolean): KitEntry {
  const [name, preset, line] = row;
  const play: KitPlay = { effect: effectOf(preset), line };
  if (hides) play.first = firstLine(name);
  return { def: { id, name, kind, what: PRESET_WHAT[preset] }, play };
}

/** Every kit skill and both passives, by id. 54 in all. */
export const KITS: Record<string, KitEntry> = (() => {
  const out: Record<string, KitEntry> = {};
  for (const [cls, slots] of Object.entries(KIT_TABLE)) {
    out[kitId(cls, 'a')] = entry(kitId(cls, 'a'), 'skill', slots.a, true);
    out[kitId(cls, 'b')] = entry(kitId(cls, 'b'), 'skill', slots.b, true);
    out[kitId(cls, 'B')] = entry(kitId(cls, 'B'), 'skill', slots.B, false);
    out[kitId(cls, 'C')] = entry(kitId(cls, 'C'), 'exclusive', slots.C, false);
  }
  out.cls_p_knot = entry('cls_p_knot', 'passive', PASSIVE_TABLE.knot, true);
  out.cls_p_save = entry('cls_p_save', 'passive', PASSIVE_TABLE.save, true);
  return out;
})();

/** The play entries of every kit skill, to spread into SKILL_PLAY. */
export const KIT_PLAY: Record<string, KitPlay> = Object.fromEntries(Object.entries(KITS).map(([id, k]) => [id, k.play]));

// ----- signatures ------------------------------------------------------------

/** A four or five star's own skill, as written in src/data/signatures.json. */
export interface Signature {
  id: string;
  name: string;
  line: string;
  effect: string;
}

/** The effect words a signature may use, each mapped to a preset. */
export const SIGNATURE_EFFECTS: Record<string, PresetName> = {
  strike: 'strike',
  sure_strike: 'sure_strike',
  heal: 'heal',
  stagger: 'stagger',
  hold: 'hold',
  mark: 'mark',
  guard: 'guard',
  watch: 'watch',
  brace: 'brace',
  save: 'save',
  knot: 'knot',
};

export function signatureId(heroId: string): string {
  return `${heroId}_sig`;
}

/** The skill a signature becomes. An effect word off the menu is an error, so a bad file fails loudly in the tests. */
export function signatureEntry(sig: Signature): KitEntry {
  const preset = SIGNATURE_EFFECTS[sig.effect];
  if (!preset) throw new Error(`Signature for ${sig.id} has an unknown effect: ${sig.effect}`);
  const id = signatureId(sig.id);
  const play: KitPlay = { effect: effectOf(preset), line: sig.line };
  if (preset === 'brace') play.held = SIGNATURE_HELD;
  return { def: { id, name: sig.name, kind: 'exclusive', what: PRESET_WHAT[preset] }, play };
}

/** The play entries of every signature, to spread into SKILL_PLAY. */
export function signaturePlays(sigs: Signature[]): Record<string, KitPlay> {
  return Object.fromEntries(sigs.map((s) => [signatureId(s.id), signatureEntry(s).play]));
}
