// One place that knows every field of a person on the roster.
// A new field gets its starting value here, and every maker of heroes, old saves included, picks it up.

import { baseStats } from './leveling';
import type { HeroState, Inherited, Job, Refusal, Role } from './types';

export interface HeroSeed {
  id: string;
  name: string;
  named: boolean;
  star: number;
  role: Role;
}

/** A level 1 person with nothing behind them yet. */
export function blankHero(seed: HeroSeed): HeroState {
  return {
    id: seed.id,
    name: seed.name,
    named: seed.named,
    birthStar: seed.star,
    star: seed.star,
    level: 1,
    xp: 0,
    stats: baseStats(seed.star, seed.role),
    role: seed.role,
    morale: 60,
    bond: 0,
    fracture: 0,
    climber: false,
    scars: 0,
    survivedClimbs: 0,
    skillRanks: {},
    job: 'none',
    push: false,
    memory: [],
    sawEditedVision: false,
    inherited: [],
    skillProgress: {},
    hurt: false,
    climbed: false,
    refusing: [],
  };
}

const JOBS: Job[] = ['none', 'rest', 'training', 'cook'];
const isRecord = (v: unknown): v is Record<string, number> => !!v && typeof v === 'object' && !Array.isArray(v);

/** At most one grief and one low mood, each in the shape the rules read. Anything else in the list is dropped. */
function refusalsFrom(list: unknown): Refusal[] {
  if (!Array.isArray(list)) return [];
  const out: Refusal[] = [];
  for (const r of list as Partial<Refusal>[]) {
    if (!r || (r.why !== 'grief' && r.why !== 'low') || out.some((o) => o.why === r.why)) continue;
    out.push(r.why === 'grief' && typeof r.over === 'string' ? { why: 'grief', over: r.over } : { why: r.why });
  }
  return out;
}

/**
 * A hero from a save. A field an older save lacks gets its starting value, and so does a field of this build
 * that holds something the rules cannot read. Everything else is kept as it is.
 */
export function withHeroDefaults(hero: HeroState): HeroState {
  const base = blankHero({ id: hero.id, name: hero.name, named: hero.named, star: hero.birthStar, role: hero.role });
  const h = { ...base, ...hero };
  return {
    ...h,
    morale: Number.isFinite(h.morale) ? Math.min(100, Math.max(0, Math.round(h.morale))) : base.morale,
    job: JOBS.includes(h.job) ? h.job : 'none',
    push: h.push === true,
    hurt: h.hurt === true,
    climbed: h.climbed === true,
    skillRanks: isRecord(h.skillRanks) ? h.skillRanks : {},
    skillProgress: isRecord(h.skillProgress) ? h.skillProgress : {},
    inherited: Array.isArray(h.inherited) ? (h.inherited as Inherited[]).filter((p) => !!p && typeof p.id === 'string' && typeof p.from === 'string') : [],
    refusing: refusalsFrom(h.refusing),
  };
}
