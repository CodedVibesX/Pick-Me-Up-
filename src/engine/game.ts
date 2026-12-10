// The whole game as one pure function: step(state, action) gives the next state.
// Nothing here reads the clock, the screen or the network.

import { castById } from '../data/cast';
import { kitId, signatureId } from '../data/kits';
import { LOW_MOOD, PASSIVE_CAP, couldPassOn, isTiedTo, nativePassives, pairKey, withGrief, withLowMood } from './bonds';
import { bedsBonus, buildingAct, repairBuildings } from './buildings';
import { applyClimb, concludeClimb, skipClimb, startClimb, stepClimb } from './combat';
import { ENEMIES, floorByNumber } from './floors';
import { giftsAct } from './gifts';
import { afterClimbMarks, hallmarkAct } from './hallmarks';
import { withHeroDefaults } from './hero';
import { MEAL_MOOD, UNREAD_CAP, passDay } from './island';
import { BASE_BY_STAR, gainXp, levelAfter, xpToNext } from './leveling';
import { OPENS } from './opens';
import { BASE_RANK_CAP, TRACK_PLACES, topRank, trackPlaces } from './progress';
import { onClimbStart, promiseOfClimb, repairRequests, requestsAct, requestsAfter } from './requests';
import { nextFloat, nextPick, seedRng } from './rng';
import { afterClimbSkills } from './skillGrowth';
import { repairRun, runAct } from './stoneRun';
import { DORM_CAP, bedsAt, climberBunks, dormUpgrade, grantNamed, pull, startsUnseen } from './summon';
import { repairTempering, temperAct, temperingAfter } from './tempering';
import type { Action, ClimbReport, ClimbSetup, ClimbState, DayReport, DeadRecord, GameState, HeroState, Job, Order, ReportLine, Stone, TemperCard } from './types';

export { DORM_CAP, TRACK_PLACES, climberBunks, dormUpgrade };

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
    stagesKnown: [],
    cleanPaid: [],
    lastDailyPull: null,
    lastSummon: [],
    tutorialHero: null,
    day: 1,
    lastSeenDate: null,
    meal: false,
    reports: [],
    climb: null,
    lastResult: null,
    salt: seed | 0,
    presses: 0,
    stones: { ember: 0, tide: 0, gale: 0 },
    catalysts: 0,
    runDay: 0,
    run: null,
    request: null,
    lastRequestDay: 0,
    temperCard: null,
    mendDay: 0,
  };
}

/** A local date as the screens send it: 2026-12-05. Dates in this shape sort the way the calendar does. A date that cannot be is no date. */
function isDate(text: unknown): text is string {
  const m = typeof text === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(text) : null;
  if (!m) return false;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

export { pairKey };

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

/**
 * One round of the climb. A scouting party looks for two rounds and then comes home, if an order is left to call it.
 * At the break between two stages scouts have seen what they came for: they fall back, which costs no order.
 */
function advanceClimb(climb: ClimbState, order?: Order): ClimbState {
  if (!order && climb.setup.scout && climb.pause === 'break') return stepClimb(climb, { type: 'fallBack' });
  if (!order && climb.setup.scout && climb.round >= 2 && climb.ordersLeft > 0) return stepClimb(climb, { type: 'retreat' });
  return stepClimb(climb, order);
}

/** The floor that opens the training track, and the floor that opens the dining hall. */
export const TRACK_FLOOR = OPENS.track;
export const DINING_FLOOR = 4;

/** Why this hero cannot be given this job, in plain words. Null means they can. */
export function jobRefusal(state: GameState, id: string, job: Job): string | null {
  const hero = living(state, id);
  if (!hero) return 'Nobody by that name lives here.';
  if (!hero.named) return 'A spare hand holds no job.';
  if (state.climb) return 'Nobody changes jobs while a climb is under way.';
  if (job === 'training') {
    if (state.highestFloor < TRACK_FLOOR) return `The training track opens after floor ${TRACK_FLOOR}.`;
    const others = state.roster.filter((h) => h.id !== id && h.job === 'training').length;
    const places = trackPlaces(state);
    if (others >= places) return `The track has ${places} places and all are taken.`;
  }
  if (job === 'cook' && state.highestFloor < DINING_FLOOR) return `The dining hall opens after floor ${DINING_FLOOR}.`;
  return null;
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

/** The floor that unseals the Binding House. */
export const BINDING_FLOOR = 3;
/** The chance that one donor passes on one passive. */
export const PASS_ON_CHANCE = 0.25;

/**
 * XP a host takes from these donors: 40 times star times level for each, halved for a donor
 * two or more stars below the host. With more than one donor the total is split by their number.
 */
export function bindXp(host: HeroState, donors: HeroState[]): number {
  if (donors.length === 0) return 0;
  let xp = 0;
  for (const d of donors) xp += 40 * d.star * d.level * (host.star - d.star >= 2 ? 0.5 : 1);
  return Math.round(xp / donors.length);
}

/** Why this binding cannot be done, in plain words. Null means it can. */
export function bindRefusal(state: GameState, hostId: string, donorIds: string[]): string | null {
  if (state.climb) return 'Nobody is bound while a climb is under way.';
  const host = living(state, hostId);
  if (!host) return 'Nobody by that name lives here.';
  if (donorIds.length < 1 || donorIds.length > 3) return 'A binding takes one to three people.';
  if (new Set(donorIds).size !== donorIds.length || donorIds.includes(hostId)) return 'Each person can be picked once.';
  if (donorIds.some((id) => !living(state, id))) return 'Nobody by that name lives here.';
  if (host.fracture >= 5) return `${host.name} can take no more.`;
  return null;
}

/** What a binding would do, worked out without doing it. The screen shows this before the player commits. */
export interface BindPreview {
  xp: number;
  levelBefore: number;
  levelAfter: number;
  fractureBefore: number;
  fractureAfter: number;
  /** For each donor, the passives the host could take from them. Each donor has one chance in four to pass one on. */
  mayPassOn: { donorId: string; passives: string[] }[];
}

export function bindPreview(state: GameState, hostId: string, donorIds: string[]): BindPreview | null {
  if (bindRefusal(state, hostId, donorIds)) return null;
  const host = living(state, hostId)!;
  const donors = donorIds.map((id) => living(state, id)!);
  const xp = bindXp(host, donors);
  return {
    xp,
    levelBefore: host.level,
    levelAfter: levelAfter(host, xp),
    fractureBefore: host.fracture,
    fractureAfter: host.named ? Math.min(5, host.fracture + 1) : host.fracture,
    mayPassOn: donors.map((d) => ({ donorId: d.id, passives: couldPassOn(host, d) })),
  };
}

/**
 * Binding: donors are bound into a host and are dead.
 */
export function bind(state: GameState, hostId: string, donorIds: string[]): GameState {
  if (bindRefusal(state, hostId, donorIds)) return state;
  const host = living(state, hostId)!;
  const donors = donorIds.map((id) => living(state, id)!);

  let rng = state.rng;
  let grown: HeroState;
  [grown, rng] = gainXp(host, bindXp(host, donors), rng);
  // Each binding act strains a named host by one point.
  if (grown.named) grown = { ...grown, fracture: Math.min(5, grown.fracture + 1) };

  // Each donor who holds a passive the host could take has one chance in four to pass one on.
  // The host keeps at most three, and one they were born with is never pushed out.
  const room = PASSIVE_CAP - nativePassives(host).length;
  let inherited = [...host.inherited];
  for (const d of donors) {
    const pool = couldPassOn(host, d, inherited);
    if (pool.length === 0) continue;
    let roll: number;
    [roll, rng] = nextFloat(rng);
    if (roll >= PASS_ON_CHANCE) continue;
    let pick: string;
    [pick, rng] = nextPick(rng, pool);
    if (inherited.length >= room) inherited = inherited.slice(1);
    inherited.push({ id: pick, from: d.name });
  }
  grown = { ...grown, inherited };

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
      // Everyone who knew them remembers, and it costs them. It costs a friend twice.
      const friends = namedDonors.filter((d) => isTiedTo(state, h.id, d.id)).length;
      return {
        ...h,
        morale: clamp(h.morale - 10 * namedDonors.length - 10 * friends, 0, 100),
        memory: [...h.memory, ...namedDonors.map((d) => d.name + ' was bound into ' + host.name + '. ' + d.name + ' is dead.')],
      };
    });
  // A meal belongs to the cook who made it. If the cook is bound, it is thrown away.
  const meal = donors.some((d) => d.job === 'cook') ? false : state.meal;
  return withGrief({ ...state, rng, roster, meal, ossuary: [...state.ossuary, ...dead] }, donors);
}

/**
 * The hero the warden offers after the first ten: the first three star named arrival, in arrival order, who is
 * still alive and is not the first pick. Never a four or five star. Null when no three star arrived.
 * The star is read from the hero on the roster, not from the summon result: a save closed on this screen by an older
 * build holds results at one or two stars for heroes that the load has since brought up to three.
 * The rule and the Offer screen both ask this, so they cannot disagree.
 */
export function firstOffer(state: GameState): string | null {
  const offered = state.lastSummon.find((r) => r.named && r.heroId !== state.tutorialHero && living(state, r.heroId)?.birthStar === 3);
  return offered ? offered.heroId : null;
}

/** The one door into the game. After any action, a hero whose mood fell under the line will sit out a climb. */
export function step(state: GameState, action: Action): GameState {
  const next = act(state, action);
  // A request whose hero, or whose other one, died or was bound in this action closes at no cost, and so does a
  // tempering card whose hero is gone.
  return next === state ? state : withLowMood(state, temperingAfter(requestsAfter(next)));
}

/** While a stone run is open the rest of the game waits. Only these actions do anything then. */
const WHILE_RUN: ReadonlySet<Action['type']> = new Set<Action['type']>(['runOn', 'runHome', 'readReports', 'remember', 'setFlag']);

function act(state: GameState, action: Action): GameState {
  if (state.run && !WHILE_RUN.has(action.type)) return state;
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
      // Only a later date counts, so setting the clock back gives nothing.
      if (state.phase !== 'hall' || !isDate(action.today) || (state.lastDailyPull !== null && action.today <= state.lastDailyPull)) return state;
      const next = pull(state, 'standard', 1, true);
      return next === state ? state : { ...next, lastDailyPull: action.today };
    }

    case 'answerOffer': {
      if (state.phase !== 'offer') return state;
      const settled: GameState = { ...state, phase: 'hall' };
      if (!action.accept || !state.tutorialHero) return withFlag(settled, 'session1.refusedBinding');
      const offered = firstOffer(state);
      if (!offered) return withFlag(settled, 'session1.refusedBinding');
      return withFlag(bind(settled, state.tutorialHero, [offered]), 'session1.acceptedBinding');
    }

    case 'setClimber': {
      const hero = living(state, action.id);
      if (!hero || !hero.named || hero.climber === action.climber) return state;
      // A new climber needs a free bunk. Nobody can be moved while a climb is under way.
      if (state.climb) return state;
      const bunks = climberBunks(state);
      if (action.climber && bunks.used >= bunks.total) return state;
      // Being moved back to the trainees is felt. Heroes know which row they are in.
      return mapHero(state, action.id, (h) => ({ ...h, climber: action.climber, morale: action.climber ? h.morale : clamp(h.morale - 10, 0, 100) }));
    }

    case 'setJob': {
      const hero = living(state, action.id);
      if (!hero || jobRefusal(state, action.id, action.job)) return state;
      const push = action.job === 'training' ? (action.push ?? hero.push) : false;
      if (hero.job === action.job && hero.push === push) return state;
      // There is one cook. Naming a new one sends the old one back to no job.
      const cleared = action.job === 'cook' ? { ...state, roster: state.roster.map((h) => (h.job === 'cook' ? { ...h, job: 'none' as Job } : h)) } : state;
      // A meal belongs to the cook who made it. If the cook changes or leaves the kitchen, it is thrown away.
      const meal = hero.job === 'cook' || action.job === 'cook' ? false : state.meal;
      return mapHero({ ...cleared, meal }, action.id, (h) => ({ ...h, job: action.job, push }));
    }

    case 'restTheIdle': {
      if (state.climb || !state.roster.some((h) => h.named && h.job === 'none')) return state;
      return { ...state, roster: state.roster.map((h) => (h.named && h.job === 'none' ? { ...h, job: 'rest' as Job } : h)) };
    }

    case 'returnTo': {
      // Not while a climb is under way, and not while its result card is unread: the card comes first.
      if (state.phase !== 'hall' || state.climb || state.lastResult || !isDate(action.today)) return state;
      // A free summon date that is ahead of the clock would lock the summon. Pull it back to today, whatever else this visit does.
      // The free summon then waits for the day after.
      const s = state.lastDailyPull !== null && state.lastDailyPull > action.today ? { ...state, lastDailyPull: action.today } : state;
      if (s.lastSeenDate === null) return { ...s, lastSeenDate: action.today };
      // The same date changes nothing more.
      if (action.today === s.lastSeenDate) return s;
      // The clock has gone back. Follow it, so that one wrong date cannot stop time for good. No day turns for it.
      if (action.today < s.lastSeenDate) return { ...s, lastSeenDate: action.today };
      // However long the Master was away, one day turns.
      return passDay({ ...s, lastSeenDate: action.today }, 'away', s);
    }

    case 'readReports':
      return state.reports.length ? { ...state, reports: [] } : state;

    case 'bind':
      // The Binding House is sealed until its floor is cleared.
      return state.highestFloor >= BINDING_FLOOR ? bind(state, action.hostId, action.donorIds) : state;

    case 'upgradeDormitory': {
      const next = dormUpgrade(state);
      if (state.phase !== 'hall' || !next || state[next.currency] < next.cost) return state;
      return { ...state, [next.currency]: state[next.currency] - next.cost, dormLevel: next.level, buildings: { ...state.buildings, dormitory: next.level } };
    }

    case 'enterClimb': {
      if (climbRefusal(state, action.setup)) return state;
      const going = new Set(action.setup.slots.filter((id) => id !== ''));
      // The cook's meal goes to the climbers in the party, and it is eaten whether or not they turn back.
      // It is eaten before the climb starts, so the climb sees the party as fed.
      const ate = state.meal;
      const roster = state.roster.map((h) => {
        if (!going.has(h.id)) return h;
        const fed = ate && h.named && h.climber;
        return { ...h, climbed: true, morale: fed ? clamp(h.morale + MEAL_MOOD, 0, 100) : h.morale };
      });
      const fedState: GameState = { ...state, roster };
      const climb = startClimb(fedState, action.setup);
      // Move the game's dice on, so the next climb is not a copy of this one.
      const [, rng] = nextFloat(state.rng);
      if (ate) climb.scratch.ate = 1;
      return onClimbStart({ ...fedState, rng, meal: false, climb, lastResult: null }, action.setup);
    }

    case 'climbRound': {
      const climb = state.climb;
      if (!climb || climb.done) return state;
      // Nobody turns back before the first round: there is nothing to come home from yet.
      if (action.order?.type === 'retreat' && climb.round < 1) return state;
      // Falling back at no cost is only for the break between two stages.
      if (action.order?.type === 'fallBack' && climb.pause !== 'break') return state;
      return { ...state, climb: advanceClimb(climb, action.order) };
    }

    case 'climbSkip': {
      let climb = state.climb;
      if (!climb || climb.done) return state;
      if (!climb.setup.scout) {
        const skipped = skipClimb(climb);
        return skipped.log.length === climb.log.length && skipped.round === climb.round ? state : { ...state, climb: skipped };
      }
      // Skipping a scout run still brings the scouts home after their two rounds. Like any skip, it stops at a pause.
      if (climb.pause) return state;
      for (let guard = 0; !climb.done && !climb.pause && guard < 100; guard++) climb = advanceClimb(climb);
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
      const folded = applyClimb(state, outcome, party.map((p) => p.name));
      // Skills that grew by use, and hallmarks that showed themselves. Growth goes on the card only if there was some.
      const grown = afterClimbSkills(folded, outcome);
      const applied = afterClimbMarks(grown.state, outcome);
      const card = grown.grew.length ? { ...outcome, grew: grown.grew } : outcome;
      // The ones who did not come home, by the wall's own record.
      const next = withGrief(applied, applied.ossuary.slice(state.ossuary.length));
      // The warden says his chapter 1 sentence once: on the first card that lists a death.
      const wardenAside = outcome.checks.some((k) => !k.survived) && !state.flags.includes(WARDEN_SAID);
      const told = wardenAside ? withFlag(next, WARDEN_SAID) : next;
      const lastResult: ClimbReport = { outcome: card, party, scout: climb.setup.scout, wardenAside, ate: climb.scratch.ate === 1 };
      // A promise this climb settled as it set out goes on the card, so the player is told.
      const promise = promiseOfClimb(climb);
      if (promise) lastResult.promise = promise;
      const done: GameState = { ...told, climb: null, lastResult };
      if (!outcome.firstClear) return done;
      // The first clear of a floor turns the day. Refusals made by this climb are in place before it turns, so the report can list them.
      const turned = passDay(withLowMood(state, done), 'clear', state);
      // The card names the day that began with this clear, whatever turns after it.
      return { ...turned, lastResult: { ...turned.lastResult!, newDay: turned.day } };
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

    // Each system of growth handles its own actions.
    case 'temper':
    case 'clearTemperCard':
      return temperAct(state, action);

    case 'pickHallmark':
      return hallmarkAct(state, action);

    case 'runStart':
    case 'runOn':
    case 'runHome':
      return runAct(state, action);

    case 'giveGift':
      return giftsAct(state, action);

    case 'answerRequest':
      return requestsAct(state, action);

    case 'upgradeBuilding':
    case 'buyRing':
    case 'makeCatalyst':
    case 'mend':
      return buildingAct(state, action);
  }
}

export function beds(state: GameState): { total: number; used: number } {
  return { total: bedsAt(state.dormLevel) + bedsBonus(state), used: state.roster.length };
}

// ----- saves -----------------------------------------------------------------

export function saveGame(state: GameState): string {
  return JSON.stringify(state);
}

/**
 * A hero from a save made before skills were in the fight.
 * Those saves showed a one or two star's first skill for free, and showed a higher star only two of theirs.
 * Now a low star's skill is hidden until it is used, and a high star arrives with all of theirs.
 */
function fromBeforeSkills(hero: HeroState): HeroState {
  const def = castById(hero.id);
  if (!hero.named || !def) return hero;
  if (hero.birthStar <= 2) {
    const kept = Object.fromEntries(Object.entries(hero.skillRanks).filter(([, rank]) => rank >= 2));
    return { ...hero, skillRanks: kept };
  }
  const all = Object.fromEntries(def.skills.map((s) => [s.id, hero.skillRanks[s.id] ?? 1]));
  return { ...hero, skillRanks: all };
}

/**
 * A named hero born under three stars, from a save made before every named hero was three stars or more.
 * Run on every load, after fromBeforeSkills and before withDataSkills. The hero becomes one born at three
 * with the same levels: star and birth star 3, and each of the four numbers lifted by the gap between the
 * two bases. Experience stays under the need for the next level at three stars, so nobody jumps a level.
 * Everything else is kept. A spare hand is never touched, and a hero born at three or more is left as it is,
 * so a second load changes nothing.
 */
export function broughtUp(hero: HeroState): HeroState {
  if (!hero.named || typeof hero.birthStar !== 'number' || !(hero.birthStar < 3)) return hero;
  const gap = BASE_BY_STAR[3] - BASE_BY_STAR[Math.min(5, Math.max(1, Math.round(hero.birthStar)))];
  const s = hero.stats;
  const stats = s && typeof s === 'object' ? { strength: s.strength + gap, intelligence: s.intelligence + gap, stamina: s.stamina + gap, agility: s.agility + gap } : s;
  const xp = Number.isFinite(hero.xp) && Number.isFinite(hero.level) ? Math.min(hero.xp, xpToNext(hero.level, 3) - 1) : hero.xp;
  return { ...hero, star: 3, birthStar: 3, stats, xp };
}

/**
 * Run on every load. When the data holds a skill the hero does not, it is added, unless the one rule in
 * startsUnseen keeps it unseen: then it waits to show itself in a fight or at the track. A shown skill is never hidden.
 * When the data has gained a skill since the save was made (a signature written in place of the kit's C),
 * the new skill takes the rank of the one it replaced, up to its own top rank, or rank 1, so it is neither hidden nor reset.
 * A skill the hero already holds is never touched, so a second load changes nothing.
 */
function withDataSkills(hero: HeroState): HeroState {
  const def = castById(hero.id);
  if (!hero.named || !def) return hero;
  const missing = def.skills.filter((s) => !(s.id in hero.skillRanks) && !startsUnseen(hero.birthStar, s.id));
  if (missing.length === 0) return hero;
  const ranks = { ...hero.skillRanks };
  for (const s of missing) {
    const replaced = def.heroClass && s.id === signatureId(hero.id) ? kitId(def.heroClass, 'C') : null;
    // A signature can have a lower top rank than the C it replaced (a brace stops at 2), so the carried rank is capped.
    // The rank of the replaced C stays in the save. No fight reads it, and nothing is lost if the signature is withdrawn.
    ranks[s.id] = replaced !== null && replaced in hero.skillRanks ? Math.min(hero.skillRanks[replaced], topRank(s.id, BASE_RANK_CAP)) : 1;
  }
  return { ...hero, skillRanks: ranks };
}

// ----- repairing what a save holds -----

const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** Is this a report line the screens can read, with the fields its kind needs? */
function isReportLine(line: unknown): line is ReportLine {
  if (!line || typeof line !== 'object') return false;
  const l = line as Record<string, unknown>;
  switch (l.kind) {
    case 'opened':
      return l.place === 'track' || l.place === 'binding' || l.place === 'dining';
    case 'rested':
    case 'idle':
    case 'leftDown':
    case 'refusing':
    case 'mended':
    case 'lifted':
      return isIds(l.ids);
    case 'trained':
      return typeof l.id === 'string' && typeof l.skillId === 'string' && Number.isFinite(l.progress) && Number.isFinite(l.need);
    case 'rankUp':
      return typeof l.id === 'string' && typeof l.skillId === 'string' && Number.isFinite(l.rank);
    case 'shown':
      return typeof l.id === 'string' && typeof l.skillId === 'string';
    case 'strained':
      return typeof l.id === 'string';
    case 'meal':
      return true;
    case 'lit':
      return l.id === undefined || typeof l.id === 'string';
    case 'promise':
      return typeof l.id === 'string' && (l.outcome === 'kept' || l.outcome === 'broken' || l.outcome === 'void');
    case 'opens':
      return l.what === 'run' || l.what === 'store' || l.what === 'recovery' || l.what === 'ring';
    case 'request':
      return typeof l.id === 'string' && (l.ask === 'rest' || l.ask === 'thing' || l.ask === 'company') && (l.what === undefined || typeof l.what === 'string');
    case 'requestLapsed':
      return typeof l.id === 'string';
    default:
      return false;
  }
}

/** A hall report from a save, with any line the screens could not read left out. Null if it is no report at all. */
function reportFrom(value: unknown): DayReport | null {
  if (!value || typeof value !== 'object') return null;
  const r = value as Partial<DayReport>;
  if (!Number.isInteger(r.day) || !Array.isArray(r.lines)) return null;
  const c = r.complaint;
  const complaint = c && typeof c === 'object' && typeof c.id === 'string' && (c.about === 'death' || c.about === 'idle' || c.about === 'beds') ? c : null;
  return { day: r.day as number, cause: r.cause === 'clear' ? 'clear' : 'away', lines: r.lines.filter(isReportLine), complaint };
}

/** A result card from a save, or null if the card could not be drawn from it. */
function resultFrom(value: unknown): ClimbReport | null {
  if (!value || typeof value !== 'object') return null;
  const r = value as ClimbReport;
  const o = r.outcome;
  if (!o || typeof o !== 'object' || !Array.isArray(o.checks) || !Array.isArray(o.standing) || !Array.isArray(r.party) || !o.xp || typeof o.xp !== 'object') return null;
  if (!o.checks.every((k) => !!k && typeof k.id === 'string') || !r.party.every((p) => !!p && typeof p.id === 'string' && typeof p.name === 'string')) return null;
  return r;
}

/**
 * The stage, its start and the pause of a saved climb. All three are missing in a climb saved by an older build,
 * which reads as stage 1. A second stage on a floor that has none is not a climb the rules can carry on with.
 */
function stageSound(c: ClimbState): boolean {
  if (c.stage !== undefined && c.stage !== 1 && c.stage !== 2) return false;
  if (c.stage === 2 && !floorByNumber(c.setup.floor)?.second) return false;
  if (c.stageStart !== undefined && !(Number.isInteger(c.stageStart) && c.stageStart >= 0 && c.stageStart <= c.round)) return false;
  if (c.pause !== undefined && c.pause !== null && c.pause !== 'charge' && c.pause !== 'break') return false;
  const floor = floorByNumber(c.setup.floor);
  // A pause the floor cannot have: a break with no second stage, or a charge with no living keeper.
  if (c.pause === 'break' && (!floor?.second || c.stage !== 2)) return false;
  if (c.pause === 'charge' && !c.enemies.some((e) => !!e && e.alive && !!ENEMIES[String(e.key).split('_')[0]]?.charge)) return false;
  // An enemy of the second stage in a climb that is still in its first.
  if ((c.stage ?? 1) === 1 && c.enemies.some((e) => !!e && e.stage === 2)) return false;
  return true;
}

const isPlain = <T>(v: T | null | undefined): v is T => !!v && typeof v === 'object' && !Array.isArray(v);
/** A whole number of 0 or more from a save. Anything else is 0. */
const wholeOr0 = (v: unknown): number => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);

/** Stones in hand from a save: each kind a whole number of 0 or more. */
function stonesFrom(v: unknown): Record<Stone, number> {
  const o = isPlain(v) ? (v as Record<string, unknown>) : {};
  return { ember: wholeOr0(o.ember), tide: wholeOr0(o.tide), gale: wholeOr0(o.gale) };
}

/** The card after a tempering from a save, or null if it could not be drawn. */
function temperCardFrom(v: unknown): TemperCard | null {
  if (!isPlain(v)) return null;
  const c = v as Partial<TemperCard>;
  const sound =
    typeof c.id === 'string' &&
    Number.isInteger(c.from) && Number.isInteger(c.to) && Number.isInteger(c.rose) &&
    Array.isArray(c.offer) && c.offer.every((x) => typeof x === 'string') &&
    typeof c.first === 'boolean' && typeof c.wardenAside === 'boolean';
  return sound ? (v as TemperCard) : null;
}

/** A climb from a save, or null if it is not a climb the rules could carry on with. */
function climbFrom(value: unknown, roster: HeroState[]): ClimbState | null {
  if (!value || typeof value !== 'object') return null;
  const c = value as ClimbState;
  const known = new Set(roster.map((h) => h.id));
  const sound =
    !!c.setup &&
    Array.isArray(c.setup.slots) &&
    c.setup.slots.length === 5 &&
    !!floorByNumber(c.setup.floor) &&
    Array.isArray(c.heroes) &&
    c.heroes.length > 0 &&
    c.heroes.every((h) => !!h && typeof h.id === 'string' && known.has(h.id)) &&
    Array.isArray(c.enemies) &&
    // Every enemy is of a kind the data holds. No kind is ever renamed or removed, so only a broken save fails this.
    c.enemies.every((e) => !!e && typeof e === 'object' && typeof e.key === 'string' && Object.prototype.hasOwnProperty.call(ENEMIES, e.key.split('_')[0])) &&
    Array.isArray(c.log) &&
    !!c.scratch &&
    typeof c.scratch === 'object' &&
    Number.isFinite(c.round) &&
    Number.isFinite(c.ordersLeft) &&
    typeof c.done === 'boolean' &&
    stageSound(c);
  return sound ? c : null;
}

export function loadGame(text: string): GameState | null {
  try {
    const data = JSON.parse(text) as GameState;
    if (!data || data.version !== 1 || !Array.isArray(data.roster) || !data.rng) return null;
    // Fields added after the first build get their starting values.
    const old = data.day === undefined;
    // A climb that was under way when an old save was made: its party is out today, not resting in the Hall.
    const out = new Set(old && data.climb && Array.isArray(data.climb.heroes) ? data.climb.heroes.map((h) => h.id) : []);
    const roster = data.roster
      .map(withHeroDefaults)
      .map((h) => (old ? fromBeforeSkills(h) : h))
      .map(broughtUp)
      .map(withDataSkills)
      .map((h) => (out.has(h.id) ? { ...h, climbed: true } : h))
      // An old save knew no refusals. Anyone it holds under the line will not go up, as the rule says.
      .map((h) => (old && h.named && h.morale < LOW_MOOD && !h.refusing.some((r) => r.why === 'low') ? { ...h, refusing: [...h.refusing, { why: 'low' as const }] } : h));
    // A field of this build that holds something the rules cannot read gets its starting value,
    // so a damaged save opens as a game and not as a dead end.
    const reports = (Array.isArray(data.reports) ? data.reports : [])
      .map(reportFrom)
      .filter((r): r is DayReport => r !== null)
      .slice(-UNREAD_CAP);
    const climb = climbFrom(data.climb, roster);
    // The floor system: two lists of floor numbers, empty in a save from before it. One bad entry is dropped on its
    // own, so the floors that did pay a bonus stay paid.
    const floorList = (v: unknown): number[] => (Array.isArray(v) ? (v.filter((n) => Number.isInteger(n)) as number[]) : []);
    const loaded: GameState = {
      ...data,
      stagesKnown: floorList(data.stagesKnown),
      cleanPaid: floorList(data.cleanPaid),
      roster,
      day: Number.isInteger(data.day) && data.day >= 1 ? data.day : 1,
      lastSeenDate: isDate(data.lastSeenDate) ? data.lastSeenDate : null,
      meal: data.meal === true,
      reports,
      climb,
      lastResult: resultFrom(data.lastResult),
      // Growth. A save from before it has none of these, and each gets its starting value.
      // The salt of a save from before it is the dice as they stand at this first load. The first action writes it,
      // so every later load reads the same salt.
      salt: Number.isInteger(data.salt) && (data.salt | 0) === data.salt ? data.salt : data.rng.s | 0,
      presses: wholeOr0(data.presses),
      stones: stonesFrom(data.stones),
      catalysts: wholeOr0(data.catalysts),
      runDay: wholeOr0(data.runDay),
      run: isPlain(data.run) ? data.run : null,
      request: isPlain(data.request) ? data.request : null,
      lastRequestDay: wholeOr0(data.lastRequestDay),
      temperCard: temperCardFrom(data.temperCard),
      mendDay: wholeOr0(data.mendDay),
    };
    return repairBuildings(repairTempering(repairRequests(repairRun(loaded))));
  } catch {
    return null;
  }
}
