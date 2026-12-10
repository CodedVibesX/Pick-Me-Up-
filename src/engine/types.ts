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
  | { kind: 'knot' }
  /** Passive. While the holder stands at the start of a stage, its round limit is this many rounds longer. Two holders do not add up. */
  | { kind: 'endure'; rounds: number }
  /** Passive. While the holder stands at the break, no hero's blow can miss for this many rounds of the second stage. */
  | { kind: 'steady'; rounds: number }
  /** Once a climb, the first blow of a quarter of an ally's full health or more is cut by this share. Not a move. */
  | { kind: 'soften'; cut: number }
  /** Once a climb, when an ally is under half health: for this many rounds single blows on others land on the holder, who then loses `rest` turns. */
  | { kind: 'door'; rounds: number; rest: number }
  /** While the holder stands, in the first round of each stage every hero acts before the Press and the dark rule does not apply. Not a move. */
  | { kind: 'first' };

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
  /** Hallmark ids picked at a tempering. A hallmark of one's own from birth is worked out, never kept here. */
  hallmarks: string[];
  /** The two hallmarks offered at a tempering and not yet picked, or null. */
  hallmarkOffer: string[] | null;
  /** Points toward the next step of the bond with the Master. */
  favour: number;
  /** Gift kinds already tried on this hero, so their liking is known. */
  giftsKnown: string[];
  /** The island day of the last gift. */
  giftDay: number;
  /** Day turns in a row on which this hero climbed or went on a run. */
  daysOut: number;
  /** The island day on which a hurt from a run is over. 0 when there is none. */
  hurtUntil: number;
  /** What the last level added to the four numbers, in the order strength, agility, intelligence, stamina. Empty before the first. */
  lastRise: number[];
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
  /** A fixed number for lots that must not move the dice: the seed of a new game, or the dice as an old save first loaded. */
  salt: number;
  /** Catalyst presses ever made. */
  presses: number;
  /** Stones in hand, by kind. */
  stones: Record<Stone, number>;
  /** Catalysts in hand. */
  catalysts: number;
  /** The island day of the last stone run. */
  runDay: number;
  /** A stone run under way, or null. */
  run: RunState | null;
  /** The one open request on the island, or null. */
  request: RequestState | null;
  /** The island day the last request closed. */
  lastRequestDay: number;
  /** The card after a tempering, until it is closed, or null. */
  temperCard: TemperCard | null;
  /** The island day of the last mend. */
  mendDay: number;
}

// ----- growth ------------------------------------------------------------------

export type Stone = 'ember' | 'tide' | 'gale';

/** A stone run under way. It lives in the save, so closing the page loses nothing and rolls nothing again. */
export interface RunState {
  /** The island day it started on. */
  day: number;
  stone: Stone;
  /** Hero ids in the order they were picked, one to three. */
  party: string[];
  /** 1: they have gone out and the choice waits. 2: they kept going. */
  part: 1 | 2;
  /** Ids hurt so far. */
  hurt: string[];
  /** Stones in hand. */
  stones: number;
  /** Who gained a point of skill progress, and a rank if one was reached. */
  grew: { id: string; skillId: string; rank?: number }[];
  /** The log so far. */
  lines: string[];
  /** True once the party is home and only the card is left to close. */
  done: boolean;
}

export interface RequestState {
  /** Who asks. */
  id: string;
  kind: 'rest' | 'thing' | 'company';
  /** A gift kind for a thing. A hero id for company. */
  what?: string;
  /** The island day it was made. For a promise of company, the island day of the yes. */
  since: number;
  /** True once a yes to company was given. The hero's next climb settles it. */
  promised: boolean;
  /** For a day off that was given: the job the hero had before it, given back when the promise settles. */
  was?: Job;
}

export interface TemperCard {
  id: string;
  from: number;
  to: number;
  /** How much each of the four numbers rose. */
  rose: number;
  /** The hallmarks offered, two or none. */
  offer: string[];
  /** True on that hero's first tempering. */
  first: boolean;
  /** True on the one card where the warden says his sentence. */
  wardenAside: boolean;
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
  /** Hallmark ids that are awake for this climb. Missing means none. */
  marks?: string[];
  /** Hallmark ids that have acted in this climb. Missing means none. */
  marksUsed?: string[];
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
  // The four fields below come with growth. Each is left out when it would be empty, so older cards compare equal.
  /** Skills used at least once on this climb. */
  used?: { heroId: string; skillId: string }[];
  /** Skill progress paid by use, with a rank if one was reached. */
  grew?: { heroId: string; skillId: string; rank?: number }[];
  /** Hallmarks that showed themselves for the first time. */
  marks?: { heroId: string; id: string }[];
  /** Stones this clear paid. */
  stones?: Partial<Record<Stone, number>>;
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
  | { kind: 'refusing'; ids: string[] }
  /** The Tempering House is lit. The id is the hero who was ready, when the line knows who. */
  | { kind: 'lit'; id?: string }
  /** Something new is open. */
  | { kind: 'opens'; what: 'run' | 'store' | 'recovery' | 'ring' }
  | { kind: 'request'; id: string; ask: 'rest' | 'thing' | 'company'; what?: string }
  | { kind: 'requestLapsed'; id: string }
  /** A promise settled by a day turn. */
  | { kind: 'promise'; id: string; outcome: PromiseOutcome };

/** How a promise of rest or company ended. */
export type PromiseOutcome = 'kept' | 'broken' | 'void';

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
  /** A promise that this climb settled as it set out. */
  promise?: { id: string; outcome: PromiseOutcome };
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
  | { type: 'setFlag'; flag: string }
  | { type: 'temper'; id: string }
  | { type: 'pickHallmark'; id: string; hallmark: string }
  | { type: 'clearTemperCard' }
  | { type: 'runStart'; ids: string[] }
  | { type: 'runOn' }
  | { type: 'runHome' }
  | { type: 'giveGift'; id: string; thing: string }
  | { type: 'answerRequest'; yes: boolean }
  | { type: 'upgradeBuilding'; building: string }
  | { type: 'buyRing' }
  | { type: 'makeCatalyst'; sure: boolean }
  | { type: 'mend'; id: string };
