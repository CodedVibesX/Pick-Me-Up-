// The shape of a game. Everything here is plain data, so a save is just this object as JSON.
// The engine never touches the screen, the clock or the network.

export type Role = 'front' | 'back' | 'medic' | 'scout' | 'caster';
export type Tactic = 'aggressive' | 'steady' | 'cautious';
export type Banner = 'standard' | 'premium';
export type Expression = 'neutral' | 'happy' | 'angry' | 'sad' | 'surprised' | 'embarrassed';

/** The dice. Its state lives inside the game state, so a save carries it. */
export interface RngState {
  s: number;
}

export interface Stats {
  strength: number;
  /** Magic power, not cleverness. */
  intelligence: number;
  stamina: number;
  agility: number;
}

export interface SkillDef {
  id: string;
  name: string;
  kind: 'skill' | 'passive' | 'exclusive';
  what: string;
}

/** A named member of the cast, as written. Never changes during play. */
export interface HeroDef {
  id: string;
  name: string;
  age: number;
  star: number;
  role: Role;
  town: string;
  trade: string;
  tutorialPick: boolean;
  concept: string;
  sampleLine: string;
  skills: SkillDef[];
}

/** A living person on the roster. */
export interface HeroState {
  /** A cast id, or a filler id such as "spare-0007". */
  id: string;
  name: string;
  /** False for the nameless spare hands, who cannot lead and do not speak. */
  named: boolean;
  birthStar: number;
  star: number;
  level: number;
  xp: number;
  stats: Stats;
  role: Role;
  /** 0 to 100. The brief has a hero under 20 refuse the next climb once. That rule is not built yet. */
  morale: number;
  /** 0 to 5, with the Master. */
  bond: number;
  /** 0 to 5. At 5 the hero has sheared and cannot be fielded. */
  fracture: number;
  /** False means trainee: worse rest, no dining hall buff. */
  climber: boolean;
  scars: number;
  survivedClimbs: number;
  skillRanks: Record<string, number>;
  job: 'none' | 'training' | 'cook';
  /** Durable facts this person carries. Never a transcript. */
  memory: string[];
  sawEditedVision: boolean;
}

export interface DeadRecord {
  id: string;
  name: string;
  named: boolean;
  star: number;
  birthStar: number;
  cause: 'floor' | 'synthesis' | 'story';
  floor: number | null;
  /** Names of the party they died with, for the plain line on the wall. */
  party: string[];
  /** Order of death in this save, starting at 1. */
  order: number;
}

export interface SummonResult {
  banner: Banner;
  heroId: string;
  name: string;
  named: boolean;
  /** The rarity that was rolled. */
  rolledStar: number;
  /** The rarity that arrived. Lower than rolled when the pool had nobody left at that rarity. */
  star: number;
  fellThrough: boolean;
  pityFired: boolean;
}

export type SessionPhase = 'title' | 'pickTutorial' | 'firstTen' | 'offer' | 'hall';

export interface GameState {
  version: 1;
  rng: RngState;
  /** Where the first session script stands. After it, always "hall". */
  phase: SessionPhase;
  grit: number;
  keystones: number;
  /** Premium pulls since the last five star. */
  pity: number;
  dormLevel: number;
  buildings: Record<string, number>;
  tier: number;
  roster: HeroState[];
  ossuary: DeadRecord[];
  /** Cast ids that have left every banner for good, alive or dead. */
  everOwned: string[];
  /** How many spare hands have ever been minted. Their ids are never reused. */
  fillerCount: number;
  /** Bonds between two heroes, 0 to 3, keyed by the two ids sorted and joined with "|". */
  pairBonds: Record<string, number>;
  flags: string[];
  /** Highest floor cleared. */
  highestFloor: number;
  /** Floors whose enemy facts someone has brought home. */
  floorsKnown: number[];
  /** Local date of the last free daily pull, or null. */
  lastDailyPull: string | null;
  /** The most recent pulls, for the reveal screen. */
  lastSummon: SummonResult[];
  tutorialHero: string | null;
  /** A climb in progress. It lives in the save, so closing the page cannot undo it. */
  climb: ClimbState | null;
  /** The last finished climb, for the result card. */
  lastResult: ClimbReport | null;
}

// ----- climbs ----------------------------------------------------------------

export interface ClimbSetup {
  floor: number;
  /** Hero ids in slot order: two front slots, then three back slots. Use "" for an empty slot. */
  slots: [string, string, string, string, string];
  leader: string;
  tactic: Tactic;
  scout: boolean;
}

export type Order =
  | { type: 'focus'; enemy: string }
  | { type: 'cover'; ally: string }
  | { type: 'item'; hero: string }
  | { type: 'retreat' };

export interface LogLine {
  round: number;
  kind: 'scene' | 'strike' | 'skill' | 'hurt' | 'down' | 'enemyDown' | 'order' | 'objective' | 'end';
  /** Hero id or enemy key of whoever acts, if anyone. */
  actor?: string;
  target?: string;
  text: string;
  /** Which face the actor's portrait should show for this line. */
  expression?: Expression;
}

export interface ClimbHero {
  id: string;
  name: string;
  slot: number;
  hp: number;
  maxHp: number;
  downed: boolean;
  damageDealt: number;
}

export interface ClimbEnemy {
  key: string;
  /** What climbers call it. Shown only once the floor is known. */
  name: string;
  hp: number;
  maxHp: number;
  alive: boolean;
}

export interface ClimbState {
  setup: ClimbSetup;
  rng: RngState;
  round: number;
  heroes: ClimbHero[];
  enemies: ClimbEnemy[];
  ordersLeft: number;
  log: LogLine[];
  /** True once the fight is over: cleared, failed or retreated. */
  done: boolean;
  cleared: boolean;
  retreated: boolean;
  /** Extra numbers the resolver needs. The screen never reads this. */
  scratch: Record<string, number>;
}

export interface DeathCheck {
  id: string;
  /** Each save in the order rolled. True is a success. */
  saves: boolean[];
  survived: boolean;
}

export interface ClimbOutcome {
  floor: number;
  cleared: boolean;
  retreated: boolean;
  /** Came home on their feet. */
  standing: string[];
  checks: DeathCheck[];
  /** Best of those who came back, or null if nobody did. */
  mvp: string | null;
  xp: Record<string, number>;
  grit: number;
  keystones: number;
  /** True if someone came home alive, so the floor's enemy facts are now known. */
  revealsFloor: boolean;
  /** A hidden objective flag that was met, or null. */
  hiddenFlag: string | null;
  firstClear: boolean;
}

/** What the result card needs once the climb has been folded into the game. */
export interface ClimbReport {
  outcome: ClimbOutcome;
  /** Everyone who went, as they were when they went in. */
  party: { id: string; name: string; star: number; named: boolean }[];
  scout: boolean;
  /** True on the one card where the warden says his chapter 1 sentence. */
  wardenAside: boolean;
}

// ----- actions ---------------------------------------------------------------

export type Action =
  | { type: 'begin' }
  | { type: 'pickTutorial'; id: string }
  | { type: 'pull'; banner: Banner; count: 1 | 10 }
  | { type: 'dailyPull'; today: string }
  | { type: 'answerOffer'; accept: boolean }
  | { type: 'setClimber'; id: string; climber: boolean }
  | { type: 'setJob'; id: string; job: HeroState['job'] }
  | { type: 'bind'; hostId: string; donorIds: string[] }
  | { type: 'upgradeDormitory' }
  | { type: 'enterClimb'; setup: ClimbSetup }
  | { type: 'climbRound'; order?: Order }
  | { type: 'climbSkip' }
  | { type: 'climbConclude' }
  | { type: 'clearResult' }
  | { type: 'firstTalk'; id: string }
  | { type: 'remember'; id: string; line: string }
  | { type: 'setFlag'; flag: string };
