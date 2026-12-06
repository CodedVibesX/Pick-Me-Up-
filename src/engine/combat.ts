// The fight on a floor of the Prop. It is a log the player watches, never an action game.
// Every function here is pure: it copies what it is given and never changes it.
// All randomness goes through the rng carried in the climb or the game state.

import { ENEMIES, floorByNumber, type EnemyDef, type FloorDef } from './floors';
import { gainXp, maxHpOf } from './leveling';
import { nextFloat, nextInt } from './rng';
import type {
  ClimbEnemy, ClimbHero, ClimbOutcome, ClimbSetup, ClimbState, DeadRecord, DeathCheck,
  GameState, HeroState, LogLine, Order, RngState, Role, Tactic,
} from './types';

// ----- moves -----------------------------------------------------------------

interface Move {
  name: string;
  power: number;
  kind: 'attack' | 'heal' | 'sweep';
  /** Base chance weight when the hero picks a move. */
  weight: number;
  verb: string;
}

const ROLES: Role[] = ['front', 'back', 'medic', 'scout', 'caster'];

/** The first move of each role is its basic move. */
export const MOVES: Record<Role, Move[]> = {
  front: [
    { name: 'Strike', power: 1.8, kind: 'attack', weight: 6, verb: 'strikes' },
    { name: 'Heavy Blow', power: 2.4, kind: 'attack', weight: 2, verb: 'brings a heavy blow down on' },
  ],
  back: [
    { name: 'Shot', power: 1.8, kind: 'attack', weight: 6, verb: 'shoots' },
    { name: 'Aimed Shot', power: 2.5, kind: 'attack', weight: 2, verb: 'takes aim and hits' },
  ],
  medic: [
    { name: 'Strike', power: 1.6, kind: 'attack', weight: 1, verb: 'strikes' },
    { name: 'Mend', power: 1.4, kind: 'heal', weight: 0, verb: 'mends' },
  ],
  scout: [
    { name: 'Quick Cut', power: 1.8, kind: 'attack', weight: 6, verb: 'cuts' },
    { name: 'Twin Cut', power: 2.3, kind: 'attack', weight: 2, verb: 'cuts twice at' },
  ],
  caster: [
    { name: 'Bolt', power: 1.9, kind: 'attack', weight: 6, verb: 'sends a bolt into' },
    { name: 'Wave', power: 1.2, kind: 'sweep', weight: 2, verb: 'sends a wave through' },
  ],
};

const ORDERS_PER_CLIMB = 3;
const ORDER_ROUNDS = 3;
const WARD_DEFENCE = 8;

// ----- small helpers ---------------------------------------------------------

function clone<T>(x: T): T {
  return JSON.parse(JSON.stringify(x)) as T;
}

function cap(s: string): string {
  return s.length ? s[0].toUpperCase() + s.slice(1) : s;
}

function pairKey(a: string, b: string): string {
  return [a, b].sort().join('|');
}

function kindOf(key: string): string {
  return key.split('_')[0];
}

function defOf(e: ClimbEnemy): EnemyDef {
  return ENEMIES[kindOf(e.key)];
}

function floorOf(c: ClimbState): FloorDef {
  const f = floorByNumber(c.setup.floor);
  if (!f) throw new Error(`There is no floor ${c.setup.floor}.`);
  return f;
}

function stat(c: ClimbState, i: number, k: 'str' | 'int' | 'sta' | 'agi'): number {
  return c.scratch[`h${i}_${k}`];
}

function roleOf(c: ClimbState, i: number): Role {
  return ROLES[c.scratch[`h${i}_role`]];
}

function attackStat(c: ClimbState, i: number): number {
  return roleOf(c, i) === 'caster' ? stat(c, i, 'int') : stat(c, i, 'str');
}

function standing(c: ClimbState): number[] {
  return c.heroes.map((h, i) => (h.downed ? -1 : i)).filter((i) => i >= 0);
}

function frontStanding(c: ClimbState): number[] {
  return standing(c).filter((i) => c.heroes[i].slot <= 1);
}

function liveKillable(c: ClimbState): number[] {
  return c.enemies.map((e, i) => (e.alive && defOf(e).killable ? i : -1)).filter((i) => i >= 0);
}

function enemyLabel(c: ClimbState, i: number): string {
  const e = c.enemies[i];
  return c.scratch.known === 1 ? e.name : defOf(e).vague;
}

function damageMult(t: Tactic): number {
  return t === 'aggressive' ? 1.2 : t === 'cautious' ? 0.85 : 1;
}

function hitChance(attackerAgi: number, targetAgi: number): number {
  return Math.min(0.97, Math.max(0.65, 0.88 + (attackerAgi - targetAgi) * 0.02));
}

/** Damage is attack times skill power minus defence, never less than 1. */
function damage(attack: number, power: number, defence: number, mult = 1): number {
  return Math.max(1, Math.round((attack * power - defence) * mult));
}

function log(c: ClimbState, line: Omit<LogLine, 'round'>): void {
  c.log.push({ round: c.round, ...line });
}

// ----- starting a climb ------------------------------------------------------

export function startClimb(state: GameState, setup: ClimbSetup): ClimbState {
  const floor = floorByNumber(setup.floor);
  if (!floor) throw new Error(`There is no floor ${setup.floor}.`);
  if (!Array.isArray(setup.slots) || setup.slots.length !== 5) throw new Error('A party has exactly five slots.');
  const ids = setup.slots.filter((id) => id !== '');
  if (ids.length === 0) throw new Error('Every slot is empty.');
  if (new Set(ids).size !== ids.length) throw new Error('The same hero is in two slots.');
  const members: HeroState[] = [];
  for (const id of ids) {
    const hero = state.roster.find((h) => h.id === id);
    if (!hero) throw new Error(`${id} is not a living member of the roster.`);
    if (hero.fracture >= 5) throw new Error(`${hero.name} has sheared and cannot climb.`);
    // The Master chooses who climbs. A named trainee stays on the Plinth. Spare hands can always be sent.
    if (hero.named && !hero.climber) throw new Error(`${hero.name} is a trainee. Only climbers go through the Leak.`);
    members.push(hero);
  }
  if (!ids.includes(setup.leader)) throw new Error('The leader is not in the party.');
  const leader = members.find((h) => h.id === setup.leader)!;
  if (!leader.named) throw new Error('The leader must be a named hero.');

  const scratch: Record<string, number> = {
    known: state.floorsKnown.includes(floor.number) ? 1 : 0,
    focusEnemy: -1, focusLeft: 0, coverHero: -1, coverLeft: 0, heldHero: -1, heldLeft: 0,
    ward: floor.wardHp ?? 0, wardMax: floor.wardHp ?? 0,
    points: 0, hold: 0, landing: 0, coverUsed: 0, anyDowned: 0, hiddenMet: 0, timedOut: 0,
  };

  const heroes: ClimbHero[] = [];
  setup.slots.forEach((id, slot) => {
    if (id === '') return;
    const hero = members.find((h) => h.id === id)!;
    const i = heroes.length;
    scratch[`h${i}_str`] = hero.stats.strength;
    scratch[`h${i}_int`] = hero.stats.intelligence;
    scratch[`h${i}_sta`] = hero.stats.stamina;
    scratch[`h${i}_agi`] = hero.stats.agility;
    scratch[`h${i}_role`] = ROLES.indexOf(hero.role);
    const maxHp = maxHpOf(hero);
    heroes.push({ id: hero.id, name: hero.name, slot, hp: maxHp, maxHp, downed: false, damageDealt: 0 });
  });

  const enemies: ClimbEnemy[] = [];
  for (const group of floor.enemies) {
    const def = ENEMIES[group.kind];
    for (let n = 1; n <= group.count; n++) {
      const name = group.count > 1 ? `${def.singular} ${n}` : `the ${def.singular}`;
      enemies.push({ key: `${def.kind}_${n}`, name, hp: def.hp, maxHp: def.hp, alive: true });
    }
  }
  scratch.killableStart = enemies.filter((e) => defOf(e).killable).length;

  // The climb's dice come from the game's dice, stirred by the floor number.
  const [, stepped] = nextFloat(state.rng);
  const rng: RngState = { s: (stepped.s ^ Math.imul(floor.number, 0x9e3779b9)) | 0 };

  const climb: ClimbState = {
    setup: clone(setup), rng, round: 0, heroes, enemies, ordersLeft: ORDERS_PER_CLIMB, log: [],
    done: false, cleared: false, retreated: false, scratch,
  };

  log(climb, { kind: 'scene', text: `The party climbs the Prop to floor ${floor.number}, ${floor.name}.` });
  log(climb, { kind: 'scene', text: `The task: ${floor.sentence}` });
  if (scratch.known === 1) {
    const list = floor.enemies.map((g) => {
      const d = ENEMIES[g.kind];
      return g.count > 1 ? `${g.count} ${d.plural}` : `the ${d.singular}`;
    });
    log(climb, { kind: 'scene', text: `The Press waits here: ${list.join(', ')}.` });
  } else {
    log(climb, { kind: 'scene', text: 'Nobody has come home from this floor yet. Nobody knows what waits.' });
  }
  if (floor.enemies.some((g) => g.kind === 'weighmen') && floor.number === 5) {
    const dead = state.ossuary.find((d) => d.floor !== null && d.floor >= 1 && d.floor <= 4);
    log(climb, {
      kind: 'scene',
      text: dead ? `One figure in the water has the outline of ${dead.name}.` : 'The figures in the water have no faces.',
    });
  }
  return climb;
}

// ----- orders ----------------------------------------------------------------

function applyOrder(c: ClimbState, order: Order): void {
  if (c.ordersLeft <= 0) {
    log(c, { kind: 'order', text: 'No orders are left. The call goes unanswered.' });
    return;
  }
  switch (order.type) {
    case 'focus': {
      const i = c.enemies.findIndex((e) => e.key === order.enemy);
      if (i < 0 || !c.enemies[i].alive || !defOf(c.enemies[i]).killable) {
        log(c, { kind: 'order', text: 'There is nothing there to focus on. No order is spent.' });
        return;
      }
      c.ordersLeft -= 1;
      c.scratch.focusEnemy = i;
      c.scratch.focusLeft = ORDER_ROUNDS;
      log(c, { kind: 'order', target: c.enemies[i].key, text: `Order: everyone on ${enemyLabel(c, i)}.` });
      return;
    }
    case 'cover': {
      const i = c.heroes.findIndex((h) => h.id === order.ally);
      if (i < 0 || c.heroes[i].downed) {
        log(c, { kind: 'order', text: 'There is nobody standing there to cover. No order is spent.' });
        return;
      }
      c.ordersLeft -= 1;
      c.scratch.coverHero = i;
      c.scratch.coverLeft = ORDER_ROUNDS;
      c.scratch.coverUsed = 1;
      log(c, { kind: 'order', target: c.heroes[i].id, text: `Order: cover ${c.heroes[i].name}. The front row takes the hits meant for them.` });
      return;
    }
    case 'item': {
      // Nobody carries a salve in this build, so there is never anything to use and the order is kept.
      const h = c.heroes.find((x) => x.id === order.hero && !x.downed);
      log(c, {
        kind: 'order', actor: h?.id,
        text: h ? `${h.name} has nothing to use. No order is spent.` : 'There is nobody standing there to use anything. No order is spent.',
      });
      return;
    }
    case 'retreat': {
      c.ordersLeft -= 1;
      log(c, { kind: 'order', text: 'Order: fall back.' });
      c.done = true;
      c.retreated = true;
      c.cleared = false;
      log(c, { kind: 'end', text: 'The party pulls back down the Prop. The floor is not cleared.' });
      return;
    }
  }
}

// ----- one round -------------------------------------------------------------

function knockDown(c: ClimbState, i: number): void {
  const h = c.heroes[i];
  h.hp = 0;
  h.downed = true;
  c.scratch.anyDowned = 1;
  if (c.scratch.coverHero === i) c.scratch.coverLeft = 0;
  log(c, { kind: 'down', actor: h.id, text: `${h.name} goes down.`, expression: 'sad' });
}

function hurtHero(c: ClimbState, i: number, dmg: number, enemyIdx: number, text: string): void {
  const h = c.heroes[i];
  h.hp = Math.max(0, h.hp - dmg);
  const hard = dmg >= h.maxHp * 0.25;
  // A hurt line names the hurt hero as actor, so the screen shows that portrait.
  const line: Omit<LogLine, 'round'> = {
    kind: 'hurt', actor: h.id, target: c.enemies[enemyIdx].key,
    text: hard ? `${text} A hard hit.` : text,
  };
  if (hard) line.expression = 'surprised';
  log(c, line);
  if (h.hp <= 0) knockDown(c, i);
}

function heroPickTarget(c: ClimbState, rng: RngState): [number, RngState] {
  const live = liveKillable(c);
  const f = c.scratch.focusEnemy;
  if (c.scratch.focusLeft > 0 && f >= 0 && c.enemies[f].alive) return [f, rng];
  let r = rng;
  let roll: number;
  [roll, r] = nextFloat(r);
  if (roll < 0.5) {
    let best = live[0];
    for (const i of live) if (c.enemies[i].hp < c.enemies[best].hp) best = i;
    return [best, r];
  }
  let pick: number;
  [pick, r] = nextInt(r, 0, live.length - 1);
  return [live[pick], r];
}

function mostHurtAlly(c: ClimbState): number {
  let best = -1;
  for (const i of standing(c)) {
    const h = c.heroes[i];
    if (best < 0 || h.hp / h.maxHp < c.heroes[best].hp / c.heroes[best].maxHp) best = i;
  }
  return best;
}

function heroAct(c: ClimbState, i: number, rng: RngState): RngState {
  let r = rng;
  const h = c.heroes[i];
  const role = roleOf(c, i);
  const tactic = c.setup.tactic;
  if (c.scratch.heldHero === i && c.scratch.heldLeft > 0) {
    log(c, { kind: 'scene', actor: h.id, text: `${h.name} is held under and cannot act.` });
    return r;
  }
  const moves = MOVES[role];

  if (role === 'medic') {
    const ally = mostHurtAlly(c);
    const threshold = tactic === 'cautious' ? 0.85 : tactic === 'aggressive' ? 0.55 : 0.7;
    if (ally >= 0 && c.heroes[ally].hp / c.heroes[ally].maxHp < threshold) {
      let roll: number;
      [roll, r] = nextFloat(r);
      if (roll < 0.85) {
        const mend = moves[1];
        const a = c.heroes[ally];
        const amount = Math.min(a.maxHp - a.hp, Math.round(stat(c, i, 'int') * mend.power));
        a.hp += amount;
        const whom = ally === i ? 'their own wounds' : a.name;
        log(c, { kind: 'skill', actor: h.id, target: a.id, text: `${h.name} ${mend.verb} ${whom} for ${amount}.` });
        return r;
      }
    }
  }

  const live = liveKillable(c);
  if (live.length === 0) return r;

  // Pick a move: weighted by role, by the hero's own HP and by the tactic.
  const options = moves.filter((m) => m.kind !== 'heal');
  const weights = options.map((m, k) => {
    if (k === 0) return m.weight;
    let w = m.weight;
    if (tactic === 'aggressive') w *= 2;
    if (tactic === 'cautious') w *= 0.5;
    if (h.hp / h.maxHp < 0.4) w *= 1.5;
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let roll: number;
  [roll, r] = nextFloat(r);
  let move = options[0];
  let acc = 0;
  for (let k = 0; k < options.length; k++) {
    acc += weights[k] / total;
    if (roll < acc) {
      move = options[k];
      break;
    }
  }

  const mult = damageMult(tactic);
  const atk = attackStat(c, i);

  if (move.kind === 'sweep') {
    const hits: number[] = [];
    for (const e of live) {
      const def = defOf(c.enemies[e]);
      const dmg = damage(atk, move.power, def.defence, mult);
      c.enemies[e].hp = Math.max(0, c.enemies[e].hp - dmg);
      h.damageDealt += dmg;
      hits.push(dmg);
    }
    const label = c.scratch.known === 1 ? 'the Press' : 'the dark';
    log(c, { kind: 'skill', actor: h.id, text: `${h.name} ${move.verb} ${label}. Each one takes about ${Math.round(hits.reduce((a, b) => a + b, 0) / hits.length)}.`, expression: 'angry' });
    for (const e of live) {
      if (c.enemies[e].hp <= 0) {
        c.enemies[e].alive = false;
        log(c, { kind: 'enemyDown', actor: h.id, target: c.enemies[e].key, text: `${cap(enemyLabel(c, e))} breaks apart.` });
      }
    }
    return r;
  }

  let t: number;
  [t, r] = heroPickTarget(c, r);
  const enemy = c.enemies[t];
  const def = defOf(enemy);
  let hitRoll: number;
  [hitRoll, r] = nextFloat(r);
  if (hitRoll >= hitChance(stat(c, i, 'agi'), def.agility)) {
    log(c, { kind: 'strike', actor: h.id, target: enemy.key, text: `${h.name} goes for ${enemyLabel(c, t)} and misses.` });
    return r;
  }
  const dmg = damage(atk, move.power, def.defence, mult);
  enemy.hp = Math.max(0, enemy.hp - dmg);
  h.damageDealt += dmg;
  log(c, {
    kind: move === options[0] ? 'strike' : 'skill', actor: h.id, target: enemy.key,
    text: `${h.name} ${move.verb} ${enemyLabel(c, t)} for ${dmg}.`, expression: 'angry',
  });
  if (enemy.hp <= 0) {
    enemy.alive = false;
    log(c, { kind: 'enemyDown', actor: h.id, target: enemy.key, text: `${cap(enemyLabel(c, t))} breaks apart.` });
  }
  return r;
}

function enemyAct(c: ClimbState, e: number, rng: RngState): RngState {
  let r = rng;
  const enemy = c.enemies[e];
  const def = defOf(enemy);
  const label = cap(enemyLabel(c, e));
  const up = standing(c);
  if (up.length === 0) return r;

  if (def.reach === 'all') {
    log(c, { kind: 'scene', actor: enemy.key, text: `${label} ${def.verb} everyone standing.` });
    for (const i of up) {
      const dmg = damage(def.attack, def.power, stat(c, i, 'sta'));
      hurtHero(c, i, dmg, e, `${c.heroes[i].name} takes ${dmg}.`);
    }
    return r;
  }

  const floor = floorOf(c);
  if (c.scratch.ward > 0 && (floor.mission === 'defend' || floor.mission === 'escort')) {
    let roll: number;
    [roll, r] = nextFloat(r);
    const chance = floor.mission === 'defend' ? 0.3 : 0.2;
    if (roll < chance) {
      const dmg = damage(def.attack, def.power, WARD_DEFENCE);
      c.scratch.ward = Math.max(0, c.scratch.ward - dmg);
      const what = floor.mission === 'defend' ? 'the brace post' : 'the surveyor';
      log(c, { kind: 'objective', actor: enemy.key, text: `${label} ${def.verb} ${what} for ${dmg}.` });
      return r;
    }
  }

  // Choose whom to hit.
  let pool = up;
  const front = frontStanding(c);
  if (def.reach === 'front' && front.length > 0) {
    let roll: number;
    [roll, r] = nextFloat(r);
    if (roll < 0.85) pool = front;
  }
  let pick: number;
  [pick, r] = nextInt(r, 0, pool.length - 1);
  let target = pool[pick];

  // Cover: hits aimed at the covered ally land on a standing front row hero instead.
  if (c.scratch.coverLeft > 0 && c.scratch.coverHero === target) {
    const guards = front.filter((i) => i !== target);
    if (guards.length > 0) {
      [pick, r] = nextInt(r, 0, guards.length - 1);
      const guard = guards[pick];
      log(c, { kind: 'scene', actor: c.heroes[guard].id, target: c.heroes[target].id, text: `${c.heroes[guard].name} steps in front of ${c.heroes[target].name}.` });
      target = guard;
    }
  }

  const hero = c.heroes[target];
  let hitRoll: number;
  [hitRoll, r] = nextFloat(r);
  if (hitRoll >= hitChance(def.agility, stat(c, target, 'agi'))) {
    log(c, { kind: 'scene', actor: enemy.key, target: hero.id, text: `${label} goes for ${hero.name} and misses.` });
    return r;
  }
  const dmg = damage(def.attack, def.power, stat(c, target, 'sta'));
  hurtHero(c, target, dmg, e, `${label} ${def.verb} ${hero.name} for ${dmg}.`);
  if (def.holds && !hero.downed) {
    c.scratch.heldHero = target;
    c.scratch.heldLeft = 2;
  }
  return r;
}

function hiddenMet(c: ClimbState, floor: FloorDef): boolean {
  switch (floor.hidden.condition) {
    case 'noneDowned': return c.scratch.anyDowned === 0;
    case 'twoStanding': return standing(c).length >= 2;
    case 'postAboveHalf': return c.scratch.ward > c.scratch.wardMax / 2;
    case 'escortUnhurt': return c.scratch.ward === c.scratch.wardMax;
    case 'coverUsed': return c.scratch.coverUsed === 1;
  }
}

function clear(c: ClimbState, floor: FloorDef, text: string): void {
  c.done = true;
  c.cleared = true;
  if (hiddenMet(c, floor)) {
    c.scratch.hiddenMet = 1;
    log(c, { kind: 'objective', text: floor.hidden.seen });
  }
  log(c, { kind: 'end', text });
}

function fail(c: ClimbState, text: string): void {
  c.done = true;
  c.cleared = false;
  log(c, { kind: 'end', text });
}

/** Checks that can end the climb in the middle of a round. Returns true if it ended. */
function checkNow(c: ClimbState, floor: FloorDef): boolean {
  if (c.done) return true;
  if (standing(c).length === 0) {
    fail(c, 'Nobody is left standing.');
    return true;
  }
  if (floor.wardHp && c.scratch.ward <= 0) {
    fail(c, floor.mission === 'defend' ? 'The brace post breaks. The floor is lost.' : 'The surveyor is gone. The floor is lost.');
    return true;
  }
  if (liveKillable(c).length === 0 && floor.mission !== 'survive') {
    if (floor.mission === 'explore') {
      while (c.scratch.points < 3) {
        c.scratch.points += 1;
        log(c, { kind: 'objective', text: `The party marks a weak point. ${c.scratch.points} of 3.` });
      }
    }
    clear(c, floor, `Floor ${floor.number} is clear.`);
    return true;
  }
  return false;
}

function endOfRound(c: ClimbState, floor: FloorDef): void {
  for (const k of ['focusLeft', 'coverLeft', 'heldLeft']) c.scratch[k] = Math.max(0, c.scratch[k] - 1);
  const target = floor.roundsTarget ?? 0;
  switch (floor.mission) {
    case 'explore':
      if (target > 0 && c.round % Math.max(1, Math.floor(target / 3)) === 0 && c.scratch.points < 3) {
        c.scratch.points += 1;
        log(c, { kind: 'objective', text: `The party marks a weak point. ${c.scratch.points} of 3.` });
        if (c.scratch.points >= 3) return clear(c, floor, 'All three weak points are marked. The stair is walked.');
      }
      break;
    case 'defend':
      if (c.round >= target) return clear(c, floor, 'The brace post still stands. The Press falls back.');
      break;
    case 'escort':
      if (c.round >= target) return clear(c, floor, 'The surveyor reaches the far side.');
      break;
    case 'survive':
      if (c.round >= target) return clear(c, floor, `The party has held for ${target} rounds. The water drops.`);
      break;
    case 'seize':
      if (c.scratch.landing === 0) {
        if (liveKillable(c).length <= Math.floor(c.scratch.killableStart / 2)) {
          c.scratch.landing = 1;
          log(c, { kind: 'objective', text: 'The party takes the landing.' });
        }
      } else {
        c.scratch.hold += 1;
        log(c, { kind: 'objective', text: `The landing is held. ${c.scratch.hold} of ${target}.` });
        if (c.scratch.hold >= target) return clear(c, floor, 'The landing is theirs.');
      }
      break;
    default:
      break;
  }
  if (c.round >= floor.maxRounds) {
    c.scratch.timedOut = 1;
    fail(c, 'The Press does not tire. The party has to fall back.');
  }
}

function playRound(c: ClimbState): void {
  const floor = floorOf(c);
  c.round += 1;
  let r = c.rng;

  interface Actor { side: 'h' | 'e'; idx: number; key: number }
  const actors: Actor[] = [];
  for (const i of standing(c)) {
    let tie: number;
    [tie, r] = nextFloat(r);
    const first = c.round === 1 && roleOf(c, i) === 'scout' ? 1000 : 0;
    actors.push({ side: 'h', idx: i, key: first + stat(c, i, 'agi') + tie });
  }
  c.enemies.forEach((e, i) => {
    if (!e.alive) return;
    const def = defOf(e);
    if (c.round % def.everyRounds !== 0) return;
    let tie: number;
    [tie, r] = nextFloat(r);
    actors.push({ side: 'e', idx: i, key: def.agility + tie });
  });
  actors.sort((a, b) => b.key - a.key);

  for (const a of actors) {
    if (a.side === 'h') {
      if (c.heroes[a.idx].downed) continue;
      r = heroAct(c, a.idx, r);
    } else {
      if (!c.enemies[a.idx].alive) continue;
      r = enemyAct(c, a.idx, r);
    }
    if (checkNow(c, floor)) break;
  }
  c.rng = r;
  if (!c.done) endOfRound(c, floor);
}

export function stepClimb(climb: ClimbState, order?: Order): ClimbState {
  const c = clone(climb);
  if (c.done) return c;
  if (order) {
    applyOrder(c, order);
    if (c.done) return c;
  }
  playRound(c);
  return c;
}

export function skipClimb(climb: ClimbState): ClimbState {
  let c = clone(climb);
  if (!c.done && c.ordersLeft > 0) log(c, { kind: 'order', text: 'The rest of the climb plays out. Unused orders are lost.' });
  c.ordersLeft = 0;
  let guard = 0;
  while (!c.done && guard < 1000) {
    c = stepClimb(c);
    guard += 1;
  }
  return c;
}

// ----- after the climb -------------------------------------------------------

export interface SaveFactors {
  /** A medic in the party is still standing. */
  medicStanding: boolean;
  /** Pair bond steps between the downed hero and the leader, 0 to 3. */
  bond: number;
  tactic: Tactic;
}

/** Chance, in percent from 5 to 95, that one death save succeeds. */
export function saveChance(f: SaveFactors): number {
  let p = 50;
  if (f.medicStanding) p += 10;
  p += Math.min(10, 5 * Math.max(0, f.bond));
  if (f.tactic === 'aggressive') p -= 10;
  if (f.tactic === 'cautious') p += 15;
  return Math.min(95, Math.max(5, p));
}

/** Rolls saves until three successes or three failures. */
export function rollDeathCheck(id: string, chance: number, rng: RngState): [DeathCheck, RngState] {
  let r = rng;
  const saves: boolean[] = [];
  let ok = 0;
  let bad = 0;
  while (ok < 3 && bad < 3) {
    let f: number;
    [f, r] = nextFloat(r);
    const pass = f < chance / 100;
    saves.push(pass);
    if (pass) ok += 1;
    else bad += 1;
  }
  return [{ id, saves, survived: ok >= 3 }, r];
}

export function concludeClimb(state: GameState, climb: ClimbState): ClimbOutcome {
  if (!climb.done) throw new Error('The climb is not over yet.');
  const floor = floorOf(climb);
  const tactic = climb.setup.tactic;
  let r = climb.rng;

  const medicStanding = climb.heroes.some((h, i) => !h.downed && roleOf(climb, i) === 'medic');
  const standingIds = climb.heroes.filter((h) => !h.downed).map((h) => h.id);
  const checks: DeathCheck[] = [];
  for (const h of climb.heroes) {
    if (!h.downed) continue;
    const bond = h.id === climb.setup.leader ? 0 : state.pairBonds[pairKey(h.id, climb.setup.leader)] ?? 0;
    const chance = saveChance({ medicStanding, bond, tactic });
    let check: DeathCheck;
    [check, r] = rollDeathCheck(h.id, chance, r);
    checks.push(check);
  }

  const cameBack = climb.heroes.filter((h) => !h.downed || checks.some((k) => k.id === h.id && k.survived));
  // A party that turned back before a single round has seen nothing and earned nothing.
  const fought = climb.round >= 1;
  let mvp: string | null = null;
  let best = -1;
  for (const h of fought ? [...cameBack].sort((a, b) => a.slot - b.slot) : []) {
    if (h.damageDealt > best) {
      best = h.damageDealt;
      mvp = h.id;
    }
  }

  const cleared = climb.cleared;
  const firstClear = cleared && floor.number > state.highestFloor;
  // Experience is paid for a cleared floor only, so turning back can never be farmed.
  let xpEach = cleared ? floor.rewards.xp : 0;
  if (tactic === 'cautious') xpEach = Math.round(xpEach * 0.8);
  const xp: Record<string, number> = {};
  for (const h of cameBack) xp[h.id] = xpEach;

  return {
    floor: floor.number,
    cleared,
    retreated: climb.retreated,
    standing: standingIds,
    checks,
    mvp,
    xp,
    grit: cleared ? (firstClear ? floor.rewards.grit : Math.floor(floor.rewards.grit / 2)) : 0,
    keystones: firstClear ? floor.rewards.keystones : 0,
    revealsFloor: fought && cameBack.length > 0,
    hiddenFlag: cleared && climb.scratch.hiddenMet === 1 ? floor.hidden.flag : null,
    firstClear,
  };
}

export function applyClimb(state: GameState, outcome: ClimbOutcome, partyNames: string[]): GameState {
  const s = clone(state);
  let r: RngState = nextFloat(s.rng)[1];

  const passed = outcome.checks.filter((k) => k.survived).map((k) => k.id);
  const deadIds = outcome.checks.filter((k) => !k.survived).map((k) => k.id);
  const cameBack = [...outcome.standing, ...passed];
  const deadHeroes = deadIds.map((id) => s.roster.find((h) => h.id === id)).filter((h): h is HeroState => !!h);

  // The dead leave the roster for the ossuary.
  for (const h of deadHeroes) {
    const record: DeadRecord = {
      id: h.id, name: h.name, named: h.named, star: h.star, birthStar: h.birthStar,
      cause: 'floor', floor: outcome.floor, party: [...partyNames], order: s.ossuary.length + 1,
    };
    s.ossuary.push(record);
    if (h.named && !s.everOwned.includes(h.id)) s.everOwned.push(h.id);
  }
  s.roster = s.roster.filter((h) => !deadIds.includes(h.id));

  const deaths = deadHeroes.length;
  s.roster = s.roster.map((hero) => {
    if (!cameBack.includes(hero.id)) {
      // Everyone on the Plinth learns who did not come home, whether they climbed or not.
      if (!hero.named || deaths === 0) return hero;
      return { ...hero, memory: [...hero.memory, ...deadHeroes.map((d) => `${d.name} is dead. Floor ${outcome.floor}.`)] };
    }
    let h: HeroState;
    [h, r] = gainXp(hero, outcome.xp[hero.id] ?? 0, r);
    // Only a cleared floor counts as a climb survived, so turning back cannot be farmed either.
    h = { ...h, survivedClimbs: h.survivedClimbs + (outcome.cleared ? 1 : 0), memory: [...h.memory] };
    if (passed.includes(h.id)) h.scars += 1;
    let morale = h.morale - 15 * deaths;
    if (outcome.cleared && deaths === 0) morale += 5;
    if (outcome.cleared && outcome.mvp === h.id) morale += 5;
    h.morale = Math.min(100, Math.max(0, morale));
    // The best of a first clear also grows a step closer to the Master.
    if (outcome.firstClear && outcome.mvp === h.id && h.named) h.bond = Math.min(5, h.bond + 1);
    for (const d of deadHeroes) h.memory.push(`${d.name} is dead. Floor ${outcome.floor}.`);
    return h;
  });

  if (outcome.cleared) {
    const back = cameBack.filter((id) => s.roster.some((h) => h.id === id));
    for (let a = 0; a < back.length; a++) {
      for (let b = a + 1; b < back.length; b++) {
        const key = pairKey(back[a], back[b]);
        s.pairBonds[key] = Math.min(3, (s.pairBonds[key] ?? 0) + 1);
      }
    }
    if (outcome.floor > s.highestFloor) s.highestFloor = outcome.floor;
  }
  if (outcome.revealsFloor && !s.floorsKnown.includes(outcome.floor)) s.floorsKnown.push(outcome.floor);
  s.grit += outcome.grit;
  s.keystones += outcome.keystones;
  if (outcome.hiddenFlag && !s.flags.includes(outcome.hiddenFlag)) s.flags.push(outcome.hiddenFlag);
  s.rng = r;
  return s;
}

// ----- a plain duel, for tests -----------------------------------------------

export function duel(a: HeroState, b: HeroState, rng: RngState): { winner: string; rounds: number } {
  let r = rng;
  const side = [a, b].map((h) => ({
    id: h.id,
    hp: maxHpOf(h),
    maxHp: maxHpOf(h),
    atk: h.role === 'caster' ? h.stats.intelligence : h.stats.strength,
    power: MOVES[h.role][0].kind === 'attack' ? MOVES[h.role][0].power : 1.8,
    sta: h.stats.stamina,
    agi: h.stats.agility,
  }));
  let rounds = 0;
  while (side[0].hp > 0 && side[1].hp > 0 && rounds < 200) {
    rounds += 1;
    let ta: number;
    let tb: number;
    [ta, r] = nextFloat(r);
    [tb, r] = nextFloat(r);
    const order = side[0].agi + ta >= side[1].agi + tb ? [0, 1] : [1, 0];
    for (const i of order) {
      const me = side[i];
      const foe = side[1 - i];
      if (me.hp <= 0) continue;
      let hit: number;
      [hit, r] = nextFloat(r);
      if (hit < hitChance(me.agi, foe.agi)) foe.hp -= damage(me.atk, me.power, foe.sta);
      if (foe.hp <= 0) break;
    }
  }
  let winner: string;
  if (side[1].hp <= 0) winner = side[0].id;
  else if (side[0].hp <= 0) winner = side[1].id;
  else winner = side[0].hp / side[0].maxHp >= side[1].hp / side[1].maxHp ? side[0].id : side[1].id;
  return { winner, rounds };
}
