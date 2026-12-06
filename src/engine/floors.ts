// The Prop, floors 1 to 6, and what the Press becomes on them. Plain data, taken from the story bible.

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
}

export const ENEMIES: Record<string, EnemyDef> = {
  drips: {
    kind: 'drips', singular: 'Drip', plural: 'Drips', vague: 'a shape',
    hp: 22, attack: 20, power: 1, defence: 2, agility: 9, reach: 'front', killable: true, everyRounds: 1, holds: false,
    verb: 'leaps at',
  },
  sounders: {
    kind: 'sounders', singular: 'Sounder', plural: 'Sounders', vague: 'something tall',
    hp: 46, attack: 24, power: 1, defence: 4, agility: 5, reach: 'back', killable: true, everyRounds: 1, holds: false,
    verb: 'tolls at',
  },
  slackwater: {
    kind: 'slackwater', singular: 'Slackwater', plural: 'Slackwater', vague: 'the water',
    hp: 999, attack: 22, power: 1, defence: 99, agility: 4, reach: 'back', killable: false, everyRounds: 2, holds: true,
    verb: 'drags down',
  },
  keelCrabs: {
    kind: 'keelCrabs', singular: 'Keel crab', plural: 'Keel crabs', vague: 'a low shape',
    hp: 44, attack: 17, power: 1, defence: 9, agility: 6, reach: 'front', killable: true, everyRounds: 1, holds: false,
    verb: 'pinches',
  },
  undertow: {
    kind: 'undertow', singular: 'undertow', plural: 'undertow', vague: 'the water',
    hp: 999, attack: 26, power: 1, defence: 99, agility: 1, reach: 'all', killable: false, everyRounds: 2, holds: false,
    verb: 'floods over',
  },
  weighmen: {
    kind: 'weighmen', singular: 'Weighman', plural: 'Weighmen', vague: 'a figure',
    hp: 80, attack: 34, power: 1, defence: 8, agility: 8, reach: 'front', killable: true, everyRounds: 1, holds: false,
    verb: 'presses on',
  },
  tolling: {
    kind: 'tolling', singular: 'Tolling', plural: 'Tolling', vague: 'something vast',
    hp: 220, attack: 34, power: 1, defence: 10, agility: 3, reach: 'back', killable: true, everyRounds: 1, holds: false,
    verb: 'rings against',
  },
};

/** A test the resolver can run on a clear. */
export type HiddenCondition = 'noneDowned' | 'twoStanding' | 'postAboveHalf' | 'escortUnhurt' | 'coverUsed';

export interface FloorDef {
  number: number;
  name: string;
  mission: MissionType;
  /** The public sentence on the mission card. */
  sentence: string;
  /** Rounds to hold, walk or escort, where the mission type needs it. */
  roundsTarget: number | null;
  enemies: { kind: string; count: number }[];
  rewards: { grit: number; keystones: number; xp: number };
  hidden: {
    flag: string;
    condition: HiddenCondition;
    /** The plain words for the condition. Never printed on the card. */
    test: string;
    /** The line the log shows when it is met. */
    seen: string;
  };
  /** Strength of the brace post on a defend floor, or of the surveyor on an escort floor. */
  wardHp?: number;
  /** Past this many rounds the party has to fall back. */
  maxRounds: number;
}

export const FLOORS: FloorDef[] = [
  {
    number: 1, name: 'The Footing Course', mission: 'subjugate',
    sentence: 'Clear the leaks from the first course.',
    roundsTarget: null,
    enemies: [{ kind: 'drips', count: 6 }, { kind: 'sounders', count: 1 }],
    rewards: { grit: 400, keystones: 10, xp: 80 },
    hidden: {
      flag: 'floor1.hidden.quarryMark', condition: 'noneDowned',
      test: 'Clear the floor with nobody downed.',
      seen: 'There is time to look at the wall. One block carries a Dripstone quarry mark.',
    },
    maxRounds: 30,
  },
  {
    number: 2, name: 'The Old Stair', mission: 'explore',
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
    sentence: 'Keep the brace post standing.',
    roundsTarget: 8,
    enemies: [{ kind: 'drips', count: 6 }, { kind: 'sounders', count: 2 }],
    rewards: { grit: 800, keystones: 15, xp: 170 },
    hidden: {
      flag: 'floor3.hidden.carvedNames', condition: 'postAboveHalf',
      test: 'End with the brace post above half strength.',
      seen: 'The brace post is carved with names. They are not on the Plumb Wall.',
    },
    wardHp: 160,
    maxRounds: 30,
  },
  {
    number: 4, name: 'The Lamp Gallery', mission: 'escort',
    sentence: 'See the guild surveyor safely across.',
    roundsTarget: 6,
    enemies: [{ kind: 'drips', count: 6 }, { kind: 'keelCrabs', count: 2 }],
    rewards: { grit: 1000, keystones: 15, xp: 230 },
    hidden: {
      flag: 'floor4.hidden.surveySlate', condition: 'escortUnhurt',
      test: 'The surveyor arrives unhurt.',
      seen: 'The surveyor drops his slate. His figures put the sea lower than the guild admits.',
    },
    wardHp: 100,
    maxRounds: 30,
  },
  {
    number: 5, name: 'The Weir', mission: 'survive',
    sentence: 'Hold for eight rounds.',
    roundsTarget: 8,
    enemies: [{ kind: 'undertow', count: 1 }, { kind: 'weighmen', count: 3 }],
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
    sentence: 'Take the landing and hold it for five rounds.',
    roundsTarget: 5,
    enemies: [{ kind: 'keelCrabs', count: 2 }, { kind: 'sounders', count: 2 }, { kind: 'weighmen', count: 2 }, { kind: 'tolling', count: 1 }],
    rewards: { grit: 1800, keystones: 25, xp: 380 },
    hidden: {
      flag: 'floor6.hidden.quarryTally', condition: 'coverUsed',
      test: 'Hold the landing with the Cover order used at least once.',
      seen: 'The inner wall is raw quarry face. A tally is cut into it: blocks for Ashlar.',
    },
    maxRounds: 30,
  },
];

export function floorByNumber(n: number): FloorDef | undefined {
  return FLOORS.find((f) => f.number === n);
}
