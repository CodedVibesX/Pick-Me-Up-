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
  /** For a door only: the log line when a blow meant for someone else lands on the holder. {target} is the one it was meant for. */
  took?: string;
  /** For a door only: the log line for each turn the holder loses after. */
  spent?: string;
}

/**
 * The kinds of effect that a binding can pass on: those the fight had before the five written skills joined it.
 * The five kinds those skills brought never pass, so a binding draws the shared dice exactly as often as before.
 */
export const PASSING_KINDS: ReadonlySet<SkillEffect['kind']> = new Set<SkillEffect['kind']>([
  'strike', 'stagger', 'mark', 'heal', 'guard', 'watch', 'brace', 'save', 'knot',
]);

/**
 * True for the five written skills that joined the fight later. Every hero who has one holds it from arrival, so it
 * never waits at the track to be shown, and a climb takes it only from a hero who holds it.
 */
export function joinedLate(skillId: string): boolean {
  const effect = SKILL_PLAY[skillId]?.effect;
  return !!effect && !PASSING_KINDS.has(effect.kind);
}

/** True if a binding may pass this skill on: it does something in a fight, of a kind that passes. */
export function passesOn(skillId: string): boolean {
  const effect = SKILL_PLAY[skillId]?.effect;
  return !!effect && PASSING_KINDS.has(effect.kind);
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
  // ----- the five that joined the fight later. No first use line, so nobody arrives with one of them hidden -----
  ambrose_dry_feet: { effect: { kind: 'endure', rounds: 2 }, line: '{name} sets an easy pace. The party can stay {n} rounds longer.' },
  kit_spring_hand: { effect: { kind: 'steady', rounds: 1 }, line: '{name} has reset every catch and spring. Nothing jams this time.' },
  pella_slow_fall: { effect: { kind: 'soften', cut: 0.6 }, line: '{name} catches the weight of the blow on {target}. Most of it never lands.' },
  fergus_hold_the_door: {
    effect: { kind: 'door', rounds: 3, rest: 2 },
    line: '{name} plants the tall shield in the gap. Nothing gets past.',
    took: '{name} takes the blow meant for {target}.',
    spent: '{name} leans on the shield, spent, and does nothing.',
  },
  wenna_taste_the_drip: { effect: { kind: 'first' }, line: '{name} tastes the seep and points. The party moves before the Press does.' },
  // ----- the shared class kits and the four and five stars' signatures, for heroes from the roster file -----
  ...KIT_PLAY,
  ...signaturePlays(signatures as Signature[]),
};

/**
 * What the fight log says when the second effect of a seasoned skill takes hold, keyed on the kind of effect.
 * The people's plain words. {name} is the user, {target} the enemy or the ally, {n} the number. Drafts for the owner.
 */
export const SEASONED_LINES = {
  strike: '{target} is left open for a moment.',
  stagger: '{target} is slow to come back from it.',
  mark: 'The mark on {target} will hold a while longer.',
  heal: '{name} has enough left over for {target}. {n} back.',
  guard: 'The back row keeps close behind them.',
  watch: '{name} sets their feet.',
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
