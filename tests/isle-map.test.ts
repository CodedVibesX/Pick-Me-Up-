// The island map as data: which platforms stand, how they are joined, and where everything on them is.
// Nothing here draws. The screen that draws it is tested in isle-screens.test.tsx.

import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DINING_FLOOR, TRACK_FLOOR, newGame } from '../src/engine/game';
import { OPENS } from '../src/engine/opens';
import type { GameState, HeroState } from '../src/engine/types';
import { PLACES } from '../src/ui/content';
import {
  CRAFT_FLOOR, GROUNDS, GROWS_AT, ISLE_WORDS, MARGIN, PLATE, PLATES, POSTS, ROAD, SKIRT, SPAN, STEP,
  ELBOW, POST, STAND, bounds, bridges, comesWhen, figuresOf, gateposts, joined, landing, placeBox, placesOf, plateAt, plateById, postOf, standing,
} from '../src/ui/isle';
import { hall, makeHero } from './helpers';

const at = (floor: number, extra: Partial<GameState> = {}): GameState => ({ ...newGame(3), phase: 'hall', highestFloor: floor, ...extra });
const ids = (game: GameState) => standing(game).map((p) => p.id);
/** A game with everything the island can have. */
const whole = () => at(20, { tier: 2, dormLevel: 15, buildings: { ...newGame(3).buildings, training: 6 } });

describe('the platforms of the island', () => {
  it('start as the home platform alone', () => {
    expect(ids(newGame(3))).toEqual(['home']);
    expect(ids(at(0))).toEqual(['home']);
  });

  it('come one by one as the floors that open their places are cleared', () => {
    // Kill line: the earned rule of each row of PLATES in src/ui/isle.ts.
    const want: [number, string[]][] = [
      [TRACK_FLOOR - 1, ['home']],
      [TRACK_FLOOR, ['home', 'yard']],
      [DINING_FLOOR - 1, ['home', 'yard']],
      [DINING_FLOOR, ['home', 'yard', 'kitchen']],
      [OPENS.press, ['home', 'yard', 'kitchen', 'measurers']],
      [CRAFT_FLOOR, ['home', 'yard', 'kitchen', 'measurers', 'craft']],
      [OPENS.recovery - 1, ['home', 'yard', 'kitchen', 'measurers', 'craft']],
      [OPENS.recovery, ['home', 'yard', 'kitchen', 'measurers', 'craft', 'recovery']],
      [OPENS.ring, ['home', 'yard', 'kitchen', 'measurers', 'craft', 'recovery', 'ring']],
      [20, ['home', 'yard', 'kitchen', 'measurers', 'craft', 'recovery', 'ring']],
    ];
    for (const [floor, list] of want) expect(ids(at(floor)), `floor ${floor}`).toEqual(list);
  });

  it('come with what the Master builds: two dormitory levels and one training ground level', () => {
    const base = newGame(3).buildings;
    expect(ids(at(4, { dormLevel: GROWS_AT.wing - 1 }))).not.toContain('wing');
    expect(ids(at(4, { dormLevel: GROWS_AT.wing }))).toContain('wing');
    expect(ids(at(4, { dormLevel: GROWS_AT.far - 1 }))).not.toContain('far');
    expect(ids(at(4, { dormLevel: GROWS_AT.far }))).toContain('far');
    expect(ids(at(10, { tier: 2, buildings: { ...base, training: GROWS_AT.drill - 1 } }))).not.toContain('drill');
    expect(ids(at(10, { tier: 2, buildings: { ...base, training: GROWS_AT.drill } }))).toContain('drill');
    expect(ids(whole())).toEqual(PLATES.map((p) => p.id));
  });

  it('never stand alone in the water: a platform waits until one it can be bridged to stands', () => {
    // Kill line: the loop over reached in standing, src/ui/isle.ts.
    // A large dormitory before the kitchen court or the yard exists: nothing to bridge the wings to.
    expect(ids(at(0, { dormLevel: 15 }))).toEqual(['home']);
    // The yard is there from its floor, so the wing can stand. The far dormitory still waits for the kitchen court.
    expect(ids(at(TRACK_FLOOR, { dormLevel: 15 }))).toEqual(['home', 'yard', 'wing']);
    expect(ids(at(DINING_FLOOR, { dormLevel: 15 }))).toEqual(['home', 'yard', 'kitchen', 'wing', 'far']);
    // Whatever the game holds, every platform that stands reaches home over bridges.
    for (let floor = 0; floor <= 12; floor++) {
      for (const dormLevel of [1, 5, 10, 15]) {
        for (const training of [1, 4]) {
          const game = at(floor, { dormLevel, buildings: { ...newGame(3).buildings, training } });
          const up = standing(game);
          const reached = new Set(['home']);
          for (let turn = 0; turn < up.length; turn++) for (const p of up) if (up.some((q) => reached.has(q.id) && joined(p, q))) reached.add(p.id);
          expect([...reached].sort(), `floor ${floor} dorm ${dormLevel} training ${training}`).toEqual(up.map((p) => p.id).sort());
        }
      }
    }
  });

  it('show the second ring as a building site until it is bought', () => {
    const ring = plateById('ring')!;
    expect(ring.art(at(10))).toBe('scaffold');
    expect(ring.art(at(10, { tier: 2 }))).toBe('ring');
  });

  it('each have a picture, and so do the bridges and the water', () => {
    const games = [at(10), whole()];
    for (const p of PLATES) for (const g of games) expect(existsSync(`public/art/isle/${p.art(g)}.webp`), p.id).toBe(true);
    for (const name of ['bridge-h', 'bridge-v', 'sea', 'post']) expect(existsSync(`public/art/isle/${name}.webp`), name).toBe(true);
    // The shore of a picture lies inside the margin of sea around the island, so the edge of the map never cuts it.
    // Kill line: MARGIN in src/ui/isle.ts made smaller than SKIRT.
    expect(MARGIN).toBeGreaterThanOrEqual(SKIRT);
    expect(SKIRT).toBeLessThan(PLATE / 8);
  });

  it('have one place in the grid each, and home in the middle', () => {
    expect(new Set(PLATES.map((p) => p.col + ',' + p.row)).size).toBe(PLATES.length);
    expect(new Set(PLATES.map((p) => p.id)).size).toBe(PLATES.length);
    expect(plateAt(plateById('home')!)).toEqual({ x: 0, y: 0 });
    // Nothing stands north of home: the gate looks out over open water.
    expect(PLATES.some((p) => p.col === 0 && p.row < 0)).toBe(false);
  });
});

describe('the platforms that building brings', () => {
  it('are the wings and the drill field, and every other one comes with a floor', () => {
    expect(PLATES.filter((p) => p.afterFloor === undefined).map((p) => p.id).sort()).toEqual(['drill', 'far', 'home', 'wing']);
  });
});

describe('the bridges', () => {
  it('join every two neighbours that stand, and nothing else', () => {
    // Kill line: joined in src/ui/isle.ts.
    const up = standing(whole());
    const pairs = bridges(up).map((b) => b.id).sort();
    expect(pairs).toEqual(
      ['craft-home', 'home-yard', 'yard-drill', 'ring-kitchen', 'kitchen-wing', 'recovery-craft', 'measurers-yard', 'craft-ring', 'home-kitchen', 'yard-wing', 'kitchen-far'].sort(),
    );
    expect(bridges(standing(at(0)))).toEqual([]);
    expect(bridges(standing(at(TRACK_FLOOR))).map((b) => b.id)).toEqual(['home-yard']);
  });

  it('never land where a building stands on the road', () => {
    // The gate stands on home's north road, the hall on the measurers' north road.
    const home = plateById('home')!;
    const measurers = plateById('measurers')!;
    expect(home.shut).toContain('n');
    expect(measurers.shut).toContain('n');
    const north = { ...home, id: 'north', row: -1, shut: [] };
    expect(joined(home, north)).toBe(false);
    expect(joined(north, home)).toBe(false);
    expect(joined(home, plateById('yard')!)).toBe(true);
    expect(joined(home, plateById('wing')!)).toBe(false);
  });

  it('run from one road end to the other, with water between the two rims', () => {
    // Kill line: the two branches of bridges in src/ui/isle.ts.
    const up = standing(whole());
    for (const b of bridges(up)) {
      const [a, z] = b.id.split('-').map((id) => plateById(id)!);
      if (b.kind === 'h') {
        const from = landing(a, 'e');
        const to = landing(z, 'w');
        expect(to.x - from.x, b.id).toBeGreaterThan(60);
        expect(to.y, b.id).toBe(from.y);
        expect([b.x, b.w, b.y], b.id).toEqual([from.x - SPAN.over, to.x - from.x + 2 * SPAN.over, from.y - SPAN.hDeck]);
      } else {
        const from = landing(a, 's');
        const to = landing(z, 'n');
        expect(to.y - from.y, b.id).toBeGreaterThan(60);
        expect(to.x, b.id).toBe(from.x);
        expect([b.y, b.h, b.x], b.id).toEqual([from.y - SPAN.over, to.y - from.y + 2 * SPAN.over, from.x - SPAN.vBand / 2]);
      }
      expect(b.fade, b.id).toBeGreaterThan(0);
      expect(b.fade, b.id).toBeLessThan(0.5);
    }
  });

  it('have two gate posts at each end, one on either side of the road', () => {
    // Kill line: gateposts in src/ui/isle.ts.
    const up = standing(whole());
    const posts = gateposts(up);
    expect(posts).toHaveLength(bridges(up).length * 4);
    expect(new Set(posts.map((p) => p.id)).size).toBe(posts.length);
    expect(gateposts(standing(at(0)))).toEqual([]);
    const home = plateById('home')!;
    const east = landing(home, 'e');
    const foot = (id: string) => {
      const p = posts.find((q) => q.id === id)!;
      return { x: p.x + POST.w / 2, y: p.y + POST.h };
    };
    // On a level bridge the two posts stand beyond the road and before it, at the road end.
    expect(foot('home-yard-a-far').x).toBe(east.x);
    expect(foot('home-yard-a-far').y).toBeLessThan(east.y);
    expect(foot('home-yard-a-near').y).toBeGreaterThan(east.y);
    // On an upright bridge they stand left and right of it.
    const south = landing(home, 's');
    expect(foot('home-kitchen-a-left').x).toBeLessThan(south.x);
    expect(foot('home-kitchen-a-right').x).toBeGreaterThan(south.x);
    expect(foot('home-kitchen-a-right').x - south.x).toBe(south.x - foot('home-kitchen-a-left').x);
  });

  it('meet the upright road of a mirrored platform where it is drawn', () => {
    // Kill line: the shift for a mirrored picture in plateAt, src/ui/isle.ts.
    for (const p of PLATES) {
      expect(landing(p, 'n').x, p.id).toBe(p.col * STEP.x + ROAD.x);
      // On the picture itself the road is at ROAD.x, or at its mirror.
      expect(landing(p, 'n').x - plateAt(p).x, p.id).toBe(p.mirrored ? PLATE - ROAD.x : ROAD.x);
    }
    const wing = plateById('wing')!;
    expect(wing.mirrored).toBe(true);
    expect(landing(wing, 'w').x - plateAt(wing).x).toBe(PLATE - GROUNDS[wing.ground].e);
    expect(landing(wing, 'e').x - plateAt(wing).x).toBe(PLATE - GROUNDS[wing.ground].w);
  });
});

describe('the sea around the island', () => {
  it('is just large enough for the platforms it holds', () => {
    expect(bounds([plateById('home')!])).toEqual({ x: -MARGIN, y: -MARGIN, w: PLATE + 2 * MARGIN, h: PLATE + 2 * MARGIN });
    const all = bounds(standing(whole()));
    expect(all.w).toBeGreaterThan(4 * PLATE);
    expect(all.h).toBeGreaterThan(3.8 * PLATE);
    for (const p of standing(whole())) {
      const c = plateAt(p);
      expect(c.x >= all.x + MARGIN && c.x + PLATE <= all.x + all.w - MARGIN && c.y >= all.y + MARGIN && c.y + PLATE <= all.y + all.h - MARGIN, p.id).toBe(true);
    }
  });

  it('never shrinks as the island grows, and ends many times the size it began', () => {
    const sizes = [0, TRACK_FLOOR, DINING_FLOOR, OPENS.press, CRAFT_FLOOR, OPENS.recovery, OPENS.ring].map((floor) => {
      const box = bounds(standing(at(floor)));
      return box.w * box.h;
    });
    for (let i = 1; i < sizes.length; i++) expect(sizes[i], `step ${i}`).toBeGreaterThanOrEqual(sizes[i - 1]);
    // One platform at the start. By floor 10 the sea that holds the island is over six times that.
    expect(sizes[1]).toBeGreaterThan(sizes[0] * 1.8);
    expect(sizes[sizes.length - 1]).toBeGreaterThan(sizes[0] * 6.5);
    const whole = bounds(standing(at(20, { tier: 2, dormLevel: 15, buildings: { ...newGame(3).buildings, training: 6 } })));
    expect(whole.w * whole.h).toBeGreaterThan(sizes[0] * 11);
  });
});

describe('the places on the platforms', () => {
  it('each stand on a platform that exists, inside its picture', () => {
    for (const p of PLACES) {
      expect(plateById(p.plate), p.id).toBeDefined();
      expect(p.x >= 0 && p.y >= 0 && p.x + p.w <= PLATE && p.y + p.h <= PLATE, p.id).toBe(true);
      expect(p.w >= 120 && p.h >= 120, p.id + ' is large enough to press').toBe(true);
    }
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
  });

  it('do not lie over each other on one platform', () => {
    for (const a of PLACES) {
      for (const b of PLACES) {
        if (a.id >= b.id || a.plate !== b.plate) continue;
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(apart, `${a.id} and ${b.id}`).toBe(true);
      }
    }
  });

  it('are on the map once their platform stands, and in the list before', () => {
    // Kill line: placesOf in src/ui/isle.ts.
    const start = placesOf(standing(at(0)));
    expect(start.here.map((p) => p.id).sort()).toEqual(['binding', 'dormitory', 'gate', 'pavilion', 'ring', 'wall']);
    expect(start.here.length + start.later.length).toBe(PLACES.length);
    const end = placesOf(standing(whole()));
    expect(end.later).toEqual([]);
    expect(end.here.length).toBe(PLACES.length);
    // A place opens no later than its platform comes, so no open place is ever left off the map.
    for (const p of PLACES) {
      const plate = plateById(p.plate)!;
      if (p.opensAfter !== undefined && plate.afterFloor !== undefined) expect(plate.afterFloor, p.id).toBeLessThanOrEqual(p.opensAfter);
    }
  });

  it('take their place on the map from their platform', () => {
    const gate = PLACES.find((p) => p.id === 'gate')!;
    expect(placeBox(gate)).toEqual({ x: gate.x, y: gate.y, w: gate.w, h: gate.h });
    const track = PLACES.find((p) => p.id === 'training')!;
    expect(placeBox(track)).toEqual({ x: STEP.x + track.x, y: track.y, w: track.w, h: track.h });
  });

  it('say when they come', () => {
    const when = (id: string) => comesWhen(PLACES.find((p) => p.id === id)!);
    expect(when('training')).toBe(ISLE_WORDS.afterFloor(TRACK_FLOOR));
    expect(when('magic')).toBe(ISLE_WORDS.afterFloor(OPENS.press));
    expect(when('scaffold')).toBe(ISLE_WORDS.afterFloor(OPENS.ring));
    expect(when('wing')).toBe(ISLE_WORDS.atDorm(GROWS_AT.wing));
    expect(when('far')).toBe(ISLE_WORDS.atDorm(GROWS_AT.far));
    expect(when('drill')).toBe(ISLE_WORDS.atTraining(GROWS_AT.drill));
    for (const p of PLACES) if (p.plate !== 'home') expect(comesWhen(p), p.id).not.toBe('');
  });

  it('name the floor that brings a bridge, for a platform that is built for but cannot be reached yet', () => {
    // Kill line: the earned branch of comesWhen in src/ui/isle.ts.
    // Dormitory level 5 can be bought on day one. The wing then waits for the yard, which floor 2 brings.
    const early = at(0, { dormLevel: 15 });
    expect(ids(early)).toEqual(['home']);
    expect(comesWhen(PLACES.find((p) => p.id === 'wing')!, early)).toBe(ISLE_WORDS.afterFloor(TRACK_FLOOR));
    expect(comesWhen(PLACES.find((p) => p.id === 'far')!, early)).toBe(ISLE_WORDS.afterFloor(DINING_FLOOR));
    // With the yard there but not the kitchen court, the far dormitory still waits for floor 4.
    expect(comesWhen(PLACES.find((p) => p.id === 'far')!, at(TRACK_FLOOR, { dormLevel: 15 }))).toBe(ISLE_WORDS.afterFloor(DINING_FLOOR));
    // Not built for yet: it names what to build, with or without the game.
    expect(comesWhen(PLACES.find((p) => p.id === 'wing')!, at(0))).toBe(ISLE_WORDS.atDorm(GROWS_AT.wing));
    expect(comesWhen(PLACES.find((p) => p.id === 'drill')!, at(6))).toBe(ISLE_WORDS.atTraining(GROWS_AT.drill));
  });
});

describe('the figures on the island', () => {
  const people = (): HeroState[] => [
    makeHero('ana', 'front'),
    makeHero('bo', 'caster'),
    makeHero('cy', 'scout', 3, { job: 'training' }),
    makeHero('di', 'medic', 3, { job: 'cook' }),
    makeHero('ed', 'back', 3, { hurt: true }),
    makeHero('flo', 'back', 3, { job: 'rest' }),
    makeHero('gus', 'front', 3, { climber: false }),
    { ...makeHero('hand', 'front'), named: false },
  ];
  const where = (game: GameState) => Object.fromEntries(figuresOf(game, standing(game)).map((f) => [f.hero.id, f.plate]));

  it('stand by what they are doing, which comes before what they are', () => {
    // Kill line: the order of the tests in postOf, src/ui/isle.ts.
    const [ana, bo, cy, di, ed, flo, gus, hand] = people();
    expect([ana, bo, cy, di, ed, flo, gus, hand].map(postOf)).toEqual(['front', 'caster', 'training', 'cook', 'hurt', 'rest', 'trainee', 'spare']);
    // Hurt comes before a job, and a spare hand is a spare hand whatever else is set.
    expect(postOf({ ...cy, hurt: true })).toBe('hurt');
    expect(postOf({ ...hand, hurt: true, job: 'training' })).toBe('spare');
  });

  it('all stand on the home platform while it is the only one', () => {
    const game = hall(people(), 3);
    expect(Object.values(where(game))).toEqual(Array(8).fill('home'));
  });

  it('go out to the platform of their work once it stands', () => {
    // Kill line: the find over POSTS in figuresOf, src/ui/isle.ts.
    expect(where(hall(people(), 3, { highestFloor: TRACK_FLOOR }))).toMatchObject({ cy: 'yard', di: 'home', bo: 'home' });
    expect(where(hall(people(), 3, { highestFloor: DINING_FLOOR }))).toMatchObject({ cy: 'yard', di: 'kitchen' });
    expect(where(hall(people(), 3, { highestFloor: OPENS.press }))).toMatchObject({ bo: 'measurers', hand: 'home', ed: 'home' });
    expect(where(hall(people(), 3, { highestFloor: CRAFT_FLOOR }))).toMatchObject({ hand: 'craft' });
    expect(where(hall(people(), 3, { highestFloor: OPENS.recovery }))).toMatchObject({ ed: 'recovery', ana: 'home', flo: 'home', gus: 'home' });
  });

  it('are all there, each inside the picture of a platform that stands', () => {
    for (const floor of [0, TRACK_FLOOR, CRAFT_FLOOR, 20]) {
      const game = hall(people(), 3, { highestFloor: floor });
      const up = standing(game);
      const figures = figuresOf(game, up);
      expect(figures.map((f) => f.hero.id).sort()).toEqual(people().map((h) => h.id).sort());
      for (const f of figures) {
        const plate = up.find((p) => p.id === f.plate);
        expect(plate, f.hero.id).toBeDefined();
        const c = plateAt(plate!);
        expect(f.x > c.x && f.x < c.x + PLATE && f.y > c.y && f.y < c.y + PLATE, f.hero.id).toBe(true);
      }
      // Those nearer the viewer are drawn later.
      expect(figures.map((f) => f.y)).toEqual([...figures.map((f) => f.y)].sort((a, b) => a - b));
    }
  });

  it('stand a little aside when a post is full, so nobody hides behind another', () => {
    // Kill line: the lap in figuresOf, src/ui/isle.ts.
    const crowd = Array.from({ length: 9 }, (_, i) => makeHero('f' + i, 'front'));
    const figures = figuresOf(hall(crowd, 3), standing(hall(crowd, 3)));
    expect(new Set(figures.map((f) => f.x + ',' + f.y)).size).toBe(9);
  });

  it('have posts whose last choice is always the home platform, with spots inside the picture', () => {
    for (const [kind, posts] of Object.entries(POSTS)) {
      expect(posts[posts.length - 1].plate, kind).toBe('home');
      for (const post of posts) {
        expect(plateById(post.plate), kind).toBeDefined();
        expect(post.spots.length, kind).toBeGreaterThan(0);
        for (const [x, y] of post.spots) expect(x > 60 && x < PLATE - 60 && y > 150 && y < PLATE - 80, `${kind} on ${post.plate}: ${x}, ${y}`).toBe(true);
      }
    }
  });
});


describe('what the review of the map found', () => {
  const stages: GameState[] = [0, TRACK_FLOOR, DINING_FLOOR, OPENS.press, CRAFT_FLOOR, OPENS.recovery, OPENS.ring].map((floor) => at(floor));
  stages.push(at(20, { tier: 2, dormLevel: 15, buildings: { ...newGame(3).buildings, training: 6 } }));
  const over = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  it('no two figures stand on each other, whatever each one is doing', () => {
    // Kill line: the free test in figuresOf, src/ui/isle.ts. A resting hero and a hurt one once shared a spot.
    const roles = ['front', 'back', 'scout', 'medic', 'caster'] as const;
    // A full house of a kind a player can have: two idle climbers of each role, three resting, three hurt, two at
    // the track, one cook, four trainees and five spare hands. 28 people, far fewer than the seats.
    const others: [number, Partial<HeroState>][] = [[3, { job: 'rest' }], [3, { hurt: true }], [2, { job: 'training' }], [1, { job: 'cook' }], [4, { climber: false }], [5, { named: false }]];
    for (const game of stages) {
      const roster = [
        ...roles.flatMap((role) => [0, 1].map((n) => makeHero(`${role}${n}`, role, 3))),
        ...others.flatMap(([count, k], i) => Array.from({ length: count }, (_, n) => makeHero(`k${i}n${n}`, roles[n % roles.length], 3, k))),
      ];
      const figures = figuresOf({ ...game, roster }, standing(game));
      expect(figures).toHaveLength(roster.length);
      for (const a of figures) {
        for (const b of figures) {
          if (a.hero.id >= b.hero.id || a.plate !== b.plate) continue;
          expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.hero.id} and ${b.hero.id} on ${a.plate} at floor ${game.highestFloor}`).toBeGreaterThanOrEqual(ELBOW);
        }
      }
    }
  });

  it('a crowd stays on its platform: nobody is pushed into the water', () => {
    // Kill line: the STAND filter in seatsOf, src/ui/isle.ts. Sixty spare hands once walked off the picture.
    for (const game of stages) {
      for (const crowd of [30, 60, 120]) {
        for (const extra of [{ named: false }, {}, { job: 'rest' as const }, { climber: false }]) {
          const roster = Array.from({ length: crowd }, (_, i) => makeHero('c' + i, 'front', 3, extra));
          const up = standing(game);
          for (const f of figuresOf({ ...game, roster }, up)) {
            const c = plateAt(up.find((p) => p.id === f.plate)!);
            const inside = f.x - c.x >= STAND.x0 && f.x - c.x <= STAND.x1 && f.y - c.y >= STAND.y0 && f.y - c.y <= STAND.y1;
            expect(inside, `${crowd} at floor ${game.highestFloor}: ${f.x - c.x}, ${f.y - c.y} on ${f.plate}`).toBe(true);
          }
        }
      }
    }
  });

  it('a hero with a role the table does not know stands at the back, and nothing throws', () => {
    // Kill line: the own key test in postOf and seatsOf, src/ui/isle.ts.
    for (const role of ['bard', 'toString', 'constructor', '__proto__', '']) {
      const odd = { ...makeHero('odd', 'front'), role: role as HeroState['role'] };
      expect(postOf(odd), role).toBe('back');
      const game = hall([odd], 3);
      expect(figuresOf(game, standing(game)).map((f) => f.plate), role).toEqual(['home']);
    }
  });

  it('no tap box lies under the end of a bridge or under a gate post', () => {
    // Kill line: the boxes of Craft Row and Second Ring in src/ui/content.ts.
    for (const game of stages) {
      const up = standing(game);
      const boxes = placesOf(up).here.map((p) => ({ id: p.id, ...placeBox(p) }));
      for (const b of bridges(up)) for (const box of boxes) expect(over(b, box), `bridge ${b.id} over ${box.id}`).toBe(false);
      for (const post of gateposts(up)) for (const box of boxes) expect(over(post, box), `post ${post.id} over ${box.id}`).toBe(false);
    }
  });

  it('every gate post stands at its road end, an arm from the middle of the road', () => {
    // Kill line: the offsets in gateposts, src/ui/isle.ts.
    const up = standing(stages[stages.length - 1]);
    for (const b of bridges(up)) {
      const [a, z] = b.id.split('-').map((id) => plateById(id)!);
      const ends = b.kind === 'h' ? [landing(a, 'e'), landing(z, 'w')] : [landing(a, 's'), landing(z, 'n')];
      const feet = gateposts(up).filter((p) => p.id.startsWith(b.id + '-')).map((p) => ({ x: p.x + POST.w / 2, y: p.y + POST.h }));
      expect(feet).toHaveLength(4);
      for (const foot of feet) {
        const near = Math.min(...ends.map((e) => Math.hypot(foot.x - e.x, foot.y - e.y)));
        expect(near, b.id).toBeLessThanOrEqual(Math.max(POST.aside.h, POST.aside.v) + 14);
        expect(near, b.id).toBeGreaterThanOrEqual(Math.min(POST.aside.h, POST.aside.v) - 14);
      }
    }
  });

  it('the rims are where they were measured on the art, and the fade of a bridge is its reach onto the road', () => {
    // Kill line: a number of GROUNDS changed, or the fade of a bridge set to a fixed share.
    expect(GROUNDS).toEqual({ a: { n: 100, s: 940, w: 40, e: 985 }, b: { n: 105, s: 850, w: 80, e: 950 }, c: { n: 100, s: 780, w: 55, e: 980 }, d: { n: 100, s: 928, w: 50, e: 982 } });
    expect(ROAD).toEqual({ x: 505, y: 367 });
    for (const b of bridges(standing(stages[stages.length - 1]))) expect(b.fade, b.id).toBeCloseTo(SPAN.over / (b.kind === 'h' ? b.w : b.h), 10);
    // The pictures of these two are cut mirrored, and only these two.
    expect(PLATES.filter((p) => p.mirrored).map((p) => p.id)).toEqual(['wing', 'drill']);
    expect(PLATES.map((p) => p.ground).join('')).toBe('abbcdbcadd');
  });
});
