// The whole game as one pure function: step(state, action) gives the next state.
// Nothing here reads the clock, the screen or the network.

import { castById } from '../data/cast';
import { applyClimb, concludeClimb, skipClimb, startClimb, stepClimb } from './combat';
import { gainXp } from './leveling';
import { nextFloat, seedRng } from './rng';
import { DORM_CAP, bedsAt, climberBunks, dormUpgrade, grantNamed, pull } from './summon';
import type { Action, ClimbSetup, ClimbState, DeadRecord, GameState, HeroState, Order } from './types';

export { DORM_CAP, climberBunks, dormUpgrade };

/** The flag that records that the warden has said his chapter 1 sentence. He says it once. */
export const WARDEN_SAID = 'warden.chapter1.said';

export const STARTING_GRIT = 10000;
export const STARTING_KEYSTONES = 40;

export function newGame(seed: number): GameState {
  return {
    version: 1,
    rng: seedRng(seed),
    phase: 'title',
    grit: STARTING_GRIT,
    keystones: STARTING_KEYSTONES,
    pity: 0,
    dormLevel: 1,
    buildings: { dormitory: 1, training: 1, dining: 1, forge: 1, armory: 1, warehouse: 1, recovery: 1, magic: 1 },
    tier: 1,
    roster: [],
    ossuary: [],
    everOwned: [],
    fillerCount: 0,
    pairBonds: {},
    flags: [],
    highestFloor: 0,
    floorsKnown: [],
    lastDailyPull: null,
    lastSummon: [],
    tutorialHero: null,
    climb: null,
    lastResult: null,
  };
}

export const pairKey = (a: string, b: string) => [a, b].sort().join('|');

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function withFlag(state: GameState, flag: string): GameState {
  return state.flags.includes(flag) ? state : { ...state, flags: [...state.flags, flag] };
}

function mapHero(state: GameState, id: string, change: (h: HeroState) => HeroState): GameState {
  return { ...state, roster: state.roster.map((h) => (h.id === id ? change(h) : h)) };
}

/** What a hero's page may be opened for: alive and on the roster. */
export function living(state: GameState, id: string): HeroState | undefined {
  return state.roster.find((h) => h.id === id);
}

/** The flag that records the first real talk with a hero. */
export const firstTalkFlag = (id: string) => 'chat.' + id + '.first';

/** One round of the climb. A scouting party looks for two rounds and then comes home, if an order is left to call it. */
function advanceClimb(climb: ClimbState, order?: Order): ClimbState {
  if (!order && climb.setup.scout && climb.round >= 2 && climb.ordersLeft > 0) return stepClimb(climb, { type: 'retreat' });
  return stepClimb(climb, order);
}

/** Why this party cannot go through the Leak, in plain words. Null means it can. */
export function climbRefusal(state: GameState, setup: ClimbSetup): string | null {
  if (state.phase !== 'hall') return 'The Hall is not open yet.';
  if (state.climb) return 'A climb is already under way.';
  if (setup.floor > state.highestFloor + 1) return 'Nobody has cleared the floor below that one.';
  try {
    startClimb(state, setup);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : 'The party cannot go in.';
  }
}

export function isDead(state: GameState, id: string): boolean {
  return state.ossuary.some((d) => d.id === id);
}

/**
 * Binding: donors are bound into a host and are dead.
 * XP is 40 times donor star times donor level, halved when the donor is two or more stars below the host.
 */
export function bind(state: GameState, hostId: string, donorIds: string[]): GameState {
  const host = living(state, hostId);
  const donors = donorIds.map((id) => living(state, id)).filter((h): h is HeroState => !!h && h.id !== hostId);
  if (!host || donors.length === 0 || donors.length > 3 || donors.length !== new Set(donorIds).size) return state;
  if (host.fracture >= 5 || state.climb) return state;

  let xp = 0;
  for (const d of donors) xp += 40 * d.star * d.level * (host.star - d.star >= 2 ? 0.5 : 1);
  let rng = state.rng;
  let grown: HeroState;
  [grown, rng] = gainXp(host, Math.round(xp), rng);
  // Each binding act strains a named host by one point.
  if (grown.named) grown = { ...grown, fracture: Math.min(5, grown.fracture + 1) };

  const dead: DeadRecord[] = donors.map((d, i) => ({
    id: d.id,
    name: d.name,
    named: d.named,
    star: d.star,
    birthStar: d.birthStar,
    cause: 'synthesis',
    floor: null,
    party: [host.name],
    order: state.ossuary.length + i + 1,
  }));
  const gone = new Set(donors.map((d) => d.id));
  const namedDonors = donors.filter((d) => d.named);
  const roster = state.roster
    .filter((h) => !gone.has(h.id))
    .map((h) => {
      if (h.id === hostId) {
        return { ...grown, memory: [...grown.memory, ...donors.map((d) => d.name + ' was bound into me. ' + d.name + ' is dead.')] };
      }
      if (!h.named || namedDonors.length === 0) return h;
      // Everyone who knew them remembers, and it costs them.
      return {
        ...h,
        morale: clamp(h.morale - 10 * namedDonors.length, 0, 100),
        memory: [...h.memory, ...namedDonors.map((d) => d.name + ' was bound into ' + host.name + '. ' + d.name + ' is dead.')],
      };
    });
  return { ...state, rng, roster, ossuary: [...state.ossuary, ...dead] };
}

export function step(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'begin':
      return state.phase === 'title' ? { ...state, phase: 'pickTutorial' } : state;

    case 'pickTutorial': {
      const def = castById(action.id);
      if (state.phase !== 'pickTutorial' || !def || !def.tutorialPick) return state;
      // The warden's gift: one dormitory level, so the first ten have beds.
      const granted = grantNamed({ ...state, dormLevel: 2, buildings: { ...state.buildings, dormitory: 2 } }, action.id);
      // The first hero is handed over ready to climb.
      const ready = { ...granted, roster: granted.roster.map((h) => (h.id === action.id ? { ...h, climber: true } : h)) };
      return { ...ready, tutorialHero: action.id, phase: 'firstTen' };
    }

    case 'pull': {
      const next = pull(state, action.banner, action.count);
      if (next === state) return state;
      // The first ten pull of a new game is followed by the warden's offer.
      return state.phase === 'firstTen' && action.count === 10 ? { ...next, phase: 'offer' } : next;
    }

    case 'dailyPull': {
      if (state.phase !== 'hall' || state.lastDailyPull === action.today) return state;
      const next = pull(state, 'standard', 1, true);
      return next === state ? state : { ...next, lastDailyPull: action.today };
    }

    case 'answerOffer': {
      if (state.phase !== 'offer') return state;
      const settled: GameState = { ...state, phase: 'hall' };
      if (!action.accept || !state.tutorialHero) return withFlag(settled, 'session1.refusedBinding');
      // The best new arrival: the highest star named hero from the first ten.
      const arrivals = state.lastSummon.filter((r) => r.named && r.heroId !== state.tutorialHero && living(state, r.heroId));
      const best = arrivals.sort((a, b) => b.star - a.star)[0];
      if (!best) return withFlag(settled, 'session1.refusedBinding');
      return withFlag(bind(settled, state.tutorialHero, [best.heroId]), 'session1.acceptedBinding');
    }

    case 'setClimber': {
      const hero = living(state, action.id);
      if (!hero || !hero.named || hero.climber === action.climber) return state;
      // A new climber needs a free bunk. Nobody can be moved while a climb is under way.
      if (state.climb) return state;
      const bunks = climberBunks(state);
      if (action.climber && bunks.used >= bunks.total) return state;
      return mapHero(state, action.id, (h) => ({ ...h, climber: action.climber }));
    }

    case 'setJob':
      return mapHero(state, action.id, (h) => (h.named ? { ...h, job: action.job } : h));

    case 'bind':
      // The Binding House is sealed until floor 3 is cleared.
      return state.highestFloor >= 3 ? bind(state, action.hostId, action.donorIds) : state;

    case 'upgradeDormitory': {
      const next = dormUpgrade(state);
      if (state.phase !== 'hall' || !next || state[next.currency] < next.cost) return state;
      return { ...state, [next.currency]: state[next.currency] - next.cost, dormLevel: next.level, buildings: { ...state.buildings, dormitory: next.level } };
    }

    case 'enterClimb': {
      if (climbRefusal(state, action.setup)) return state;
      const climb = startClimb(state, action.setup);
      // Move the game's dice on, so the next climb is not a copy of this one.
      const [, rng] = nextFloat(state.rng);
      return { ...state, rng, climb, lastResult: null };
    }

    case 'climbRound': {
      const climb = state.climb;
      if (!climb || climb.done) return state;
      // Nobody turns back before the first round: there is nothing to come home from yet.
      if (action.order?.type === 'retreat' && climb.round < 1) return state;
      return { ...state, climb: advanceClimb(climb, action.order) };
    }

    case 'climbSkip': {
      let climb = state.climb;
      if (!climb || climb.done) return state;
      if (!climb.setup.scout) return { ...state, climb: skipClimb(climb) };
      // Skipping a scout run still brings the scouts home after their two rounds.
      for (let guard = 0; !climb.done && guard < 100; guard++) climb = advanceClimb(climb);
      return { ...state, climb };
    }

    case 'climbConclude': {
      const climb = state.climb;
      if (!climb || !climb.done) return state;
      const outcome = concludeClimb(state, climb);
      const party = climb.heroes.map((h) => {
        const hero = state.roster.find((r) => r.id === h.id);
        return { id: h.id, name: h.name, star: hero?.star ?? 1, named: hero?.named ?? false };
      });
      const next = applyClimb(state, outcome, party.map((p) => p.name));
      // The warden says his chapter 1 sentence once: on the first card that lists a death.
      const wardenAside = outcome.checks.some((k) => !k.survived) && !state.flags.includes(WARDEN_SAID);
      const told = wardenAside ? withFlag(next, WARDEN_SAID) : next;
      return { ...told, climb: null, lastResult: { outcome, party, scout: climb.setup.scout, wardenAside } };
    }

    case 'clearResult':
      return state.lastResult ? { ...state, lastResult: null } : state;

    case 'firstTalk': {
      const flag = firstTalkFlag(action.id);
      if (state.flags.includes(flag) || !living(state, action.id)?.named) return state;
      return mapHero(withFlag(state, flag), action.id, (h) => ({ ...h, bond: clamp(h.bond + 1, 0, 5) }));
    }

    case 'remember':
      return mapHero(state, action.id, (h) => ({ ...h, memory: [...h.memory, action.line].slice(-40) }));

    case 'setFlag':
      return withFlag(state, action.flag);
  }
}

export function beds(state: GameState): { total: number; used: number } {
  return { total: bedsAt(state.dormLevel), used: state.roster.length };
}

// ----- saves -----------------------------------------------------------------

export function saveGame(state: GameState): string {
  return JSON.stringify(state);
}

export function loadGame(text: string): GameState | null {
  try {
    const data = JSON.parse(text) as GameState;
    if (!data || data.version !== 1 || !Array.isArray(data.roster) || !data.rng) return null;
    // Fields added after the first build get their starting values.
    return { ...data, climb: data.climb ?? null, lastResult: data.lastResult ?? null };
  } catch {
    return null;
  }
}
