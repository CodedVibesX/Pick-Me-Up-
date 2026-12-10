// The screens of buildings: the measurers' hall, the recovery house and the second ring, the training ground's
// level on the track screen, and mending a hurt hero on the hero page. Every price and chance is shown before the press.

import { useState } from 'preact/hooks';
import {
  BUILDING_RULES,
  type BuyWhy,
  catalystOffer,
  hallOpen,
  hasRing,
  mendOffer,
  outFor,
  recoveryOpen,
  ringOffer,
  sureCatalystOffer,
  trainingOffer,
} from '../engine/buildings';
import { OPENS } from '../engine/opens';
import { BASE_RANK_CAP, rankCap, rankCapHeld, trainingLevel } from '../engine/progress';
import { castById } from '../data/cast';
import type { GameState, HeroState } from '../engine/types';
import type { Place } from './content';
import { Panel, RoomBanner } from './parts';
import type { HeroPressSlot, PlaceViewSlot, PressSlot, ReportWords } from './slots';
import './css/buildings.css';

const grit = (n: number) => `${n} Grit`;
const keys = (n: number) => `${n} Keystones`;
const price = (cost: number, currency: 'grit' | 'keystones') => (currency === 'grit' ? grit(cost) : keys(cost));

/** Every sentence of buildings on screen. A test runs the dash check over every string here. */
export const BUILDING_WORDS = {
  // The measurers' hall.
  inHand: (n: number) => `Catalysts in hand: ${n}.`,
  make: (cost: number) => `Make a catalyst: ${grit(cost)}`,
  odds: (inTen: number) => `Works ${inTen} times in 10. If it does not work, the Grit is spent.`,
  sure: (cost: number) => `Buy a sure one: ${keys(cost)}`,
  sureNote: 'The Guild sells sure ones. They always work!',
  sureShut: (floor: number) => `The Guild sells sure ones after floor ${floor}.`,
  /** The hall while a measurer lives and the presses' floor is not cleared yet. */
  pressShut: (floor: number) => `The presses start once Floor ${floor} is cleared!`,
  /** The hall while no measurer lives on the island, for a game that has had one. */
  noMeasurer: 'The presses wait for a new measurer!',
  worked: 'It worked! One more catalyst, Master!',
  failed: 'No catalyst this time. The Grit is spent.',
  bought: 'One sure catalyst, bought!',
  // The recovery house.
  mendIntro: (cost: number) => `Mend one hurt hero a day, right away, for ${grit(cost)}! A mend heals a hurt and nothing else.`,
  nobodyHurt: 'Nobody is hurt. Wonderful!',
  outNext: 'Out until the next day.',
  outMore: (days: number) => `Out for ${days} days, counting today.`,
  /** On the hero page of a hurt hero: one line with the one count of days. */
  hurtNext: (name: string) => `${name} is hurt and cannot go up until the next day.`,
  hurtFor: (name: string, days: number) => `${name} is hurt and cannot go up for ${days} days, counting today.`,
  /** Under the jobs of a hurt hero: a strain from the track, or a hurt from a Daily Expedition. */
  lostToStrain: 'A day lost to a strain gives no rest and no training.',
  lostToHurt: 'A day lost to a hurt gives no rest and no training.',
  mend: (cost: number) => `Mend: ${grit(cost)}`,
  spent: "One mend a day, and today's is used. The next one comes with the next day!",
  // The second ring.
  ringGives: (beds: number, cap: number) => `${beds} more beds, and buildings can rise past level ${cap}!`,
  ringBuy: (cost: number) => `Buy the Second Ring: ${grit(cost)}`,
  ringStands: (beds: number, cap: number) => `The Second Ring stands! ${beds} more beds, and buildings can rise past level ${cap}.`,
  // The training ground.
  trainingLevel: (level: number, top: number, rank: number) => `Training Ground level ${level} of ${top}. Top rank ${rank}.`,
  trainingNext: (rank: number) => `Next level: top rank ${rank}. One more place.`,
  rankHeld: (rank: number, floor: number) => `Ranks past ${rank} open once Floor ${floor} is cleared. A new level gives its place at once!`,
  upgrade: (cost: string) => `Upgrade: ${cost}`,
  trainingTop: 'This is the top level!',
  needsRing: (cap: number) => `Levels above ${cap} need the Second Ring.`,
  // Refusals.
  noGrit: 'Not enough Grit, Master!',
  noKeystones: 'Not enough Keystones, Master!',
  // The hall report.
  reportRecovery: (cost: number) => `The Recovery House is open! Mend a hurt hero for ${grit(cost)}.`,
  reportRing: (cost: number) => `The Second Ring is for sale, Master! ${grit(cost)}.`,
  // The doors in the Hall footer.
  hallDoor: (catalysts: number) => `${catalysts} ${catalysts === 1 ? 'catalyst' : 'catalysts'} in hand`,
  recoveryDoor: (hurt: number) => (hurt === 0 ? 'nobody hurt' : `${hurt} hurt`),
  ringDoor: (cost: number) => `for sale, ${grit(cost)}`,
};

const W = BUILDING_WORDS;
const R = BUILDING_RULES;

/** The words for a refusal that a player can fix, or '' for one the screen shows some other way. */
function whyText(why: BuyWhy | null, currency: 'grit' | 'keystones' = 'grit'): string {
  if (why === 'purse') return currency === 'grit' ? W.noGrit : W.noKeystones;
  if (why === 'ring') return W.needsRing(R.capBeforeRing);
  if (why === 'spent') return W.spent;
  return '';
}

/** True once a building's place has opened: after its floor, or for the measurers' hall, while a measurer lives. */
function placeOpen(game: GameState, place: Place): boolean {
  if (place.id === 'magic') return hallOpen(game);
  if (place.opensAfter !== undefined) return game.highestFloor >= place.opensAfter;
  return false;
}

/** True while a building's place is drawn as shut on the island picture. */
export function buildingShut(game: GameState, place: Place): boolean {
  return !placeOpen(game, place);
}

/** True while the Guild's sale of a sure catalyst is open: from its floor, whether or not a measurer lives. */
export function sureOnSale(game: GameState): boolean {
  return game.highestFloor >= R.sureFloor;
}

/**
 * The Guild's sure catalyst: the button with its price, a note, and why it cannot be bought when it cannot.
 * The measurers' hall and the Tempering House both show it, so a game with no measurer can still buy one.
 */
export function SureCatalystBuy(props: PressSlot & { label?: string; note?: string; onBought?: () => void }) {
  const { game } = props;
  const sure = sureCatalystOffer(game);
  const buy = () => {
    const next = props.dispatch({ type: 'makeCatalyst', sure: true });
    if (next !== game) props.onBought?.();
  };
  const why = whyText(sure.why, 'keystones');
  return (
    <div class="building-buy sure-buy">
      <button disabled={!sure.can} onClick={buy}>
        {props.label ?? W.sure(sure.cost)}
      </button>
      <p class="muted">{sure.why === 'shut' ? W.sureShut(R.sureFloor) : (props.note ?? W.sureNote)}</p>
      {why && <p class="muted">{why}</p>}
    </div>
  );
}

/** True if a measurer has ever lived on this island: one who was called, whether or not they live now. */
function hadMeasurer(game: GameState): boolean {
  return game.everOwned.some((id) => castById(id)?.role === 'caster') || game.ossuary.some((d) => d.named && castById(d.id)?.role === 'caster');
}

/** The measurers' hall: make a catalyst for Grit, or buy a sure one. Before its floor, one line and no button. */
function MagicHall(props: PlaceViewSlot) {
  const { game } = props;
  const [last, setLast] = useState<'worked' | 'failed' | 'bought' | null>(null);
  const press = catalystOffer(game);
  const makeOne = () => {
    const next = props.dispatch({ type: 'makeCatalyst', sure: false });
    if (next !== game) setLast(next.catalysts > game.catalysts ? 'worked' : 'failed');
  };
  if (press.why === 'shut') {
    return (
      <div class="building">
        <p class="system">{W.pressShut(R.pressFloor)}</p>
      </div>
    );
  }
  return (
    <div class="building">
      <p class="system">{W.inHand(game.catalysts)}</p>
      <div class="building-buy">
        <button class="primary" disabled={!!press.why} onClick={makeOne}>
          {W.make(press.cost)}
        </button>
        <p class="system">{W.odds(Math.round(press.odds * 10))}</p>
        {whyText(press.why) && <p class="muted">{whyText(press.why)}</p>}
      </div>
      <SureCatalystBuy game={game} dispatch={props.dispatch} onBought={() => setLast('bought')} />
      {last && (
        <p class="system building-last" role="status">
          {W[last]}
        </p>
      )}
    </div>
  );
}

/** How long a hurt hero is out, in words. */
function outText(game: GameState, hero: HeroState): string {
  const days = outFor(game, hero);
  return days <= 1 ? W.outNext : W.outMore(days);
}

/** The mend button for one hurt hero, with its price, and why it cannot be pressed when it cannot. */
function Mend(props: { game: GameState; hero: HeroState; dispatch: PressSlot['dispatch'] }) {
  const offer = mendOffer(props.game, props.hero.id);
  return (
    <span class="mend">
      <button class="small" disabled={!!offer.why} onClick={() => props.dispatch({ type: 'mend', id: props.hero.id })}>
        {W.mend(offer.cost)}
      </button>
      {offer.why === 'purse' && <span class="muted"> {W.noGrit}</span>}
    </span>
  );
}

/** The recovery house: every hurt hero, how long they are out, and a mend for each. */
function RecoveryHouse(props: PlaceViewSlot) {
  const { game } = props;
  const hurt = game.roster.filter((h) => h.named && h.hurt);
  const spent = game.mendDay === game.day;
  return (
    <div class="building">
      <p class="system">{W.mendIntro(R.mendGrit)}</p>
      {spent && <p class="system">{W.spent}</p>}
      {hurt.length === 0 ? (
        <p class="muted">{W.nobodyHurt}</p>
      ) : (
        <ul class="mend-list">
          {hurt.map((h) => (
            <li key={h.id}>
              <button class="quiet" onClick={() => props.onHero(h.id)}>
                <strong>{h.name}</strong>
              </button>{' '}
              <span class="muted">{outText(game, h)}</span> <Mend game={game} hero={h} dispatch={props.dispatch} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The second ring: what it gives, the price, and Buy. Once bought, a line that it stands. */
function SecondRing(props: PlaceViewSlot) {
  const { game } = props;
  if (hasRing(game)) return <p class="system">{W.ringStands(R.ringBeds, R.capBeforeRing)}</p>;
  const offer = ringOffer(game);
  return (
    <div class="building">
      <p class="system">{W.ringGives(R.ringBeds, R.capBeforeRing)}</p>
      <div class="building-buy">
        <button class="primary" disabled={!!offer.why} onClick={() => props.dispatch({ type: 'buyRing' })}>
          {W.ringBuy(offer.cost)}
        </button>
        {whyText(offer.why) && <p class="muted">{whyText(offer.why)}</p>}
      </div>
    </div>
  );
}

/** The measurers' hall while no measurer lives: its sign, and the Guild's sure catalyst once that is on sale. */
function ShutHall(props: PlaceViewSlot) {
  const { game } = props;
  const [bought, setBought] = useState(false);
  return (
    <div class="building">
      <p class="system">{hadMeasurer(game) ? W.noMeasurer : (props.place.note ?? 'Locked.')}</p>
      {sureOnSale(game) && (
        <>
          <p class="system">{W.inHand(game.catalysts)}</p>
          <SureCatalystBuy game={game} dispatch={props.dispatch} onBought={() => setBought(true)} />
          {bought && (
            <p class="system building-last" role="status">
              {W.bought}
            </p>
          )}
        </>
      )}
    </div>
  );
}

/** The room picture of each building, drawn at the top of its screen. */
export const ROOM_PICTURE: Record<string, string> = { magic: 'measurers-hall', recovery: 'recovery-house', scaffold: 'second-ring' };

/** The screen of one building on the island. Before it opens, it says what its sign has always said. */
export function BuildingView(props: PlaceViewSlot) {
  const { place } = props;
  const open = placeOpen(props.game, place);
  return (
    <Panel title={place.label} onBack={props.onBack}>
      {ROOM_PICTURE[place.id] && <RoomBanner id={ROOM_PICTURE[place.id]} />}
      {!open && place.id === 'magic' && <ShutHall {...props} />}
      {!open && place.id !== 'magic' && <p class="system">{place.note ?? 'Locked.'}</p>}
      {open && place.id === 'magic' && <MagicHall {...props} />}
      {open && place.id === 'recovery' && <RecoveryHouse {...props} />}
      {open && place.id === 'scaffold' && <SecondRing {...props} />}
    </Panel>
  );
}

/** On the hero page: mend a hurt hero, once the recovery house is open. */
export function MendButton(props: HeroPressSlot) {
  if (!props.hero.hurt || !recoveryOpen(props.game)) return null;
  const spent = mendOffer(props.game, props.hero.id).why === 'spent';
  return (
    <p class="mend-row">
      <Mend game={props.game} hero={props.hero} dispatch={props.dispatch} />
      {spent && <span class="muted"> {W.spent}</span>}
    </p>
  );
}

/** The hurt line on the hero page, with the one count of days, and the line under the jobs. */
export function hurtLine(game: GameState, hero: HeroState): string {
  const days = outFor(game, hero);
  return days > 1 ? W.hurtFor(hero.name, days) : W.hurtNext(hero.name);
}

/** The line under the jobs of a hurt hero: a hurt from a run lasts past the next day turn, a strain does not. */
export function lostDayLine(game: GameState, hero: HeroState): string {
  return hero.hurtUntil > game.day ? W.lostToHurt : W.lostToStrain;
}

/** One door in the Hall footer. */
function Door(props: { label: string; note: string; onOpen: () => void; cls: string }) {
  return (
    <button class={'door open ' + props.cls} onClick={props.onOpen}>
      {props.label} <em>{props.note}</em>
    </button>
  );
}

/** True once the measurers' hall has a door in the Hall footer: once it presses, or once the Guild sells. */
function hallDoorOpen(game: GameState): boolean {
  return (hallOpen(game) && game.highestFloor >= R.pressFloor) || sureOnSale(game);
}

/**
 * The doors of the buildings in the Hall footer, each once its place is open: the measurers' hall once a living measurer
 * can press or once the Guild sells a sure catalyst, the recovery house from its floor, and the second ring from its
 * floor until it is bought. On a phone the island picture is small, and a figure can stand on a place.
 */
export function BuildingDoors(props: { game: GameState; onOpen: (place: Place) => void; places: Place[] }) {
  const { game } = props;
  const place = (id: string) => props.places.find((p) => p.id === id);
  const magic = place('magic');
  const recovery = place('recovery');
  const ring = place('scaffold');
  const hurt = game.roster.filter((h) => h.named && h.hurt).length;
  return (
    <>
      {magic && hallDoorOpen(game) && <Door cls="hall-door" label={magic.label} note={W.hallDoor(game.catalysts)} onOpen={() => props.onOpen(magic)} />}
      {recovery && recoveryOpen(game) && <Door cls="recovery-door" label={recovery.label} note={W.recoveryDoor(hurt)} onOpen={() => props.onOpen(recovery)} />}
      {ring && game.highestFloor >= R.ringFloor && !hasRing(game) && <Door cls="ring-door" label={ring.label} note={W.ringDoor(R.ringGrit)} onOpen={() => props.onOpen(ring)} />}
    </>
  );
}

/** On the track screen: the training ground's level, what the next one gives, its price, and the ring if it needs one. */
export function TrackUpgrade(props: PressSlot) {
  const { game } = props;
  const offer = trainingOffer(game);
  return (
    <div class="track-upgrade">
      <p class="system">{W.trainingLevel(trainingLevel(game), R.trainingCap, rankCap(game))}</p>
      {(rankCapHeld(game) || (offer && game.highestFloor < OPENS.growth)) && <p class="muted rank-held">{W.rankHeld(BASE_RANK_CAP, OPENS.growth)}</p>}
      {offer ? (
        <div class="building-buy">
          <p class="system">{W.trainingNext(offer.rankCap)}</p>
          <button class="small" disabled={!!offer.why} onClick={() => props.dispatch({ type: 'upgradeBuilding', building: 'training' })}>
            {W.upgrade(price(offer.cost, offer.currency))}
          </button>
          {whyText(offer.why, offer.currency) && <p class="muted">{whyText(offer.why, offer.currency)}</p>}
        </div>
      ) : (
        <p class="muted">{W.trainingTop}</p>
      )}
    </div>
  );
}

/** The words for the buildings' own lines of the hall report. */
export const reportText: ReportWords = (_game, line) => {
  if (line.kind !== 'opens') return '';
  if (line.what === 'recovery') return W.reportRecovery(R.mendGrit);
  if (line.what === 'ring') return W.reportRing(R.ringGrit);
  return '';
};
