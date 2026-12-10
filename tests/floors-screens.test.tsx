// @vitest-environment happy-dom
// The floor screens: the gate with its list of floors, the window on a climb with its pauses, the result card,
// and the words. Each test builds its game by hand. A floor is looked up by what it is (narrow, a boss floor,
// a landing), never by its number or name, and the pauses are played on test floors numbered 900 and up,
// so nothing here hangs on how a floor is tuned.

import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { dashLines } from '../scripts/guard.mjs';
import { stepClimb, startClimb } from '../src/engine/combat';
import { CHAPTERS, ENEMIES, FLOORS, RULE_LINES, type EnemyDef, type FloorDef } from '../src/engine/floors';
import { newGame, step } from '../src/engine/game';
import type { ClimbOutcome, ClimbReport, GameState, HeroState, Role } from '../src/engine/types';
import { FLOOR_WORDS, nameList } from '../src/ui/content';
import { STORE, find, open, press, reopen, saved, tidy, wait } from './dom';
import { giant, hall, setupOf, wall as wallAtOne } from './helpers';

// A named hero is three star or more now, and a save that holds a lower one is changed as it loads.
const wall = (id: string, role: Role = 'front'): HeroState => ({ ...wallAtOne(id, role), star: 3, birthStar: 3 });
const big = (id: string, role: Role = 'front'): HeroState => ({ ...giant(id, role), star: 3, birthStar: 3 });

// ----- test Press and test floors --------------------------------------------------

const KEEPER_WARN = 'The test keeper gathers itself.';
const KEEPER_LANDS = 'The test keeper comes down on everyone.';
const KEEPER_BROKEN = 'Struck all together, the test keeper only swipes at one.';

const TEST_ENEMIES: Record<string, EnemyDef> = {
  tdummy: {
    kind: 'tdummy', singular: 'Dummy', plural: 'Dummies', vague: 'a test shape',
    hp: 100000, attack: 1, power: 1, defence: 0, agility: 1, reach: 'front', killable: true, everyRounds: 1, holds: false, verb: 'taps',
  },
  ttide: {
    kind: 'ttide', singular: 'Test tide', plural: 'Test tide', vague: 'the water',
    hp: 999, attack: 1, power: 1, defence: 99, agility: 1, reach: 'back', killable: false, everyRounds: 2, holds: false, verb: 'washes over',
    tell: 'The test water gathers.',
  },
  tkeeper: {
    kind: 'tkeeper', singular: 'Keeper', plural: 'Keepers', vague: 'something huge',
    hp: 100000, attack: 4, power: 1, defence: 0, agility: 1, reach: 'back', killable: true, everyRounds: 1, holds: false, verb: 'swipes at',
    charge: { every: 3, power: 2, warn: KEEPER_WARN, lands: KEEPER_LANDS, broken: KEEPER_BROKEN },
  },
};

function testFloor(number: number, extra: Partial<FloorDef> = {}): FloorDef {
  return {
    number, name: 'The Test Course', chapter: 9, beat: 'plain', levelLine: 3,
    mission: 'subjugate', sentence: 'Clear the test course.', roundsTarget: null,
    enemies: [{ kind: 'tkeeper', count: 1 }], maxRounds: 30,
    rewards: { grit: 100, keystones: 5, xp: 50 },
    hidden: { flag: `floor${number}.hidden.testMark`, condition: 'noneDowned', test: 'Nobody downed.', seen: 'A test mark is seen.' },
    ...extra,
  };
}

const SECOND_TASK = 'Clear what waits beyond.';

/** Holds for two rounds against the test tide, then a second task. */
const twoStage = (number: number) =>
  testFloor(number, {
    mission: 'survive', sentence: 'Hold the test course.', roundsTarget: 2, beat: 'gate',
    enemies: [{ kind: 'ttide', count: 1 }, { kind: 'tdummy', count: 1 }],
    second: { mission: 'subjugate', sentence: SECOND_TASK, roundsTarget: null, enemies: [{ kind: 'tdummy', count: 1 }], maxRounds: 30 },
  });

beforeEach(() => {
  Object.assign(ENEMIES, TEST_ENEMIES);
});

afterEach(async () => {
  await tidy();
  for (let i = FLOORS.length - 1; i >= 0; i--) if (FLOORS[i].number >= 900) FLOORS.splice(i, 1);
  for (const k of Object.keys(TEST_ENEMIES)) delete ENEMIES[k];
});

const party = () => [wall('ana'), wall('bo', 'back'), wall('cy', 'back')];
const slots = ['ana', '', 'bo', 'cy', ''];

/** A game in the Hall with a climb just entered on a test floor, at round 0, so Auto starts on. */
function entered(floor: FloorDef): GameState {
  FLOORS.push(floor);
  return step(hall(party(), 1, { highestFloor: floor.number - 1 }), { type: 'enterClimb', setup: setupOf(floor.number, slots, 'ana') });
}

const autoBox = (el: HTMLElement) => el.querySelector<HTMLInputElement>('#auto-play')!;
const disabled = (el: HTMLElement, sel: string, text?: string) => find(el, sel, text)!.hasAttribute('disabled');

// ----- rule 14: the window on a climb --------------------------------------------------

describe('rule 14: the window on a climb', () => {
  it('at a charge warning Auto turns off, Skip is shut, and no round plays until the Master presses', async () => {
    // Kill line: the effect that turns Auto off at a pause, and the pause check on Skip, in ScryingWindow in src/ui/Climb.tsx.
    const el = await open(entered(testFloor(950)));
    expect(autoBox(el).checked).toBe(true);
    // Skip plays on until something needs the Master, and stops there.
    await press(el, 'button', 'Skip');
    expect(saved().climb!.pause).toBe('charge');
    const round = saved().climb!.round;
    expect(autoBox(el).checked).toBe(false);
    expect(autoBox(el).disabled).toBe(true);
    expect(disabled(el, 'button', 'Skip')).toBe(true);
    // Time passes with the window open. Nothing plays by itself.
    await wait(1200);
    expect(saved().climb!.round).toBe(round);
    expect(saved().climb!.pause).toBe('charge');
  });

  it('at a charge pause shows the warning, the orders left, and a button to go on, and the app names no answer', async () => {
    // Kill line: the charge box in ScryingWindow in src/ui/Climb.tsx.
    const el = await open(entered(testFloor(951)));
    await press(el, 'button', 'Skip');
    const box = find(el, '.charge-pause')!;
    expect(box).toBeDefined();
    expect(box.querySelector('.log-warn')!.textContent).toBe(KEEPER_WARN);
    expect(box.textContent).toContain('Orders left: 3');
    // The app gives no advice on what answers the blow. Only the climbers' own warning says it, and the order row
    // offers the order. No sentence in the box names Focus: only the button does.
    const sentencesInBox = [...box.querySelectorAll('p')].map((p) => p.textContent ?? '');
    for (const t of sentencesInBox) expect(t, t).not.toMatch(/focus/i);
    // Late note 21: while an order is left, Focus on it is the bright button and going on is plain.
    expect(find(box, 'button', FLOOR_WORDS.focusIt)!.classList.contains('primary')).toBe(true);
    expect(find(box, 'button', FLOOR_WORDS.goOn)!.classList.contains('primary')).toBe(false);
    // The usual Next round is not there: the box holds the way on.
    expect(find(el, 'button', 'Next round')).toBeUndefined();
    await press(el, '.charge-pause button', FLOOR_WORDS.goOn);
    const c = saved().climb!;
    expect(c.pause ?? null).toBeNull();
    expect(c.ordersLeft).toBe(3);
    expect(c.log.some((l) => l.text === KEEPER_LANDS)).toBe(true);
  });

  it('Focus on it at a charge pause spends one order on the keeper, and the blow breaks', async () => {
    // Kill line: the Focus on it button in the charge box in src/ui/Climb.tsx.
    const el = await open(entered(testFloor(952)));
    await press(el, 'button', 'Skip');
    await press(el, '.charge-pause button', FLOOR_WORDS.focusIt);
    const c = saved().climb!;
    expect(c.ordersLeft).toBe(2);
    expect(c.log.some((l) => l.text === KEEPER_BROKEN)).toBe(true);
    expect(c.log.some((l) => l.text === KEEPER_LANDS)).toBe(false);
  });

  it('with no order left the charge pause says so and offers only to go on', async () => {
    let el = await open(entered(testFloor(953)));
    await press(el, 'button', 'Skip');
    const paused = saved();
    el = await open({ ...paused, climb: { ...paused.climb!, ordersLeft: 0 } });
    const box = find(el, '.charge-pause')!;
    expect(box.textContent).toContain(FLOOR_WORDS.chargeNoOrders);
    expect(find(box, 'button', FLOOR_WORDS.focusIt)).toBeUndefined();
    expect(find(box, 'button', FLOOR_WORDS.goOn)).toBeDefined();
    expect(find(box, 'button', FLOOR_WORDS.goOn)!.classList.contains('primary')).toBe(true);
  });

  it('when a Focus on the keeper is still in force, the charge pause says the party is on it and offers no Focus', async () => {
    // Kill line: answered in ScryingWindow in src/ui/Climb.tsx, and chargeAnswered in src/engine/combat.ts.
    FLOORS.push(testFloor(959));
    const state = hall(party(), 1, { highestFloor: 958 });
    let c = startClimb(state, setupOf(959, slots, 'ana'));
    c = stepClimb(c);
    // A Focus on the keeper in stage round 2 still holds in round 3, the round of the blow.
    c = stepClimb(c, { type: 'focus', enemy: c.enemies[0].key });
    expect(c.pause).toBe('charge');
    const el = await open({ ...state, climb: c });
    const box = find(el, '.charge-pause')!;
    expect(box.textContent).toContain(FLOOR_WORDS.chargeAnswered);
    expect(find(box, 'button', FLOOR_WORDS.focusIt)).toBeUndefined();
    expect(box.textContent).not.toContain(FLOOR_WORDS.chargeNoOrders);
    await press(el, '.charge-pause button', FLOOR_WORDS.goOn);
    const after = saved().climb!;
    expect(after.ordersLeft).toBe(2);
    expect(after.log.some((l) => l.text === KEEPER_BROKEN)).toBe(true);
    // With no order left and the Focus in force, it still does not say the blow will land.
    const none = await open({ ...state, climb: { ...c, ordersLeft: 0 } });
    expect(find(none, '.charge-pause')!.textContent).not.toContain(FLOOR_WORDS.chargeNoOrders);
  });

  it('at a break Auto turns off and no round plays until the Master presses', async () => {
    // Kill line: the effect that turns Auto off at a pause in ScryingWindow in src/ui/Climb.tsx.
    const el = await open(entered(twoStage(954)));
    expect(autoBox(el).checked).toBe(true);
    await press(el, 'button', 'Skip');
    expect(saved().climb!.pause).toBe('break');
    const round = saved().climb!.round;
    expect(autoBox(el).checked).toBe(false);
    expect(disabled(el, 'button', 'Skip')).toBe(true);
    await wait(1200);
    expect(saved().climb!.round).toBe(round);
  });

  it('at a break shows how each hero stands, that the downed stay down, the second task, and two buttons', async () => {
    // Kill line: the break box in ScryingWindow in src/ui/Climb.tsx.
    FLOORS.push(twoStage(955));
    let c = stepClimb(startClimb(hall(party(), 1, { highestFloor: 954 }), setupOf(955, slots, 'ana')));
    c.heroes[2].hp = 0;
    c.heroes[2].downed = true;
    c = stepClimb(c);
    expect(c.pause).toBe('break');
    const el = await open({ ...hall(party(), 1, { highestFloor: 954 }), climb: c });
    const box = find(el, '.break-pause')!;
    expect(box).toBeDefined();
    expect(box.textContent).toContain(FLOOR_WORDS.breakTitle);
    expect([...box.querySelectorAll('.stand-list li')].map((li) => li.textContent)).toEqual([
      `Ana stands, ${c.heroes[0].hp} of ${c.heroes[0].maxHp}.`,
      `Bo stands, ${c.heroes[1].hp} of ${c.heroes[1].maxHp}.`,
      'Cy is down.',
    ]);
    // Each stand line keeps the look of a stage line in the log.
    expect([...box.querySelectorAll('.stand-list li')].every((li) => li.classList.contains('log-stage'))).toBe(true);
    expect(box.textContent).toContain(FLOOR_WORDS.breakLine);
    expect(box.textContent).toContain('The second task: ' + SECOND_TASK);
    expect(box.textContent).toContain('Nobody has come home from past this point. Nobody knows what waits.');
    expect(find(box, 'button', FLOOR_WORDS.goSecond)).toBeDefined();
    expect(find(box, 'button', FLOOR_WORDS.fallBack)).toBeDefined();
    expect(box.textContent).toContain(FLOOR_WORDS.fallBackNote);
  });

  it('Fall back at a break costs no order and ends the climb, and the card says the first task was done', async () => {
    // Kill line: the Fall back button in the break box in src/ui/Climb.tsx.
    const el = await open(entered(twoStage(956)));
    await press(el, 'button', 'Skip');
    const before = saved().climb!.ordersLeft;
    await press(el, '.break-pause button', FLOOR_WORDS.fallBack);
    const c = saved().climb!;
    expect(c.done).toBe(true);
    expect(c.retreated).toBe(true);
    expect(c.ordersLeft).toBe(before);
    await press(el, 'button', 'Show all').catch(() => undefined);
    await press(el, 'button', 'See the result');
    expect(find(el, 'h2.system')!.textContent).toBe('Returned early!');
    expect(el.textContent).toContain(FLOOR_WORDS.firstDone);
  });

  it('at a break shows how long the second task gives, when it ends by a count of rounds', async () => {
    // Kill line: taskLines in ScryingWindow in src/ui/Climb.tsx.
    const floor = twoStage(948);
    floor.second = { ...floor.second!, maxRounds: 6 };
    const el = await open(entered(floor));
    await press(el, 'button', 'Skip');
    const box = find(el, '.break-pause')!;
    expect(box.textContent).toContain('The second task: ' + SECOND_TASK);
    expect(box.textContent).toContain('The party can stay 6 rounds here. Then it has to fall back.');
  });

  it('on a scout run the break offers only to fall back, and that costs no order', async () => {
    // Kill line: the scout check on the go on button in the break box in src/ui/Climb.tsx.
    FLOORS.push(twoStage(946));
    const roster = [wall('ana'), wall('sky', 'scout')];
    let s = step(hall(roster, 1, { highestFloor: 945 }), { type: 'enterClimb', setup: setupOf(946, ['ana', '', 'sky'], 'ana', { scout: true }) });
    s = step(step(s, { type: 'climbRound' }), { type: 'climbRound' });
    expect(s.climb!.pause).toBe('break');
    const el = await open(s);
    const box = find(el, '.break-pause')!;
    expect(find(box, 'button', FLOOR_WORDS.goSecond)).toBeUndefined();
    await press(el, '.break-pause button', FLOOR_WORDS.fallBack);
    expect(saved().climb!.done).toBe(true);
    expect(saved().climb!.ordersLeft).toBe(3);
  });

  it('in the second stage the Focus picker names the Press only once that stage is known, whatever is known of the first', async () => {
    // Kill line: known in ScryingWindow in src/ui/Climb.tsx.
    const floor = twoStage(947);
    FLOORS.push(floor);
    const base = hall(party(), 1, { highestFloor: 946, floorsKnown: [947] });
    const atBreak = step(step(base, { type: 'enterClimb', setup: setupOf(947, slots, 'ana') }), { type: 'climbSkip' });
    expect(atBreak.climb!.pause).toBe('break');
    const inTwo = step(atBreak, { type: 'climbRound' });
    expect(inTwo.climb!.stage).toBe(2);
    const picked = async (g: GameState) => {
      const el = await open(g);
      await press(el, 'button', 'Show all').catch(() => undefined);
      await press(el, 'button', 'Focus');
      return [...el.querySelectorAll('.orders .row button.small')].map((b) => b.textContent).filter((n) => n !== 'Cancel');
    };
    expect(await picked(inTwo)).toEqual(['Shape 1']);
    expect(await picked({ ...inTwo, stagesKnown: [947] })).toEqual(['the Dummy']);
  });

  it('Go on at a break plays the second task, and the window says it is the second task', async () => {
    // Kill line: the go on button in the break box, and the stage mark in the bar, in src/ui/Climb.tsx.
    const el = await open(entered(twoStage(957)));
    await press(el, 'button', 'Skip');
    const round = saved().climb!.round;
    await press(el, '.break-pause button', FLOOR_WORDS.goSecond);
    const c = saved().climb!;
    expect(c.round).toBe(round + 1);
    expect(c.stage).toBe(2);
    expect(c.pause ?? null).toBeNull();
    expect(find(el, '.stage-mark')!.textContent).toBe(FLOOR_WORDS.secondTask);
    // Only the Press of the second stage can be focused, and it is unknown, so it is a shape.
    await press(el, 'button', 'Show all').catch(() => undefined);
    await press(el, 'button', 'Focus');
    const names = [...el.querySelectorAll('.orders .row button.small')].map((b) => b.textContent).filter((n) => n !== 'Cancel');
    expect(names).toEqual(['Shape 1']);
    // Even a Press of the first stage that was somehow left standing is not offered in the second.
    const now = saved();
    const stray = { ...now, climb: { ...now.climb!, enemies: now.climb!.enemies.map((e) => (e.stage === 2 ? e : { ...e, alive: true })) } };
    const again = await open(stray);
    await press(again, 'button', 'Show all').catch(() => undefined);
    await press(again, 'button', 'Focus');
    const offered = [...again.querySelectorAll('.orders .row button.small')].map((b) => b.textContent).filter((n) => n !== 'Cancel');
    expect(offered).toEqual(['Shape 1']);
  });

  it('gives warn lines and stage lines their own look', async () => {
    // Kill line: the class of each log line in ScryingWindow, and .log-warn and .log-stage in src/style.css.
    const el = await open(entered(twoStage(958)));
    await press(el, 'button', 'Skip');
    expect(el.querySelectorAll('.log .log-stage').length).toBeGreaterThan(0);
    const css = readFileSync('src/style.css', 'utf8');
    expect(css).toMatch(/\.log-warn\s*\{/);
    expect(css).toMatch(/\.log-stage\s*\{/);
    // A tell is a warn line too, and is shown with that look.
    const tells = saved().climb!.log.filter((l) => l.kind === 'warn');
    for (const t of tells) expect(find(el, '.log .log-warn', t.text)).toBeDefined();
  });
});

// ----- rule 13: the gate and its list ----------------------------------------------------

const roster5 = () => [big('ana', 'front'), big('bo', 'front'), big('cy', 'back'), big('dee', 'medic'), big('eli', 'caster')];
const gameAt = (highest: number, extra: Partial<GameState> = {}): GameState => {
  const roster = roster5();
  return { ...newGame(1), phase: 'hall', dormLevel: 2, roster, everOwned: roster.map((h) => h.id), highestFloor: highest, floorsKnown: [], ...extra };
};
const lastFloor = () => Math.max(...FLOORS.filter((f) => f.number < 900).map((f) => f.number));
const card = (el: HTMLElement, n: number) => el.querySelector<HTMLElement>(`.floor-card[data-floor="${n}"]`);

describe('rule 13: the gate and its list of floors', () => {
  it('shows the next floor first, then the cleared floors by chapter, newest first, and names no chapter not reached', async () => {
    // Kill line: the list in Gate in src/ui/Climb.tsx.
    const third = CHAPTERS[2];
    const el = await open(gameAt(third.first, { floorsKnown: [third.first] }));
    await press(el, '.doors button', 'Rift Gate');
    const first = el.querySelector('.floor-list > *')!;
    expect(first.getAttribute('data-floor')).toBe(String(third.first + 1));
    expect(first.textContent).toContain(FLOOR_WORDS.next);
    // The chapters, newest first, and the floors in each, newest first.
    expect([...el.querySelectorAll('.chapter-name')].map((h) => h.textContent)).toEqual([third, CHAPTERS[1], CHAPTERS[0]].map((c) => FLOOR_WORDS.chapter(c.number, c.name)));
    const rows = [...el.querySelectorAll('.chapter-group')].map((g) => [...g.querySelectorAll('[data-floor]')].map((r) => Number(r.getAttribute('data-floor'))));
    expect(rows.flat()).toEqual(Array.from({ length: third.first }, (_, i) => third.first - i));
    // A chapter not yet reached is never named.
    for (const c of CHAPTERS.slice(3)) expect(el.textContent).not.toContain(c.name);
    // No total number of floors is shown.
    expect(el.textContent).not.toMatch(new RegExp(`of ${lastFloor()}\\b|${lastFloor()} floors`));
  });

  it('a tap on a cleared floor makes it the floor to enter, and the picker sends the party there', async () => {
    // Kill line: choose in Gate, and the floor of the setup in enter, in src/ui/Climb.tsx.
    const el = await open(gameAt(6, { floorsKnown: [1, 2, 3, 4, 5, 6] }));
    await press(el, '.doors button', 'Rift Gate');
    expect(find(el, 'h2')!.textContent).toContain('Floor 7');
    await press(el, 'button.floor-row[data-floor="2"]');
    expect(find(el, 'h2')!.textContent).toContain('Floor 2');
    expect(card(el, 2)!.classList.contains('chosen')).toBe(true);
    expect(card(el, 2)!.textContent).toContain(FLOOR_WORDS.replayPay(FLOORS.find((f) => f.number === 2)!.levelLine));
    expect(find(el, '.who-goes')!.textContent).toBe(FLOOR_WORDS.whoGoes(2));
    await press(el, '.pickable-roster .tile', 'Ana');
    await press(el, 'button', 'Send them through');
    expect(saved().climb!.setup.floor).toBe(2);
  });

  it('after the last floor the app says more floors arrive, the list stays, and a cleared floor can still be climbed', async () => {
    // Kill line: the branch with no next floor in Gate in src/ui/Climb.tsx.
    const top = lastFloor();
    const el = await open(gameAt(top));
    expect(find(el, '.doors button', 'Rift Gate')!.textContent).toContain(FLOOR_WORDS.doorNone);
    await press(el, '.doors button', 'Rift Gate');
    expect(el.textContent).toContain(FLOOR_WORDS.allBraced);
    expect(el.querySelectorAll('button.floor-row')).toHaveLength(FLOORS.filter((f) => f.number <= top).length);
    expect(el.textContent).toContain(CHAPTERS[CHAPTERS.length - 1].name);
    // No party is picked for a floor that does not exist.
    expect(find(el, 'button', 'Send them through')).toBeUndefined();
    await press(el, `button.floor-row[data-floor="${top}"]`);
    await press(el, '.pickable-roster .tile', 'Ana');
    await press(el, 'button', 'Send them through');
    expect(saved().climb!.setup.floor).toBe(top);
  });

  it('the Rift Gate door names the next floor', async () => {
    const el = await open(gameAt(4));
    expect(find(el, '.doors button', 'Rift Gate')!.textContent).toContain(FLOOR_WORDS.doorNext(5));
  });

  it('the condition of a floor nobody came home from reads as unknown, with a rule or without', async () => {
    // Kill line: condition in FloorCard in src/ui/Climb.tsx.
    const ruled = FLOORS.find((f) => f.number < 900 && f.rule && f.rule !== 'narrow')!;
    const plain = FLOORS.find((f) => f.number > 1 && f.number < 900 && !f.rule)!;
    for (const f of [ruled, plain]) {
      let el = await open(gameAt(f.number - 1));
      await press(el, '.doors button', 'Rift Gate');
      const c = card(el, f.number)!;
      expect(c.textContent).toContain(FLOOR_WORDS.unknown);
      for (const name of Object.values(FLOOR_WORDS.ruleName)) expect(c.textContent).not.toContain(`${FLOOR_WORDS.condition}: ${name}`);
      for (const r of Object.values(RULE_LINES)) expect(c.textContent).not.toContain(r.answer);
      // Once someone came home, the condition is named, and those who came home say what it does.
      el = await open(gameAt(f.number - 1, { floorsKnown: [f.number] }));
      await press(el, '.doors button', 'Rift Gate');
      const k = card(el, f.number)!;
      expect(k.textContent).not.toContain(FLOOR_WORDS.unknown);
      if (f.rule) {
        expect(k.textContent).toContain(`${FLOOR_WORDS.condition}: ${FLOOR_WORDS.ruleName[f.rule]}`);
        expect(k.querySelector('.rule-answer q')!.textContent).toBe(RULE_LINES[f.rule].answer);
      } else {
        expect(k.textContent).toContain(FLOOR_WORDS.normal);
      }
    }
  });

  it('a narrow floor says so before anyone has been there, and the picker lets one stand in front', async () => {
    // Kill line: the narrow branch of condition in FloorCard, and frontRoom in cycle in Gate, in src/ui/Climb.tsx.
    const narrow = FLOORS.find((f) => f.number < 900 && f.rule === 'narrow')!;
    const el = await open(gameAt(narrow.number - 1));
    await press(el, '.doors button', 'Rift Gate');
    expect(card(el, narrow.number)!.textContent).toContain(FLOOR_WORDS.narrowSeen);
    expect(card(el, narrow.number)!.textContent).not.toContain(FLOOR_WORDS.unknown);
    const label = (name: string) => find(el, '.pickable-roster .tile', name)!.querySelector('.muted')!.textContent;
    await press(el, '.pickable-roster .tile', 'Ana');
    await press(el, '.pickable-roster .tile', 'Bo');
    expect(label('Ana')).toBe('front row');
    // The one front place is taken, so a second front hero goes behind.
    expect(label('Bo')).toBe('back row');
    expect(el.textContent).toContain(FLOOR_WORDS.rowsNarrow);
    await press(el, 'button', 'Send them through');
    expect(saved().climb!.setup.slots[1]).toBe('');
  });

  it('choosing a narrow floor takes a second front hero out of the front', async () => {
    const narrow = FLOORS.find((f) => f.number < 900 && f.rule === 'narrow')!;
    const el = await open(gameAt(narrow.number));
    await press(el, '.doors button', 'Rift Gate');
    await press(el, 'button.floor-row[data-floor="1"]');
    const label = (name: string) => find(el, '.pickable-roster .tile', name)!.querySelector('.muted')!.textContent;
    await press(el, '.pickable-roster .tile', 'Ana');
    await press(el, '.pickable-roster .tile', 'Bo');
    expect([label('Ana'), label('Bo')]).toEqual(['front row', 'front row']);
    await press(el, `button.floor-row[data-floor="${narrow.number}"]`);
    expect([label('Ana'), label('Bo')]).toEqual(['front row', 'Climber']);
  });

  it('a boss floor shows its second task only as such until its second stage is known', async () => {
    // Kill line: the second task lines and the elite tag in FloorCard in src/ui/Climb.tsx.
    const boss = FLOORS.find((f) => f.number < 900 && !!f.second)!;
    let el = await open(gameAt(boss.number - 1, { floorsKnown: [boss.number] }));
    await press(el, '.doors button', 'Rift Gate');
    let c = card(el, boss.number)!;
    expect(c.textContent).toContain(FLOOR_WORDS.boss);
    expect(c.textContent).toContain(FLOOR_WORDS.secondUnknown);
    expect(c.textContent).not.toContain(boss.second!.sentence);
    expect(c.textContent).not.toContain(FLOOR_WORDS.elite);
    // What only the second stage holds is never named before then.
    const onlySecond = boss.second!.enemies.filter((g) => !boss.enemies.some((h) => h.kind === g.kind));
    expect(onlySecond.length).toBeGreaterThan(0);
    for (const g of onlySecond) expect(c.textContent).not.toContain(ENEMIES[g.kind].singular);
    el = await open(gameAt(boss.number - 1, { floorsKnown: [boss.number], stagesKnown: [boss.number] }));
    await press(el, '.doors button', 'Rift Gate');
    c = card(el, boss.number)!;
    expect(c.textContent).toContain(FLOOR_WORDS.secondKnown(boss.second!.sentence));
    for (const g of onlySecond) expect(c.textContent).toContain(ENEMIES[g.kind].singular);
    const keeper = boss.second!.enemies.some((g) => !!ENEMIES[g.kind].charge);
    expect(c.textContent.includes(FLOOR_WORDS.elite)).toBe(keeper);
  });

  it('a gate with one stage carries no Boss Floor tag: the tag goes only on a floor with a second stage', async () => {
    // Kill line: floor.second in FloorTags in src/ui/Climb.tsx. Late note 17.
    const gates = FLOORS.filter((f) => f.number < 900 && f.beat === 'gate' && !f.second);
    expect(gates.length).toBeGreaterThan(0);
    for (const f of gates) {
      const el = await open(gameAt(f.number - 1));
      await press(el, '.doors button', 'Rift Gate');
      expect(card(el, f.number)!.querySelector('.floor-tag.boss'), `floor ${f.number}`).toBeNull();
      expect(card(el, f.number)!.textContent).not.toContain(FLOOR_WORDS.bossLine);
    }
    // And in the list of cleared floors, too.
    const top = Math.max(...gates.map((f) => f.number));
    const el = await open(gameAt(top + 1));
    await press(el, '.doors button', 'Rift Gate');
    for (const f of gates) expect(find(el, `button.floor-row[data-floor="${f.number}"]`)!.querySelector('.floor-tag.boss'), `floor ${f.number}`).toBeNull();
  });

  it('the card of a floor nobody came home from names none of what waits there, and a known one says what was seen', async () => {
    // Kill line: the known line in FloorCard in src/ui/Climb.tsx. Late note 20.
    for (const f of FLOORS.filter((x) => x.number < 900 && x.number > 1)) {
      const el = await open(gameAt(f.number - 1));
      await press(el, '.doors button', 'Rift Gate');
      const text = card(el, f.number)!.textContent!;
      for (const g of [...f.enemies, ...(f.second?.enemies ?? [])]) {
        const d = ENEMIES[g.kind];
        for (const word of [d.singular, d.plural]) expect(text, `floor ${f.number}: ${word}`).not.toMatch(new RegExp(`\\b${word}\\b`));
      }
    }
    const f = FLOORS.find((x) => x.number > 1 && x.number < 900)!;
    const el = await open(gameAt(f.number - 1, { floorsKnown: [f.number] }));
    await press(el, '.doors button', 'Rift Gate');
    const words = f.enemies.map((g) => (g.count > 1 ? `${g.count} ${ENEMIES[g.kind].plural}` : `the ${ENEMIES[g.kind].singular}`)).join(', ');
    expect(card(el, f.number)!.textContent).toContain(FLOOR_WORDS.sawHere(words));
    expect(card(el, f.number)!.textContent).not.toContain('Someone came back from here');
  });

  it('never shows a total number of floors: not in a chapter heading, not on a card, not on the Hall door', async () => {
    // Kill line: FLOOR_WORDS.chapter and FLOOR_WORDS.doorNext in src/ui/content.ts, and their use in Climb.tsx and App.tsx.
    const top = lastFloor();
    for (const highest of [CHAPTERS[2].first, top - 1]) {
      const el = await open(gameAt(highest, { floorsKnown: [highest] }));
      const door = find(el, '.doors button', 'Rift Gate')!.textContent!;
      expect(door).not.toMatch(/\bof\b|\//);
      if (highest + 1 !== top) expect(door).not.toContain(String(top));
      await press(el, '.doors button', 'Rift Gate');
      const heads = [...el.querySelectorAll('.chapter-name, .floor-card-chapter')].map((h) => h.textContent ?? '').filter((t) => t);
      expect(heads.length).toBeGreaterThan(0);
      for (const t of heads) expect(t, t).toMatch(/^Chapter \d+: [^\d]+$/);
      expect(el.textContent).not.toMatch(new RegExp(`\\b(of|out of) ${top}\\b|${top} floors|\\bfloors? \\d+ of \\d+`));
    }
  });

  it('never prints the test of a hidden goal on the gate', async () => {
    // Kill line: the card in FloorCard in src/ui/Climb.tsx must not read floor.hidden.test.
    for (const f of FLOORS.filter((x) => x.number < 900)) {
      const el = await open(gameAt(f.number - 1, { floorsKnown: [f.number], stagesKnown: [f.number], cleanPaid: [f.number] }));
      await press(el, '.doors button', 'Rift Gate');
      expect(el.textContent, `floor ${f.number}`).not.toContain(f.hidden.test);
    }
  });

  it('under the picker says how many go and how many places stay empty, as a plain fact', async () => {
    // Kill line: FLOOR_WORDS.going and places in Gate in src/ui/Climb.tsx.
    expect(FLOOR_WORDS.going(3, 2)).toBe('3 going, 2 places empty.');
    expect(FLOOR_WORDS.going(4, 1)).toBe('4 going, 1 place empty.');
    expect(FLOOR_WORDS.going(5, 0)).toBe('5 going.');
    let el = await open(gameAt(1));
    await press(el, '.doors button', 'Rift Gate');
    for (const name of ['Ana', 'Cy', 'Dee']) await press(el, '.pickable-roster .tile', name);
    expect(el.textContent).toContain('3 going, 2 places empty.');
    // On a narrow floor the most is four.
    const narrow = FLOORS.find((f) => f.number < 900 && f.rule === 'narrow')!;
    el = await open(gameAt(narrow.number - 1));
    await press(el, '.doors button', 'Rift Gate');
    for (const name of ['Ana', 'Cy', 'Dee']) await press(el, '.pickable-roster .tile', name);
    expect(el.textContent).toContain('3 going, 1 place empty.');
    for (const name of ['Eli']) await press(el, '.pickable-roster .tile', name);
    expect(el.textContent).toContain('4 going.');
  });

  it('keeps the button of a panel head on one line, and lets the title wrap', () => {
    // Kill line: the .panel-head button rule in src/style.css. Late note 19.
    const css = readFileSync('src/style.css', 'utf8');
    expect(css).toMatch(/\.panel-head button\s*\{[^}]*white-space: nowrap;/);
    expect(css).toMatch(/\.panel-head button\s*\{[^}]*flex-shrink: 0;/);
  });

  it('a landing carries its tag', async () => {
    const landing = FLOORS.find((f) => f.number < 900 && f.beat === 'landing')!;
    const el = await open(gameAt(landing.number - 1));
    await press(el, '.doors button', 'Rift Gate');
    expect(card(el, landing.number)!.textContent).toContain(FLOOR_WORDS.landing);
  });

  it('shows the bonus for bringing everyone home, and marks it once it has paid', async () => {
    // Kill line: the bonus line in FloorCard, and the paid tag on a cleared row, in src/ui/Climb.tsx.
    const pays = FLOORS.find((f) => f.number < 900 && (f.cleanPay ?? 0) > 0)!;
    let el = await open(gameAt(pays.number - 1));
    await press(el, '.doors button', 'Rift Gate');
    expect(card(el, pays.number)!.textContent).toContain(FLOOR_WORDS.bonusOpen(pays.cleanPay!));
    expect(card(el, pays.number)!.textContent).toContain(FLOOR_WORDS.firstPay(pays.rewards.grit, pays.rewards.keystones, pays.rewards.xp));
    el = await open(gameAt(pays.number, { cleanPaid: [pays.number] }));
    await press(el, '.doors button', 'Rift Gate');
    expect(find(el, `button.floor-row[data-floor="${pays.number}"]`)!.textContent).toContain(FLOOR_WORDS.bonusPaid);
    await press(el, `button.floor-row[data-floor="${pays.number}"]`);
    expect(card(el, pays.number)!.querySelector('.bonus.paid')!.textContent).toBe(FLOOR_WORDS.bonusPaid);
  });

  it('keeps every button on the gate and in a pause a full finger high', () => {
    // Kill line: the min height rules for .gate and .pause-box buttons in src/style.css.
    const css = readFileSync('src/style.css', 'utf8');
    expect(css).toMatch(/\.gate button,\s*\.gate select\s*\{\s*min-height: 44px;/);
    expect(css).toMatch(/\.pause-box button\s*\{\s*min-height: 44px;/);
  });
});

// ----- rule 15: the result card ----------------------------------------------------------

const outcome = (o: Partial<ClimbOutcome>): ClimbOutcome => ({
  floor: 9, cleared: true, retreated: false, standing: ['ana', 'bo', 'cy'], checks: [], mvp: 'ana', xp: { ana: 80, bo: 80, cy: 80 },
  grit: 400, keystones: 10, calledBack: false, outOfTime: false, shown: [], revealsFloor: true, hiddenFlag: null, firstClear: true,
  bonus: 0, revealsSecond: false, reachedSecond: false, showsFloor: null, repeat: false,
  ...o,
});

async function cardOf(o: ClimbOutcome): Promise<HTMLElement> {
  const roster = party();
  const report: ClimbReport = { outcome: o, party: roster.map((h) => ({ id: h.id, name: h.name, star: 3, named: true })), scout: false, wardenAside: false, ate: false };
  return open({ ...hall(roster, 1, { highestFloor: 9 }), lastResult: report });
}

describe('rule 15: the result card', () => {
  it('reads a first clear as before', async () => {
    const el = await cardOf(outcome({}));
    expect(find(el, 'h2.system')!.textContent).toBe('Floor 9 cleared!');
    expect(el.textContent).toContain('+400 Grit, +10 Keystones. +80 experience each.');
    expect(el.textContent).not.toContain(FLOOR_WORDS.replay);
  });

  it('says a second clear was one, shows no Grit, and names who learned', async () => {
    // Kill line: the repeat branch of ResultCard in src/ui/Climb.tsx.
    const el = await cardOf(outcome({ repeat: true, firstClear: false, grit: 0, keystones: 0, xp: { ana: 120, bo: 0, cy: 0 } }));
    expect(find(el, 'h2.system')!.textContent).toBe(FLOOR_WORDS.replayDone(9));
    expect(el.textContent).toContain(FLOOR_WORDS.learned('Ana'));
    expect(el.textContent).toContain(FLOOR_WORDS.xpFor(120, 'Ana'));
    expect(el.textContent).not.toContain('Grit');
    expect(el.textContent).not.toContain('experience each');
  });

  it('says experience each on a first clear only when everyone got the same', async () => {
    // Kill line: sameXp in ResultCard in src/ui/Climb.tsx.
    const el = await cardOf(outcome({ xp: { ana: 80, bo: 80, cy: 40 } }));
    expect(el.textContent).not.toContain('experience each');
    expect(el.textContent).toContain(FLOOR_WORDS.xpFor(80, 'Ana and Bo'));
    expect(el.textContent).toContain(FLOOR_WORDS.xpFor(40, 'Cy'));
  });

  it('says so when nobody learned anything on a second clear', async () => {
    const el = await cardOf(outcome({ repeat: true, firstClear: false, grit: 0, keystones: 0, xp: { ana: 0, bo: 0, cy: 0 } }));
    expect(el.textContent).toContain(FLOOR_WORDS.nobodyLearned);
    expect(el.textContent).not.toContain('experience');
  });

  it('names each amount of experience with those who got it, when it differs', async () => {
    // Kill line: sameXp and xpGroups in ResultCard in src/ui/Climb.tsx.
    const el = await cardOf(outcome({ repeat: true, firstClear: false, grit: 0, keystones: 0, xp: { ana: 120, bo: 60, cy: 120 } }));
    expect(el.textContent).toContain(FLOOR_WORDS.learned('Ana, Bo and Cy'));
    expect(el.textContent).toContain(FLOOR_WORDS.xpFor(120, 'Ana and Cy'));
    expect(el.textContent).toContain(FLOOR_WORDS.xpFor(60, 'Bo'));
  });

  it('shows the bonus when it is paid, and nothing of a bonus beside a death', async () => {
    // Kill line: the bonus line and its death check in ResultCard in src/ui/Climb.tsx.
    let el = await cardOf(outcome({ bonus: 15 }));
    expect(el.textContent).toContain(FLOOR_WORDS.bonusWon(15));
    expect(el.textContent).toContain(FLOOR_WORDS.everyoneHome);
    el = await cardOf(outcome({ bonus: 15, standing: ['ana', 'bo'], checks: [{ id: 'cy', saves: [false, false], survived: false }] }));
    expect(el.textContent).toContain('Cy.');
    expect(el.textContent).not.toContain(FLOOR_WORDS.bonus);
    expect(el.textContent).not.toContain(FLOOR_WORDS.everyoneHome);
  });

  it('says who saw the next floor from the landing', async () => {
    // Kill line: the landing line in ResultCard in src/ui/Climb.tsx.
    let el = await cardOf(outcome({ showsFloor: 10 }));
    expect(el.textContent).toContain(FLOOR_WORDS.sawFrom('Ana, Bo and Cy', 10));
    el = await cardOf(outcome({ showsFloor: 10, standing: ['bo'], checks: [] }));
    expect(el.textContent).toContain(FLOOR_WORDS.sawFrom('Bo', 10));
  });

  it('says the first task was done when the second is lost, even after a wipe', async () => {
    // Kill line: the reachedSecond line in ResultCard in src/ui/Climb.tsx.
    const el = await cardOf(
      outcome({ cleared: false, firstClear: false, grit: 0, keystones: 0, xp: {}, standing: [], mvp: null, revealsFloor: false, reachedSecond: true, revealsSecond: false,
        checks: ['ana', 'bo', 'cy'].map((id) => ({ id, saves: [false], survived: false })) }),
    );
    expect(find(el, 'h2.system')!.textContent).toBe('Floor 9 failed');
    expect(el.textContent).toContain(FLOOR_WORDS.firstDone);
    expect(el.textContent).not.toContain(FLOOR_WORDS.secondKnownNow);
  });

  it('a card saved before the floor system, with none of the new fields, reads as before and clears', async () => {
    // Kill line: the ?? defaults at the top of ResultCard in src/ui/Climb.tsx.
    const old = outcome({ cleared: false, retreated: true, calledBack: true, firstClear: false, grit: 0, keystones: 0, xp: {} });
    for (const k of ['bonus', 'revealsSecond', 'reachedSecond', 'showsFloor', 'repeat'] as const) delete old[k];
    const el = await cardOf(old);
    expect(find(el, 'h2.system')!.textContent).toBe('Returned early!');
    expect(el.textContent).not.toContain(FLOOR_WORDS.firstDone);
    await press(el, 'button', 'Return to the Hall');
    expect(saved().lastResult).toBeNull();
  });
});

// ----- late note 2: three saves made before the floor system -------------------------------

describe('saves made before the floor system', () => {
  const fixture = (name: string) => readFileSync(`tests/fixtures/${name}`, 'utf8');
  const openText = async (text: string) => {
    localStorage.setItem(STORE, text);
    return reopen();
  };

  it('a climb under way on floor 2 draws, and can be finished and read', async () => {
    const el = await openText(fixture('old-save-floor2-climb.json'));
    expect(el.querySelector('.climb-screen')).not.toBeNull();
    await press(el, 'button', 'Skip');
    await press(el, 'button', 'See the result');
    expect(find(el, 'h2.system')!.textContent).toMatch(/Floor 2 cleared!|Floor 2 failed|Returned early!/);
    await press(el, 'button', 'Return to the Hall');
    expect(el.querySelector('.hall-screen')).not.toBeNull();
    expect(saved().lastResult).toBeNull();
  });

  it('an unread result card draws and clears', async () => {
    const el = await openText(fixture('old-save-card.json'));
    expect(find(el, 'h2.system')).toBeDefined();
    await press(el, 'button', 'Return to the Hall');
    expect(saved().lastResult).toBeNull();
    expect(el.querySelector('.hall-screen')).not.toBeNull();
  });

  it('a game with floor 6 cleared draws the gate with the next floor and its cleared floors', async () => {
    const el = await openText(fixture('old-save-floor6-cleared.json'));
    await press(el, '.doors button', 'Rift Gate');
    expect(find(el, 'h2')!.textContent).toContain('Floor 7');
    expect(el.querySelectorAll('button.floor-row')).toHaveLength(6);
    expect(el.textContent).toContain(CHAPTERS[1].name);
  });
});

// ----- the Hall doors --------------------------------------------------------------------

describe('the Hall doors', () => {
  it('the Exploration door says it comes in a later build once floor 10 is cleared', async () => {
    // Kill line: the Exploration door in the Hall footer in src/ui/App.tsx.
    let el = await open(gameAt(9));
    expect(find(el, '.doors .door', 'Exploration')!.textContent).toContain('locked until floor 10');
    el = await open(gameAt(10));
    expect(find(el, '.doors .door', 'Exploration')!.textContent).toContain(FLOOR_WORDS.exploreLater);
    expect(find(el, '.doors .door', 'Exploration')!.textContent).not.toContain('locked');
  });

  it('the Daily Expedition door opens once floor 5 is cleared and names the stone of the day', async () => {
    // Kill line: RunDoor in src/ui/StoneRun.tsx, drawn in the Hall footer. Late note 22.
    let el = await open(gameAt(4));
    expect(find(el, '.doors .door', 'Daily Expedition')!.textContent).toContain('locked until floor 5');
    el = await open(gameAt(5));
    const door = find(el, '.doors .door', 'Daily Expedition')!;
    expect(door.tagName).toBe('BUTTON');
    expect(door.textContent).toContain('stone today');
    expect(door.textContent).not.toContain(FLOOR_WORDS.dailyLater);
    expect(door.textContent).not.toContain('next build');
  });
});

// ----- rule 16: the words ----------------------------------------------------------------

describe('rule 16: the words', () => {
  function sentences(value: unknown): string[] {
    if (typeof value === 'string') return [value];
    if (typeof value === 'function') {
      const fn = value as (...args: unknown[]) => unknown;
      return [[7], [7, 8, 9], ['Ana and Bo', 10], ['the test task']].flatMap((args) => {
        try {
          return sentences(fn(...args));
        } catch {
          return [];
        }
      });
    }
    if (value && typeof value === 'object') return Object.values(value).flatMap(sentences);
    return [];
  }

  it('the app tags are the ones the contract names', () => {
    expect([FLOOR_WORDS.condition, FLOOR_WORDS.boss, FLOOR_WORDS.landing, FLOOR_WORDS.elite, FLOOR_WORDS.bonus, FLOOR_WORDS.replay]).toEqual([
      'Floor Condition', 'Boss Floor', 'Safe Landing', 'Elite Threat', 'Full Return Bonus', 'Replay',
    ]);
  });

  it('no sentence has a hyphen between words or a dash, and none calls what a party does pressing', () => {
    // Kill line: every string and every string a function returns in FLOOR_WORDS in src/ui/content.ts.
    expect(dashLines(['back', 'up'].join('-'), 'message')).toEqual([1]);
    const all = sentences(FLOOR_WORDS);
    expect(all.length).toBeGreaterThan(50);
    for (const s of all) {
      expect(dashLines(s, 'message'), s).toEqual([]);
      expect(s, s).not.toMatch(/\bpress/i);
    }
  });

  it('joins names as they are said', () => {
    expect([nameList(['Ana']), nameList(['Ana', 'Bo']), nameList(['Ana', 'Bo', 'Cy'])]).toEqual(['Ana', 'Ana and Bo', 'Ana, Bo and Cy']);
  });
});
