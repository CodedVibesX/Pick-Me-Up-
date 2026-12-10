// The fight on a floor of the Prop. It is a log the player watches, never an action game.
// Every function here is pure: it copies what it is given and never changes it.
// All randomness goes through the rng carried in the climb or the game state.

import { castById } from '../data/cast';
import { HALLMARKS, type HeroMod, type PartyMod } from '../data/hallmarks';
import { SEASONED_LINES, fillLine, joinedLate, passesOn, playOf, type SkillPlay } from '../data/skills';
import { pairKey, refusalReason } from './bonds';
import { heroMod, markSource, partyGiver, partyModsOf, partyMod } from './fightMods';
import { ENEMIES, RULE_LINES, floorByNumber, type EnemyDef, type FloorDef, type StageDef } from './floors';
import { gainXp, maxHpOf } from './leveling';
import { nextFloat, nextInt } from './rng';
import {
  SEASONED, braceAt, doorRest, growthAwake, holdTurns, isSeasoned, knotKeep, rankWeight, saveBonus, softenCut, watchRounds,
} from './skillGrowth';
import type {
  ClimbEnemy, ClimbHero, ClimbOutcome, ClimbSetup, ClimbSkill, ClimbState, DeadRecord, DeathCheck,
  GameState, HeroState, LogLine, Order, RngState, Role, SkillEffect, Tactic,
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

// ----- a second clear ----------------------------------------------------------
// The three rules of a clear of a floor that was already cleared, in one place.

/** The share of the floor's Grit that a second clear pays. */
export const REPEAT_GRIT_SHARE = 0;
/** The share of the floor's experience that a hero above the floor's level line takes from a second clear. */
export const REPEAT_XP_ABOVE_LINE = 0;
/** Whether a second clear grows a bond between two heroes who came home. */
export const REPEAT_GROWS_BONDS = false;

const ORDER_ROUNDS = 3;
/** What going first adds to a hero's place in the turn order: more than a scout's lead and the Press's in the dark. */
const FIRST_AHEAD = 4000;
const WARD_DEFENCE = 8;

// ----- small helpers ---------------------------------------------------------

function clone<T>(x: T): T {
  return JSON.parse(JSON.stringify(x)) as T;
}

function cap(s: string): string {
  return s.length ? s[0].toUpperCase() + s.slice(1) : s;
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

/** The stage being played: the second stage once it has begun, otherwise the floor's own fields. */
function stageOf(c: ClimbState): StageDef {
  const floor = floorOf(c);
  return c.stage === 2 && floor.second ? floor.second : floor;
}

/** The round counted from the start of the stage being played. On a floor with one stage it is the round. */
export function stageRound(c: ClimbState): number {
  return c.round - (c.stageStart ?? 0);
}

/** A floor whose climb can stop and wait for the Master: one with a keeper or a second stage. */
export function canPause(floor: FloorDef): boolean {
  const groups = [...floor.enemies, ...(floor.second?.enemies ?? [])];
  return !!floor.second || groups.some((g) => !!ENEMIES[g.kind]?.charge);
}

/** A round limit under this many rounds is told in the log, so no climb ends on a count nobody heard. */
export const TOLD_LIMIT = 20;

/** Every floor fell back after this many rounds before floors had limits of their own. */
export const OLD_ROUND_LIMIT = 30;

/**
 * The round limit of the stage being played, as it stood when that stage began. It is kept in the climb, so the
 * count the log told the party stays true whatever a later build does to the floor. A climb saved by a build from
 * before floors had limits of their own never heard a count, and keeps the old limit.
 */
export function roundLimit(c: ClimbState): number {
  const kept = c.scratch.limit;
  return typeof kept === 'number' && kept > 0 ? kept : OLD_ROUND_LIMIT;
}

/**
 * The count of stage rounds after which this stage ends by itself, when the party should hear it: the way out of
 * an escape, or a round limit under TOLD_LIMIT. Null when neither applies. An escape that closes first wins.
 */
export function stageLimit(stage: StageDef, maxRounds: number = stage.maxRounds): { rounds: number; escape: boolean } | null {
  const way = stage.mission === 'escape' && (stage.roundsTarget ?? 0) > 0 ? stage.roundsTarget! : 0;
  if (way > 0 && way <= maxRounds) return { rounds: way, escape: true };
  if (maxRounds < TOLD_LIMIT) return { rounds: maxRounds, escape: false };
  return null;
}

/** The plain line that tells the party how long the stage gives them, said as the stage begins. */
export function limitLine(limit: { rounds: number; escape: boolean }): string {
  return limit.escape
    ? `The way out stays open for ${limit.rounds} rounds.`
    : `The party can stay ${limit.rounds} rounds here. Then it has to fall back.`;
}

/** The plain warning at the end of the round that leaves two rounds. */
export function limitWarn(limit: { rounds: number; escape: boolean }): string {
  return limit.escape ? 'Two rounds are left before the way out closes.' : 'Two rounds are left. Then the party has to fall back.';
}

/** Does a keeper's charge fall on this stage round? Never before the third. */
function chargeRound(def: EnemyDef, sr: number): boolean {
  return !!def.charge && sr >= 3 && sr % def.charge.every === 0;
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
  // An enemy of a second stage is named only once that stage is known.
  const known = e.stage === 2 ? num(c, 'known2') : c.scratch.known;
  return known === 1 ? e.name : defOf(e).vague;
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

/** A number the resolver keeps between rounds. A climb saved before a number existed reads it as 0. */
function num(c: ClimbState, key: string): number {
  return c.scratch[key] ?? 0;
}

// ----- a hero's own skills ---------------------------------------------------

/** One of a hero's own skills, with what it does and what the log says. */
interface Own {
  skill: ClimbSkill;
  effect: SkillEffect;
  play: SkillPlay;
}

/** The skills this hero brought to this climb that do something in a fight. */
function kitOf(c: ClimbState, i: number): Own[] {
  const out: Own[] = [];
  for (const skill of c.heroes[i].skills ?? []) {
    const play = playOf(skill.id);
    if (play) out.push({ skill, effect: play.effect, play });
  }
  return out;
}

/** What a skill's rank adds to its numbers: a tenth for each rank to 5, a twentieth for each rank past it. */
function ranked(skill: ClimbSkill): number {
  return rankWeight(skill.rank);
}

/**
 * The rank a skill's rank table and seasoned effect read. Both wake once floor 6 is cleared: before that, and in a
 * climb saved by an older build, which has no growth number, every skill reads as rank 1 here and acts as it always has.
 */
function tableRank(c: ClimbState, skill: ClimbSkill): number {
  return num(c, 'growth') > 0 ? skill.rank : 1;
}

/** True if this skill has its seasoned second effect in this climb. */
function seasoned(c: ClimbState, skill: ClimbSkill): boolean {
  return isSeasoned(tableRank(c, skill));
}

/** A keeper is a shape with a heavy blow of its own. A seasoned stagger takes no more turns from one. */
function isKeeper(e: ClimbEnemy): boolean {
  return !!defOf(e).charge;
}

/**
 * How much more an enemy left open by a seasoned strike takes from the next hero's blow this round. The opening is
 * spent by that blow. Exactly 1 when nothing has left it open.
 */
function takeOpen(c: ClimbState, e: number): number {
  if (num(c, `e${e}_open`) <= 0) return 1;
  c.scratch[`e${e}_open`] = 0;
  return 1 + SEASONED.strike;
}

/** What is left of a blow on a watcher with a seasoned watch, while the watch lasts. Exactly the blow otherwise. */
function watchEased(c: ClimbState, i: number, dmg: number): number {
  if (num(c, 'watchEase') <= 0 || num(c, 'watchLeft') <= 0 || num(c, 'watchBy') !== i) return dmg;
  return Math.max(1, Math.round(dmg * (1 - SEASONED.watch)));
}

/**
 * Can a once a climb skill still fire? Not if this hero has used it, and not if anyone in the party has used
 * the same skill id. Two heroes who hold one shared skill get one use of it between them, so a party of
 * kit heroes is about as safe as a party is today. Different ids never block each other.
 */
function onceLeft(c: ClimbState, own: Own): boolean {
  return own.skill.used === 0 && !c.heroes.some((h) => (h.skills ?? []).some((s) => s.id === own.skill.id && s.used > 0));
}

/** Notes a use. The first use of a skill nobody has seen gets one more line in the log. */
function noteUse(c: ClimbState, i: number, own: Own): void {
  own.skill.used += 1;
  if (own.skill.hidden && own.skill.used === 1 && own.play.first) {
    log(c, { kind: 'scene', actor: c.heroes[i].id, text: fillLine(own.play.first, { name: c.heroes[i].name }) });
  }
}

// ----- the five written skills that joined the fight later ----------------------
// None of them is a move a hero picks on their turn. Each reads a number in scratch that is 0 in a climb saved by an
// older build, and such a climb never copied these skills in, so it plays as it always has.

/** The first hero standing who holds a skill of this kind, and that skill, or null. */
function holderOf(c: ClimbState, kind: SkillEffect['kind']): { i: number; own: Own } | null {
  for (const i of standing(c)) {
    const own = kitOf(c, i).find((o) => o.effect.kind === kind);
    if (own) return { i, own };
  }
  return null;
}

/**
 * A longer stay: the rounds a holder standing as a stage begins adds to its limit, with the log line, or 0.
 * Two holders do not add up: the first one standing gives it.
 */
function endureRounds(c: ClimbState): number {
  const by = holderOf(c, 'endure');
  if (!by || by.own.effect.kind !== 'endure') return 0;
  const rounds = by.own.effect.rounds;
  log(c, { kind: 'skill', actor: c.heroes[by.i].id, text: fillLine(by.own.play.line, { name: c.heroes[by.i].name, n: rounds }) });
  noteUse(c, by.i, by.own);
  return rounds;
}

/** True while no hero's blow can miss: the first rounds of a second stage, if a holder stood at the break. */
function sureBlows(c: ClimbState): boolean {
  const sr = stageRound(c);
  return c.stage === 2 && sr >= 1 && sr <= num(c, 'steady');
}

/**
 * Once a climb, the first blow of a quarter of someone's full health or more is caught by a standing ally who holds
 * a soften, and most of it does not land. A keeper's heavy blow counts. Exactly the blow otherwise.
 */
function softened(c: ClimbState, i: number, dmg: number): number {
  const h = c.heroes[i];
  if (dmg < h.maxHp * 0.25) return dmg;
  for (const k of standing(c)) {
    if (k === i) continue;
    const own = kitOf(c, k).find((o) => o.effect.kind === 'soften' && onceLeft(c, o));
    if (!own || own.effect.kind !== 'soften') continue;
    const out = Math.max(1, Math.round(dmg * (1 - softenCut(own.effect.cut, own.skill.rank))));
    log(c, { kind: 'skill', actor: c.heroes[k].id, target: h.id, text: fillLine(own.play.line, { name: c.heroes[k].name, target: h.name }) });
    noteUse(c, k, own);
    return out;
  }
  return dmg;
}

/** The hero holding the door, while it holds, or -1. The number is the holder's index plus one, so 0 means nobody. */
function doorHolder(c: ClimbState): number {
  const by = num(c, 'doorBy') - 1;
  if (by < 0 || num(c, 'doorLeft') <= 0 || !c.heroes[by] || c.heroes[by].downed) return -1;
  return by;
}

/** Moving before the Press: every hero gets this much ahead in the turn order, more than any other lead. */
const DRIP_AHEAD = 10000;

/** How much more a marked enemy takes from a hero's blow. */
function markedMult(c: ClimbState, e: number): number {
  return num(c, `e${e}_mark`) > 0 ? 1 + num(c, `e${e}_bonus`) : 1;
}

/** What is left of a blow on this hero while the front row is in step. */
function guarded(c: ClimbState, i: number, dmg: number): number {
  if (num(c, 'guardLeft') <= 0) return dmg;
  if (c.heroes[i].slot > 1) {
    // A seasoned guard covers the back row too, with part of the cut.
    if (num(c, 'guardBack') <= 0) return dmg;
    return Math.max(1, Math.round(dmg * (1 - num(c, 'guardCut') * SEASONED.guard)));
  }
  return Math.max(1, Math.round(dmg * (1 - num(c, 'guardCut'))));
}

// ----- hallmarks and Low Mood in the fight ------------------------------------
// The numbers are built by partyModsOf when the climb starts and read here through heroMod and partyMod.
// Each read is neutral at 0, so a climb with no such numbers plays exactly as it always has.

/** The flag a save keeps once a hero's hallmark has shown itself on a result card. */
export function markFlag(heroId: string, id: string): string {
  return `mark.${heroId}.${id}`;
}

/** The hallmark of hero i that gives this number on this climb's floor, or null. */
function sourceOf(c: ClimbState, i: number, scope: 'hero' | 'party', name: HeroMod | PartyMod) {
  return markSource(c, i, scope, name, floorOf(c).rule, HALLMARKS);
}

/** The first time a hallmark changes something in a climb, the log says its line once and its holder keeps a note of it. */
function noteMark(c: ClimbState, i: number, scope: 'hero' | 'party', name: HeroMod | PartyMod): void {
  const def = sourceOf(c, i, scope, name);
  if (!def) return;
  const h = c.heroes[i];
  if ((h.marksUsed ?? []).includes(def.id)) return;
  h.marksUsed = [...(h.marksUsed ?? []), def.id];
  log(c, { kind: 'scene', actor: h.id, text: fillLine(def.line, { name: h.name }) });
}

/** Notes the hallmark behind a party number, if one of the party gives it. */
function notePartyMark(c: ClimbState, name: PartyMod): void {
  const by = partyGiver(c, name);
  if (by >= 0) noteMark(c, by, 'party', name);
}

/** True if hero i does not join a Focus order. */
function holdsBack(c: ClimbState, i: number): boolean {
  return heroMod(c, i, 'holdBack') > 0;
}

/** A hero's own blow: soft takes tenths off it, outPlus adds hundredths. Exactly the plain blow when both are 0. */
function ownBlow(c: ClimbState, i: number, attack: number, power: number, defence: number, mult: number): number {
  const plain = damage(attack, power, defence, mult);
  const soft = heroMod(c, i, 'soft');
  const plus = heroMod(c, i, 'outPlus');
  if (soft === 0 && plus === 0) return plain;
  const dmg = damage(attack, power, defence, mult * Math.max(0, 1 - soft / 10 + plus / 100));
  if (dmg !== plain) {
    if (soft !== 0) noteMark(c, i, 'hero', 'soft');
    if (plus !== 0) noteMark(c, i, 'hero', 'outPlus');
  }
  return dmg;
}

/**
 * What is left of an enemy's blow on hero i: takenCut takes hundredths off any blow, and on a keeper's heavy blow
 * chargeCut and the party's chargeEase take theirs too. Never more than nine tenths off, never under 1.
 * Exactly the blow when every cut is 0.
 */
function takenBlow(c: ClimbState, i: number, dmg: number, heavy: boolean): number {
  const own = heroMod(c, i, 'takenCut');
  const charge = heavy ? heroMod(c, i, 'chargeCut') : 0;
  const party = heavy ? partyMod(c, 'chargeEase') : 0;
  const cut = own + charge + party;
  if (cut === 0) return dmg;
  const out = Math.max(1, Math.round(dmg * (1 - Math.min(90, cut) / 100)));
  if (out !== dmg) {
    if (own !== 0) noteMark(c, i, 'hero', 'takenCut');
    if (charge !== 0) noteMark(c, i, 'hero', 'chargeCut');
    if (party !== 0) notePartyMark(c, 'chargeEase');
  }
  return out;
}

// ----- starting a climb ------------------------------------------------------

/**
 * The enemies of one stage. Keys go on from the keys already used, so no key repeats in a climb.
 * Names count from 1 within the stage.
 */
function enemiesOf(groups: StageDef['enemies'], before: ClimbEnemy[], second: boolean): ClimbEnemy[] {
  const out: ClimbEnemy[] = [];
  for (const group of groups) {
    const def = ENEMIES[group.kind];
    const used = [...before, ...out].filter((e) => kindOf(e.key) === def.kind).length;
    for (let n = 1; n <= group.count; n++) {
      const name = group.count > 1 ? `${def.singular} ${n}` : `the ${def.singular}`;
      const e: ClimbEnemy = { key: `${def.kind}_${used + n}`, name, hp: def.hp, maxHp: def.hp, alive: true };
      if (second) e.stage = 2;
      out.push(e);
    }
  }
  return out;
}

/** The list of the Press as the log names it, such as "6 Drips, the Sounder". */
function pressList(groups: StageDef['enemies']): string {
  return groups.map((g) => {
    const d = ENEMIES[g.kind];
    return g.count > 1 ? `${g.count} ${d.plural}` : `the ${d.singular}`;
  }).join(', ');
}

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
    // A support job keeps a hero off the Prop.
    if (hero.job === 'cook') throw new Error(`${hero.name} is the cook and stays on the Plinth.`);
    if (hero.hurt) throw new Error(`${hero.name} is hurt and cannot go up today.`);
    // A refusal is never overridden and the place is never quietly filled.
    const refusal = refusalReason(hero);
    if (refusal) throw new Error(refusal);
    members.push(hero);
  }
  if (!ids.includes(setup.leader)) throw new Error('The leader is not in the party.');
  const leader = members.find((h) => h.id === setup.leader)!;
  if (!leader.named) throw new Error('The leader must be a named hero.');
  if (floor.rule === 'narrow' && setup.slots[0] !== '' && setup.slots[1] !== '') throw new Error(`Floor ${floor.number} is narrow. Only one can stand in front.`);

  // What hallmarks and Low Mood bring to this fight, in party order. Nothing at all before floor 6 is cleared.
  const party = setup.slots.flatMap((id, slot) => (id === '' ? [] : [{ hero: members.find((h) => h.id === id)!, slot }]));
  const mods = partyModsOf(state, party, floor);
  const limitPlus = mods.scratch.p_limitPlus ?? 0;
  const steepEase = floor.rule === 'steep' && (mods.scratch.p_steepEase ?? 0) > 0;

  const scratch: Record<string, number> = {
    known: state.floorsKnown.includes(floor.number) ? 1 : 0,
    focusEnemy: -1, focusLeft: 0, coverHero: -1, coverLeft: 0, heldHero: -1, heldLeft: 0,
    ward: floor.wardHp ?? 0, wardMax: floor.wardHp ?? 0,
    points: 0, hold: 0, landing: 0, coverUsed: 0, anyDowned: 0, hiddenMet: 0, timedOut: 0,
    limit: floor.maxRounds + limitPlus,
    guardLeft: 0, guardCut: 0, watchBy: -1, watchFor: -1, watchLeft: 0, braceLeft: 0,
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
    // The hero's own skills are copied in now, so nothing outside can change a fight under way.
    const native = hero.named ? (castById(hero.id)?.skills ?? []).map((s) => s.id) : [];
    const skills: ClimbSkill[] = [
      // One of the five skills that joined the fight later comes only if the hero holds it, as every hero who has one does.
      ...native.filter((id) => playOf(id) && (!joinedLate(id) || id in hero.skillRanks)).map((id) => ({ id, rank: hero.skillRanks[id] ?? 1, hidden: !(id in hero.skillRanks), used: 0 })),
      // Only kinds a binding can pass come from what was taken on, so the five written skills that joined later never do.
      ...hero.inherited.filter((p) => passesOn(p.id) && !native.includes(p.id)).map((p) => ({ id: p.id, rank: 1, hidden: false, used: 0 })),
    ];
    // On a steep floor everyone arrives short of breath, unless someone in the party eases the way up.
    const hp = floor.rule === 'steep' && !steepEase ? Math.max(1, Math.floor(maxHp * 0.85)) : maxHp;
    const climber: ClimbHero = { id: hero.id, name: hero.name, slot, hp, maxHp, downed: false, damageDealt: 0, skills };
    if (mods.marks[i].length > 0) climber.marks = [...mods.marks[i]];
    heroes.push(climber);
  });
  // The numbers go in after the hero numbers above, and only those that are not 0.
  Object.assign(scratch, mods.scratch);
  // Once floor 6 is cleared, skills' rank tables and seasoned effects act. Only then is the number written.
  if (growthAwake(state)) scratch.growth = 1;

  const enemies = enemiesOf(floor.enemies, [], false);
  scratch.killableStart = enemies.filter((e) => defOf(e).killable).length;
  // Whether the second stage of a boss floor is known. Only such a floor carries the number.
  if (floor.second) scratch.known2 = (state.stagesKnown ?? []).includes(floor.number) ? 1 : 0;

  // The climb's dice come from the game's dice, stirred by the floor number.
  const [, stepped] = nextFloat(state.rng);
  const rng: RngState = { s: (stepped.s ^ Math.imul(floor.number, 0x9e3779b9)) | 0 };

  const climb: ClimbState = {
    setup: clone(setup), rng, round: 0, heroes, enemies, ordersLeft: ORDERS_PER_CLIMB, log: [],
    done: false, cleared: false, retreated: false, scratch,
  };

  log(climb, { kind: 'scene', text: `The party climbs the Prop to floor ${floor.number}, ${floor.name}.` });
  log(climb, { kind: 'scene', text: `The task: ${floor.sentence}` });
  // Someone who sets an easy pace makes the stay longer. The count the log tells is the longer one. The way out of
  // an escape is not a stay, so it is not lengthened.
  scratch.limit += endureRounds(climb);
  const limit = stageLimit(floor, scratch.limit);
  if (limit) log(climb, { kind: 'scene', text: limitLine(limit) });
  if (scratch.known === 1) {
    log(climb, { kind: 'scene', text: `The Press waits here: ${pressList(floor.enemies)}.` });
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
  // Hallmarks that change the climb before the first round say so now: a longer stay, an easy way up, a lifted heart.
  if (limitPlus !== 0) notePartyMark(climb, 'limitPlus');
  if (steepEase) notePartyMark(climb, 'steepEase');
  if (mods.lifted >= 0) noteMark(climb, mods.lifted, 'party', 'noLow');
  heroes.forEach((h, i) => {
    if (mods.low[i]) log(climb, { kind: 'scene', actor: h.id, text: `${h.name} has little heart today.` });
  });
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
      // Whoever holds back says so once for this order, and goes on picking their own targets.
      for (const k of standing(c)) {
        if (!holdsBack(c, k)) continue;
        log(c, { kind: 'scene', actor: c.heroes[k].id, text: `${c.heroes[k].name} holds back.` });
        noteMark(c, k, 'hero', 'holdBack');
      }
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
    case 'fallBack':
      // Handled by stepClimb, since it costs no order.
      return;
  }
}

// ----- one round -------------------------------------------------------------

function knockDown(c: ClimbState, i: number): void {
  const h = c.heroes[i];
  h.hp = 0;
  h.downed = true;
  c.scratch.anyDowned = 1;
  if (c.scratch.coverHero === i) c.scratch.coverLeft = 0;
  // Nobody stands watch from the floor, and nobody watches over the fallen.
  if (num(c, 'watchBy') === i || num(c, 'watchFor') === i) c.scratch.watchLeft = 0;
  // Nobody holds a door from the floor.
  if (num(c, 'doorBy') === i + 1) c.scratch.doorLeft = 0;
  log(c, { kind: 'down', actor: h.id, text: `${h.name} goes down.`, expression: 'sad' });

  // Once a climb, someone standing can reach the fallen. It does not get them up. It helps them come home.
  for (const k of standing(c)) {
    const reach = kitOf(c, k).find((own) => own.effect.kind === 'save' && onceLeft(c, own));
    if (!reach) continue;
    c.scratch[`h${i}_saved`] = 1;
    // A save of a higher rank adds to each roll of the death check of the one it reached.
    const plus = saveBonus(tableRank(c, reach.skill));
    if (plus > 0) c.scratch[`h${i}_savePlus`] = plus;
    log(c, { kind: 'skill', actor: c.heroes[k].id, target: h.id, text: fillLine(reach.play.line, { name: c.heroes[k].name, target: h.name }) });
    noteUse(c, k, reach);
    break;
  }
}

/**
 * The line when a brace holds someone up. It comes from the held line of the brace its maker used.
 * A climb saved before braceBy existed, or a brace with no held line, prints the words the game has always printed.
 */
function heldText(c: ClimbState, who: string): string {
  const by = num(c, 'braceBy');
  const k = by > 0 ? c.heroes.findIndex((x) => x.slot === by - 1) : -1;
  const brace = k >= 0 ? kitOf(c, k).find((o) => o.effect.kind === 'brace' && o.skill.used > 0 && o.play.held) : undefined;
  if (!brace?.play.held) return `${who} should be down. The ruled line holds.`;
  return fillLine(brace.play.held, { name: c.heroes[k].name, target: who });
}

function hurtHero(c: ClimbState, i: number, dmg: number, enemyIdx: number, text: string): void {
  const h = c.heroes[i];
  const hard = dmg >= h.maxHp * 0.25;
  // A hurt line names the hurt hero as actor, so the screen shows that portrait.
  const line: Omit<LogLine, 'round'> = {
    kind: 'hurt', actor: h.id, target: c.enemies[enemyIdx].key,
    text: hard ? `${text} A hard hit.` : text,
  };
  if (hard) line.expression = 'surprised';
  log(c, line);

  if (h.hp - dmg <= 0) {
    // A ruled line across the floor: while it holds, nobody falls.
    if (num(c, 'braceLeft') > 0) {
      h.hp = 1;
      log(c, { kind: 'scene', actor: h.id, text: heldText(c, h.name) });
      return;
    }
    // A knot tied before the climb: once, it keeps someone else on their feet.
    for (const k of standing(c)) {
      if (k === i) continue;
      const knot = kitOf(c, k).find((own) => own.effect.kind === 'knot' && onceLeft(c, own));
      if (!knot) continue;
      // A knot of a higher rank keeps a little more of them on their feet.
      h.hp = knotKeep(tableRank(c, knot.skill), h.maxHp);
      log(c, { kind: 'skill', actor: c.heroes[k].id, target: h.id, text: fillLine(knot.play.line, { name: c.heroes[k].name, target: h.name }) });
      noteUse(c, k, knot);
      return;
    }
  }
  h.hp = Math.max(0, h.hp - dmg);
  if (h.hp <= 0) knockDown(c, i);
}

function heroPickTarget(c: ClimbState, i: number, rng: RngState): [number, RngState] {
  const live = liveKillable(c);
  const f = c.scratch.focusEnemy;
  if (c.scratch.focusLeft > 0 && f >= 0 && c.enemies[f].alive) {
    // A hero who holds back does not join a Focus order, and picks as if none were given.
    if (!holdsBack(c, i)) return [f, rng];
    noteMark(c, i, 'hero', 'holdBack');
  }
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

/** Heals the most hurt ally, with Mend or with one of the hero's own ways. */
function healAlly(c: ClimbState, i: number, ally: number, own: Own | null, mend: Move): void {
  const h = c.heroes[i];
  const a = c.heroes[ally];
  const power = own && own.effect.kind === 'heal' ? own.effect.power * ranked(own.skill) : mend.power;
  let given = Math.round(stat(c, i, 'int') * power);
  // A healer's own numbers add hundredths to what they give.
  const plus = heroMod(c, i, 'healPlus');
  if (plus !== 0) {
    const more = Math.max(0, Math.round(stat(c, i, 'int') * power * (1 + plus / 100)));
    if (more !== given) noteMark(c, i, 'hero', 'healPlus');
    given = more;
  }
  // In standing water every heal gives back less: three tenths go, or only a sixth if someone in the party eases it.
  if (floorOf(c).rule === 'flooded') {
    if (partyMod(c, 'floodEase') > 0) {
      given = Math.max(1, Math.floor(given * (5 / 6)));
      notePartyMark(c, 'floodEase');
    } else {
      given = Math.max(1, Math.floor(given * 0.7));
    }
  }
  const amount = Math.min(a.maxHp - a.hp, given);
  a.hp += amount;
  const whom = ally === i ? 'their own wounds' : a.name;
  // On a flooded floor the log says so, so the rule can be seen at work.
  const wet = floorOf(c).rule === 'flooded' ? ' The water takes part of it.' : '';
  if (!own) {
    log(c, { kind: 'skill', actor: h.id, target: a.id, text: `${h.name} ${mend.verb} ${whom} for ${amount}.${wet}` });
    return;
  }
  log(c, { kind: 'skill', actor: h.id, target: a.id, text: fillLine(own.play.line, { name: h.name, target: whom, n: amount }) + wet });
  noteUse(c, i, own);
  // A seasoned heal has some left over for the next most hurt one standing.
  if (!seasoned(c, own.skill)) return;
  let next = -1;
  for (const k of standing(c)) {
    if (k === ally || c.heroes[k].hp >= c.heroes[k].maxHp) continue;
    if (next < 0 || c.heroes[k].hp / c.heroes[k].maxHp < c.heroes[next].hp / c.heroes[next].maxHp) next = k;
  }
  if (next < 0) return;
  const b = c.heroes[next];
  const extra = Math.min(b.maxHp - b.hp, Math.max(1, Math.round(given * SEASONED.heal)));
  b.hp += extra;
  log(c, { kind: 'skill', actor: h.id, target: b.id, text: fillLine(SEASONED_LINES.heal, { name: h.name, target: next === i ? 'their own wounds' : b.name, n: extra }) });
}

/** One blow at one enemy with a role move. */
function strikeWith(c: ClimbState, i: number, move: Move, basic: boolean, rng: RngState): RngState {
  let r = rng;
  const h = c.heroes[i];
  let t: number;
  [t, r] = heroPickTarget(c, i, r);
  const enemy = c.enemies[t];
  const def = defOf(enemy);
  // While the gear holds after the break, a blow cannot miss, and no roll is made for it.
  if (!sureBlows(c)) {
    let hitRoll: number;
    [hitRoll, r] = nextFloat(r);
    if (hitRoll >= hitChance(stat(c, i, 'agi'), def.agility)) {
      log(c, { kind: 'strike', actor: h.id, target: enemy.key, text: `${h.name} goes for ${enemyLabel(c, t)} and misses.` });
      return r;
    }
  }
  const dmg = ownBlow(c, i, attackStat(c, i), move.power, def.defence, damageMult(c.setup.tactic) * markedMult(c, t) * takeOpen(c, t));
  enemy.hp = Math.max(0, enemy.hp - dmg);
  h.damageDealt += dmg;
  log(c, {
    kind: basic ? 'strike' : 'skill', actor: h.id, target: enemy.key,
    text: `${h.name} ${move.verb} ${enemyLabel(c, t)} for ${dmg}.`, expression: 'angry',
  });
  if (enemy.hp <= 0) {
    enemy.alive = false;
    log(c, { kind: 'enemyDown', actor: h.id, target: enemy.key, text: `${cap(enemyLabel(c, t))} breaks apart.` });
  }
  return r;
}

/** A hero uses one of their own skills from the weighted pick. */
function useOwn(c: ClimbState, i: number, own: Own, rng: RngState): RngState {
  let r = rng;
  const h = c.heroes[i];
  const e = own.effect;

  if (e.kind === 'guard') {
    c.scratch.guardLeft = 2;
    c.scratch.guardCut = Math.min(0.6, e.cut * ranked(own.skill));
    log(c, { kind: 'skill', actor: h.id, text: fillLine(own.play.line, { name: h.name }) });
    noteUse(c, i, own);
    // A seasoned guard covers the back row too. A guard that is not seasoned, called after one, does not.
    if (seasoned(c, own.skill)) {
      c.scratch.guardBack = 1;
      log(c, { kind: 'skill', actor: h.id, text: fillLine(SEASONED_LINES.guard, { name: h.name }) });
    } else if (num(c, 'guardBack') > 0) {
      c.scratch.guardBack = 0;
    }
    return r;
  }

  if (e.kind === 'watch') {
    const others = standing(c).filter((k) => k !== i);
    // With nobody to stand in front of, it is an ordinary blow.
    if (others.length === 0) return strikeWith(c, i, MOVES[roleOf(c, i)][0], true, r);
    let ward = others[0];
    for (const k of others) if (c.heroes[k].hp / c.heroes[k].maxHp < c.heroes[ward].hp / c.heroes[ward].maxHp) ward = k;
    c.scratch.watchBy = i;
    c.scratch.watchFor = ward;
    // A watch of a higher rank lasts longer.
    c.scratch.watchLeft = watchRounds(tableRank(c, own.skill));
    log(c, { kind: 'skill', actor: h.id, target: c.heroes[ward].id, text: fillLine(own.play.line, { name: h.name, target: c.heroes[ward].name }) });
    noteUse(c, i, own);
    // A seasoned watcher takes a little less while watching.
    if (seasoned(c, own.skill)) {
      c.scratch.watchEase = 1;
      log(c, { kind: 'skill', actor: h.id, text: fillLine(SEASONED_LINES.watch, { name: h.name }) });
    } else if (num(c, 'watchEase') > 0) {
      c.scratch.watchEase = 0;
    }
    return r;
  }

  if (e.kind === 'heal') {
    const ally = mostHurtAlly(c);
    if (ally >= 0) healAlly(c, i, ally, own, MOVES.medic[1]);
    return r;
  }

  if (e.kind !== 'strike' && e.kind !== 'stagger' && e.kind !== 'mark') return r;

  let t: number;
  [t, r] = heroPickTarget(c, i, r);
  const enemy = c.enemies[t];
  const def = defOf(enemy);
  if (!(e.kind === 'strike' && e.sure) && !sureBlows(c)) {
    let hitRoll: number;
    [hitRoll, r] = nextFloat(r);
    if (hitRoll >= hitChance(stat(c, i, 'agi'), def.agility)) {
      log(c, { kind: 'strike', actor: h.id, target: enemy.key, text: `${h.name} goes for ${enemyLabel(c, t)} and misses.` });
      return r;
    }
  }
  const dmg = ownBlow(c, i, attackStat(c, i), e.power * ranked(own.skill), def.defence, damageMult(c.setup.tactic) * markedMult(c, t) * takeOpen(c, t));
  enemy.hp = Math.max(0, enemy.hp - dmg);
  h.damageDealt += dmg;
  log(c, { kind: 'skill', actor: h.id, target: enemy.key, text: fillLine(own.play.line, { name: h.name, target: enemyLabel(c, t), n: dmg }), expression: 'angry' });
  noteUse(c, i, own);
  const ripe = seasoned(c, own.skill);
  const said = (line: string) => log(c, { kind: 'skill', actor: h.id, target: enemy.key, text: fillLine(line, { name: h.name, target: enemyLabel(c, t) }) });
  if (enemy.hp <= 0) {
    enemy.alive = false;
    log(c, { kind: 'enemyDown', actor: h.id, target: enemy.key, text: `${cap(enemyLabel(c, t))} breaks apart.` });
  } else if (e.kind === 'stagger') {
    // A seasoned stagger takes one more turn, unless the shape is a keeper.
    const more = ripe && !isKeeper(enemy) ? SEASONED.stagger : 0;
    c.scratch[`e${t}_stag`] = Math.max(num(c, `e${t}_stag`), e.turns + more);
    if (more > 0) said(SEASONED_LINES.stagger);
  } else if (e.kind === 'mark') {
    // A mark is renewed, never doubled. A seasoned mark lasts one more round.
    c.scratch[`e${t}_mark`] = 2 + (ripe ? SEASONED.mark : 0);
    c.scratch[`e${t}_bonus`] = e.bonus * ranked(own.skill);
    if (ripe) said(SEASONED_LINES.mark);
  } else if (e.kind === 'strike' && ripe) {
    // A seasoned strike leaves the shape open: the next blow on it this round lands a little harder.
    c.scratch[`e${t}_open`] = 1;
    said(SEASONED_LINES.strike);
  }
  return r;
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
  // Once the door has held, its holder is spent and loses turns.
  if (num(c, 'doorBy') === i + 1 && num(c, 'doorLeft') <= 0 && num(c, 'doorRest') > 0) {
    c.scratch.doorRest = num(c, 'doorRest') - 1;
    const door = kitOf(c, i).find((o) => o.effect.kind === 'door');
    log(c, { kind: 'scene', actor: h.id, text: fillLine(door?.play.spent ?? '{name} is spent and does nothing.', { name: h.name }) });
    return r;
  }
  const moves = MOVES[role];
  const own = kitOf(c, i);

  // Once a climb, a skill can take the whole turn when the party needs it.
  if (own.length > 0) {
    const worst = Math.min(...standing(c).map((k) => c.heroes[k].hp / c.heroes[k].maxHp));
    const brace = own.find((o) => o.effect.kind === 'brace' && onceLeft(c, o));
    // A brace already holding this round makes a second one pointless, so it waits for a later round.
    // A brace of a higher rank is laid a little sooner.
    if (brace && worst < braceAt(tableRank(c, brace.skill)) && num(c, 'braceLeft') <= 0) {
      c.scratch.braceLeft = 1;
      // Who laid the brace, as party slot plus one, so the right words print when it holds someone up.
      c.scratch.braceBy = h.slot + 1;
      log(c, { kind: 'skill', actor: h.id, text: fillLine(brace.play.line, { name: h.name }) });
      noteUse(c, i, brace);
      return r;
    }
    const hold = own.find((o) => o.effect.kind === 'stagger' && o.effect.power === 0 && onceLeft(c, o));
    const live = liveKillable(c);
    if (hold && hold.effect.kind === 'stagger' && worst < 0.5 && live.length > 0) {
      let big = live[0];
      for (const e of live) if (c.enemies[e].hp > c.enemies[big].hp) big = e;
      // A hold of a higher rank takes one more turn. A seasoned one takes one more again, unless the shape is a keeper.
      const more = seasoned(c, hold.skill) && !isKeeper(c.enemies[big]) ? SEASONED.stagger : 0;
      c.scratch[`e${big}_stag`] = Math.max(num(c, `e${big}_stag`), holdTurns(hold.effect.turns, tableRank(c, hold.skill)) + more);
      log(c, { kind: 'skill', actor: h.id, target: c.enemies[big].key, text: fillLine(hold.play.line, { name: h.name, target: enemyLabel(c, big) }) });
      if (more > 0) log(c, { kind: 'skill', actor: h.id, target: c.enemies[big].key, text: fillLine(SEASONED_LINES.stagger, { name: h.name, target: enemyLabel(c, big) }) });
      noteUse(c, i, hold);
      return r;
    }
    // Holding the door: when someone else is under half, every single blow meant for the others lands on the holder
    // for a few rounds. It takes the whole turn.
    const door = own.find((o) => o.effect.kind === 'door' && onceLeft(c, o));
    const others = standing(c).filter((k) => k !== i);
    const worstOther = Math.min(...others.map((k) => c.heroes[k].hp / c.heroes[k].maxHp));
    if (door && door.effect.kind === 'door' && others.length > 0 && worstOther < 0.5 && live.length > 0) {
      c.scratch.doorBy = i + 1;
      c.scratch.doorLeft = door.effect.rounds;
      // A door of a higher rank leaves its holder less spent.
      c.scratch.doorRest = doorRest(door.effect.rest, tableRank(c, door.skill));
      log(c, { kind: 'skill', actor: h.id, text: fillLine(door.play.line, { name: h.name }) });
      noteUse(c, i, door);
      return r;
    }
  }

  const heals = own.filter((o) => o.effect.kind === 'heal');
  const ally = mostHurtAlly(c);
  const threshold = tactic === 'cautious' ? 0.85 : tactic === 'aggressive' ? 0.55 : 0.7;
  const someoneHurt = ally >= 0 && c.heroes[ally].hp / c.heroes[ally].maxHp < threshold;

  if (role === 'medic' && someoneHurt) {
    let roll: number;
    [roll, r] = nextFloat(r);
    if (roll < 0.85) {
      // A medic's heal turn picks evenly between Mend and their own ways of healing.
      let pick = 0;
      if (heals.length > 0) [pick, r] = nextInt(r, 0, heals.length);
      healAlly(c, i, ally, pick === 0 ? null : heals[pick - 1], moves[1]);
      return r;
    }
  }

  if (liveKillable(c).length === 0) return r;

  // Pick a move: weighted by role, by the hero's own HP and by the tactic.
  // The basic move keeps its weight. The role's special and the hero's own skills share the special's weight.
  const generic = moves.filter((m, k) => k > 0 && m.kind !== 'heal');
  const natives = own.filter((o) =>
    o.effect.kind === 'strike' || o.effect.kind === 'mark' || o.effect.kind === 'guard' || o.effect.kind === 'watch'
    || (o.effect.kind === 'stagger' && o.effect.power > 0)
    || (o.effect.kind === 'heal' && role !== 'medic' && someoneHurt));
  const pot = generic.length > 0 ? generic.reduce((a, m) => a + m.weight, 0) : 2;
  const share = pot / (generic.length + natives.length || 1);
  const lean = (w: number) => {
    let out = w;
    if (tactic === 'aggressive') out *= 2;
    if (tactic === 'cautious') out *= 0.5;
    if (h.hp / h.maxHp < 0.4) out *= 1.5;
    return out;
  };
  const choices: { move?: Move; own?: Own; weight: number }[] = [
    { move: moves[0], weight: moves[0].weight },
    ...generic.map((m) => ({ move: m, weight: lean(natives.length === 0 ? m.weight : share) })),
    ...natives.map((o) => ({ own: o, weight: lean(share) })),
  ];
  const total = choices.reduce((a, b) => a + b.weight, 0);
  let roll: number;
  [roll, r] = nextFloat(r);
  let chosen = choices[0];
  let acc = 0;
  for (const choice of choices) {
    acc += choice.weight / total;
    if (roll < acc) {
      chosen = choice;
      break;
    }
  }

  if (chosen.own) return useOwn(c, i, chosen.own, r);
  const move = chosen.move ?? moves[0];

  if (move.kind === 'sweep') {
    const live = liveKillable(c);
    const hits: number[] = [];
    for (const e of live) {
      const def = defOf(c.enemies[e]);
      const dmg = ownBlow(c, i, attackStat(c, i), move.power, def.defence, damageMult(tactic) * markedMult(c, e) * takeOpen(c, e));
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

  return strikeWith(c, i, move, move === moves[0], r);
}

function enemyAct(c: ClimbState, e: number, rng: RngState): RngState {
  let r = rng;
  const enemy = c.enemies[e];
  const def = defOf(enemy);
  const label = cap(enemyLabel(c, e));
  const up = standing(c);
  if (up.length === 0) return r;
  const floor = floorOf(c);
  const sr = stageRound(c);
  // A keeper's charge falls only on a round it was warned of. A warning never lies, and no charge lands unwarned.
  const charge = def.charge && chargeRound(def, sr) && num(c, `e${e}_warned`) === sr ? def.charge : null;

  // A staggered shape loses this turn. A charge it was gathering comes to nothing with it. That is not the line of a
  // Focus order: nobody struck it all together, so the log says only what happened.
  if (num(c, `e${e}_stag`) > 0) {
    c.scratch[`e${e}_stag`] = num(c, `e${e}_stag`) - 1;
    log(c, { kind: 'scene', actor: enemy.key, text: `${label} staggers and does nothing.` });
    if (charge) log(c, { kind: 'scene', actor: enemy.key, text: 'The blow it gathered does not come.' });
    return r;
  }

  if (charge) {
    const struck = num(c, 'focusLeft') > 0 && c.scratch.focusEnemy === e;
    if (struck) {
      // Struck by the whole party at once, the keeper breaks off its blow and makes an ordinary attack.
      log(c, { kind: 'scene', actor: enemy.key, text: charge.broken });
    } else {
      // The blow lands on everyone standing, with no roll to hit. Everything that eases a blow still eases it.
      log(c, { kind: 'scene', actor: enemy.key, text: charge.lands });
      for (const i of up) {
        const dmg = softened(c, i, takenBlow(c, i, watchEased(c, i, guarded(c, i, damage(def.attack, def.power * charge.power, stat(c, i, 'sta')))), true));
        hurtHero(c, i, dmg, e, `${c.heroes[i].name} takes ${dmg}.`);
      }
      return r;
    }
  }

  if (def.reach === 'all') {
    log(c, { kind: 'scene', actor: enemy.key, text: `${label} ${def.verb} everyone standing.` });
    for (const i of up) {
      const dmg = softened(c, i, takenBlow(c, i, watchEased(c, i, guarded(c, i, damage(def.attack, def.power, stat(c, i, 'sta')))), false));
      hurtHero(c, i, dmg, e, `${c.heroes[i].name} takes ${dmg}.`);
    }
    return r;
  }

  const stage = stageOf(c);
  if (c.scratch.ward > 0 && (stage.mission === 'defend' || stage.mission === 'escort')) {
    let roll: number;
    [roll, r] = nextFloat(r);
    const chance = stage.mission === 'defend' ? 0.3 : 0.2;
    if (roll < chance) {
      const dmg = damage(def.attack, def.power, WARD_DEFENCE);
      c.scratch.ward = Math.max(0, c.scratch.ward - dmg);
      const what = stage.mission === 'defend' ? 'the brace post' : 'the surveyor';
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
    // On a narrow floor fewer blows find the one in front.
    if (roll < (floor.rule === 'narrow' ? 0.6 : 0.85)) pool = front;
  }
  let pick: number;
  [pick, r] = nextInt(r, 0, pool.length - 1);
  let target = pool[pick];

  // A blow is turned aside once at most. A door held for the others comes first, then the Master's Cover order.
  let turned = false;
  const door = doorHolder(c);
  if (door >= 0 && door !== target) {
    const play = kitOf(c, door).find((o) => o.effect.kind === 'door')?.play;
    const text = fillLine(play?.took ?? '{name} takes the blow meant for {target}.', { name: c.heroes[door].name, target: c.heroes[target].name });
    log(c, { kind: 'scene', actor: c.heroes[door].id, target: c.heroes[target].id, text });
    target = door;
    turned = true;
  }
  // Cover: hits aimed at the covered ally land on a standing front row hero instead.
  if (!turned && c.scratch.coverLeft > 0 && c.scratch.coverHero === target) {
    const guards = front.filter((i) => i !== target);
    if (guards.length > 0) {
      [pick, r] = nextInt(r, 0, guards.length - 1);
      const guard = guards[pick];
      log(c, { kind: 'scene', actor: c.heroes[guard].id, target: c.heroes[target].id, text: `${c.heroes[guard].name} steps in front of ${c.heroes[target].name}.` });
      target = guard;
      turned = true;
    }
  }
  // Watch: a hero who chose to stand in front of someone takes the blow meant for them, while both stand.
  const watcher = num(c, 'watchBy');
  if (!turned && num(c, 'watchLeft') > 0 && num(c, 'watchFor') === target && watcher !== target && watcher >= 0 && c.heroes[watcher] && !c.heroes[watcher].downed) {
    log(c, { kind: 'scene', actor: c.heroes[watcher].id, target: c.heroes[target].id, text: `${c.heroes[watcher].name} takes the blow meant for ${c.heroes[target].name}.` });
    target = watcher;
  }

  const hero = c.heroes[target];
  let hitRoll: number;
  [hitRoll, r] = nextFloat(r);
  if (hitRoll >= hitChance(def.agility, stat(c, target, 'agi'))) {
    log(c, { kind: 'scene', actor: enemy.key, target: hero.id, text: `${label} goes for ${hero.name} and misses.` });
    return r;
  }
  const dmg = softened(c, target, takenBlow(c, target, watchEased(c, target, guarded(c, target, damage(def.attack, def.power, stat(c, target, 'sta')))), false));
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

/**
 * The task of the stage being played is met. On the first stage of a floor with two, the floor is not cleared:
 * the second stage begins and the climb goes on. Otherwise the floor is cleared, and the hidden goal is tested.
 */
function clear(c: ClimbState, floor: FloorDef, text: string): void {
  if (floor.second && (c.stage ?? 1) === 1) return nextStage(c, floor, text);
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

/** The break between two stages. The climb then waits for the Master. */
function nextStage(c: ClimbState, floor: FloorDef, text: string): void {
  const second = floor.second!;
  log(c, { kind: 'objective', text });
  // At the break someone in the party may give the most hurt one standing part of their health back.
  const breakHeal = partyMod(c, 'breakHeal');
  if (breakHeal > 0) {
    const ally = mostHurtAlly(c);
    const a = ally >= 0 ? c.heroes[ally] : null;
    const amount = a ? Math.min(a.maxHp - a.hp, Math.max(0, Math.round(a.maxHp * breakHeal / 100))) : 0;
    if (a && amount > 0) {
      a.hp += amount;
      notePartyMark(c, 'breakHeal');
    }
  }
  for (const h of c.heroes) {
    log(c, { kind: 'stage', actor: h.id, text: h.downed ? `${h.name} is down.` : `${h.name} stands, ${h.hp} of ${h.maxHp}.` });
  }
  // What is left of the first stage leaves. Its keys stay, so no number kept by index points at someone new.
  for (const e of c.enemies) if (e.alive && e.stage !== 2) e.alive = false;
  const added = enemiesOf(second.enemies, c.enemies, true);
  c.enemies.push(...added);
  // The numbers of the task start again. Health, the downed, held, cover, guard and every skill use carry on.
  Object.assign(c.scratch, {
    killableStart: added.filter((e) => defOf(e).killable).length,
    points: 0, hold: 0, landing: 0,
    ward: second.wardHp ?? 0, wardMax: second.wardHp ?? 0,
    focusEnemy: -1, focusLeft: 0,
    limit: second.maxRounds + partyMod(c, 'limitPlus'),
  });
  c.enemies.forEach((_, e) => {
    if (num(c, `e${e}_mark`) > 0) c.scratch[`e${e}_mark`] = 0;
  });
  c.ordersLeft = Math.min(ORDERS_PER_CLIMB, c.ordersLeft + 1);
  log(c, { kind: 'stage', text: `The second task: ${second.sentence}` });
  log(c, num(c, 'known2') === 1
    ? { kind: 'scene', text: `The Press waits here: ${pressList(second.enemies)}.` }
    : { kind: 'scene', text: 'Nobody has come home from past this point. Nobody knows what waits.' });
  // A pace setter still standing at the break makes this stay longer too.
  c.scratch.limit += endureRounds(c);
  const limit = stageLimit(second, c.scratch.limit);
  if (limit) log(c, { kind: 'scene', text: limitLine(limit) });
  if (partyMod(c, 'limitPlus') !== 0) notePartyMark(c, 'limitPlus');
  // Someone still standing at the break who has seen to the gear: in the first rounds of this stage no blow misses.
  const steady = holderOf(c, 'steady');
  if (steady && steady.own.effect.kind === 'steady') {
    c.scratch.steady = steady.own.effect.rounds;
    log(c, { kind: 'skill', actor: c.heroes[steady.i].id, text: fillLine(steady.own.play.line, { name: c.heroes[steady.i].name }) });
    noteUse(c, steady.i, steady.own);
  }
  c.stage = 2;
  c.stageStart = c.round;
  c.pause = 'break';
}

/** Checks that can end the climb, or its stage, in the middle of a round. Returns true if either ended. */
function checkNow(c: ClimbState, floor: FloorDef): boolean {
  if (c.done) return true;
  const stage = stageOf(c);
  if (standing(c).length === 0) {
    fail(c, 'Nobody is left standing.');
    return true;
  }
  if (stage.wardHp && c.scratch.ward <= 0) {
    fail(c, stage.mission === 'defend' ? 'The brace post breaks. The floor is lost.' : 'The surveyor is gone. The floor is lost.');
    return true;
  }
  if (liveKillable(c).length === 0 && stage.mission !== 'survive') {
    if (stage.mission === 'explore') {
      while (c.scratch.points < 3) {
        c.scratch.points += 1;
        log(c, { kind: 'objective', text: `The party marks a weak point. ${c.scratch.points} of 3.` });
      }
    }
    const first = !!floor.second && (c.stage ?? 1) === 1;
    clear(c, floor, first ? 'The first task is done.' : `Floor ${floor.number} is clear.`);
    return true;
  }
  return false;
}

/** Order, cover, held, guard, watch and brace run down by one round, and so do marks. */
function tick(c: ClimbState): void {
  for (const k of ['focusLeft', 'coverLeft', 'heldLeft', 'guardLeft', 'watchLeft', 'braceLeft', 'doorLeft']) c.scratch[k] = Math.max(0, num(c, k) - 1);
  c.enemies.forEach((_, e) => {
    if (num(c, `e${e}_mark`) > 0) c.scratch[`e${e}_mark`] = num(c, `e${e}_mark`) - 1;
    // An opening left by a seasoned strike lasts only the round it was made in.
    if (num(c, `e${e}_open`) > 0) c.scratch[`e${e}_open`] = 0;
  });
}

function endOfRound(c: ClimbState, floor: FloorDef): void {
  tick(c);
  const stage = stageOf(c);
  const sr = stageRound(c);
  const target = stage.roundsTarget ?? 0;
  switch (stage.mission) {
    case 'explore':
      if (target > 0 && sr % Math.max(1, Math.floor(target / 3)) === 0 && c.scratch.points < 3) {
        c.scratch.points += 1;
        log(c, { kind: 'objective', text: `The party marks a weak point. ${c.scratch.points} of 3.` });
        if (c.scratch.points >= 3) return clear(c, floor, `All three weak points are marked. ${floor.name.includes('Stair') ? 'The stair' : 'The floor'} is walked.`);
      }
      break;
    case 'defend':
      if (sr >= target) return clear(c, floor, 'The brace post still stands. The Press falls back.');
      break;
    case 'escort':
      if (sr >= target) return clear(c, floor, 'The surveyor reaches the far side.');
      break;
    case 'survive':
      if (sr >= target) return clear(c, floor, `The party has held for ${target} rounds. The water drops.`);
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
    case 'escape':
      // Half the way through is enough. If the rounds run out first, the way out closes.
      if (liveKillable(c).length <= Math.floor(c.scratch.killableStart / 2)) return clear(c, floor, 'The way through is open. The party gets past.');
      if (target > 0 && sr >= target) return fail(c, 'The way out closes. The floor is lost.');
      break;
    default:
      break;
  }
  if (sr >= roundLimit(c)) {
    c.scratch.timedOut = 1;
    fail(c, 'The Press does not tire. The party has to fall back.');
  }
}

/**
 * The end of a round that leaves the climb going: a tell for each kind that acts next round but not every
 * round, then a keeper's warning one round before its charge. A warning stops the climb for the Master.
 */
function announce(c: ClimbState): void {
  const next = c.round + 1;
  const nextStage = stageRound(c) + 1;
  const told = new Set<string>();
  c.enemies.forEach((e) => {
    const def = defOf(e);
    if (!e.alive || !def.tell || def.everyRounds <= 1 || next % def.everyRounds !== 0 || told.has(def.kind)) return;
    told.add(def.kind);
    log(c, { kind: 'warn', actor: e.key, text: def.tell });
  });
  c.enemies.forEach((e, i) => {
    const def = defOf(e);
    if (!e.alive || !def.charge || !chargeRound(def, nextStage)) return;
    c.scratch[`e${i}_warned`] = nextStage;
    log(c, { kind: 'warn', actor: e.key, text: def.charge.warn });
    c.pause = 'charge';
  });
  // A stage that ends by itself after a count of rounds says so once more, when two rounds are left. It never pauses.
  const limit = stageLimit(stageOf(c), roundLimit(c));
  if (limit && limit.rounds - stageRound(c) === 2) log(c, { kind: 'warn', text: limitWarn(limit) });
}

/**
 * True at a charge pause when the blow will break anyway: a Focus order on the keeper that warned is still in force
 * for the coming round. The screen asks this, so it never offers an order that is already given.
 */
export function chargeAnswered(c: ClimbState): boolean {
  if (c.pause !== 'charge' || num(c, 'focusLeft') <= 0) return false;
  const e = c.scratch.focusEnemy;
  const enemy = c.enemies[e];
  return !!enemy && enemy.alive && !!defOf(enemy).charge && num(c, `e${e}_warned`) === stageRound(c) + 1;
}

function playRound(c: ClimbState): void {
  const floor = floorOf(c);
  c.round += 1;
  const sr = stageRound(c);
  const stageBefore = c.stage ?? 1;
  let r = c.rng;
  const scoutUp = standing(c).some((i) => roleOf(c, i) === 'scout');
  // The climbers name the floor's condition as they arrive, whether or not anyone has come home from it.
  if (c.round === 1 && floor.rule) {
    const words = RULE_LINES[floor.rule];
    log(c, { kind: 'scene', text: scoutUp && words.firstWithScout ? words.firstWithScout : words.first });
  }
  // In the first round of each stage, someone standing who tastes the seep has every hero move before the Press.
  const drip = sr === 1 ? holderOf(c, 'first') : null;
  if (drip) {
    log(c, { kind: 'skill', actor: c.heroes[drip.i].id, text: fillLine(drip.own.play.line, { name: c.heroes[drip.i].name }) });
    noteUse(c, drip.i, drip.own);
  }
  // In the dark the Press moves first, unless a scout stands in the party, someone standing sees in the dark,
  // or the party already moves before the Press.
  const darkRule = floor.rule === 'dark' && sr === 1 && !scoutUp && !drip;
  const seeDark = darkRule && partyMod(c, 'seeDark') > 0;
  if (seeDark) notePartyMark(c, 'seeDark');
  const dark = darkRule && !seeDark;

  interface Actor { side: 'h' | 'e'; idx: number; key: number }
  const actors: Actor[] = [];
  for (const i of standing(c)) {
    let tie: number;
    [tie, r] = nextFloat(r);
    const first = sr === 1 && roleOf(c, i) === 'scout' ? 1000 : 0;
    // A hero who goes first goes before everyone in the first round of a stage, the Press in the dark included.
    const ahead = sr === 1 && heroMod(c, i, 'firstPlus') > 0 ? FIRST_AHEAD : 0;
    actors.push({ side: 'h', idx: i, key: (drip ? DRIP_AHEAD : 0) + ahead + first + stat(c, i, 'agi') + tie });
  }
  c.enemies.forEach((e, i) => {
    if (!e.alive) return;
    const def = defOf(e);
    // A keeper always acts on the round of its charge.
    if (c.round % def.everyRounds !== 0 && !chargeRound(def, sr)) return;
    let tie: number;
    [tie, r] = nextFloat(r);
    actors.push({ side: 'e', idx: i, key: def.agility + tie + (dark ? 2000 : 0) });
  });
  actors.sort((a, b) => b.key - a.key);
  // Going first counts as acting only where it put the hero ahead of someone who would have gone before them.
  for (const a of actors) {
    if (a.side !== 'h' || a.key - (drip ? DRIP_AHEAD : 0) < FIRST_AHEAD) continue;
    const plain = a.key - FIRST_AHEAD;
    if (actors.some((o) => o !== a && o.key > plain)) noteMark(c, a.idx, 'hero', 'firstPlus');
  }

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
  if (c.done) return;
  // A stage that ended in the middle of the round has already started the next one: the round ends there,
  // only the timers run down, and the mission rule is not read for it.
  if ((c.stage ?? 1) !== stageBefore) return tick(c);
  endOfRound(c, floor);
  // A round that ends at the break prints no tell and no warning.
  if (!c.done && (c.stage ?? 1) === stageBefore) announce(c);
}

/** One round, or the Master's answer at a pause. Any round clears a pause. */
export function stepClimb(climb: ClimbState, order?: Order): ClimbState {
  const c = clone(climb);
  if (c.done) return c;
  if (order?.type === 'fallBack') {
    // Falling back is only for the break between two stages. Anywhere else nothing happens.
    if (c.pause !== 'break') return c;
    c.pause = null;
    c.done = true;
    c.retreated = true;
    c.cleared = false;
    log(c, { kind: 'order', text: 'The Master calls the party home before the second task.' });
    log(c, { kind: 'end', text: 'The party pulls back down the Prop. The floor is not cleared.' });
    return c;
  }
  if (c.pause) c.pause = null;
  if (order) {
    applyOrder(c, order);
    if (c.done) return c;
  }
  playRound(c);
  return c;
}

/**
 * Plays the climb on without the Master. On a floor that can pause it stops at the next pause and keeps the
 * orders. On any other floor it plays to the end and the unused orders are lost. At a pause it does nothing:
 * the pause waits for an answer.
 */
export function skipClimb(climb: ClimbState): ClimbState {
  let c = clone(climb);
  if (!c.done && c.pause) return c;
  if (canPause(floorOf(c))) {
    if (!c.done) log(c, { kind: 'order', text: 'The climb plays on until something needs the Master.' });
  } else {
    if (c.ordersLeft > 0) log(c, { kind: 'order', text: 'The rest of the climb plays out. Unused orders are lost.' });
    c.ordersLeft = 0;
  }
  let guard = 0;
  while (!c.done && !c.pause && guard < 1000) {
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
  /** Points added by hallmarks: the hero's own deathPlus, and a party savePlus whose giver stands. Missing means 0. */
  plus?: number;
}

/** Chance, in percent from 5 to 95, that one death save succeeds. */
export function saveChance(f: SaveFactors): number {
  let p = 50 + (f.plus ?? 0);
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
  // Hallmarks that act at the death check. The climb's log is closed by now, so they only go on the card.
  const actedAtEnd: { idx: number; scope: 'hero' | 'party'; name: HeroMod | PartyMod }[] = [];
  // partyMod reads 0 once the giver is down, so this holds only if the giver is standing at the end.
  const savePlus = partyMod(climb, 'savePlus');
  for (const [idx, h] of climb.heroes.entries()) {
    if (!h.downed) continue;
    const bond = h.id === climb.setup.leader ? 0 : state.pairBonds[pairKey(h.id, climb.setup.leader)] ?? 0;
    // Someone who was reached where they fell is checked as if a medic stood by. It never adds to a real one.
    const reached = num(climb, `h${idx}_saved`) === 1;
    const deathPlus = heroMod(climb, idx, 'deathPlus');
    if (deathPlus !== 0) actedAtEnd.push({ idx, scope: 'hero', name: 'deathPlus' });
    if (savePlus !== 0) actedAtEnd.push({ idx: partyGiver(climb, 'savePlus'), scope: 'party', name: 'savePlus' });
    // A save of a higher rank adds its points to the death check of the one it reached.
    const plus = deathPlus + savePlus + num(climb, `h${idx}_savePlus`);
    const chance = saveChance({ medicStanding: medicStanding || reached, bond, tactic, plus });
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
  const repeat = cleared && !firstClear;
  // Experience is paid for a cleared floor only, so turning back can never be farmed.
  let xpEach = cleared ? floor.rewards.xp : 0;
  if (tactic === 'cautious') xpEach = Math.round(xpEach * 0.8);
  const xp: Record<string, number> = {};
  for (const h of cameBack) {
    // A second clear teaches only those still at or under the floor's level line.
    const level = state.roster.find((x) => x.id === h.id)?.level ?? 1;
    xp[h.id] = repeat && level > floor.levelLine ? Math.round(xpEach * REPEAT_XP_ABOVE_LINE) : xpEach;
  }
  // Bringing everyone home pays once per floor, on the first clear where nobody in the party died.
  const nobodyDied = checks.every((k) => k.survived);
  const bonus = cleared && nobodyDied && (floor.cleanPay ?? 0) > 0 && !(state.cleanPaid ?? []).includes(floor.number) ? floor.cleanPay! : 0;
  const homeAlive = fought && cameBack.length > 0;

  // Every hallmark that acted on this climb and that the save has not yet seen shown, once each.
  const marks: { heroId: string; id: string }[] = [];
  const addMark = (heroId: string, id: string) => {
    if (state.flags.includes(markFlag(heroId, id)) || marks.some((m) => m.heroId === heroId && m.id === id)) return;
    marks.push({ heroId, id });
  };
  for (const h of climb.heroes) for (const id of h.marksUsed ?? []) addMark(h.id, id);
  for (const a of actedAtEnd) {
    const def = a.idx >= 0 ? sourceOf(climb, a.idx, a.scope, a.name) : null;
    if (def) addMark(climb.heroes[a.idx].id, def.id);
  }
  // Every skill used at least once on this climb.
  const used = climb.heroes.flatMap((h) => (h.skills ?? []).filter((s) => s.used > 0).map((s) => ({ heroId: h.id, skillId: s.id })));
  // Stones are paid on a first clear of a floor that carries them, that many of each kind.
  const stoneEach = firstClear ? floor.stones ?? 0 : 0;

  const outcome: ClimbOutcome = {
    floor: floor.number,
    cleared,
    retreated: climb.retreated,
    calledBack: fought && climb.retreated && !climb.setup.scout,
    outOfTime: climb.scratch.timedOut === 1,
    shown: climb.heroes.flatMap((h) => (h.skills ?? []).filter((s) => s.hidden && s.used > 0).map((s) => ({ heroId: h.id, skillId: s.id }))),
    standing: standingIds,
    checks,
    mvp,
    xp,
    // A second clear pays no Keystones, and only its share of the Grit.
    grit: firstClear ? floor.rewards.grit : repeat ? Math.floor(floor.rewards.grit * REPEAT_GRIT_SHARE) : 0,
    keystones: firstClear ? floor.rewards.keystones : 0,
    revealsFloor: homeAlive,
    hiddenFlag: cleared && climb.scratch.hiddenMet === 1 ? floor.hidden.flag : null,
    firstClear,
    bonus,
    // As with a floor: whoever turned back before a single round of the second stage has seen nothing of it.
    revealsSecond: homeAlive && climb.stage === 2 && stageRound(climb) >= 1,
    reachedSecond: climb.stage === 2,
    showsFloor: cleared && homeAlive && floor.shows !== undefined ? floor.shows : null,
    repeat,
  };
  // The fields that came with growth are left out when empty, so a card that has none compares equal to an older one.
  if (used.length) outcome.used = used;
  if (marks.length) outcome.marks = marks;
  if (stoneEach > 0) outcome.stones = { ember: stoneEach, tide: stoneEach, gale: stoneEach };
  return outcome;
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
    // What they showed up there, they keep.
    const shown = (outcome.shown ?? []).filter((s) => s.heroId === h.id && !(s.skillId in h.skillRanks));
    if (shown.length) h.skillRanks = { ...h.skillRanks, ...Object.fromEntries(shown.map((s) => [s.skillId, 1])) };
    let morale = h.morale - 15 * deaths;
    // Being called home from a fight they were in costs a little. So does a floor that outlasts them.
    if (outcome.calledBack || outcome.outOfTime) morale -= 5;
    if (outcome.firstClear && deaths === 0) morale += 5;
    if (outcome.firstClear && outcome.mvp === h.id) morale += 5;
    h.morale = Math.min(100, Math.max(0, morale));
    // The best of a first clear also grows a step closer to the Master.
    if (outcome.firstClear && outcome.mvp === h.id && h.named) h.bond = Math.min(5, h.bond + 1);
    for (const d of deadHeroes) h.memory.push(`${d.name} is dead. Floor ${outcome.floor}.`);
    return h;
  });

  // Only a first clear grows a bond between two heroes.
  if (outcome.firstClear || (REPEAT_GROWS_BONDS && outcome.cleared)) {
    const back = cameBack.filter((id) => s.roster.some((h) => h.id === id));
    for (let a = 0; a < back.length; a++) {
      for (let b = a + 1; b < back.length; b++) {
        const key = pairKey(back[a], back[b]);
        s.pairBonds[key] = Math.min(3, (s.pairBonds[key] ?? 0) + 1);
      }
    }
  }
  if (outcome.cleared && outcome.floor > s.highestFloor) s.highestFloor = outcome.floor;
  if (outcome.revealsFloor && !s.floorsKnown.includes(outcome.floor)) s.floorsKnown.push(outcome.floor);
  // A landing shows the first stage of a later floor to whoever came home from it.
  const shows = outcome.showsFloor ?? null;
  if (shows !== null && !s.floorsKnown.includes(shows)) s.floorsKnown.push(shows);
  s.stagesKnown = [...(s.stagesKnown ?? [])];
  if ((outcome.revealsSecond ?? false) && !s.stagesKnown.includes(outcome.floor)) s.stagesKnown.push(outcome.floor);
  s.cleanPaid = [...(s.cleanPaid ?? [])];
  if ((outcome.bonus ?? 0) > 0 && !s.cleanPaid.includes(outcome.floor)) s.cleanPaid.push(outcome.floor);
  s.grit += outcome.grit;
  s.keystones += outcome.keystones + (outcome.bonus ?? 0);
  if (outcome.hiddenFlag && !s.flags.includes(outcome.hiddenFlag)) s.flags.push(outcome.hiddenFlag);
  // Stones a clear paid go into the purse.
  if (outcome.stones) {
    const purse = { ...(s.stones ?? { ember: 0, tide: 0, gale: 0 }) };
    for (const k of ['ember', 'tide', 'gale'] as const) purse[k] += outcome.stones[k] ?? 0;
    s.stones = purse;
  }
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
