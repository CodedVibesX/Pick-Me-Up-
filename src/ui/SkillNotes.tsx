// The screens of skills that grow: what a skill's rank gives on the track and the hero page, the tag "Seasoned",
// and the lines on the result card for skills that grew by use. The app's bright voice.

import { CAST } from '../data/cast';
import { effectOf } from '../data/skills';
import {
  NO_NUMBER, SEASONED, SEASONED_FROM, braceAt, doorRest, hasNoNumber, holdTurns, isSeasoned, saveBonus, seasonedKind, softenCut,
  watchRounds, type SeasonedKind,
} from '../engine/skillGrowth';
import { topRank } from '../engine/progress';
import type { SkillEffect } from '../engine/types';
import type { ReportWords, ResultSlot } from './slots';
import './css/skillNotes.css';

const per100 = (share: number) => Math.round(share * 100);

/** Every sentence of skill growth on screen. A test runs the dash check over every string here. Drafts for the owner. */
export const SKILL_WORDS = {
  seasoned: 'Seasoned',
  rankOf: (rank: number, cap: number) => `Rank ${rank} of ${cap}`,
  next: (rank: number, what: string) => `Rank ${rank}: ${what}`,
  topNow: (cap: number) => `Top rank for now: ${cap}.`,
  allTop: (cap: number) => `Every skill is at Rank ${cap}! A higher Training Ground raises the top rank.`,
  capLine: (cap: number) => `Skills can reach Rank ${cap} here. From Rank ${SEASONED_FROM} a skill is Seasoned and does a little more!`,
  asleep: (floor: number) => `Once Floor ${floor} is cleared, skills grow in the field too, and rank bonuses and Seasoned skills start to work!`,
  awake: 'Skills used on a new floor clear gain 1 point each!',
  // What the next rank of a skill with no number gives.
  watch: 'the watch lasts one more round.',
  brace: (under: number) => `steps in when an ally is under ${under} in 100 health.`,
  save: (points: number) => `the one reached gets ${points} more in 100 on each roll to pull through.`,
  knot: (share: number) => `the ally stays up with 1 health plus ${share} in 100 of their health.`,
  hold: 'the enemy loses one more turn.',
  soften: (share: number) => `catches ${share} in 100 of the blow.`,
  door: (rest: number) => `loses only ${rest} ${rest === 1 ? 'turn' : 'turns'} after holding.`,
  // What each of the five skills that joined the fight later does there, in numbers.
  does: {
    endure: (rounds: number) => `In a fight: each stage lets the party stay ${rounds} more rounds.`,
    steady: (rounds: number) => `In a fight: for ${rounds} ${rounds === 1 ? 'round' : 'rounds'} after a break, no one in the party misses.`,
    soften: (share: number) => `In a fight: once a climb, catches ${share} in 100 of the first big hit on an ally.`,
    door: (rounds: number, rest: number) => `In a fight: once a climb, when an ally is under half health, takes the single blows meant for the others for ${rounds} rounds, then loses ${rest} ${rest === 1 ? 'turn' : 'turns'}.`,
    first: 'In a fight: at the start of each stage, the whole party moves before the Press, even in the dark.',
  },
  becomesSeasoned: 'Seasoned!',
  // What a seasoned skill does besides, by the kind of effect.
  seasonedWhat: {
    strike: (n: number) => `Seasoned: the next hit on that enemy this round lands ${n} in 100 harder.`,
    stagger: (n: number) => `Seasoned: the enemy loses ${n} more turn, unless it is a keeper.`,
    mark: (n: number) => `Seasoned: the mark lasts ${n} more round.`,
    heal: (n: number) => `Seasoned: the next most hurt ally gets ${n} in 100 of the heal too.`,
    guard: (n: number) => `Seasoned: the back row gets ${n} in 100 of the cut too.`,
    watch: (n: number) => `Seasoned: the watcher takes ${n} in 100 less while watching.`,
  },
  grewUse: (name: string, skill: string) => `Practice pays off! ${name}: ${skill} +1 point.`,
  grewRank: (name: string, skill: string, rank: number) => `Rank up in the field! ${name}: ${skill} is now Rank ${rank}!`,
};

/** The number each seasoned line names, from the one table in skillGrowth.ts. */
function seasonedNumber(kind: SeasonedKind): number {
  const n = SEASONED[kind];
  return kind === 'stagger' || kind === 'mark' ? n : per100(n);
}

/** What a seasoned skill of this effect does besides, or null if its kind has nothing. */
export function seasonedText(effect: SkillEffect): string | null {
  const kind = seasonedKind(effect);
  return kind ? SKILL_WORDS.seasonedWhat[kind](seasonedNumber(kind)) : null;
}

/** What reaching this rank gives a skill with no number to grow, or null if this rank changes nothing in its table. */
function tableStep(effect: SkillEffect, rank: number): string | null {
  switch (effect.kind) {
    case 'watch':
      return watchRounds(rank) > watchRounds(rank - 1) ? SKILL_WORDS.watch : null;
    case 'brace':
      return braceAt(rank) > braceAt(rank - 1) ? SKILL_WORDS.brace(per100(braceAt(rank))) : null;
    case 'save':
      return saveBonus(rank) > saveBonus(rank - 1) ? SKILL_WORDS.save(saveBonus(rank)) : null;
    case 'knot':
      return rank > 1 ? SKILL_WORDS.knot(NO_NUMBER.knot.step * (rank - 1)) : null;
    case 'stagger':
      return effect.power === 0 && holdTurns(effect.turns, rank) > holdTurns(effect.turns, rank - 1) ? SKILL_WORDS.hold : null;
    case 'soften':
      return softenCut(effect.cut, rank) > softenCut(effect.cut, rank - 1) ? SKILL_WORDS.soften(per100(softenCut(effect.cut, rank))) : null;
    case 'door':
      return doorRest(effect.rest, rank) < doorRest(effect.rest, rank - 1) ? SKILL_WORDS.door(doorRest(effect.rest, rank)) : null;
    default:
      return null;
  }
}

/**
 * The next rank under the cap that changes what a skill does besides its numbers, and what it gives:
 * a step of a no number skill's table, or the step to Seasoned. Null if no rank under the cap does.
 */
export function nextGain(effect: SkillEffect, rank: number, cap: number): string | null {
  for (let r = rank + 1; r <= cap; r++) {
    const parts: string[] = [];
    const step = hasNoNumber(effect) || effect.kind === 'soften' ? tableStep(effect, r) : null;
    if (step) parts.push(step);
    if (r === SEASONED_FROM && seasonedKind(effect)) parts.push(SKILL_WORDS.becomesSeasoned);
    if (parts.length) return SKILL_WORDS.next(r, parts.join(' '));
  }
  return null;
}

/**
 * What one of the five skills that joined the fight later does there, in numbers, at this rank. Null for any other
 * skill: their own words already say it.
 */
export function doesText(effect: SkillEffect, rank: number): string | null {
  const d = SKILL_WORDS.does;
  switch (effect.kind) {
    case 'endure': return d.endure(effect.rounds);
    case 'steady': return d.steady(effect.rounds);
    case 'soften': return d.soften(per100(softenCut(effect.cut, rank)));
    case 'door': return d.door(effect.rounds, doorRest(effect.rest, rank));
    case 'first': return d.first;
    default: return null;
  }
}

/** The notes under a ranked skill: what it does in a fight if its own words do not say, what being seasoned adds, and what its next rank with a change gives. */
export function skillNotes(skillId: string, rank: number, cap: number): string[] {
  const effect = effectOf(skillId);
  if (!effect) return [];
  const out: string[] = [];
  const does = doesText(effect, rank);
  if (does) out.push(does);
  const seasoned = isSeasoned(rank) ? seasonedText(effect) : null;
  if (seasoned) out.push(seasoned);
  const next = nextGain(effect, rank, cap);
  if (next) out.push(next);
  return out;
}

/** The notes under a passive: only what it does in a fight, if its own words do not say. A passive never ranks. */
export function passiveNotes(skillId: string): string[] {
  const effect = effectOf(skillId);
  const does = effect ? doesText(effect, 1) : null;
  return does ? [does] : [];
}

/** The tag beside a ranked skill's name: its rank against the cap, and Seasoned once it is. */
export function rankTag(skillId: string, rank: number, cap: number): string {
  const effect = effectOf(skillId);
  // A skill that rank gives nothing to has no top rank to name.
  if (!effect || topRank(skillId, cap) <= 1) return `Rank ${rank}`;
  const tag = SKILL_WORDS.rankOf(rank, Math.max(cap, rank));
  return isSeasoned(rank) && seasonedKind(effect) ? `${tag} · ${SKILL_WORDS.seasoned}` : tag;
}

/** The name of a skill, from the cast data. */
function skillNameOf(id: string): string {
  for (const def of CAST) {
    const skill = def.skills.find((s) => s.id === id);
    if (skill) return skill.name;
  }
  return id;
}

/** On the result card: skills that grew by use on this climb. */
export function ResultSkills(props: ResultSlot) {
  const grew = (props.outcome.grew ?? []).filter((g) => props.cameBack.includes(g.heroId));
  if (grew.length === 0) return null;
  const nameOf = (id: string) => props.report.party.find((p) => p.id === id)?.name ?? props.game.roster.find((h) => h.id === id)?.name ?? id;
  return (
    <>
      {grew.map((g) => (
        <p key={g.heroId + '.' + g.skillId} class="system grew-line">
          {g.rank !== undefined ? SKILL_WORDS.grewRank(nameOf(g.heroId), skillNameOf(g.skillId), g.rank) : SKILL_WORDS.grewUse(nameOf(g.heroId), skillNameOf(g.skillId))}
        </p>
      ))}
    </>
  );
}

/** The words for skill growth's own lines of the hall report. It has none. */
export const reportText: ReportWords = () => '';
