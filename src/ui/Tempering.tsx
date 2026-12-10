// The screens of tempering: the Tempering House, what a hero still lacks, what the last level added, and a
// tempered hero's notches on the wall. The app calls it Promotion.

import { useEffect, useState } from 'preact/hooks';
import { temperLineFor } from '../data/temperLines';
import { HALLMARKS } from '../data/hallmarks';
import { BUILDING_RULES } from '../engine/buildings';
import { canTemper, isLit, PRIDE_COST, prideTargets, temperNeeds, type Blocker, type Need, type NeedKind } from '../engine/tempering';
import type { GameState, HeroState } from '../engine/types';
import { PLACES, SIGN_PICTURE, STONE_PICTURE, starWords } from './content';
import { SureCatalystBuy, sureOnSale } from './Buildings';
import { Stars } from './Hall';
import { OfferChoice } from './Hallmarks';
import { Panel, RoomBanner, ThingPicture, WardenSays } from './parts';
import type { DoorSlot, HeroPressSlot, HeroSlot, ReportWords, ViewSlot, WallSlot } from './slots';
import './css/tempering.css';

/** The price of a sure catalyst, in Keystones. The Guild sells it; the buildings own the sale. */
export const SURE_CATALYST_PRICE = BUILDING_RULES.sureKeystones;
/** How long the closed door beat lasts before the card shows, if nobody skips it. */
export const BEAT_MS = 2200;

/** "Ana, Bo and Cy". */
function nameList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

/** Every sentence of tempering on screen. A test runs the dash check over every string here. */
export const TEMPER_WORDS = {
  /** The house while nobody has qualified yet. */
  shut: 'The door is dark for now. It lights up when a hero qualifies for Promotion. Each hero\'s page shows what they still need.',
  /** The last sentence of the training ground's first line. */
  trackHint: 'The best rank of any one skill counts toward Promotion!',
  /** The hall report line when the house is lit, with the hero who is ready when the line knows who. */
  lit: 'Promotion is open! A hero is ready to shine, Master.',
  litFor: (name: string) => `Promotion is open! ${name} is ready to shine, Master.`,
  /** The short form of the lit line on the report strip. */
  litStrip: 'Promotion is open',
  /** The lit house. */
  litIntro: 'Promotion raises a hero by one star. It cannot be undone.',
  inHand: (ember: number, tide: number, gale: number, catalysts: number) => `In hand: ${ember} Ember, ${tide} Tide, ${gale} Gale, ${catalysts} ${catalysts === 1 ? 'Catalyst' : 'Catalysts'}.`,
  buyCatalyst: (price: number) => `Buy a sure Catalyst: ${price} Keystones`,
  hallNote: (hall: string) => `The ${hall} also makes Catalysts, for Grit.`,
  /** Under a hero's needs: where the missing things come from. */
  fromStones: 'Stones come from the Daily Expedition.',
  fromCatalysts: (hall: string) => `Catalysts come from the ${hall} or the Guild.`,
  /** Under a best skill rank of 0: why it is 0. */
  rankUnseen: 'A skill shows itself the first time it is used.',
  /** The fold of a hero who is not ready yet, in the lit house. */
  toGo: (n: number) => `${n} ${n === 1 ? 'need' : 'needs'} to go.`,
  /** The door in the Hall footer. */
  doorReady: (name: string) => `${name} is ready!`,
  doorCard: 'a card waits',
  doorCatalysts: (n: number) => `${n} ${n === 1 ? 'catalyst' : 'catalysts'} in hand`,
  /** The line in the Hall while a Promotion card was left open. */
  cardWaits: (name: string) => `${name}'s Promotion card is still open! Tap to finish it.`,
  /** On the card once the hallmark is picked. */
  picked: (name: string) => `Picked: ${name}.`,
  heading: 'Promotion',
  next: (to: number) => `Next: ${starWords(to)}.`,
  notOpen: 'Not open yet.',
  need: {
    level: 'Level',
    rank: 'Best skill rank',
    ember: 'Ember',
    tide: 'Tide',
    gale: 'Gale',
    catalyst: 'Catalyst',
  } as Record<NeedKind, string>,
  needLine: (label: string, have: number, need: number) => `${label}: ${have} now, ${need} needed.`,
  needDone: 'Done!',
  needShort: (n: number) => `${n} to go.`,
  ready: 'Ready for Promotion!',
  blocked: {
    gone: 'This hero is not here.',
    spare: 'Spare hands are not promoted.',
    top: 'Not open yet.',
    phase: 'Not open yet.',
    climb: 'Not during a climb.',
    run: 'Not while a Daily Expedition is out.',
    card: 'Close the last Promotion card first.',
    hurt: 'Needs to heal first.',
    refusing: 'Taking a break. Try another day!',
    sheared: 'Too much Stress for Promotion.',
  } as Record<Blocker, string>,
  promote: 'Promote',
  ask: (name: string, to: number) => `Promote ${name} to ${starWords(to)}?`,
  takes: (stones: number, catalysts: number) => `It takes ${stones} Ember, ${stones} Tide, ${stones} Gale and ${catalysts} ${catalysts === 1 ? 'Catalyst' : 'Catalysts'}.`,
  pride: (names: string, cost: number) => `${names} may lose up to ${cost} Mood each.`,
  undone: 'This cannot be undone.',
  yes: 'Yes, promote',
  notNow: 'Not now',
  /** The closed door beat before the card. */
  beat: 'Promotion in progress!',
  skip: 'Skip',
  /** The card. */
  cardLine: 'Promotion complete! One star brighter!',
  fromTo: (from: number, to: number) => `From ${starWords(from)} to ${starWords(to)}.`,
  rose: (n: number) => `Strength, Agility, Intelligence and Stamina each rose by ${n}.`,
  pickFirst: 'Pick one before you close the card.',
  close: 'Close',
  /** The warden's fixed sentence on the first card of a game. The owner's, from the story bible. */
  warden: 'Congratulations, Master! One more notch. I have six. I have not sat down since.',
  /** On the hero page, under the four numbers. */
  rise: (parts: string) => `Last level: ${parts}.`,
  riseNone: 'no change',
  /** On the wall of the dead, in the people's words. */
  wall: (born: number, now: number) => `Born at ${countName(born)} notches, tempered to ${countName(now)}.`,
};

/** A count as a word for the wall. */
function countName(n: number): string {
  return starWords(n).replace(/ stars?$/, '');
}

/** True while the Tempering House is drawn as shut on the island picture: until some hero first qualifies. */
export function temperingShut(game: GameState): boolean {
  return !isLit(game);
}

/** True when the device asks for less motion. */
function lessMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The name the app gives the measurers' hall. */
const hallName = () => PLACES.find((p) => p.id === 'magic')?.label ?? 'Magic Hall';

/** Where the missing things come from, in one short line, or '' when no stone and no catalyst is missing. */
export function whereFrom(needs: Need[]): string {
  const short = (k: NeedKind) => needs.some((n) => n.kind === k && n.have < n.need);
  const parts: string[] = [];
  if (short('ember') || short('tide') || short('gale')) parts.push(TEMPER_WORDS.fromStones);
  if (short('catalyst')) parts.push(TEMPER_WORDS.fromCatalysts(hallName()));
  return parts.join(' ');
}

/** The door of the house as a room picture: dark until a hero qualifies and while a Promotion is under way, lit after. */
export const DOOR_PICTURE = { dark: 'tempering-door-dark', lit: 'tempering-door' };

/** The picture of each need that is a thing. Level and skill rank have none. */
const NEED_PICTURE: Partial<Record<NeedKind, string>> = { ...STONE_PICTURE, catalyst: SIGN_PICTURE.catalyst };

/** The picture of a name in the line of what is in hand, or undefined for any other words. */
function handPicture(word: string): string | undefined {
  if (word === 'Catalyst' || word === 'Catalysts') return SIGN_PICTURE.catalyst;
  const stones: Record<string, string> = { Ember: STONE_PICTURE.ember, Tide: STONE_PICTURE.tide, Gale: STONE_PICTURE.gale };
  return stones[word];
}

/** The line of what is in hand, with each thing's picture before its name. The words stay exactly as they are. */
function HandLine({ text }: { text: string }) {
  const parts = text.split(/(Ember|Tide|Gale|Catalysts?)/);
  return (
    <p class="system temper-hand">
      {parts.map((part, i) => {
        const picture = handPicture(part);
        return picture ? (
          <span key={i} class="hand-thing">
            <ThingPicture id={picture} size={20} />
            {part}
          </span>
        ) : (
          part
        );
      })}
    </p>
  );
}

/** Each need of a step, with what is there and what is missing, and where the missing things come from. */
function NeedList({ needs }: { needs: Need[] }) {
  const from = whereFrom(needs);
  const unseen = needs.some((n) => n.kind === 'rank' && n.have === 0 && n.need > 0);
  return (
    <>
      <ul class="temper-needs">
        {needs.map((n) => (
          <li key={n.kind} class={n.have >= n.need ? 'met' : 'short'}>
            {NEED_PICTURE[n.kind] && <ThingPicture id={NEED_PICTURE[n.kind]!} size={28} />}
            {TEMPER_WORDS.needLine(TEMPER_WORDS.need[n.kind], n.have, n.need)} <span class="muted">{n.have >= n.need ? TEMPER_WORDS.needDone : TEMPER_WORDS.needShort(n.need - n.have)}</span>
          </li>
        ))}
      </ul>
      {unseen && <p class="muted temper-from">{TEMPER_WORDS.rankUnseen}</p>}
      {from && <p class="muted temper-from">{from}</p>}
    </>
  );
}

/** True once Promotion means something to a player: from the floor where stones and catalysts can first be had. */
export function temperingShown(game: GameState): boolean {
  return game.highestFloor >= BUILDING_RULES.sureFloor;
}

/** The closed door before the card. Skippable, and never drawn when the device asks for less motion. */
function DoorBeat({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, BEAT_MS);
    return () => clearTimeout(t);
  }, []);
  return (
    <div class="temper-door" role="status" onAnimationEnd={(e) => e.target === e.currentTarget && onDone()}>
      <span class="leaf left" aria-hidden="true" />
      <span class="leaf right" aria-hidden="true" />
      <RoomBanner id={DOOR_PICTURE.dark} class="temper-door-art" />
      <p class="system">{TEMPER_WORDS.beat}</p>
      <button class="quiet" onClick={onDone}>
        {TEMPER_WORDS.skip}
      </button>
    </div>
  );
}

/** The card after a tempering. It closes only once the choice of two is made. */
function TemperCardView(props: ViewSlot) {
  const card = props.game.temperCard!;
  const hero = props.game.roster.find((h) => h.id === card.id);
  const offerOpen = !!hero?.hallmarkOffer && hero.hallmarkOffer.length > 0;
  // Once the pick is made, the card names it: the one of the two that the hero now holds.
  const pickedId = !offerOpen && hero ? card.offer.find((id) => hero.hallmarks.includes(id)) : undefined;
  const picked = pickedId ? HALLMARKS.find((d) => d.id === pickedId) : undefined;
  return (
    <Panel title={TEMPER_WORDS.heading} onBack={props.onBack}>
      <RoomBanner id={DOOR_PICTURE.lit} />
      <div class="temper-card">
        <p class="system">{TEMPER_WORDS.cardLine}</p>
        <p class="temper-stars">
          <Stars star={card.from} /> <span class="muted">to</span> <Stars star={card.to} />
        </p>
        <p class="system">{TEMPER_WORDS.fromTo(card.from, card.to)}</p>
        <p class="system">{TEMPER_WORDS.rose(card.rose)}</p>
        {hero && <p class="plain">{temperLineFor(hero.id, hero.name)}</p>}
        {hero && offerOpen && (
          <>
            <p class="system">{TEMPER_WORDS.pickFirst}</p>
            <OfferChoice game={props.game} hero={hero} dispatch={props.dispatch} />
          </>
        )}
        {picked && (
          <p class="system temper-picked">
            {TEMPER_WORDS.picked(picked.name)} <span class="muted">{picked.what}</span>
          </p>
        )}
        {card.wardenAside && <WardenSays text={TEMPER_WORDS.warden} />}
        <button class="primary" disabled={offerOpen} onClick={() => props.dispatch({ type: 'clearTemperCard' })}>
          {TEMPER_WORDS.close}
        </button>
      </div>
    </Panel>
  );
}

/** One named hero in the lit house: their next step, what is missing, and the Promote press. */
function HeroRow(props: ViewSlot & { hero: HeroState; asking: boolean; onAsk: (id: string | null) => void; onDone: () => void }) {
  const { game, hero } = props;
  const n = temperNeeds(game, hero);
  const ready = canTemper(game, hero);
  const proud = prideTargets(game, hero);
  const head = (
    <>
      <strong>{hero.name}</strong> <Stars star={hero.star} birth={hero.birthStar} />{' '}
      <span class="muted">{n.to === null ? TEMPER_WORDS.notOpen : TEMPER_WORDS.next(n.to)}</span>
    </>
  );
  // A hero who does not meet every need yet is folded to one line that opens.
  if (!n.met) {
    const left = n.needs.filter((x) => x.have < x.need).length;
    return (
      <li class="temper-hero folded">
        <details>
          <summary>
            {head} {n.to !== null && <span class="muted">{TEMPER_WORDS.toGo(left)}</span>}
          </summary>
          {n.to !== null && <NeedList needs={n.needs} />}
        </details>
      </li>
    );
  }
  return (
    <li class="temper-hero">
      <p>{head}</p>
      {n.to !== null && <NeedList needs={n.needs} />}
      {n.met && n.blocker && n.blocker !== 'top' && <p class="muted">{TEMPER_WORDS.blocked[n.blocker]}</p>}
      {ready && !props.asking && (
        <button class="primary" onClick={() => props.onAsk(hero.id)}>
          {TEMPER_WORDS.promote}
        </button>
      )}
      {ready && props.asking && n.step && n.to !== null && (
        <div class="temper-ask">
          <p class="system">{TEMPER_WORDS.ask(hero.name, n.to)}</p>
          <p class="system">{TEMPER_WORDS.takes(n.step.stones, n.step.catalysts)}</p>
          {proud.length > 0 && <p class="system">{TEMPER_WORDS.pride(nameList(proud.map((h) => h.name)), PRIDE_COST)}</p>}
          <p class="system">{TEMPER_WORDS.undone}</p>
          <div class="row">
            <button class="primary" onClick={() => props.onDone()}>
              {TEMPER_WORDS.yes}
            </button>
            <button class="quiet" onClick={() => props.onAsk(null)}>
              {TEMPER_WORDS.notNow}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

/** The screen of the Tempering House. */
export function TemperingView(props: ViewSlot) {
  const { game } = props;
  const [asking, setAsking] = useState<string | null>(null);
  const [beat, setBeat] = useState(false);
  const label = PLACES.find((p) => p.id === 'tempering')?.label ?? TEMPER_WORDS.heading;
  const hall = hallName();

  if (game.temperCard && beat) return <DoorBeat onDone={() => setBeat(false)} />;
  if (game.temperCard) return <TemperCardView {...props} />;

  // The Guild's sure catalyst, sold here dark or lit, so a game with no measurer can still promote someone.
  const inHand = <HandLine text={TEMPER_WORDS.inHand(game.stones.ember, game.stones.tide, game.stones.gale, game.catalysts)} />;
  const sale = sureOnSale(game) && (
    <>
      <div class="temper-buy">
        <SureCatalystBuy game={game} dispatch={props.dispatch} label={TEMPER_WORDS.buyCatalyst(SURE_CATALYST_PRICE)} note={TEMPER_WORDS.hallNote(hall)} />
      </div>
    </>
  );

  if (!isLit(game)) {
    return (
      <Panel title={label} onBack={props.onBack}>
        <RoomBanner id={DOOR_PICTURE.dark} />
        <p class="system">{TEMPER_WORDS.shut}</p>
        {sureOnSale(game) && inHand}
        {sale}
        {sureOnSale(game) && <p class="muted temper-from">{TEMPER_WORDS.fromStones + ' ' + TEMPER_WORDS.fromCatalysts(hall)}</p>}
      </Panel>
    );
  }

  const promote = (id: string) => {
    const after = props.dispatch({ type: 'temper', id });
    setAsking(null);
    if (after.temperCard) setBeat(!lessMotion());
  };
  // Those who can be promoted now come first, then those who meet every need but wait on something, then the rest.
  const named = game.roster.filter((h) => h.named);
  const order = (h: HeroState) => (canTemper(game, h) ? 0 : temperNeeds(game, h).met ? 1 : 2);
  const sorted = [...named].sort((a, b) => order(a) - order(b));
  return (
    <Panel title={label} onBack={props.onBack} wide>
      <RoomBanner id={DOOR_PICTURE.lit} />
      <p class="system">{TEMPER_WORDS.litIntro}</p>
      {inHand}
      {sale}
      <ul class="temper-list">
        {sorted.map((h) => (
          <HeroRow key={h.id} {...props} hero={h} asking={asking === h.id} onAsk={setAsking} onDone={() => promote(h.id)} />
        ))}
      </ul>
    </Panel>
  );
}

/** On the hero page: what this hero still lacks for the next star. */
export function TemperPanel(props: HeroPressSlot) {
  const { game, hero } = props;
  // Before stones and catalysts can be had, a player can do nothing with it.
  if (!hero.named || !temperingShown(game)) return null;
  const n = temperNeeds(game, hero);
  return (
    <div class="temper-panel">
      <h3>{TEMPER_WORDS.heading}</h3>
      {n.to === null ? (
        <p class="muted">{TEMPER_WORDS.notOpen}</p>
      ) : (
        <>
          <p class="system">{TEMPER_WORDS.next(n.to)}</p>
          <NeedList needs={n.needs} />
          {n.met && !n.blocker && <p class="system">{TEMPER_WORDS.ready}</p>}
          {n.met && n.blocker && <p class="muted">{TEMPER_WORDS.blocked[n.blocker]}</p>}
        </>
      )}
    </div>
  );
}

const RISE_NAMES = ['Strength', 'Agility', 'Intelligence', 'Stamina'];

/** On the hero page, under the four numbers: what the last level added. Nothing before the first level. */
export function RiseLine(props: HeroSlot) {
  const rise = props.hero.lastRise;
  if (!Array.isArray(rise) || rise.length !== 4) return null;
  const parts = rise.map((n, i) => (n > 0 ? `${RISE_NAMES[i]} ${n}` : '')).filter((p) => !!p);
  return <p class="muted rise-line">{TEMPER_WORDS.rise(parts.length ? parts.join(', ') : TEMPER_WORDS.riseNone)}</p>;
}

/** On each row of the wall of the dead: a tempered hero's notches, born and reached. */
export function WallNote(props: WallSlot) {
  const d = props.dead;
  if (!(d.star > d.birthStar) || !(d.birthStar >= 1)) return null;
  return <span class="plain wall-notches">{TEMPER_WORDS.wall(d.birthStar, d.star)} </span>;
}

/** The door in the Hall footer, once floor 5 is cleared: who is ready, a card that waits, or the catalysts in hand. */
export function TemperDoor(props: DoorSlot) {
  const { game } = props;
  if (!temperingShown(game)) return null;
  const label = PLACES.find((p) => p.id === 'tempering')?.label ?? TEMPER_WORDS.heading;
  const ready = game.roster.find((h) => h.named && canTemper(game, h));
  const note = game.temperCard ? TEMPER_WORDS.doorCard : ready ? TEMPER_WORDS.doorReady(ready.name) : TEMPER_WORDS.doorCatalysts(game.catalysts);
  return (
    <button class="door open temper-door-button" onClick={props.onOpen}>
      {label} <em>{note}</em>
    </button>
  );
}

/** In the Hall while a Promotion card was left open with Back: one line that opens it. */
export function CardWaits(props: DoorSlot) {
  const card = props.game.temperCard;
  if (!card) return null;
  const name = props.game.roster.find((h) => h.id === card.id)?.name ?? card.id;
  return (
    <button class="card-waits system" onClick={props.onOpen}>
      {TEMPER_WORDS.cardWaits(name)}
    </button>
  );
}

/** The words for tempering's own lines of the hall report. */
export const reportText: ReportWords = (game, line) => {
  if (line.kind !== 'lit') return '';
  const name = line.id ? game.roster.find((h) => h.id === line.id)?.name : undefined;
  return name ? TEMPER_WORDS.litFor(name) : TEMPER_WORDS.lit;
};
