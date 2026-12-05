import type { Look } from '../art/characters';
import { FACE_NE, FACE_NW, FACE_SE, FACE_SW, SiteDef, Tile, WorldMap, workTiles } from '../world/map';
import { findPath } from '../world/path';
import { RNG, makeRng, pick } from '../util';

/**
 * The village simulation. It knows nothing about drawing: it only decides
 * where everyone is, what they are doing, and what they say.
 */

export type VState = 'idle' | 'walk' | 'pick' | 'hammer' | 'talk' | 'look';
type Phase = 'start' | 'toPile' | 'pick' | 'toSite' | 'work' | 'roam' | 'pause';

export const STAGE_TEXT = ['laying the foundation', 'raising the frame', 'putting up the walls', 'roofing', 'finished'];

interface Slot {
  tile: Tile;
  face: number;
}

export class Site {
  stage = 0;
  work = 0;
  readonly need: number[];
  private readonly slots: Slot[];
  private readonly reserved = new Map<number, Slot>();

  constructor(readonly def: SiteDef, map: WorldMap) {
    this.need = def.kind === 'hut' ? [2, 3, 3, 4] : [2, 2, 2, 2];
    this.slots = workTiles(def).filter((s) => !map.blocked[s.tile.y * map.n + s.tile.x]);
  }

  get done(): boolean {
    return this.stage >= this.need.length;
  }

  /** 0..1 across the whole build. */
  get progress(): number {
    let total = 0;
    let have = this.work;
    this.need.forEach((n, i) => {
      total += n;
      if (i < this.stage) have += n;
    });
    return Math.min(1, have / total);
  }

  reserve(id: number, gx: number, gy: number): Slot | null {
    const used = new Set(this.reserved.values());
    let best: Slot | null = null;
    let bestD = Infinity;
    for (const s of this.slots) {
      if (used.has(s)) continue;
      const d = Math.hypot(s.tile.x + 0.5 - gx, s.tile.y + 0.5 - gy);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    if (best) this.reserved.set(id, best);
    return best;
  }

  release(id: number): void {
    this.reserved.delete(id);
  }

  /** Returns true when this piece of work finished a stage. */
  addWork(n: number): boolean {
    if (this.done) return false;
    this.work += n;
    if (this.work < this.need[this.stage]) return false;
    this.work = 0;
    this.stage++;
    return true;
  }
}

export class Villager {
  gx: number;
  gy: number;
  facing = FACE_SW;
  state: VState = 'idle';
  path: Tile[] = [];
  carrying = false;
  walkPhase = 0;
  hammerT = 0;
  cheer = 0;
  timer = 0;
  phase: Phase = 'start';
  chatCool: number;
  site: Site | null = null;
  slotFace = FACE_NW;
  resume: VState = 'idle';
  readonly speed: number;

  constructor(readonly id: number, readonly look: Look, readonly role: 'builder' | 'keeper', start: Tile, r: RNG) {
    this.gx = start.x + 0.5;
    this.gy = start.y + 0.5;
    this.chatCool = 4 + r() * 8;
    this.speed = 1.45 + r() * 0.3;
    this.timer = r() * 1.5;
    this.phase = 'pause';
  }

  get tile(): Tile {
    return { x: Math.floor(this.gx), y: Math.floor(this.gy) };
  }
}

export interface VillageEvents {
  say(v: Villager, text: string, seconds: number): void;
  stage(site: Site): void;
  hit(v: Villager): void;
}

const SMALL_TALK: [string, string][] = [
  ['Mind the mud by the pond.', 'Too late.'],
  ['Soup tonight?', 'If Pim leaves any.'],
  ['Hear the owl last night?', 'That was Bram snoring.'],
  ['Nice light this evening.', 'Good building weather.'],
  ['My back says rest.', 'Mine says one more log.'],
];

const BY_STAGE: [string, string][][] = [
  [['Stones first, then timber.', 'Level it properly.'], ['Is that corner square?', 'Square enough.']],
  [['Frame goes up today.', 'Hold the beam steady.'], ['More timber for the frame.', 'On it.']],
  [['Walls next.', 'Pass the pegs.'], ['Leave room for the door.', 'And a window.']],
  [['Roof before the rain.', 'Then hurry up.'], ['Who is climbing up?', 'Not me.']],
];

const AFTER: [string, string][] = [
  ['Who moves in first?', 'Whoever built the most.'],
  ['It stands straight.', 'Mostly.'],
  ['What do we build next?', 'A chair. I need a chair.'],
];

const FIRESIDE = ['Smells right.', 'Needs salt.', 'Nearly ready.'];

interface Chat {
  a: Villager;
  b: Villager;
  t: number;
  said: number;
  lines: [string, string];
}

export class Village {
  readonly villagers: Villager[] = [];
  readonly sites: Site[];
  private readonly r = makeRng(77);
  private chat: Chat | null = null;
  private chatWait = 3;

  constructor(readonly map: WorldMap, looks: Look[], private readonly ev: VillageEvents) {
    this.sites = map.sites.map((d) => new Site(d, map));
    looks.forEach((look, i) => {
      const start = map.spawn[i % map.spawn.length];
      this.villagers.push(new Villager(i, look, i === 2 ? 'keeper' : 'builder', start, this.r));
    });
  }

  activeSite(): Site | null {
    return this.sites.find((s) => !s.done) ?? null;
  }

  update(dt: number): void {
    for (const v of this.villagers) {
      if (v.cheer > 0) v.cheer = Math.max(0, v.cheer - dt);
      if (v.state !== 'talk') this.think(v, dt);
    }
    this.updateChat(dt);
  }

  private think(v: Villager, dt: number): void {
    v.chatCool -= dt;
    switch (v.phase) {
      case 'start': {
        const site = v.role === 'builder' ? this.activeSite() : null;
        if (!site) {
          this.roam(v);
          break;
        }
        v.site = site;
        const target = this.nearest(v, this.map.pileAccess);
        if (target && this.go(v, target)) v.phase = 'toPile';
        else this.wait(v, 1);
        break;
      }
      case 'toPile':
        if (this.move(v, dt)) {
          v.state = 'pick';
          v.phase = 'pick';
          v.timer = 0.6;
          v.facing = this.faceToward(v, this.map.pile.x + 0.5, this.map.pile.y + 0.5);
        }
        break;
      case 'pick':
        v.timer -= dt;
        if (v.timer <= 0) {
          const site = this.activeSite();
          const slot = site ? site.reserve(v.id, v.gx, v.gy) : null;
          if (!site || !slot || !this.go(v, slot.tile)) {
            if (site) site.release(v.id);
            this.wait(v, 0.8);
            break;
          }
          v.site = site;
          v.slotFace = slot.face;
          v.carrying = true;
          v.phase = 'toSite';
        }
        break;
      case 'toSite':
        if (v.site && v.site.done) {
          v.site.release(v.id);
          v.carrying = false;
          v.state = 'idle';
          v.phase = 'start';
          break;
        }
        if (this.move(v, dt)) {
          v.state = 'hammer';
          v.phase = 'work';
          v.timer = 2.3 + this.r() * 0.8;
          v.hammerT = 0;
          v.carrying = false;
          v.facing = v.slotFace;
        }
        break;
      case 'work': {
        const before = Math.floor(v.hammerT / 0.22);
        v.hammerT += dt;
        v.timer -= dt;
        const after = Math.floor(v.hammerT / 0.22);
        if (after !== before && after % 2 === 1) this.ev.hit(v);
        if (v.timer <= 0) {
          const site = v.site;
          if (site) {
            site.release(v.id);
            if (site.addWork(1)) this.stageDone(site, v);
          }
          v.state = 'idle';
          v.phase = 'start';
        }
        break;
      }
      case 'roam':
        if (this.move(v, dt)) {
          v.state = 'look';
          v.phase = 'pause';
          v.timer = 2 + this.r() * 3;
          v.facing = this.r() < 0.5 ? FACE_SE : FACE_SW;
          const byFire = Math.hypot(v.gx - (this.map.fire.x + 0.5), v.gy - (this.map.fire.y + 0.5)) < 1.6;
          if (byFire && v.role === 'keeper' && this.r() < 0.5) this.ev.say(v, pick(this.r, FIRESIDE), 2);
        }
        break;
      case 'pause':
        v.timer -= dt;
        if (v.timer <= 0) {
          v.state = 'idle';
          v.phase = 'start';
        }
        break;
    }
  }

  private stageDone(site: Site, by: Villager): void {
    this.ev.stage(site);
    if (!site.done) return;
    for (const v of this.villagers) v.cheer = 1.4;
    this.ev.say(by, site.def.kind === 'hut' ? 'The hut is done!' : 'The shed is done!', 2.6);
  }

  private roam(v: Villager): void {
    const here = v.tile;
    const options = this.map.spots.filter((s) => s.x !== here.x || s.y !== here.y);
    const target = options.length ? pick(this.r, options) : null;
    if (target && this.go(v, target)) v.phase = 'roam';
    else this.wait(v, 1.5);
  }

  private wait(v: Villager, seconds: number): void {
    v.state = 'idle';
    v.phase = 'pause';
    v.timer = seconds;
  }

  private nearest(v: Villager, tiles: Tile[]): Tile | null {
    let best: Tile | null = null;
    let bestD = Infinity;
    for (const t of tiles) {
      const d = Math.hypot(t.x + 0.5 - v.gx, t.y + 0.5 - v.gy) + this.r() * 0.6;
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return best;
  }

  private go(v: Villager, to: Tile): boolean {
    const path = findPath(this.map.blocked, this.map.n, v.tile, to);
    if (!path) return false;
    v.path = path;
    v.state = 'walk';
    return true;
  }

  /** Step along the current path. Returns true once the villager has arrived. */
  private move(v: Villager, dt: number): boolean {
    let budget = v.speed * dt;
    while (v.path.length && budget > 0) {
      const next = v.path[0];
      const tx = next.x + 0.5;
      const ty = next.y + 0.5;
      const dx = tx - v.gx;
      const dy = ty - v.gy;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001) v.facing = this.faceToward(v, tx, ty);
      if (dist <= budget) {
        v.gx = tx;
        v.gy = ty;
        v.path.shift();
        budget -= dist;
      } else {
        v.gx += (dx / dist) * budget;
        v.gy += (dy / dist) * budget;
        budget = 0;
      }
    }
    v.walkPhase += dt * 9;
    v.state = 'walk';
    return v.path.length === 0;
  }

  private faceToward(v: Villager, tx: number, ty: number): number {
    const dx = tx - v.gx;
    const dy = ty - v.gy;
    if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? FACE_SE : FACE_NW;
    return dy > 0 ? FACE_SW : FACE_NE;
  }

  private updateChat(dt: number): void {
    const c = this.chat;
    if (c) {
      c.t += dt;
      if (c.said === 0) {
        this.ev.say(c.a, c.lines[0], 2.3);
        c.said = 1;
      } else if (c.said === 1 && c.t > 2.5) {
        this.ev.say(c.b, c.lines[1], 1.8);
        c.said = 2;
      } else if (c.said === 2 && c.t > 4.5) {
        for (const v of [c.a, c.b]) {
          v.state = v.resume;
          v.chatCool = 12 + this.r() * 10;
        }
        this.chat = null;
        this.chatWait = 3 + this.r() * 4;
      }
      return;
    }
    this.chatWait -= dt;
    if (this.chatWait > 0) return;
    this.chatWait = 0.4;
    const free = (v: Villager) => v.chatCool <= 0 && (v.state === 'walk' || v.state === 'look' || v.state === 'idle');
    const list = this.villagers;
    for (let i = 0; i < list.length; i++) {
      if (!free(list[i])) continue;
      for (let j = i + 1; j < list.length; j++) {
        if (!free(list[j])) continue;
        const d = Math.hypot(list[i].gx - list[j].gx, list[i].gy - list[j].gy);
        // Only pair people who are near each other but clearly side by side on screen,
        // so the two speakers never stand on top of one another.
        const apart = Math.abs(list[i].gx - list[i].gy - (list[j].gx - list[j].gy));
        if (d < 1.2 || d > 3 || apart < 1.2) continue;
        this.startChat(list[i], list[j]);
        return;
      }
    }
  }

  private startChat(a: Villager, b: Villager): void {
    // Both turn toward each other but keep their faces to the camera, which reads better than a back view.
    const bIsRight = b.gx - b.gy > a.gx - a.gy;
    a.resume = a.state;
    b.resume = b.state;
    a.state = 'talk';
    b.state = 'talk';
    a.facing = bIsRight ? FACE_SE : FACE_SW;
    b.facing = bIsRight ? FACE_SW : FACE_SE;
    const site = this.activeSite();
    let lines: [string, string];
    if (site && this.r() < 0.6) lines = pick(this.r, BY_STAGE[Math.min(site.stage, BY_STAGE.length - 1)]);
    else if (!site && this.r() < 0.6) lines = pick(this.r, AFTER);
    else lines = pick(this.r, SMALL_TALK);
    const swap = this.r() < 0.5;
    this.chat = { a: swap ? b : a, b: swap ? a : b, t: 0, said: 0, lines };
  }
}
