// The player who grows: the careful player of campaign.ts, who also uses growth the way a sensible person would,
// through the real actions only. Each kind of growth has a switch, so one can be turned off alone. With every switch
// off this player is the careful player, move for move.
//
// What it does, before each climb, in this order:
// - Mend: a hero who would be in today's party but is hurt is mended, if a mend is to be had.
// - Requests: yes to a thing if it can be paid, yes to rest if the hero is not in today's party, yes to company,
//   and a promise of company is kept by taking both when both are fit. Every other request gets a no.
// - The stone run, once a day when it is open: up to three named heroes who are not in today's party, the highest
//   levels first. They keep going only when all of them are trainees and each one's chance to be hurt is 30 in 100
//   or less.
// - Jobs: named heroes who are not in today's party, not the cook, not hurt and not out today go to the track while
//   it has places, not pushed. The rest rest.
// - Tempering: a climber who needs only a catalyst gets one, from the measurers' hall if it is open and 1,000 Grit
//   can be spared above 2,000, else a sure one if 60 Keystones can be spared above 160. Climbers are tempered as soon
//   as they qualify, the lowest star first, and pick their own hallmark when it is offered, else the first offered.
// - Buildings: the next training ground level when Grit is above its price and 3,000 more (a level priced in
//   Keystones when 160 more are left), and the second ring when Grit is above its price and 5,000 more.
// - Gifts, once the store is open and Grit is above 3,000: one a day to each climber. A liked kind that is known
//   first, else the cheapest kind not yet tried. Never a kind known to be minded.
//
// This file reads the real cast. A test that uses it must not mock the roster.

import { askLine, answerRefusal, memoryOf } from '../src/engine/requests';
import { catalystOffer, hallOpen, mendOffer, ringOffer, sureCatalystOffer, trainingOffer } from '../src/engine/buildings';
import { cheapestOf, giftRefusal, knownReaction, likedKinds, priceOf } from '../src/engine/gifts';
import { GIFT_KINDS } from '../src/data/gifts';
import type { AskOutcome } from '../src/data/asks';
import { ownOf } from '../src/engine/hallmarks';
import { jobRefusal, step } from '../src/engine/game';
import { lowInFight } from '../src/engine/mood';
import { trackPlaces } from '../src/engine/progress';
import { canRun, hurtChance, runRefusal, standingOf } from '../src/engine/stoneRun';
import { TEMPER_STEPS, bestRank, canTemper, temperNeeds } from '../src/engine/tempering';
import type { Action, ClimbSetup, GameState, HeroState, RequestState } from '../src/engine/types';
import { emptyCampaign, fit, partyFor, playGame, type Campaign, type CampaignHooks } from './campaign';

/** Each kind of growth, on or off. */
export interface Switches {
  runs: boolean;
  tempering: boolean;
  gifts: boolean;
  requests: boolean;
  buildings: boolean;
  training: boolean;
}

export const ALL_ON: Switches = { runs: true, tempering: true, gifts: true, requests: true, buildings: true, training: true };
export const ALL_OFF: Switches = { runs: false, tempering: false, gifts: false, requests: false, buildings: false, training: false };

/** The reserves and lines the player keeps to. */
export const GROWER = {
  catalystGritReserve: 2000,
  catalystKeysReserve: 160,
  giftGritReserve: 3000,
  trainingGritReserve: 3000,
  trainingKeysReserve: 160,
  ringGritReserve: 5000,
  /** The highest chance to be hurt, in points of 100, at which a party of trainees keeps going on a run. */
  keepGoingAt: 30,
  /** Presses at the measurers' hall in a row before the player waits for the next climb. */
  pressesInRow: 3,
};

/** The floors at which the growth numbers are taken, when each is first cleared. */
export const MARK_FLOORS = [10, 15, 20] as const;

export interface FloorMark {
  /** Heroes tempered at least once, and at least twice, so far in the game, the dead among them. */
  temperedOnce: number;
  temperedTwice: number;
  /** The party that cleared the floor: the mean of each named one's mean shown skill rank, and of each one's best. */
  meanRank: number;
  bestRank: number;
  grit: number;
  keystones: number;
}

export interface GrowthStats {
  /** Actions this player sent of its own, those the rules took, and those refused against the player's own reading. */
  sent: number;
  taken: number;
  refused: string[];
  /** For each game, the highest cleared floor when the first tempering came, or null for none. */
  firstTemper: (number | null)[];
  /** Temperings in all. */
  temperings: number;
  /** For each mark floor, one entry for each game that cleared it. */
  marks: Record<number, FloorMark[]>;
  /** Stones earned and spent, a game (all three kinds together; a set is three). */
  stonesEarned: number[];
  stonesSpent: number[];
  /** Runs, and runs on which someone was hurt, a game. */
  runs: number[];
  runHurtDays: number[];
  /** Runs that kept going. */
  keptGoing: number;
  /** How the requests ended, and how they were answered. */
  requests: Record<AskOutcome, number>;
  answered: { yes: number; no: number };
  /** Named heroes who started a climb after floor 6 was cleared, and those of them with Low Mood. */
  namedStarts: number;
  lowStarts: number;
  /** Things bought: gifts, catalysts made and bought, mends, training ground levels, the ring. */
  gifts: number;
  liked: number;
  minded: number;
  presses: number;
  sure: number;
  mends: number;
  levels: number;
  rings: number;
  /** Track places given at the start of a climb, all games together. */
  trackDays: number;
}

export const emptyGrowth = (): GrowthStats => ({
  sent: 0, taken: 0, refused: [], firstTemper: [], temperings: 0, marks: { 10: [], 15: [], 20: [] },
  stonesEarned: [], stonesSpent: [], runs: [], runHurtDays: [], keptGoing: 0,
  requests: { kept: 0, no: 0, lapsed: 0, broken: 0, void: 0 }, answered: { yes: 0, no: 0 },
  namedStarts: 0, lowStarts: 0, gifts: 0, liked: 0, minded: 0, presses: 0, sure: 0, mends: 0, levels: 0, rings: 0, trackDays: 0,
});

const OUTCOMES: AskOutcome[] = ['kept', 'no', 'lapsed', 'broken', 'void'];
const sameRequest = (a: RequestState | null, b: RequestState | null) => !!a && !!b && a.id === b.id && a.since === b.since && a.kind === b.kind;
const stonesOf = (s: GameState) => s.stones.ember + s.stones.tide + s.stones.gale;

/** The mean of the shown skill ranks of one hero, 0 for none. */
function meanRankOf(h: HeroState): number {
  const ranks = Object.values(h.skillRanks).filter((r) => Number.isFinite(r) && r > 0);
  return ranks.length ? ranks.reduce((a, b) => a + b, 0) / ranks.length : 0;
}

/** The price of a gift kind for ordering: Grit first, a thing priced in Keystones after every Grit price. */
function kindPrice(kind: string): number {
  const t = cheapestOf(kind);
  if (!t) return Infinity;
  const p = priceOf(t);
  return p.grit > 0 ? p.grit : 100000 + p.keystones;
}

/** One game's player. It holds what it needs between climbs: the request it saw last, the temperings, the stones. */
class Grower implements CampaignHooks {
  private lastRequest: RequestState | null = null;
  private tempered = new Map<string, number>();
  private firstTemper: number | null = null;
  private earned = 0;
  private spent = 0;
  private runs = 0;
  private runHurt = 0;
  private lastStones = 0;
  private party: string[] = [];

  constructor(private sw: Switches, private g: GrowthStats) {}

  /** Sends one action the player has read as allowed. A refusal is noted: it means the player read the rules wrong. */
  private send(s: GameState, a: Action): GameState {
    this.g.sent++;
    const n = step(s, a);
    if (n === s) this.g.refused.push(a.type);
    else this.g.taken++;
    return n;
  }

  /** Notes how a request that is no longer open ended, from the line its hero keeps, and stones that came in. */
  private observe(s: GameState): void {
    const before = this.lastRequest;
    if (before && !sameRequest(before, s.request)) {
      const hero = s.roster.find((h) => h.id === before.id);
      const memory = hero?.memory ?? [];
      let outcome: AskOutcome = 'void';
      for (let i = memory.length - 1; i >= 0 && i >= memory.length - 6; i--) {
        const found = OUTCOMES.find((o) => memoryOf(s, before, o) === memory[i]);
        if (found) { outcome = found; break; }
      }
      this.g.requests[outcome]++;
    }
    this.lastRequest = s.request ? { ...s.request } : null;
    // Stones only come in from a run or a first clear, and only go out on a tempering, which the player counts itself.
    const now = stonesOf(s);
    if (now > this.lastStones) this.earned += now - this.lastStones;
    this.lastStones = now;
  }

  private skipped(s: GameState): string[] {
    const r = s.request;
    return r && r.promised && r.kind === 'rest' ? [r.id] : [];
  }

  private wanted(s: GameState): string[] {
    const r = s.request;
    if (!r || !r.promised || r.kind !== 'company' || !r.what) return [];
    const a = s.roster.find((h) => h.id === r.id);
    const b = s.roster.find((h) => h.id === r.what);
    return a && b && fit(a) && fit(b) ? [a.id, b.id] : [];
  }

  private pick(s: GameState, floorN: number, scout: boolean): ClimbSetup | null {
    return partyFor(s, floorN, scout, { skip: this.skipped(s), must: this.wanted(s) });
  }

  private inParty(setup: ClimbSetup | null): Set<string> {
    return new Set((setup?.slots ?? []).filter((id) => id !== ''));
  }

  private mend(s: GameState, floorN: number, scout: boolean): GameState {
    if (!s.roster.some((h) => h.hurt)) return s;
    const healed: GameState = { ...s, roster: s.roster.map((h) => (h.hurt ? { ...h, hurt: false } : h)) };
    for (const id of this.inParty(this.pick(healed, floorN, scout))) {
      const h = s.roster.find((x) => x.id === id);
      if (h?.hurt && mendOffer(s, id).why === null) {
        s = this.send(s, { type: 'mend', id });
        this.g.mends++;
      }
    }
    return s;
  }

  private answer(s: GameState, floorN: number, scout: boolean): GameState {
    const r = s.request;
    if (!r || r.promised || answerRefusal(s, false) !== null) return s;
    const party = this.inParty(this.pick(s, floorN, scout));
    let yes = false;
    if (r.kind === 'thing') yes = true;
    else if (r.kind === 'rest') yes = !party.has(r.id);
    else if (r.kind === 'company') yes = true;
    if (yes && answerRefusal(s, true) !== null) yes = false;
    // The line is read the way the screen reads it, so a request the screen could not show would fail here.
    if (!askLine(s, r)) throw new Error('A request with no line.');
    if (yes) this.g.answered.yes++;
    else this.g.answered.no++;
    return this.send(s, { type: 'answerRequest', yes });
  }

  private run(s: GameState, party: Set<string>): GameState {
    if (runRefusal(s, []) !== 'party') return s;
    const resting = this.skipped(s);
    const ids = s.roster
      .filter((h) => canRun(h) && !party.has(h.id) && !resting.includes(h.id))
      .sort((a, b) => b.level - a.level || b.star - a.star)
      .slice(0, 3)
      .map((h) => h.id);
    if (ids.length === 0 || runRefusal(s, ids) !== null) return s;
    s = this.send(s, { type: 'runStart', ids });
    this.runs++;
    const run = s.run;
    if (run && !run.done) {
      const standing = standingOf(s, run);
      const trainees = run.party.every((id) => !s.roster.find((h) => h.id === id)?.climber);
      const safe = standing.every((h) => hurtChance(s, h, run.party, 2) <= GROWER.keepGoingAt);
      if (trainees && safe && standing.length > 0) {
        s = this.send(s, { type: 'runOn' });
        this.g.keptGoing++;
      }
    }
    if (s.run && !s.run.done) s = this.send(s, { type: 'runHome' });
    if (s.run && s.run.hurt.length > 0) this.runHurt++;
    // The card of a run that is done is closed with one more press.
    if (s.run) s = this.send(s, { type: 'runHome' });
    return s;
  }

  private jobs(s: GameState, party: Set<string>): GameState {
    const resting = this.skipped(s);
    const places = trackPlaces(s);
    const named = s.roster.filter((h) => h.named && h.job !== 'cook' && !resting.includes(h.id));
    const want = named
      .filter((h) => !party.has(h.id) && !h.hurt && !h.climbed && h.refusing.length === 0)
      .sort((a, b) => Number(b.climber) - Number(a.climber) || b.level - a.level || b.star - a.star)
      .slice(0, places)
      .map((h) => h.id);
    // First free the places of those who leave the track, then fill them.
    for (const h of named) {
      if (want.includes(h.id) || h.job === 'rest') continue;
      if (jobRefusal(s, h.id, 'rest') === null) s = this.send(s, { type: 'setJob', id: h.id, job: 'rest' });
    }
    for (const id of want) {
      const h = s.roster.find((x) => x.id === id)!;
      if (h.job === 'training' && !h.push) continue;
      if (jobRefusal(s, id, 'training') === null) {
        s = this.send(s, { type: 'setJob', id, job: 'training', push: false });
        this.g.trackDays++;
      }
    }
    return s;
  }

  /** True when this hero's next step asks for nothing but a catalyst that the game does not have. */
  private needsOnlyCatalyst(s: GameState, h: HeroState): boolean {
    const n = temperNeeds(s, h);
    if (!n.step || n.blocker !== null) return false;
    const short = n.needs.filter((x) => x.have < x.need);
    return short.length === 1 && short[0].kind === 'catalyst';
  }

  private temper(s: GameState): GameState {
    for (let round = 0; round < 12; round++) {
      const climbers = s.roster.filter((h) => h.named && h.climber).sort((a, b) => a.star - b.star || b.level - a.level);
      const ready = climbers.find((h) => canTemper(s, h));
      if (ready) {
        const step6 = TEMPER_STEPS[ready.star + 1];
        if (this.firstTemper === null) this.firstTemper = s.highestFloor;
        // Stones that came in since the last look are counted before the tempering takes some.
        this.observe(s);
        s = this.send(s, { type: 'temper', id: ready.id });
        this.tempered.set(ready.id, (this.tempered.get(ready.id) ?? 0) + 1);
        this.spent += 3 * step6.stones;
        this.lastStones = stonesOf(s);
        this.g.temperings++;
        const hero = s.roster.find((h) => h.id === ready.id)!;
        const offer = hero.hallmarkOffer;
        if (offer && offer.length > 0) {
          const own = ownOf(hero.id);
          s = this.send(s, { type: 'pickHallmark', id: hero.id, hallmark: own && offer.includes(own) ? own : offer[0] });
        }
        if (s.temperCard) s = this.send(s, { type: 'clearTemperCard' });
        continue;
      }
      const waiting = climbers.find((h) => this.needsOnlyCatalyst(s, h));
      if (!waiting) break;
      let got = false;
      for (let k = 0; k < GROWER.pressesInRow && !got; k++) {
        if (hallOpen(s) && catalystOffer(s).why === null && s.grit - catalystOffer(s).cost >= GROWER.catalystGritReserve) {
          const before = s.catalysts;
          s = this.send(s, { type: 'makeCatalyst', sure: false });
          this.g.presses++;
          got = s.catalysts > before;
        } else if (sureCatalystOffer(s).can && s.keystones - sureCatalystOffer(s).cost >= GROWER.catalystKeysReserve) {
          s = this.send(s, { type: 'makeCatalyst', sure: true });
          this.g.sure++;
          got = true;
        } else break;
      }
      if (!got) break;
    }
    return s;
  }

  private build(s: GameState): GameState {
    const t = trainingOffer(s);
    if (t && t.why === null) {
      const room = t.currency === 'grit' ? s.grit > t.cost + GROWER.trainingGritReserve : s.keystones >= t.cost + GROWER.trainingKeysReserve;
      if (room) {
        s = this.send(s, { type: 'upgradeBuilding', building: 'training' });
        this.g.levels++;
      }
    }
    const ring = ringOffer(s);
    if (ring.why === null && s.grit > ring.cost + GROWER.ringGritReserve) {
      s = this.send(s, { type: 'buyRing' });
      this.g.rings++;
    }
    return s;
  }

  private give(s: GameState): GameState {
    if (s.grit <= GROWER.giftGritReserve) return s;
    for (const h of s.roster.filter((x) => x.named && x.climber)) {
      if (h.giftDay === s.day) continue;
      const known = likedKinds(h).find((k) => knownReaction(h, k) === 'liked');
      const fresh = GIFT_KINDS.map((k) => k.id)
        .filter((k) => !h.giftsKnown.includes(k))
        .sort((a, b) => kindPrice(a) - kindPrice(b))[0];
      const kind = known ?? fresh;
      if (!kind || knownReaction(h, kind) === 'minded') continue;
      const thing = cheapestOf(kind);
      if (!thing) continue;
      const p = priceOf(thing);
      if (s.grit - p.grit < GROWER.giftGritReserve || s.keystones - p.keystones < GROWER.catalystKeysReserve) continue;
      if (giftRefusal(s, h.id, thing.id) !== null) continue;
      const before = s.roster.find((x) => x.id === h.id)!;
      s = this.send(s, { type: 'giveGift', id: h.id, thing: thing.id });
      this.g.gifts++;
      const after = s.roster.find((x) => x.id === h.id)!;
      if (after.morale > before.morale || after.favour > before.favour) this.g.liked++;
      else if (after.morale < before.morale) this.g.minded++;
    }
    return s;
  }

  plan(s: GameState, floorN: number, scout: boolean): [GameState, ClimbSetup | null] {
    this.observe(s);
    const sw = this.sw;
    if (sw.buildings) s = this.mend(s, floorN, scout);
    if (sw.requests) s = this.answer(s, floorN, scout);
    const today = this.inParty(this.pick(s, floorN, scout));
    if (sw.runs) s = this.run(s, today);
    if (sw.training) s = this.jobs(s, today);
    if (sw.tempering) s = this.temper(s);
    if (sw.buildings) s = this.build(s);
    if (sw.gifts) s = this.give(s);
    this.observe(s);
    const setup = this.pick(s, floorN, scout);
    this.party = [...this.inParty(setup)];
    return [s, setup];
  }

  started(s: GameState): void {
    for (const id of this.party) {
      const h = s.roster.find((x) => x.id === id);
      if (!h || !h.named || s.highestFloor < 6) continue;
      this.g.namedStarts++;
      if (lowInFight(s, h)) this.g.lowStarts++;
    }
  }

  ended(s: GameState): void {
    this.observe(s);
    for (const f of MARK_FLOORS) {
      if (s.highestFloor < f || this.marked.has(f)) continue;
      this.marked.add(f);
      const party = this.party.map((id) => s.roster.find((h) => h.id === id)).filter((h): h is HeroState => !!h && h.named);
      const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
      const counts = [...this.tempered.values()];
      this.g.marks[f].push({
        temperedOnce: counts.filter((c) => c >= 1).length,
        temperedTwice: counts.filter((c) => c >= 2).length,
        meanRank: mean(party.map(meanRankOf)),
        bestRank: mean(party.map(bestRank)),
        grit: s.grit,
        keystones: s.keystones,
      });
    }
  }

  private marked = new Set<number>();

  /** Closes the game's own numbers. */
  close(s: GameState): void {
    this.observe(s);
    this.g.firstTemper.push(this.firstTemper);
    this.g.stonesEarned.push(this.earned);
    this.g.stonesSpent.push(this.spent);
    this.g.runs.push(this.runs);
    this.g.runHurtDays.push(this.runHurt);
  }
}

export interface GrowthCampaign {
  c: Campaign;
  g: GrowthStats;
}

/** One game of the player who grows, and the game as it stands at the end. */
export function growthGame(seed: number, sw: Switches = ALL_ON, climbsMax = 150, into?: GrowthCampaign): GameState {
  const out = into ?? { c: emptyCampaign(), g: emptyGrowth() };
  const player = new Grower(sw, out.g);
  const s = playGame(seed, climbsMax, out.c, player);
  player.close(s);
  return s;
}

/** Plays this many games of the player who grows from the first seed on. */
export function growthCampaign(games: number, from = 1, climbsMax = 150, sw: Switches = ALL_ON): GrowthCampaign {
  const out: GrowthCampaign = { c: emptyCampaign(), g: emptyGrowth() };
  for (let seed = from; seed < from + games; seed++) growthGame(seed, sw, climbsMax, out);
  return out;
}

const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const pct = (n: number, d: number) => (100 * n / Math.max(1, d)).toFixed(1);

/** The numbers the careful campaign reports, for any player, with a name. */
export function playerLines(name: string, c: Campaign): string[] {
  const cleared = c.reached.filter((r) => r >= 20).length;
  const floors = Object.keys(c.climbsByFloor).map(Number).sort((a, b) => a - b)
    .map((f) => `${f}: ${((c.deathsByFloor[f] ?? 0) / c.climbsByFloor[f]).toFixed(2)} (${c.climbsByFloor[f]})`).join(', ');
  return [
    `${name}, ${c.games} games: floor 20 cleared in ${pct(cleared, c.games)} percent, no named hero left in ${pct(c.nobodyLeft, c.games)} percent, a first session hero lost on floors 1 to 3 in ${pct(c.firstSessionLostEarly, c.games)} percent`,
    `mean highest floor ${mean(c.reached).toFixed(2)}, mean climbs ${mean(c.climbs).toFixed(1)}, named alive at the end ${mean(c.aliveAtEnd).toFixed(2)}, sent home by the limit ${c.limited}, way closed ${c.closed}`,
    `deaths a climb by floor (climbs): ${floors}`,
  ];
}

/** The growth numbers of a campaign, in plain lines. */
export function growthLines(out: GrowthCampaign): string[] {
  const { c, g } = out;
  const firsts = g.firstTemper.filter((f): f is number => f !== null).sort((a, b) => a - b);
  const median = firsts.length ? firsts[Math.floor(firsts.length / 2)] : null;
  const lines = [
    `actions sent ${g.sent}, taken ${g.taken}, refused against the player's reading ${g.refused.length}`,
    `a tempering in ${pct(firsts.length, c.games)} percent of games, the first by floor 8 in ${pct(firsts.filter((f) => f <= 8).length, c.games)} percent, median floor of the first ${median ?? 'none'}, temperings ${g.temperings}`,
  ];
  for (const f of MARK_FLOORS) {
    const m = g.marks[f];
    if (m.length === 0) { lines.push(`floor ${f}: no game cleared it`); continue; }
    lines.push(`floor ${f} (${m.length} games): tempered once ${mean(m.map((x) => x.temperedOnce)).toFixed(2)}, twice ${mean(m.map((x) => x.temperedTwice)).toFixed(2)}, party mean rank ${mean(m.map((x) => x.meanRank)).toFixed(2)}, party best rank ${mean(m.map((x) => x.bestRank)).toFixed(2)}, Grit ${Math.round(mean(m.map((x) => x.grit)))}, Keystones ${Math.round(mean(m.map((x) => x.keystones)))}`);
  }
  lines.push(
    `stones a game: earned ${mean(g.stonesEarned).toFixed(1)} (${(mean(g.stonesEarned) / 3).toFixed(1)} sets), spent ${mean(g.stonesSpent).toFixed(1)} (${(mean(g.stonesSpent) / 3).toFixed(1)} sets)`,
    `runs a game ${mean(g.runs).toFixed(1)}, days with someone hurt on a run ${mean(g.runHurtDays).toFixed(1)}, runs that kept going ${g.keptGoing}`,
    `requests: answered yes ${g.answered.yes}, no ${g.answered.no}; ended kept ${g.requests.kept}, broken ${g.requests.broken}, no ${g.requests.no}, lapsed ${g.requests.lapsed}, void ${g.requests.void}`,
    `Low Mood at the start of a climb after floor 6: ${g.lowStarts} of ${g.namedStarts} named starts (${pct(g.lowStarts, g.namedStarts)} percent)`,
    `bought: gifts ${g.gifts} (liked ${g.liked}, minded ${g.minded}), presses ${g.presses}, sure catalysts ${g.sure}, mends ${g.mends}, training ground levels ${g.levels}, rings ${g.rings}, track places given ${g.trackDays}`,
  );
  return lines;
}
