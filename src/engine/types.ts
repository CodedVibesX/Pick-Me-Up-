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

/**
 * What a skill does in a fight. This is data, kept beside the cast in src/data/skills.ts.
 * A skill with no effect is only words on the page.
 */
export type SkillEffect =
  /** One target. A sure strike cannot miss. */
  | { kind: 'strike'; power: number; sure?: boolean }
  /** A strike. If it lands, the target loses its next turns. With power 0 it does no damage and is used once a climb, when an ally is under half health. */
  | { kind: 'stagger'; power: number; turns: number }
  /** A strike. The target then takes more from every hero until the end of the next round. */
  | { kind: 'mark'; power: number; bonus: number }
  /** Heals the most hurt ally. */
  | { kind: 'heal'; power: number }
  /** The front row takes less until the end of the next round. */
  | { kind: 'guard'; cut: number }
  /** Hits aimed at the most hurt other ally land on the user until the end of the next round. */
  | { kind: 'watch' }
  /** Once a climb, when an ally is under 35% health: nobody can be knocked down until the round ends. */
  | { kind: 'brace' }
  /** Once a climb, when another ally is knocked down: their death check counts a living medic. */
  | { kind: 'save' }
  /** Passive. Once a climb, the first other ally who would be knocked down stays up at 1 health. */
  | { kind: 'knot' };

/** A skill as it stands inside one climb. Copied in when the climb starts, so nothing outside can change a fight under way. */
export interface ClimbSkill {
  id: string;
  rank: number;
  /** True if the Master has not seen this skill yet. */
  hidden: boolean;
  /** How many times it has been used in this climb. */
  used: number;
}

/** A named member of the cast, as written. Never changes during play. */
export interface HeroDef {
  id: string;
  name: string;
  /** The 12 written heroes have the fields below. A hero from the roster file may not, and a screen leaves a missing one out. */
  age?: number;
  star: number;
  role: Role;
  town?: string;
  trade?: string;
  tutorialPick: boolean;
  concept?: string;
  sampleLine?: string;
  skills: SkillDef[];
  /** A race code from src/data/codes.json. A label only: no rule reads it. */
  race?: string;
  /** A class code from src/data/codes.json. It sets the role and the shared skill kit. */
  heroClass?: string;
  /** A colour like #b5651d, for the card frame and the island marker. */
  accent?: string;
  /** A retired roster hero stays in the cast so old saves still load, but is not to be pulled again. */
  retired?: boolean;
}

export type Job = 'none' | 'rest' | 'training' | 'cook';

/** A passive taken on through binding, and whose it was. */
export interface Inherited {
  id: string;
  from: string;
}

/** A climb a hero will sit out, and why. */
export interface Refusal {
  why: 'low' | 'grief';
  /** For grief: the name of the one who died. */
  over?: string;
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
  /** A named hero can hold one job. The cook stays off the Prop. */
  job: Job;
  /** Works harder at the track: learns twice as fast and can strain. Only matters while training. */
  push: boolean;
  /** Durable facts this person carries. Never a transcript. */
  memory: string[];
  sawEditedVision: boolean;
  /** Passives taken on through binding, oldest first. */
  inherited: Inherited[];
  /** Days of training toward the next rank of each shown skill. */
  skillProgress: Record<string, number>;
  /** Strained at the track. Cannot be sent up, train or rest until the next day turn. */
  hurt: boolean;
  /** Went through the Leak since the last day turn. */
  climbed: boolean;
  /** Climbs they will sit out, in the order they will sit them out. */
  refusing: Refusal[];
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
  /** Floors whose enemy facts someone has brought home. For a floor with two stages, the first stage. */
  floorsKnown: number[];
  /** Floors whose second stage someone has seen and come home from. */
  stagesKnown: number[];
  /** Floors that have paid their bonus for bringing everyone home. Each pays once. */
  cleanPaid: number[];
  /** Local date of the last free daily pull, or null. */
  lastDailyPull: string | null;
  /** The most recent pulls, for the reveal screen. */
  lastSummon: SummonResult[];
  tutorialHero: string | null;
  /** The day on the island, starting at 1. It turns on the first clear of a floor and on a return on a later date. */
  day: number;
  /** The local date of the last visit to the Hall, such as 2026-12-05, or null before the first. */
  lastSeenDate: string | null;
  /** True if the cook has a meal ready for the next climb. */
  meal: boolean;
  /** Hall reports not yet read, oldest first. */
  reports: DayReport[];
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
  | { type: 'retreat' }
  /** Only at the break between two stages. It costs no order and ends the climb as a return the Master called. */
  | { type: 'fallBack' };

export interface LogLine {
  round: number;
  /** "warn" is a tell or a keeper's warning. "stage" is how the party stands at a break, and the second task. */
  kind: 'scene' | 'strike' | 'skill' | 'hurt' | 'down' | 'enemyDown' | 'order' | 'objective' | 'end' | 'warn' | 'stage';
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
  /** The hero's own skills for this climb. Missing in a climb saved before skills were in the fight. */
  skills?: ClimbSkill[];
}

export interface ClimbEnemy {
  key: string;
  /** What climbers call it. Shown only once the floor is known. */
  name: string;
  hp: number;
  maxHp: number;
  alive: boolean;
  /** 2 on the enemies of a second stage. Missing means the first. The first stage's enemies leave when the second begins. */
  stage?: 2;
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
  /** The stage being played. Missing means 1, as in a climb saved by an older build. */
  stage?: 1 | 2;
  /** The value of round when this stage began. Missing means 0. A stage round is round minus this. */
  stageStart?: number;
  /** The climb waits for the Master: after a keeper's warning, or at the break between two stages. */
  pause?: 'charge' | 'break' | null;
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
  /** True if the Master called the party home. A scouting party's own return does not count. */
  calledBack: boolean;
  /** True if the floor outlasted the party and it had to fall back. */
  outOfTime: boolean;
  /** Skills that showed themselves for the first time on this climb. */
  shown: { heroId: string; skillId: string }[];
  /** True if someone came home alive, so the floor's enemy facts are now known. */
  revealsFloor: boolean;
  /** A hidden objective flag that was met, or null. */
  hiddenFlag: string | null;
  firstClear: boolean;
  // The four fields below are missing on a card saved before the floor system. Read each with ?? and its default.
  /** Keystones paid for bringing everyone home, on the one clear that pays it. Default 0. */
  bonus?: number;
  /** True if the climb reached a second stage and someone came home, so that stage is now known. Default false. */
  revealsSecond?: boolean;
  /** True if the climb ended in a second stage, whoever came home. The first task was done. */
  reachedSecond?: boolean;
  /** A landing was cleared and someone came home: the floor it shows, now known. Default null. */
  showsFloor?: number | null;
  /** True on a clear of a floor that was already cleared. Default false. */
  repeat?: boolean;
}

// ----- the island day -----------------------------------------------------------

/** One thing the hall report says. The screens turn these into words. */
export type ReportLine =
  | { kind: 'opened'; place: 'track' | 'binding' | 'dining' }
  | { kind: 'rested'; ids: string[] }
  | { kind: 'idle'; ids: string[] }
  | { kind: 'trained'; id: string; skillId: string; progress: number; need: number }
  | { kind: 'rankUp'; id: string; skillId: string; rank: number }
  | { kind: 'shown'; id: string; skillId: string }
  | { kind: 'strained'; id: string }
  | { kind: 'mended'; ids: string[] }
  | { kind: 'lifted'; ids: string[] }
  | { kind: 'leftDown'; ids: string[] }
  | { kind: 'meal' }
  | { kind: 'refusing'; ids: string[] };

/** What the lowest hero minds most. */
export type Grievance = 'death' | 'idle' | 'beds';

export interface DayReport {
  day: number;
  cause: 'away' | 'clear';
  lines: ReportLine[];
  /** Always one: the named hero with the lowest mood, and what they mind. Null only if nobody named is alive. */
  complaint: { id: string; about: Grievance; other?: string } | null;
}

/** What the result card needs once the climb has been folded into the game. */
export interface ClimbReport {
  outcome: ClimbOutcome;
  /** Everyone who went, as they were when they went in. */
  party: { id: string; name: string; star: number; named: boolean }[];
  scout: boolean;
  /** True on the one card where the warden says his chapter 1 sentence. */
  wardenAside: boolean;
  /** True if the party ate the cook's meal before it went. */
  ate: boolean;
  /** The day that began with this clear, if it turned one. */
  newDay?: number;
}

// ----- actions ---------------------------------------------------------------

export type Action =
  | { type: 'begin' }
  | { type: 'pickTutorial'; id: string }
  | { type: 'pull'; banner: Banner; count: 1 | 10 }
  | { type: 'dailyPull'; today: string }
  | { type: 'answerOffer'; accept: boolean }
  | { type: 'setClimber'; id: string; climber: boolean }
  | { type: 'setJob'; id: string; job: Job; push?: boolean }
  | { type: 'restTheIdle' }
  | { type: 'returnTo'; today: string }
  | { type: 'readReports' }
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
