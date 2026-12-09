// What each written skill does in a fight, and what the log says when it happens.
// This is data, keyed by the skill ids in the cast. A skill with no entry here is only words on the page:
// the fight ignores it and the hero page says so. New or changed characters need a new entry, not new code.
//
// In a line: {name} is the user, {target} is the enemy or the ally, {n} is the number.

import type { SkillEffect } from '../engine/types';
import { KIT_PLAY, signaturePlays, type Signature } from './kits';
import signatures from './signatures.json';

export interface SkillPlay {
  effect: SkillEffect;
  /** The log line when it is used. */
  line: string;
  /** One more log line, the first time a hidden skill shows itself. */
  first?: string;
  /** For a brace only: the log line when the brace holds someone up. {name} laid it, {target} is held up. */
  held?: string;
}

export const SKILL_PLAY: Record<string, SkillPlay> = {
  // ----- with a first use line: a hero born at three stars starts with these unseen -----
  hesper_warm_broth: {
    effect: { kind: 'heal', power: 1.5 },
    line: '{name} cleans and dresses {target} and gets something hot into them. {n} back.',
    first: '{name} smelled that wound turning before anyone saw it.',
  },
  tobin_set_wedge: {
    effect: { kind: 'stagger', power: 2.0, turns: 1 },
    line: '{name} hammers a wedge into {target} for {n}. It staggers.',
    first: '{name} heard that joint tick before it moved.',
  },
  mave_ripple_gig: {
    effect: { kind: 'strike', power: 2.4, sure: true },
    line: '{name} reads the ripple and puts the gig into {target} for {n}.',
    first: '{name} saw a ripple nobody else saw.',
  },
  vida_read_the_hands: {
    effect: { kind: 'mark', power: 1.8, bonus: 0.3 },
    line: '{name} watches {target} like a liar\'s hands and cuts it for {n}. Its weak place is plain to everyone now.',
    first: '{name} knew what it would do next.',
  },
  ambrose_form_the_line: {
    effect: { kind: 'guard', cut: 0.2 },
    line: '{name} calls the front row into step. They take less for a while.',
    first: '{name} has found a parade voice.',
  },
  joss_lifeline: {
    effect: { kind: 'save' },
    line: '{name} has a line on {target} and hauls them clear.',
    first: '{name} had that line ready before the fall.',
  },
  joss_sure_knot: {
    effect: { kind: 'knot' },
    line: '{target} should be down. The knot {name} tied holds.',
    first: 'Nobody knew {name} had roped them.',
  },
  kit_dark_shot: {
    effect: { kind: 'strike', power: 2.4, sure: true },
    line: '{name} puts a bolt in the weak joint of {target} for {n}.',
    first: '{name} shot into the murk where nobody else could see.',
  },
  // ----- no first use line: shown from the start -----
  noemi_strap_and_stick: { effect: { kind: 'save' }, line: '{name} splints {target} where they lie.' },
  noemi_lift_the_weight: { effect: { kind: 'heal', power: 1.6 }, line: '{name} takes the weight off {target}. {n} back.' },
  pella_dead_weight: { effect: { kind: 'strike', power: 2.6 }, line: '{name} doubles the weight on {target} for {n}.' },
  everard_true_eye: { effect: { kind: 'mark', power: 1.6, bonus: 0.3 }, line: '{name} marks the flaw in {target} for {n}. Everyone can see it now.' },
  everard_measured_press: { effect: { kind: 'strike', power: 2.4 }, line: '{name} crushes {target} with measure for {n}.' },
  everard_ruled_brace: { effect: { kind: 'brace' }, line: '{name} lays a ruled line across the floor. Nobody falls while it holds.' },
  fergus_gate_shove: { effect: { kind: 'stagger', power: 2.0, turns: 1 }, line: '{name} drives the tall shield into {target} for {n}. It staggers.' },
  fergus_next_watch: { effect: { kind: 'watch' }, line: '{name} steps in front of {target}.' },
  wenna_salt_poultice: { effect: { kind: 'heal', power: 1.6 }, line: '{name} packs salt into {target}. {n} back.' },
  wenna_long_night: { effect: { kind: 'stagger', power: 0, turns: 2 }, line: '{name} holds {target} still with measure.' },
  // ----- the shared class kits and the four and five stars' signatures, for heroes from the roster file -----
  ...KIT_PLAY,
  ...signaturePlays(signatures as Signature[]),
};

export function playOf(skillId: string): SkillPlay | undefined {
  return SKILL_PLAY[skillId];
}

export function effectOf(skillId: string): SkillEffect | undefined {
  return SKILL_PLAY[skillId]?.effect;
}

/** Fills a log line. */
export function fillLine(line: string, parts: { name: string; target?: string; n?: number }): string {
  return line
    .split('{name}').join(parts.name)
    .split('{target}').join(parts.target ?? 'it')
    .split('{n}').join(String(parts.n ?? 0));
}
