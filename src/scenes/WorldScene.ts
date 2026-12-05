import Phaser from 'phaser';
import {
  CAST, CELL_H, CELL_W, COLS, COL_HAMMER_DOWN, COL_HAMMER_UP, COL_IDLE, COL_WALK,
  FOOT_X, FOOT_Y, ROWS, WALK_FRAMES, buildVillagerSheet,
} from '../art/characters';
import { BuildingArt, HUT, SHED, STAGE_COUNT, makeBuilding } from '../art/buildings';
import { Baked, ShadowSpec, paintGround } from '../art/ground';
import { PAL } from '../art/palette';
import {
  PropArt, makeBush, makeCarriedLog, makeCrate, makeFire, makeFootShadow, makeLogPile,
  makeOak, makePine, makePuff, makeRock, makeSpark, makeSparkle,
} from '../art/props';
import { STAGE_TEXT, Site, Village, Villager } from '../sim/village';
import { Overlay } from '../ui/overlay';
import { MAP_N, tileCentre, toScreen } from '../world/iso';
import { FACE_NE, FACE_NW, FACE_SE, HI, LO, PropDef, WorldMap, generateMap } from '../world/map';
import { makeRng } from '../util';

interface ActorView {
  v: Villager;
  sprite: Phaser.GameObjects.Image;
  foot: Phaser.GameObjects.Image;
  log: Phaser.GameObjects.Image;
}

interface SiteView {
  site: Site;
  art: BuildingArt;
  key: string;
  strips: Phaser.GameObjects.Image[];
  shadow: Phaser.GameObjects.Image;
  ax: number;
  ay: number;
  shown: number;
  top: number;
}

const GROUND_DEPTH = -100000;
const SHADOW_DEPTH = -90000;
const FOOT_DEPTH = -80000;

function propKey(p: PropDef): string {
  const single = p.kind === 'logs' || p.kind === 'crate' || p.kind === 'fire';
  return `${p.kind}_${single ? 0 : p.variant % 4}`;
}

/** The test world: a clearing in the woods where four villagers build, walk, and talk. */
export class WorldScene extends Phaser.Scene {
  private map!: WorldMap;
  private village!: Village;
  private overlay!: Overlay;
  private speed = 1;
  private readonly actors: ActorView[] = [];
  private readonly siteViews: SiteView[] = [];
  private fire: Phaser.GameObjects.Image | null = null;
  private fireT = 0;
  private smokeT = 0;
  private readonly centre = { x: 0, y: 0 };
  private keys: Record<string, Phaser.Input.Keyboard.Key> = {};
  private readonly fx = makeRng(555);

  constructor() {
    super('world');
  }

  create(): void {
    this.map = generateMap();
    this.village = new Village(this.map, CAST, {
      say: (v, text, seconds) => this.overlay.say(v.id, text, seconds, () => this.headOnScreen(v)),
      stage: (site) => this.onStage(site),
      hit: (v) => this.onHit(v),
    });
    this.overlay = new Overlay((n) => {
      this.speed = n;
    });

    const art = this.makePropArt();
    this.paintWorld(art);
    this.placeProps(art);
    this.makeSites();
    this.makeActors();
    this.makeAmbience();
    this.setupCamera();
    this.refreshStatus();
  }

  // ----- setup -------------------------------------------------------------

  private makePropArt(): Map<string, PropArt> {
    const art = new Map<string, PropArt>();
    for (let n = 0; n < 4; n++) {
      art.set(`oak_${n}`, makeOak(100 + n * 17, n % 2 === 1));
      art.set(`pine_${n}`, makePine(200 + n * 13));
      art.set(`bush_${n}`, makeBush(300 + n * 11, n % 2 === 0));
      art.set(`rock_${n}`, makeRock(400 + n * 7));
    }
    art.set('logs_0', makeLogPile());
    art.set('crate_0', makeCrate());
    for (let f = 0; f < 3; f++) art.set(`fire_${f}`, makeFire(f));
    for (const [key, a] of art) this.textures.addCanvas(key, a.px.toCanvas());

    this.textures.addCanvas('foot', makeFootShadow().toCanvas());
    this.textures.addCanvas('carry', makeCarriedLog().toCanvas());
    this.textures.addCanvas('spark', makeSpark().toCanvas());
    this.textures.addCanvas('puff', makePuff().toCanvas());
    this.textures.addCanvas('sparkle', makeSparkle().toCanvas());
    return art;
  }

  private paintWorld(art: Map<string, PropArt>): void {
    const reach: Record<string, [number, number]> = {
      oak: [15, 5.5], pine: [13, 4.5], bush: [6, 3], rock: [6, 3], logs: [8, 3.5], crate: [7, 3], fire: [0, 0],
    };
    const shadows: ShadowSpec[] = [];
    const baked: Baked[] = [];
    for (const p of this.map.props) {
      const c = tileCentre(p.i, p.j);
      const [len, wid] = reach[p.kind];
      if (len) shadows.push({ x: c.x, y: c.y + 1, len, wid });
      if (p.baked) {
        const a = art.get(propKey(p))!;
        baked.push({ px: a.px, x: Math.round(c.x - a.ax), y: Math.round(c.y + 2 - a.ay) });
      }
    }
    baked.sort((a, b) => a.y + a.px.h - (b.y + b.px.h));
    this.textures.addCanvas('ground', paintGround(this.map, shadows, baked));
    this.add.image(0, 0, 'ground').setOrigin(0, 0).setDepth(GROUND_DEPTH);
  }

  private placeProps(art: Map<string, PropArt>): void {
    for (const p of this.map.props) {
      if (p.baked) continue;
      const key = propKey(p);
      const a = art.get(key)!;
      const c = tileCentre(p.i, p.j);
      const img = this.add
        .image(Math.round(c.x), Math.round(c.y + 2), key)
        .setOrigin(a.ax / a.px.w, a.ay / a.px.h)
        .setDepth(c.y + 2);
      if (p.kind === 'fire') this.fire = img;
    }
  }

  private makeSites(): void {
    for (const site of this.village.sites) {
      const spec = site.def.kind === 'hut' ? HUT : SHED;
      const art = makeBuilding(spec);
      const key = `b_${site.def.id}`;
      const count = art.width / 16;
      for (let s = 0; s < STAGE_COUNT; s++) {
        const tex = this.textures.addCanvas(`${key}_${s}`, art.stages[s])!;
        for (let n = 0; n < count; n++) tex.add(String(n), 0, n * 16, 0, 16, art.height);
        const sh = art.shadows[s];
        if (sh) this.textures.addCanvas(`${key}_sh${s}`, sh);
      }

      // A building is drawn as vertical strips, each sorted on its own, so people
      // can walk both in front of and behind it without being drawn wrongly.
      const { w, d } = spec;
      const fronts: number[] = [];
      for (let n = 0; n < count; n++) {
        const k = n - d - 1;
        let front = -1;
        for (let i = 0; i < w; i++) {
          for (let j = 0; j < d; j++) {
            const diff = i - j;
            if ((diff === k || diff === k + 1) && i + j > front) front = i + j;
          }
        }
        fronts.push(front);
      }
      const firstValid = fronts.find((f) => f >= 0) ?? 0;
      const lastValid = [...fronts].reverse().find((f) => f >= 0) ?? 0;
      for (let n = 0; n < count; n++) if (fronts[n] < 0) fronts[n] = n < count / 2 ? firstValid : lastValid;

      const a = toScreen(site.def.x0, site.def.y0);
      const ax = Math.round(a.x);
      const ay = Math.round(a.y);
      let top = -Infinity;
      const strips = fronts.map((front, n) => {
        const depth = ay + (front + 1.5) * 8;
        if (depth > top) top = depth;
        return this.add.image(ax - art.ox + n * 16, ay - art.oy, `${key}_0`, String(n)).setOrigin(0, 0).setDepth(depth);
      });
      const shadow = this.add
        .image(ax - art.shadowOx, ay - art.shadowOy, `${key}_0`, '0')
        .setOrigin(0, 0)
        .setAlpha(0.28)
        .setDepth(SHADOW_DEPTH)
        .setVisible(false);
      const view: SiteView = { site, art, key, strips, shadow, ax, ay, shown: -1, top };
      this.siteViews.push(view);
      this.showStage(view);
    }
  }

  private showStage(view: SiteView): void {
    const stage = Math.min(view.site.stage, STAGE_COUNT - 1);
    if (view.shown === stage) return;
    view.shown = stage;
    view.strips.forEach((img, n) => img.setTexture(`${view.key}_${stage}`, String(n)));
    const shadowKey = `${view.key}_sh${stage}`;
    if (this.textures.exists(shadowKey)) view.shadow.setTexture(shadowKey).setVisible(true);
    else view.shadow.setVisible(false);
  }

  private makeActors(): void {
    CAST.forEach((look, i) => {
      const tex = this.textures.addCanvas(`vill_${i}`, buildVillagerSheet(look))!;
      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) tex.add(`${row}_${col}`, 0, col * CELL_W, row * CELL_H, CELL_W, CELL_H);
      }
    });
    for (const v of this.village.villagers) {
      const foot = this.add.image(0, 0, 'foot').setAlpha(0.3).setDepth(FOOT_DEPTH);
      const sprite = this.add.image(0, 0, `vill_${v.id}`, '1_0').setOrigin(FOOT_X / CELL_W, FOOT_Y / CELL_H);
      const log = this.add.image(0, 0, 'carry').setVisible(false);
      this.actors.push({ v, sprite, foot, log });
    }
  }

  private makeAmbience(): void {
    const r = makeRng(31);
    const water: [number, number][] = [];
    for (let j = 0; j < MAP_N; j++) {
      for (let i = 0; i < MAP_N; i++) if (this.map.terrain[j * MAP_N + i] === 'water') water.push([i, j]);
    }
    for (let n = 0; n < 18 && water.length; n++) {
      const [i, j] = water[Math.floor(r() * water.length)];
      const p = toScreen(i + 0.25 + r() * 0.5, j + 0.25 + r() * 0.5);
      const img = this.add.image(Math.round(p.x), Math.round(p.y), 'sparkle').setDepth(SHADOW_DEPTH + 1).setAlpha(0);
      this.tweens.add({
        targets: img, alpha: 0.9, duration: 600, yoyo: true, repeat: -1,
        repeatDelay: 500 + r() * 2200, delay: r() * 2500,
      });
    }
  }

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBackgroundColor(PAL.bg);
    cam.setRoundPixels(true);
    cam.setZoom(this.scale.width >= 1500 ? 3 : 2);
    const start = tileCentre(17, 15);
    this.centre.x = start.x;
    this.centre.y = start.y;

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown) return;
      this.centre.x -= (p.x - p.prevPosition.x) / cam.zoom;
      this.centre.y -= (p.y - p.prevPosition.y) / cam.zoom;
    });
    this.input.on('wheel', (_p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      cam.setZoom(Phaser.Math.Clamp(Math.round(cam.zoom) + (dy > 0 ? -1 : 1), 1, 4));
    });
    const kb = this.input.keyboard;
    if (kb) this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>;
  }

  // ----- events from the simulation ---------------------------------------

  private onStage(site: Site): void {
    const view = this.siteViews.find((s) => s.site === site);
    if (!view) return;
    this.showStage(view);
    const { w, d } = view.art.spec;
    const { x0, y0 } = site.def;
    for (let n = 0; n < 10; n++) {
      const along = this.fx();
      const g = n % 2 ? toScreen(x0 + w + 0.2, y0 + along * d) : toScreen(x0 + along * w, y0 + d + 0.2);
      const img = this.add.image(g.x, g.y - 2, 'puff').setDepth(g.y + 40).setAlpha(0.85).setScale(0.6);
      this.tweens.add({
        targets: img, y: g.y - 10 - this.fx() * 8, alpha: 0, scale: 1.6,
        duration: 700 + this.fx() * 400, onComplete: () => img.destroy(),
      });
    }
  }

  private onHit(v: Villager): void {
    const p = toScreen(v.gx, v.gy);
    const right = v.facing === FACE_NE || v.facing === FACE_SE;
    const img = this.add.image(Math.round(p.x + (right ? 8 : -8)), Math.round(p.y - 9), 'spark').setDepth(p.y + 30);
    this.tweens.add({ targets: img, alpha: 0, scale: 2, duration: 220, onComplete: () => img.destroy() });
  }

  /** Where a villager's head is on the page, for placing their speech bubble. */
  private headOnScreen(v: Villager): { x: number; y: number } | null {
    const cam = this.cameras.main;
    const p = toScreen(v.gx, v.gy);
    return { x: (p.x - cam.worldView.x) * cam.zoom, y: (p.y - 23 - cam.worldView.y) * cam.zoom - 6 };
  }

  private refreshStatus(): void {
    const active = this.village.activeSite();
    this.overlay.setStatus(
      this.village.sites.map((s) => ({
        name: s.def.label,
        what: s.done ? 'Finished' : s === active ? `Now ${STAGE_TEXT[s.stage]}` : 'Waiting its turn',
        pct: s.progress,
      })),
    );
  }

  // ----- every frame -------------------------------------------------------

  update(_time: number, delta: number): void {
    const real = Math.min(delta, 50) / 1000;
    const simTime = real * this.speed;
    let left = simTime;
    while (left > 1e-6) {
      const step = Math.min(left, 0.05);
      this.village.update(step);
      left -= step;
    }

    this.moveCamera(real);
    this.syncActors();
    this.refreshStatus();
    this.overlay.update(simTime);

    this.fireT += real;
    if (this.fire) this.fire.setTexture(`fire_${Math.floor(this.fireT / 0.14) % 3}`);

    this.smokeT -= real;
    if (this.smokeT <= 0) {
      this.smokeT = 0.8;
      for (const view of this.siteViews) {
        const s = view.art.smoke;
        if (!s || !view.site.done) continue;
        const img = this.add.image(view.ax + s[0], view.ay + s[1], 'puff').setDepth(view.top + 1).setAlpha(0.7).setScale(0.5);
        this.tweens.add({
          targets: img, x: img.x + 5 + this.fx() * 4, y: img.y - 18, alpha: 0, scale: 1.3,
          duration: 2400, onComplete: () => img.destroy(),
        });
      }
    }
  }

  private moveCamera(real: number): void {
    const cam = this.cameras.main;
    const k = this.keys;
    const pan = (260 * real) / cam.zoom;
    if (k.LEFT?.isDown || k.A?.isDown) this.centre.x -= pan;
    if (k.RIGHT?.isDown || k.D?.isDown) this.centre.x += pan;
    if (k.UP?.isDown || k.W?.isDown) this.centre.y -= pan;
    if (k.DOWN?.isDown || k.S?.isDown) this.centre.y += pan;

    const left = toScreen(LO, HI + 1).x;
    const right = toScreen(HI + 1, LO).x;
    const top = toScreen(LO, LO).y;
    const bottom = toScreen(HI + 1, HI + 1).y;
    this.centre.x = Phaser.Math.Clamp(this.centre.x, left, right);
    this.centre.y = Phaser.Math.Clamp(this.centre.y, top, bottom);
    cam.centerOn(Math.round(this.centre.x), Math.round(this.centre.y));
  }

  private syncActors(): void {
    for (const a of this.actors) {
      const v = a.v;
      const p = toScreen(v.gx, v.gy);
      const hop = v.cheer > 0 ? -Math.abs(Math.sin(v.cheer * 9)) * 4 : 0;
      const x = Math.round(p.x);
      const y = Math.round(p.y + hop);

      let col = COL_IDLE;
      if (v.state === 'walk') col = COL_WALK + (Math.floor((v.walkPhase / (Math.PI * 2)) * WALK_FRAMES) % WALK_FRAMES);
      else if (v.state === 'hammer') col = Math.floor(v.hammerT / 0.22) % 2 === 0 ? COL_HAMMER_UP : COL_HAMMER_DOWN;

      a.sprite.setFrame(`${v.facing}_${col}`).setPosition(x, y).setDepth(p.y + 0.5);
      a.foot.setPosition(x, Math.round(p.y));

      const away = v.facing === FACE_NE || v.facing === FACE_NW;
      const toRight = v.facing === FACE_NE || v.facing === FACE_SE;
      a.log
        .setVisible(v.carrying)
        .setPosition(x + (toRight ? 2 : -2), y - 9)
        .setDepth(p.y + (away ? 0.4 : 0.6));
    }
  }
}
