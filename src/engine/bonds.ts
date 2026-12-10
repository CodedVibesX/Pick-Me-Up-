// Bonds between two heroes, and what a death does to the ones left behind.

import { castById } from '../data/cast';
import { passesOn } from '../data/skills';
import { hasOldTie } from '../data/ties';
import type { GameState, HeroState, Inherited, Refusal } from './types';

/** The key for the bond between two heroes: both ids, sorted, joined with "|". */
export const pairKey = (a: string, b: string) => [a, b].sort().join('|');

/** How strong the bond between two heroes is, 0 to 3. */
export function pairBond(state: GameState, a: string, b: string): number {
  return state.pairBonds[pairKey(a, b)] ?? 0;
}

/** Under this mood a hero will not go up. The refusal is spent when a day turns, and comes back if the mood is still under the line. */
export const LOW_MOOD = 20;

/** Passives a hero was born with. They can never be replaced. */
export function nativePassives(hero: HeroState): string[] {
  return (castById(hero.id)?.skills ?? []).filter((s) => s.kind === 'passive').map((s) => s.id);
}

/** Every passive a hero holds: the ones they were born with, then the ones taken on through binding. */
export function passivesOf(hero: HeroState): string[] {
  return [...nativePassives(hero), ...hero.inherited.map((p) => p.id)];
}

/**
 * Is the first tied to the second? Either they cleared a floor together,
 * or the first carries an old tie to the second from before the Plinth.
 */
export function isTiedTo(state: GameState, from: string, to: string): boolean {
  return pairBond(state, from, to) >= 1 || hasOldTie(from, to);
}

/** The most passives one hero can hold. */
export const PASSIVE_CAP = 3;

/**
 * The passives a donor could pass to a host in a binding: ones that do something in a fight,
 * and that the host does not hold already. The screen's promise and the binding itself both read this.
 */
export function couldPassOn(host: HeroState, donor: HeroState, inherited: Inherited[] = host.inherited): string[] {
  if (nativePassives(host).length >= PASSIVE_CAP) return [];
  const held = new Set([...nativePassives(host), ...inherited.map((p) => p.id)]);
  // Only the kinds that passed before pass now. The five written skills that joined the fight later never pass.
  return [...new Set(passivesOf(donor))].filter((id) => passesOn(id) && !held.has(id));
}

/**
 * Grief. When named heroes die, every living named hero who was tied to one of them will not go up.
 * One grief waits at a time: a second death adds a name to it, not more time.
 */
export function withGrief(state: GameState, dead: { id: string; name: string; named: boolean }[]): GameState {
  const named = dead.filter((d) => d.named);
  if (named.length === 0) return state;
  let changed = false;
  const roster = state.roster.map((h) => {
    if (!h.named) return h;
    const lost = named.filter((d) => d.id !== h.id && isTiedTo(state, h.id, d.id)).map((d) => d.name);
    if (lost.length === 0) return h;
    changed = true;
    const waiting = h.refusing.find((r) => r.why === 'grief');
    if (!waiting) return { ...h, refusing: [...h.refusing, { why: 'grief' as const, over: lost.join(' and ') }] };
    const names = [waiting.over, ...lost].filter(Boolean).join(' and ');
    return { ...h, refusing: h.refusing.map((r) => (r === waiting ? { ...r, over: names } : r)) };
  });
  return changed ? { ...state, roster } : state;
}

/**
 * Low mood. Whatever an action did, a named hero whose mood fell from the line or above to under it
 * will not go up until a day has turned. One such refusal waits at a time.
 */
export function withLowMood(before: GameState, after: GameState): GameState {
  if (before.roster === after.roster) return after;
  let changed = false;
  const roster = after.roster.map((h) => {
    if (!h.named || h.morale >= LOW_MOOD || h.refusing.some((r) => r.why === 'low')) return h;
    const was = before.roster.find((b) => b.id === h.id);
    if (!was || was.morale < LOW_MOOD) return h;
    changed = true;
    return { ...h, refusing: [...h.refusing, { why: 'low' as const }] };
  });
  return changed ? { ...after, roster } : after;
}

/** The refusal that speaks for a hero: a grief before low mood, whichever came first. */
export function mainRefusal(hero: HeroState): Refusal | undefined {
  return hero.refusing.find((r) => r.why === 'grief') ?? hero.refusing[0];
}

/** Why a hero will not go up, in plain words, or null if they will. */
export function refusalReason(hero: HeroState): string | null {
  const first = mainRefusal(hero);
  if (!first) return null;
  if (first.why !== 'grief') return `${hero.name} is worn down and will not go up.`;
  const several = (first.over ?? '').includes(' and ');
  // A day ends the grief. If they are worn down as well, that outlasts it, so it is said too.
  const also = hero.refusing.some((r) => r.why === 'low') ? ` ${hero.name} is worn down as well.` : '';
  return `${hero.name} will not go up. ${first.over ?? 'Someone'} ${several ? 'are' : 'is'} dead.${also}`;
}

/** Can this hero be sent up right now, as far as their own state goes? Rank and job are the Master's to change. */
export function isFit(hero: HeroState): boolean {
  return hero.refusing.length === 0 && !hero.hurt && hero.fracture < 5;
}
