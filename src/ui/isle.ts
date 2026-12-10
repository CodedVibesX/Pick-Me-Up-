// The island as a set of platforms. Each is the top of an old pillar, drawn as one picture of its own. The first
// stands from day one. The others come as floors are cleared and as the Master builds. Nothing here is stored:
// the map is read from the game as it stands, so an old save shows its whole island at once.

import { hasRing } from '../engine/buildings';
import { DINING_FLOOR, TRACK_FLOOR } from '../engine/game';
import { OPENS } from '../engine/opens';
import { trainingLevel } from '../engine/progress';
import type { GameState, HeroState } from '../engine/types';
import { PLACES, type Place } from './content';

/** The side of the square that one platform is measured in, in map units. Every place and every road end on a platform is a point in this square. */
export const PLATE = 1024;
/** The picture of a platform is this much larger than its square on every side: the shore, with shallow water and foam. */
export const SKIRT = 80;
/** From one platform to the next across, and down, in map units. */
export const STEP = { x: 1056, y: 940 };
/** On every platform picture the upright road runs at this x and the level road at this y. */
export const ROAD = { x: 505, y: 367 };
/** The floor whose first clear brings craft row. */
export const CRAFT_FLOOR = 6;
/** What the Master builds to bring the last platforms: two dormitory levels and one training ground level. */
export const GROWS_AT = { wing: 5, far: 10, drill: 4 } as const;
/** Sea kept around the outermost platforms, in map units. It is wider than the shore of a picture, so no shore is ever cut at the edge of the map. */
export const MARGIN = 96;

export type Side = 'n' | 's' | 'e' | 'w';

/**
 * The four kinds of ground a platform is drawn on, so that the island is not one floor copied ten times. For each:
 * how far along its road the rim lies. n and s are y on the upright road, w and e are x on the level road.
 */
export const GROUNDS = {
  /** Worn paving with eight roads. */
  a: { n: 100, s: 940, w: 40, e: 985 },
  /** Grass between the roads, an old broken rim. */
  b: { n: 105, s: 850, w: 80, e: 950 },
  /** A clean court on a fluted column. */
  c: { n: 100, s: 780, w: 55, e: 980 },
  /** Cracked paving, with a bite out of the lower left edge. */
  d: { n: 100, s: 928, w: 50, e: 982 },
} as const;

export interface Plate {
  id: string;
  /** Its place in the grid of platforms. Home is 0, 0. A larger row is nearer the viewer. */
  col: number;
  row: number;
  /** The picture under art/isle. */
  art: (game: GameState) => string;
  /** The ground it is drawn on. */
  ground: keyof typeof GROUNDS;
  /** True once the game has earned it. It is drawn only when it also touches a platform that stands. */
  earned: (game: GameState) => boolean;
  /** For a platform that a floor of the tower brings: that floor. */
  afterFloor?: number;
  /** Sides where a building stands on the road, so that no bridge can land there. */
  shut?: Side[];
  /** The picture is mirrored left to right. */
  mirrored?: boolean;
  /** What a screen reader hears for the picture. */
  alt: string;
}

/** Every platform the island can have. The order is the order they are drawn in a list, home first. */
export const PLATES: Plate[] = [
  { id: 'home', col: 0, row: 0, ground: 'a', art: () => 'home', earned: () => true, shut: ['n'], alt: 'The Plinth, seen from above' },
  { id: 'yard', col: 1, row: 0, ground: 'b', art: () => 'yard', earned: (g) => g.highestFloor >= TRACK_FLOOR, afterFloor: TRACK_FLOOR, alt: 'The training yard' },
  { id: 'kitchen', col: 0, row: 1, ground: 'b', art: () => 'kitchen', earned: (g) => g.highestFloor >= DINING_FLOOR, afterFloor: DINING_FLOOR, alt: 'The kitchen court' },
  { id: 'measurers', col: 1, row: -1, ground: 'c', art: () => 'measurers', earned: (g) => g.highestFloor >= OPENS.press, afterFloor: OPENS.press, shut: ['n'], alt: 'The measurers and the Tempering House' },
  { id: 'craft', col: -1, row: 0, ground: 'd', art: () => 'craft', earned: (g) => g.highestFloor >= CRAFT_FLOOR, afterFloor: CRAFT_FLOOR, alt: 'Craft row' },
  { id: 'recovery', col: -1, row: -1, ground: 'b', art: () => 'recovery', earned: (g) => g.highestFloor >= OPENS.recovery, afterFloor: OPENS.recovery, alt: 'The recovery house' },
  { id: 'ring', col: -1, row: 1, ground: 'c', art: (g) => (hasRing(g) ? 'ring' : 'scaffold'), earned: (g) => g.highestFloor >= OPENS.ring, afterFloor: OPENS.ring, alt: 'The second ring' },
  { id: 'wing', col: 1, row: 1, ground: 'a', art: () => 'wing', earned: (g) => g.dormLevel >= GROWS_AT.wing, mirrored: true, alt: 'A dormitory wing' },
  { id: 'far', col: 0, row: 2, ground: 'd', art: () => 'wing-2', earned: (g) => g.dormLevel >= GROWS_AT.far, alt: 'The far dormitory' },
  { id: 'drill', col: 2, row: 0, ground: 'd', art: () => 'drill', earned: (g) => trainingLevel(g) >= GROWS_AT.drill, mirrored: true, alt: 'The drill field' },
];

export const plateById = (id: string): Plate | undefined => PLATES.find((p) => p.id === id);

/**
 * The top left corner of a platform's picture on the map, in map units. Home stands at 0, 0. A mirrored picture
 * is set a little to the left, so that the upright road of every platform in one column runs at the same x.
 */
export function plateAt(p: Plate): { x: number; y: number } {
  return { x: p.col * STEP.x - (p.mirrored ? PLATE - 2 * ROAD.x : 0), y: p.row * STEP.y };
}

/** Where one of a platform's four straight roads meets its rim, in map units. A bridge lands there. */
export function landing(p: Plate, side: Side): { x: number; y: number } {
  const at = plateAt(p);
  const g = GROUNDS[p.ground];
  if (side === 'n') return { x: p.col * STEP.x + ROAD.x, y: at.y + g.n };
  if (side === 's') return { x: p.col * STEP.x + ROAD.x, y: at.y + g.s };
  // On a mirrored picture the west rim is the picture's own east rim, seen in a glass.
  const x = side === 'w' ? (p.mirrored ? PLATE - g.e : g.w) : p.mirrored ? PLATE - g.w : g.e;
  return { x: at.x + x, y: at.y + ROAD.y };
}

/** The sides on which two platforms face each other, or null when they are not next to each other. */
function facing(a: Plate, b: Plate): [Side, Side] | null {
  if (a.row === b.row && b.col === a.col + 1) return ['e', 'w'];
  if (a.row === b.row && b.col === a.col - 1) return ['w', 'e'];
  if (a.col === b.col && b.row === a.row + 1) return ['s', 'n'];
  if (a.col === b.col && b.row === a.row - 1) return ['n', 's'];
  return null;
}

/** True when a bridge can run between two platforms: they are neighbours and both roads are clear. */
export function joined(a: Plate, b: Plate): boolean {
  const sides = facing(a, b);
  return sides !== null && !(a.shut ?? []).includes(sides[0]) && !(b.shut ?? []).includes(sides[1]);
}

/** The platforms that stand: every earned one that a chain of bridges ties to home, so the island is one piece. */
export function standing(game: GameState): Plate[] {
  const earned = PLATES.filter((p) => p.earned(game));
  const reached = new Set<string>(['home']);
  let grew = true;
  while (grew) {
    grew = false;
    for (const p of earned) {
      if (reached.has(p.id)) continue;
      if (earned.some((q) => reached.has(q.id) && joined(p, q))) {
        reached.add(p.id);
        grew = true;
      }
    }
  }
  return PLATES.filter((p) => reached.has(p.id));
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The part of the sea that holds these platforms, with a margin of water around them. */
export function bounds(plates: Plate[], margin: number = MARGIN): Box {
  const xs = plates.map((p) => plateAt(p).x);
  const ys = plates.map((p) => plateAt(p).y);
  const x = Math.min(...xs) - margin;
  const y = Math.min(...ys) - margin;
  return { x, y, w: Math.max(...xs) + PLATE + margin - x, h: Math.max(...ys) + PLATE + margin - y };
}

export interface Bridge extends Box {
  id: string;
  /** 'h' runs across, 'v' runs up and down the map. */
  kind: 'h' | 'v';
  /** The share of the bridge's length, at each end, over which it fades into the rim it meets. */
  fade: number;
}

/** How far a bridge reaches onto the road at each end, and the size of its picture across its length, in map units. */
export const SPAN = { over: 30, hBand: 180, hDeck: 55, vBand: 128 } as const;

/** One bridge for every two standing platforms that are joined. It runs from one road end to the other. */
export function bridges(plates: Plate[]): Bridge[] {
  const out: Bridge[] = [];
  for (const a of plates) {
    for (const b of plates) {
      if (!joined(a, b)) continue;
      if (b.row === a.row && b.col === a.col + 1) {
        const from = landing(a, 'e');
        const to = landing(b, 'w');
        const w = to.x - from.x + 2 * SPAN.over;
        out.push({ id: `${a.id}-${b.id}`, kind: 'h', x: from.x - SPAN.over, y: from.y - SPAN.hDeck, w, h: SPAN.hBand, fade: SPAN.over / w });
      } else if (b.col === a.col && b.row === a.row + 1) {
        const from = landing(a, 's');
        const to = landing(b, 'n');
        const h = to.y - from.y + 2 * SPAN.over;
        out.push({ id: `${a.id}-${b.id}`, kind: 'v', x: from.x - SPAN.vBand / 2, y: from.y - SPAN.over, w: SPAN.vBand, h, fade: SPAN.over / h });
      }
    }
  }
  return out;
}

/** The size of a gate post on the map, and how far from the middle of the road each of the two stands. */
export const POST = { w: 46, h: 82, aside: { h: 30, v: 38 } } as const;

/**
 * Two gate posts at each end of every bridge, one on either side of the road, so that a bridge has a landing.
 * Each box is the picture of one post, standing on its foot.
 */
export function gateposts(plates: Plate[]): (Box & { id: string })[] {
  const out: (Box & { id: string })[] = [];
  const stand = (id: string, x: number, y: number) => out.push({ id, x: x - POST.w / 2, y: y - POST.h, w: POST.w, h: POST.h });
  for (const a of plates) {
    for (const b of plates) {
      if (!joined(a, b)) continue;
      if (b.row === a.row && b.col === a.col + 1) {
        // A level bridge: at each end one post beyond the road and one before it.
        for (const [end, at] of [['a', landing(a, 'e')], ['b', landing(b, 'w')]] as const) {
          stand(`${a.id}-${b.id}-${end}-far`, at.x, at.y - POST.aside.h + 12);
          stand(`${a.id}-${b.id}-${end}-near`, at.x, at.y + POST.aside.h + 12);
        }
      } else if (b.col === a.col && b.row === a.row + 1) {
        // An upright bridge: at each end one post left of the road and one right of it.
        for (const [end, at] of [['a', landing(a, 's')], ['b', landing(b, 'n')]] as const) {
          stand(`${a.id}-${b.id}-${end}-left`, at.x - POST.aside.v, at.y + 10);
          stand(`${a.id}-${b.id}-${end}-right`, at.x + POST.aside.v, at.y + 10);
        }
      }
    }
  }
  return out;
}

/** A place's box on the map, in map units. */
export function placeBox(place: Place): Box {
  const plate = plateById(place.plate);
  const at = plate ? plateAt(plate) : { x: 0, y: 0 };
  return { x: at.x + place.x, y: at.y + place.y, w: place.w, h: place.h };
}

/** The places whose platform stands, and the places still to come. Every place is in exactly one of the two. */
export function placesOf(plates: Plate[]): { here: Place[]; later: Place[] } {
  const ids = new Set(plates.map((p) => p.id));
  return { here: PLACES.filter((p) => ids.has(p.plate)), later: PLACES.filter((p) => !ids.has(p.plate)) };
}

/** A list of spots on one platform, in that platform picture's own units. A figure's feet stand on the spot. */
export interface Post {
  plate: string;
  spots: [number, number][];
}

/**
 * Where the little figures stand, by what each one is doing today. Each kind lists its posts in order of
 * preference: the first one whose platform stands is used, and the last one is always on the home platform.
 */
export const POSTS: Record<string, Post[]> = {
  // At the track.
  training: [
    { plate: 'yard', spots: [[360, 640], [520, 662], [680, 640], [440, 598], [600, 598]] },
    { plate: 'home', spots: [[300, 600], [220, 545], [360, 525]] },
  ],
  // The cook, at the door of the dining hall.
  cook: [
    { plate: 'kitchen', spots: [[350, 348], [420, 330]] },
    { plate: 'home', spots: [[905, 470], [840, 452]] },
  ],
  // Hurt: at the recovery house, or outside the dormitory until there is one.
  hurt: [
    { plate: 'recovery', spots: [[300, 348], [215, 372], [330, 404], [150, 432]] },
    { plate: 'home', spots: [[720, 432], [800, 440], [880, 432]] },
  ],
  // Resting, outside the dormitory.
  rest: [{ plate: 'home', spots: [[720, 432], [800, 440], [880, 432], [760, 480]] }],
  // Measurers stand at their hall once it is there.
  caster: [
    { plate: 'measurers', spots: [[505, 560], [410, 700], [505, 712]] },
    { plate: 'home', spots: [[250, 470], [320, 520], [190, 540]] },
  ],
  // Scouts keep near the gate.
  scout: [{ plate: 'home', spots: [[398, 262], [612, 262], [505, 240]] }],
  // The front and the back stand on the plaza, below the fountain.
  front: [{ plate: 'home', spots: [[440, 668], [572, 668], [505, 712]] }],
  back: [{ plate: 'home', spots: [[400, 590], [585, 548], [505, 630]] }],
  // Medics, on the east side.
  medic: [{ plate: 'home', spots: [[680, 522], [760, 548], [850, 526]] }],
  // Trainees wait where there is room.
  trainee: [{ plate: 'home', spots: [[130, 445], [95, 520], [340, 420], [400, 470], [622, 252], [658, 302], [618, 348], [915, 585], [160, 590], [250, 395]] }],
  // Spare hands gather at craft row, or by the hoist ring until it is there.
  spare: [
    { plate: 'craft', spots: [[430, 430], [585, 430], [505, 480], [505, 570], [470, 822], [560, 850]] },
    { plate: 'home', spots: [[300, 842], [385, 878], [640, 862], [720, 880], [800, 846], [470, 892]] },
  ],
};

/** What a hero is doing today, as a key of POSTS. What they do comes before what they are. */
export function postOf(hero: HeroState): string {
  if (!hero.named) return 'spare';
  if (hero.hurt) return 'hurt';
  if (hero.job === 'training') return 'training';
  if (hero.job === 'cook') return 'cook';
  if (hero.job === 'rest') return 'rest';
  if (!hero.climber) return 'trainee';
  return Object.prototype.hasOwnProperty.call(POSTS, hero.role) ? hero.role : 'back';
}

export interface Figure {
  hero: HeroState;
  /** The platform the figure stands on. */
  plate: string;
  /** Where the figure's feet are, in map units. */
  x: number;
  y: number;
}

/** The part of a platform's square where a figure may stand, in the square's own units. Outside it lie the rim and the water. */
export const STAND = { x0: 60, x1: 964, y0: 150, y1: 944 } as const;
/** While a seat is free, no two figures on one platform stand nearer to each other than this. */
export const ELBOW = 26;
/** How many times the spots of a post are used again, each time a step aside, before a crowd doubles up. */
const LAPS = 3;

interface Seat {
  plate: string;
  x: number;
  y: number;
}

/**
 * Every seat one kind may take on the platforms that stand, best first. A post gives its spots, then the same
 * spots a step aside, and again, for a crowd. A seat that would leave the standing part of the platform is left out.
 */
function seatsOf(kind: string, up: Set<string>): Seat[] {
  const posts = (Object.prototype.hasOwnProperty.call(POSTS, kind) ? POSTS[kind] : POSTS.back).filter((p) => up.has(p.plate));
  const out: Seat[] = [];
  for (const post of posts) {
    for (let lap = 0; lap <= LAPS; lap++) {
      for (const [x, y] of post.spots) {
        const seat = { plate: post.plate, x: x + lap * 34, y: y + lap * 22 };
        if (seat.x >= STAND.x0 && seat.x <= STAND.x1 && seat.y >= STAND.y0 && seat.y <= STAND.y1) out.push(seat);
      }
    }
  }
  return out;
}

/**
 * Everyone on the roster, each at a seat on a platform that stands. Two kinds can share a platform, so a seat
 * is free only when nobody of any kind stands within an elbow of it. In a crowd too large for its seats people
 * double up, spread evenly over the seats, but nobody leaves the platform. Those further down the map come later,
 * so they are drawn in front.
 */
export function figuresOf(game: GameState, plates: Plate[]): Figure[] {
  const up = new Set(plates.map((p) => p.id));
  const taken: Record<string, Seat[]> = {};
  const near = (s: Seat) => (taken[s.plate] ?? []).filter((t) => Math.hypot(t.x - s.x, t.y - s.y) < ELBOW).length;
  return game.roster
    .map((hero) => {
      const kind = postOf(hero);
      const seats = seatsOf(kind, up);
      // The first seat with nobody near. When there is none, the seat with the fewest people near it.
      const seat = seats.find((s) => near(s) === 0) ?? seats.reduce((best, s) => (near(s) < near(best) ? s : best));
      (taken[seat.plate] ??= []).push(seat);
      const at = plateAt(plateById(seat.plate) as Plate);
      return { hero, plate: seat.plate, x: at.x + seat.x, y: at.y + seat.y };
    })
    .sort((a, b) => a.y - b.y);
}

/** The app's words on the map. */
export const ISLE_WORDS = {
  /** What a screen reader hears for the map. */
  view: 'The island. Drag it to look around.',
  centre: 'Centre',
  all: 'All of it',
  closer: 'Closer',
  grown: 'The Plinth has grown, Master!',
  /** What a screen reader hears for the button that closes that line. */
  shut: 'Close',
  /** The heading of the list of places that are not on the map yet. */
  later: (n: number) => (n === 1 ? 'Not on the map yet: 1 place' : `Not on the map yet: ${n} places`),
  afterFloor: (n: number) => `after floor ${n}`,
  atDorm: (n: number) => `at Dormitory level ${n}`,
  atTraining: (n: number) => `at Training Ground level ${n}`,
};

/**
 * When a place that is not on the map yet will come, in a few words. A platform that the Master has already
 * built for, but that no bridge can reach yet, names the floor that brings the first neighbour it can be bridged to.
 */
export function comesWhen(place: Place, game?: GameState): string {
  const plate = plateById(place.plate);
  if (!plate) return '';
  if (plate.afterFloor !== undefined) return ISLE_WORDS.afterFloor(plate.afterFloor);
  if (game && plate.earned(game)) {
    const floors = PLATES.filter((q) => q.afterFloor !== undefined && joined(plate, q)).map((q) => q.afterFloor as number);
    if (floors.length > 0) return ISLE_WORDS.afterFloor(Math.min(...floors));
  }
  if (plate.id === 'wing') return ISLE_WORDS.atDorm(GROWS_AT.wing);
  if (plate.id === 'far') return ISLE_WORDS.atDorm(GROWS_AT.far);
  if (plate.id === 'drill') return ISLE_WORDS.atTraining(GROWS_AT.drill);
  return '';
}
