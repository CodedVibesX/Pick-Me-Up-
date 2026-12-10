// The Prop, its floors and what the Press becomes on them. Plain data, taken from the story bible.

export type MissionType = 'subjugate' | 'survive' | 'explore' | 'defend' | 'escort' | 'seize' | 'escape';

export const MISSION_TYPES: MissionType[] = ['subjugate', 'survive', 'explore', 'defend', 'escort', 'seize', 'escape'];

/** Whom an enemy can hit. "front" mostly hits the front row, "back" reaches anyone, "all" hits everyone standing. */
export type Reach = 'front' | 'back' | 'all';

export interface EnemyDef {
  kind: string;
  /** What climbers call one of them. */
  singular: string;
  /** What climbers call more than one. */
  plural: string;
  /** What the log calls it before anyone has come home from the floor. */
  vague: string;
  hp: number;
  attack: number;
  /** Multiplies attack, the same way a hero's skill power does. */
  power: number;
  defence: number;
  agility: number;
  reach: Reach;
  /** False for things that cannot be killed, only outlasted or left. */
  killable: boolean;
  /** Acts only on rounds that divide by this number. */
  everyRounds: number;
  /** Holds the person it hits, so they lose their next turn. */
  holds: boolean;
  /** The verb the log uses when it hits. */
  verb: string;
  /** One plain line. The log prints it at the end of the round before this enemy acts, when it does not act every round. */
  tell?: string;
  /** A keeper's heavy blow. */
  charge?: {
    /** It lands on every stage round that divides by this number. 3 or more. */
    every: number;
    /** Multiplies the enemy's own power for this one blow. */
    power: number;
    /** The plain warning, one round ahead. It names the answer: striking the keeper all together breaks the blow. */
    warn: string;
    /** The plain line when it lands. */
    lands: string;
    /** The plain line when a Focus order broke it. */
    broken: string;
  };
}

export const ENEMIES: Record<string, EnemyDef> = {
  drips: {
    kind: 'drips', singular: 'Drip', plural: 'Drips', vague: 'a shape',
    hp: 55, attack: 33, power: 1, defence: 2, agility: 9, reach: 'front', killable: true, everyRounds: 1, holds: false,
    verb: 'leaps at',
  },
  sounders: {
    kind: 'sounders', singular: 'Sounder', plural: 'Sounders', vague: 'something tall',
    hp: 60, attack: 24, power: 1, defence: 4, agility: 5, reach: 'back', killable: true, everyRounds: 1, holds: false,
    verb: 'tolls at',
  },
  slackwater: {
    kind: 'slackwater', singular: 'Slackwater', plural: 'Slackwater', vague: 'the water',
    hp: 999, attack: 48, power: 1, defence: 99, agility: 4, reach: 'back', killable: false, everyRounds: 2, holds: true,
    verb: 'drags down',
    tell: 'The still water stirs. It will reach for someone next round.',
  },
  keelCrabs: {
    kind: 'keelCrabs', singular: 'Keel crab', plural: 'Keel crabs', vague: 'a low shape',
    hp: 44, attack: 17, power: 1, defence: 9, agility: 6, reach: 'front', killable: true, everyRounds: 1, holds: false,
    verb: 'pinches',
  },
  undertow: {
    kind: 'undertow', singular: 'undertow', plural: 'undertow', vague: 'the water',
    hp: 999, attack: 30, power: 1, defence: 99, agility: 1, reach: 'all', killable: false, everyRounds: 2, holds: false,
    verb: 'floods over',
    tell: 'The water draws back. The next wave comes next round.',
  },
  weighmen: {
    kind: 'weighmen', singular: 'Weighman', plural: 'Weighmen', vague: 'a figure',
    hp: 250, attack: 44, power: 1, defence: 8, agility: 8, reach: 'front', killable: true, everyRounds: 1, holds: false,
    verb: 'presses on',
  },
  tolling: {
    kind: 'tolling', singular: 'Tolling', plural: 'Tolling', vague: 'something vast',
    hp: 400, attack: 64, power: 1, defence: 10, agility: 3, reach: 'back', killable: true, everyRounds: 1, holds: false,
    verb: 'rings against',
  },

  // Chapter 3: water through stone, a falling weight, a thin sound.
  seepers: {
    kind: 'seepers', singular: 'Seeper', plural: 'Seepers', vague: 'a wet shape',
    hp: 90, attack: 40, power: 1, defence: 6, agility: 8, reach: 'back', killable: true, everyRounds: 1, holds: false,
    verb: 'seeps over',
  },
  dropweights: {
    kind: 'dropweights', singular: 'Dropweight', plural: 'Dropweights', vague: 'something heavy',
    hp: 140, attack: 60, power: 1, defence: 12, agility: 3, reach: 'front', killable: true, everyRounds: 2, holds: false,
    verb: 'drops onto',
    tell: 'Something heavy hauls itself up the wall. It will drop next round.',
  },
  whistlers: {
    kind: 'whistlers', singular: 'Whistler', plural: 'Whistlers', vague: 'a thin sound',
    hp: 60, attack: 38, power: 1, defence: 3, agility: 14, reach: 'back', killable: true, everyRounds: 1, holds: false,
    verb: 'shrills at',
  },
  // Keeper of floor 10, second stage only.
  capstone: {
    kind: 'capstone', singular: 'Capstone', plural: 'Capstones', vague: 'something huge',
    hp: 500, attack: 40, power: 1, defence: 14, agility: 4, reach: 'back', killable: true, everyRounds: 1, holds: false,
    verb: 'grinds over',
    charge: {
      every: 3, power: 1.2,
      warn: 'The great stone tilts and shudders. Next round it rolls over everyone. Strike it all together and the roll breaks.',
      lands: 'The great stone rolls over the whole party.',
      broken: 'Struck all together, the great stone rocks back. It only grinds at one.',
    },
  },

  // Chapter 4: a jet of water, a pouring current, a slab that tips.
  spouts: {
    kind: 'spouts', singular: 'Spout', plural: 'Spouts', vague: 'a jet of water',
    hp: 110, attack: 50, power: 1, defence: 5, agility: 11, reach: 'back', killable: true, everyRounds: 1, holds: false,
    verb: 'spits at',
  },
  sluice: {
    kind: 'sluice', singular: 'sluice', plural: 'sluice', vague: 'the water',
    hp: 999, attack: 60, power: 1, defence: 99, agility: 2, reach: 'all', killable: false, everyRounds: 3, holds: false,
    verb: 'pours over',
    tell: 'Water piles up behind the stones. It will pour through next round.',
  },
  slabs: {
    kind: 'slabs', singular: 'Slab', plural: 'Slabs', vague: 'a flat shape',
    hp: 200, attack: 58, power: 1, defence: 16, agility: 4, reach: 'front', killable: true, everyRounds: 2, holds: true,
    verb: 'falls on',
    tell: 'A flat stone tips forward. It will fall on someone next round.',
  },
  // Keeper of floor 15, second stage only.
  breaker: {
    kind: 'breaker', singular: 'Breaker', plural: 'Breakers', vague: 'a wall of water',
    hp: 700, attack: 48, power: 1, defence: 16, agility: 5, reach: 'back', killable: true, everyRounds: 1, holds: false,
    verb: 'crashes into',
    charge: {
      every: 4, power: 1.2,
      warn: 'The water draws back down the hall and rises. Next round it comes down on everyone. Strike it all together and the wave breaks early.',
      lands: 'The wave comes down on the whole party.',
      broken: 'Struck all together, the wave breaks too soon. It only strikes one.',
    },
  },

  // Chapter 5: a groan in the stone, loose stones, a hanging weight.
  groaners: {
    kind: 'groaners', singular: 'Groaner', plural: 'Groaners', vague: 'a low sound',
    hp: 200, attack: 66, power: 1, defence: 10, agility: 7, reach: 'back', killable: true, everyRounds: 1, holds: false,
    verb: 'groans at',
  },
  scree: {
    kind: 'scree', singular: 'Scree', plural: 'Scree', vague: 'loose stones',
    hp: 90, attack: 54, power: 1, defence: 6, agility: 16, reach: 'front', killable: true, everyRounds: 1, holds: false,
    verb: 'rattles over',
  },
  sinkers: {
    kind: 'sinkers', singular: 'Sinker', plural: 'Sinkers', vague: 'a hanging shape',
    hp: 260, attack: 80, power: 1, defence: 18, agility: 3, reach: 'back', killable: true, everyRounds: 2, holds: true,
    verb: 'sinks onto',
    tell: 'Something heavy rises to the ceiling. It will drop on someone next round.',
  },
  // Keeper of floor 20, second stage only.
  thrum: {
    kind: 'thrum', singular: 'Thrum', plural: 'Thrums', vague: 'a deep sound',
    hp: 1000, attack: 50, power: 1, defence: 18, agility: 6, reach: 'back', killable: true, everyRounds: 1, holds: false,
    verb: 'hums through',
    charge: {
      every: 3, power: 1.27,
      warn: 'The deep note climbs and climbs. Next round it breaks over everyone. Strike it all together and the note cracks first.',
      lands: 'The note breaks over the whole party.',
      broken: 'Struck all together, the note cracks and fades. It only reaches one.',
    },
  },
};

/** A test the resolver can run on a clear. */
export type HiddenCondition = 'noneDowned' | 'twoStanding' | 'postAboveHalf' | 'escortUnhurt' | 'coverUsed';

/** Where a floor sits in its chapter. */
export type Beat = 'opening' | 'plain' | 'landing' | 'gate';

/** One condition a floor can carry. No rule rolls a die. */
export type FloorRule = 'dark' | 'steep' | 'flooded' | 'narrow';

/** One stage of a floor: what has to be done, and what waits. */
export interface StageDef {
  mission: MissionType;
  /** The public sentence on the mission card. */
  sentence: string;
  /** Rounds to hold, walk, escort or escape in, where the mission type needs it. Counted in stage rounds. */
  roundsTarget: number | null;
  enemies: { kind: string; count: number }[];
  /** Strength of the brace post on a defend floor, or of the surveyor on an escort floor. */
  wardHp?: number;
  /** Past this many rounds of this stage the party has to fall back. */
  maxRounds: number;
}

/** A floor. Its own mission fields are the first stage. */
export interface FloorDef extends StageDef {
  number: number;
  name: string;
  chapter: number;
  beat: Beat;
  /** The second stage of a boss floor. Floors 10, 15 and 20 only. */
  second?: StageDef;
  rule?: FloorRule;
  /** A hero at or under this level still learns from a second clear. */
  levelLine: number;
  /** Keystones paid once, on a clear where nobody in the party died. Floors 7 and up. */
  cleanPay?: number;
  /** A landing shows the first stage of this later floor to whoever comes home from a clear. */
  shows?: number;
  rewards: { grit: number; keystones: number; xp: number };
  /** Stones of each kind paid on a first clear. Missing means none. */
  stones?: number;
  hidden: {
    flag: string;
    condition: HiddenCondition;
    /** The plain words for the condition. Never printed on the card. */
    test: string;
    /** The line the log shows when it is met. */
    seen: string;
  };
}

/** The chapters of the Prop, by their names in the chapter outline of the story bible. */
export const CHAPTERS: { number: number; name: string; first: number; last: number }[] = [
  { number: 1, name: 'The Call', first: 1, last: 3 },
  { number: 2, name: 'Weight', first: 4, last: 6 },
  { number: 3, name: 'The First Ten', first: 7, last: 10 },
  { number: 4, name: 'Trainee Row', first: 11, last: 15 },
  { number: 5, name: 'Equipment', first: 16, last: 20 },
];

/**
 * What the climbers say of a floor's condition. The log prints first, or firstWithScout when a scout stands in
 * the party, in the first round of every visit. The answer is what those who came home tell the others.
 */
export const RULE_LINES: Record<FloorRule, { first: string; firstWithScout?: string; answer: string }> = {
  dark: {
    first: 'It is dark. The shapes move first.',
    firstWithScout: 'It is dark. The scout sees them coming.',
    answer: 'In the dark only a scout sees them coming. Without one, they hit before you move.',
  },
  steep: {
    first: 'The way up is steep. Everyone arrives short of breath.',
    answer: 'The climb up takes it out of you. Bring someone who can mend.',
  },
  flooded: {
    first: 'The floor is flooded. Wounds do not close well in this water.',
    answer: 'In the water mending barely takes. Hit hard and finish fast.',
  },
  narrow: {
    first: 'The way is narrow. Only one can stand in front.',
    answer: 'Only one fits in front. Put your sturdiest there and let the back row work.',
  },
};

export const FLOORS: FloorDef[] = [
  {
    number: 1, name: 'The Footing Course', mission: 'subjugate',
    chapter: 1, beat: 'opening', levelLine: 3,
    sentence: 'Clear the leaks from the first course.',
    roundsTarget: null,
    enemies: [{ kind: 'drips', count: 6 }, { kind: 'sounders', count: 1 }],
    rewards: { grit: 400, keystones: 10, xp: 80 },
    hidden: {
      flag: 'floor1.hidden.quarryMark', condition: 'noneDowned',
      test: 'Clear the floor with nobody downed.',
      seen: 'There is time to look at the wall. One block carries a Dripstone quarry mark.',
    },
    maxRounds: 10,
  },
  {
    number: 2, name: 'The Old Stair', mission: 'explore',
    chapter: 1, beat: 'plain', levelLine: 3,
    sentence: 'Walk the stair and mark three weak points.',
    roundsTarget: 9,
    enemies: [{ kind: 'drips', count: 6 }, { kind: 'slackwater', count: 1 }],
    rewards: { grit: 600, keystones: 10, xp: 120 },
    hidden: {
      flag: 'floor2.hidden.surveyStake', condition: 'twoStanding',
      test: 'Reach all three points with at least two heroes standing.',
      seen: 'At the third point stands a survey stake. The guild seal on it is dated before the Lowering.',
    },
    maxRounds: 30,
  },
  {
    number: 3, name: 'The Cistern', mission: 'defend',
    chapter: 1, beat: 'gate', levelLine: 4,
    sentence: 'Keep the brace post standing.',
    roundsTarget: 8,
    enemies: [{ kind: 'drips', count: 8 }, { kind: 'sounders', count: 3 }],
    rewards: { grit: 800, keystones: 15, xp: 170 },
    hidden: {
      flag: 'floor3.hidden.carvedNames', condition: 'postAboveHalf',
      test: 'End with the brace post above half strength.',
      seen: 'The brace post is carved with names. They are not on the Plumb Wall.',
    },
    wardHp: 420,
    maxRounds: 30,
  },
  {
    number: 4, name: 'The Lamp Gallery', mission: 'escort',
    chapter: 2, beat: 'opening', levelLine: 4,
    sentence: 'See the guild surveyor safely across.',
    roundsTarget: 6,
    enemies: [{ kind: 'drips', count: 6 }, { kind: 'keelCrabs', count: 1 }],
    rewards: { grit: 1000, keystones: 15, xp: 230 },
    hidden: {
      flag: 'floor4.hidden.surveySlate', condition: 'escortUnhurt',
      test: 'The surveyor arrives unhurt.',
      seen: 'The surveyor drops his slate. His figures put the sea lower than the guild admits.',
    },
    wardHp: 180,
    maxRounds: 30,
  },
  {
    number: 5, name: 'The Weir', mission: 'survive',
    chapter: 2, beat: 'plain', levelLine: 5,
    sentence: 'Hold for eight rounds.',
    roundsTarget: 8,
    enemies: [{ kind: 'undertow', count: 1 }, { kind: 'weighmen', count: 2 }],
    rewards: { grit: 1400, keystones: 20, xp: 300 },
    hidden: {
      flag: 'floor5.hidden.heardItSettle', condition: 'noneDowned',
      test: 'Last all eight rounds with nobody downed.',
      seen: 'Standing close, someone hears the Prop settle. It does not sound the way it should.',
    },
    maxRounds: 30,
  },
  {
    number: 6, name: 'The Quarry Face', mission: 'seize',
    chapter: 2, beat: 'gate', levelLine: 6,
    sentence: 'Take the landing and hold it for five rounds.',
    roundsTarget: 5,
    enemies: [{ kind: 'keelCrabs', count: 2 }, { kind: 'sounders', count: 2 }, { kind: 'weighmen', count: 1 }, { kind: 'tolling', count: 1 }],
    rewards: { grit: 1800, keystones: 25, xp: 380 },
    stones: 1,
    hidden: {
      flag: 'floor6.hidden.quarryTally', condition: 'coverUsed',
      test: 'Hold the landing with the Cover order used at least once.',
      seen: 'The inner wall is raw quarry face. A tally is cut into it: blocks for Ashlar.',
    },
    maxRounds: 10,
  },

  // Chapter 3, The First Ten.
  {
    number: 7, name: 'The Blind Arch', chapter: 3, beat: 'opening', rule: 'dark',
    mission: 'subjugate',
    sentence: 'Clear the threats from under the blind arch.',
    roundsTarget: null,
    enemies: [{ kind: 'drips', count: 4 }, { kind: 'seepers', count: 1 }, { kind: 'whistlers', count: 2 }],
    maxRounds: 30,
    levelLine: 6,
    cleanPay: 15,
    rewards: { grit: 2100, keystones: 25, xp: 470 },
    hidden: {
      flag: 'floor7.hidden.cutNotch', condition: 'noneDowned',
      test: 'Clear the floor with nobody downed.',
      seen: 'A hand on the wall finds a notch cut at shoulder height. It is a guild survey mark.',
    },
  },
  {
    number: 8, name: 'The Buttress', chapter: 3, beat: 'plain',
    mission: 'defend',
    sentence: 'Keep the brace post standing for eight rounds.',
    roundsTarget: 8,
    enemies: [{ kind: 'seepers', count: 4 }, { kind: 'dropweights', count: 2 }, { kind: 'whistlers', count: 2 }],
    wardHp: 420,
    maxRounds: 30,
    levelLine: 7,
    cleanPay: 15,
    rewards: { grit: 2400, keystones: 30, xp: 570 },
    hidden: {
      flag: 'floor8.hidden.postMark', condition: 'postAboveHalf',
      test: 'End with the brace post above half strength.',
      seen: 'The brace post carries a guild survey mark. A height is cut beside it.',
    },
  },
  {
    number: 9, name: 'The Spillway', chapter: 3, beat: 'landing',
    mission: 'escort',
    sentence: 'See the guild surveyor safely across the spillway.',
    roundsTarget: 6,
    enemies: [{ kind: 'drips', count: 4 }, { kind: 'seepers', count: 2 }, { kind: 'whistlers', count: 1 }],
    wardHp: 180,
    maxRounds: 30,
    levelLine: 8,
    cleanPay: 15,
    shows: 10,
    rewards: { grit: 2600, keystones: 30, xp: 640 },
    hidden: {
      flag: 'floor9.hidden.surveyRod', condition: 'escortUnhurt',
      test: 'The surveyor arrives unhurt.',
      seen: 'The surveyor sets a rod to the wall and cuts a fresh mark beside an old one.',
    },
  },
  {
    number: 10, name: 'The Loose Course', chapter: 3, beat: 'gate',
    mission: 'seize',
    sentence: 'Take the landing under the loose course and hold it for five rounds.',
    roundsTarget: 5,
    enemies: [{ kind: 'seepers', count: 3 }, { kind: 'dropweights', count: 2 }, { kind: 'whistlers', count: 2 }],
    maxRounds: 30,
    second: {
      mission: 'subjugate',
      sentence: 'Bring down the great stone that blocks the way on.',
      roundsTarget: null,
      enemies: [{ kind: 'capstone', count: 1 }, { kind: 'whistlers', count: 3 }],
      maxRounds: 19,
    },
    levelLine: 8,
    cleanPay: 15,
    rewards: { grit: 3400, keystones: 40, xp: 900 },
    hidden: {
      flag: 'floor10.hidden.benchMark', condition: 'twoStanding',
      test: 'Clear both tasks with at least two heroes standing.',
      seen: 'On the far wall is a guild bench mark. A number is cut beside it.',
    },
  },

  // Chapter 4, Trainee Row.
  {
    number: 11, name: 'The Aqueduct', chapter: 4, beat: 'opening', rule: 'flooded',
    mission: 'explore',
    sentence: 'Walk the aqueduct and mark three weak points.',
    roundsTarget: 9,
    enemies: [{ kind: 'seepers', count: 2 }, { kind: 'spouts', count: 2 }, { kind: 'slabs', count: 1 }],
    maxRounds: 30,
    levelLine: 9,
    cleanPay: 15,
    rewards: { grit: 3600, keystones: 35, xp: 950 },
    hidden: {
      flag: 'floor11.hidden.levelStaff', condition: 'twoStanding',
      test: 'Reach all three points with at least two heroes standing.',
      seen: 'A guild levelling staff is wedged in a crack. Its scale is cut in brass.',
    },
  },
  {
    number: 12, name: 'The Millrace', chapter: 4, beat: 'plain',
    mission: 'survive',
    sentence: 'Hold the millrace for eight rounds.',
    roundsTarget: 8,
    enemies: [{ kind: 'sluice', count: 1 }, { kind: 'spouts', count: 2 }, { kind: 'slabs', count: 1 }],
    maxRounds: 30,
    levelLine: 10,
    cleanPay: 15,
    rewards: { grit: 3900, keystones: 35, xp: 1060 },
    hidden: {
      flag: 'floor12.hidden.chainPins', condition: 'noneDowned',
      test: 'Last all eight rounds with nobody downed.',
      seen: 'Guild chain pins are driven into the floor in a straight line. Each one is numbered.',
    },
  },
  {
    number: 13, name: 'The Chimney', chapter: 4, beat: 'plain', rule: 'steep',
    mission: 'escape',
    sentence: 'Climb out through the chimney before the way out closes.',
    roundsTarget: 6,
    enemies: [{ kind: 'spouts', count: 3 }, { kind: 'sluice', count: 1 }, { kind: 'slabs', count: 1 }, { kind: 'seepers', count: 1 }],
    maxRounds: 30,
    levelLine: 11,
    cleanPay: 15,
    rewards: { grit: 4200, keystones: 40, xp: 1180 },
    hidden: {
      flag: 'floor13.hidden.arrowMark', condition: 'twoStanding',
      test: 'Get out with at least two heroes standing.',
      seen: 'Over the far doorway is a guild arrow, cut deep. Someone has counted the courses beside it.',
    },
  },
  {
    number: 14, name: 'The Cutting Floor', chapter: 4, beat: 'landing',
    mission: 'explore',
    sentence: 'Walk the cutting floor and mark three weak points.',
    roundsTarget: 9,
    enemies: [{ kind: 'seepers', count: 2 }, { kind: 'spouts', count: 2 }, { kind: 'slabs', count: 1 }],
    maxRounds: 30,
    levelLine: 12,
    cleanPay: 15,
    shows: 15,
    rewards: { grit: 4400, keystones: 40, xp: 1250 },
    hidden: {
      flag: 'floor14.hidden.wedgeHoles', condition: 'noneDowned',
      test: 'Reach all three points with nobody downed.',
      seen: 'One wall shows a row of wedge holes. The stone was split here, the way a quarry splits it.',
    },
  },
  {
    number: 15, name: 'The Floodgate', chapter: 4, beat: 'gate', rule: 'flooded',
    mission: 'defend',
    sentence: 'Keep the brace post standing for eight rounds.',
    roundsTarget: 8,
    enemies: [{ kind: 'spouts', count: 2 }, { kind: 'slabs', count: 2 }, { kind: 'sluice', count: 1 }],
    wardHp: 260,
    maxRounds: 30,
    second: {
      mission: 'subjugate',
      sentence: 'Break the wave that waits behind the gate.',
      roundsTarget: null,
      enemies: [{ kind: 'breaker', count: 1 }, { kind: 'spouts', count: 3 }],
      maxRounds: 19,
    },
    levelLine: 13,
    cleanPay: 15,
    rewards: { grit: 5600, keystones: 50, xp: 1700 },
    hidden: {
      flag: 'floor15.hidden.leadStake', condition: 'twoStanding',
      test: 'Clear both tasks with at least two heroes standing.',
      seen: 'A guild survey stake is set in lead in the floor. The seal on it is worn smooth.',
    },
  },

  // Chapter 5, Equipment.
  {
    number: 16, name: 'The Corbels', chapter: 5, beat: 'opening', rule: 'narrow',
    mission: 'seize',
    sentence: 'Take the ledge and hold it for five rounds.',
    roundsTarget: 5,
    enemies: [{ kind: 'scree', count: 2 }, { kind: 'groaners', count: 1 }, { kind: 'spouts', count: 2 }],
    maxRounds: 30,
    levelLine: 14,
    cleanPay: 15,
    rewards: { grit: 5800, keystones: 45, xp: 1700 },
    hidden: {
      flag: 'floor16.hidden.numberedCourse', condition: 'coverUsed',
      test: 'Hold the ledge with the Cover order used at least once.',
      seen: 'A whole course of blocks is marked with guild numbers, in order.',
    },
  },
  {
    number: 17, name: 'The Newel Stair', chapter: 5, beat: 'plain', rule: 'steep',
    mission: 'explore',
    sentence: 'Walk the stair and mark three weak points.',
    roundsTarget: 12,
    enemies: [{ kind: 'scree', count: 4 }, { kind: 'groaners', count: 1 }, { kind: 'sinkers', count: 1 }],
    maxRounds: 30,
    levelLine: 15,
    cleanPay: 15,
    rewards: { grit: 6200, keystones: 45, xp: 1850 },
    hidden: {
      flag: 'floor17.hidden.hangingLine', condition: 'noneDowned',
      test: 'Reach all three points with nobody downed.',
      seen: 'A guild line and bob hang from an iron pin in the ceiling. The bob is still.',
    },
  },
  {
    number: 18, name: 'The Cofferdam', chapter: 5, beat: 'plain', rule: 'dark',
    mission: 'defend',
    sentence: 'Keep the brace post standing for eight rounds.',
    roundsTarget: 8,
    enemies: [{ kind: 'scree', count: 4 }, { kind: 'groaners', count: 2 }, { kind: 'sinkers', count: 1 }],
    wardHp: 580,
    maxRounds: 30,
    levelLine: 15,
    cleanPay: 15,
    rewards: { grit: 6600, keystones: 50, xp: 2000 },
    hidden: {
      flag: 'floor18.hidden.twinMarks', condition: 'postAboveHalf',
      test: 'End with the brace post above half strength.',
      seen: 'Two guild survey marks are cut into the brace post. One is far older than the other.',
    },
  },
  {
    number: 19, name: 'The Sill', chapter: 5, beat: 'landing',
    mission: 'escape',
    sentence: 'Get over the sill before the way out closes.',
    roundsTarget: 9,
    enemies: [{ kind: 'scree', count: 4 }, { kind: 'groaners', count: 2 }],
    maxRounds: 30,
    levelLine: 16,
    cleanPay: 15,
    shows: 20,
    rewards: { grit: 6900, keystones: 50, xp: 2100 },
    hidden: {
      flag: 'floor19.hidden.chalkCross', condition: 'twoStanding',
      test: 'Get out with at least two heroes standing.',
      seen: 'A guild chalk cross marks the stair. A number is written under it.',
    },
  },
  {
    number: 20, name: 'The Barrel Vault', chapter: 5, beat: 'gate',
    mission: 'survive',
    sentence: 'Hold the vault for eight rounds.',
    roundsTarget: 8,
    enemies: [{ kind: 'undertow', count: 1 }, { kind: 'groaners', count: 2 }, { kind: 'sinkers', count: 2 }],
    maxRounds: 30,
    second: {
      mission: 'subjugate',
      sentence: 'Silence the deep note that fills the vault.',
      roundsTarget: null,
      enemies: [{ kind: 'thrum', count: 1 }, { kind: 'scree', count: 3 }],
      maxRounds: 19,
    },
    levelLine: 17,
    cleanPay: 15,
    rewards: { grit: 8500, keystones: 60, xp: 2800 },
    hidden: {
      flag: 'floor20.hidden.brassDisc', condition: 'twoStanding',
      test: 'Clear both tasks with at least two heroes standing.',
      seen: 'A brass survey disc is set flush in the floor. A guild seal and a number are cut in it.',
    },
  },
];

export function floorByNumber(n: number): FloorDef | undefined {
  return FLOORS.find((f) => f.number === n);
}
