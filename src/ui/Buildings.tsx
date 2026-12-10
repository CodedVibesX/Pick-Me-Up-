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
import { rankCap, trainingLevel } from '../engine/progress';
import type { GameState, HeroState } from '../engine/types';
import type { Place } from './content';
import { Panel } from './parts';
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
  worked: 'It worked! One more catalyst, Master!',
  failed: 'No catalyst this time. The Grit is spent.',
  bought: 'One sure catalyst, bought!',
  // The recovery house.
  mendIntro: (cost: number) => `Mend one hurt hero a day, right away, for ${grit(cost)}! A mend heals a hurt and nothing else.`,
  nobodyHurt: 'Nobody is hurt. Wonderful!',
  outNext: 'Out until the next day.',
  outMore: (days: number) => `Out for ${days} more days.`,
  mend: (cost: number) => `Mend: ${grit(cost)}`,
  spent: "One mend a day, and today's is used. The next one comes with the next day!",
  // The second ring.
  ringGives: (beds: number, cap: number) => `${beds} more beds, and buildings can rise past level ${cap}!`,
  ringBuy: (cost: number) => `Buy the Second Ring: ${grit(cost)}`,
  ringStands: (beds: number, cap: number) => `The Second Ring stands! ${beds} more beds, and buildings can rise past level ${cap}.`,
  // The training ground.
  trainingLevel: (level: number, top: number, rank: number) => `Training Ground level ${level} of ${top}. Top rank ${rank}.`,
  trainingNext: (rank: number) => `Next level: top rank ${rank}. One more place.`,
  upgrade: (cost: string) => `Upgrade: ${cost}`,
  trainingTop: 'This is the top level!',
  needsRing: (cap: number) => `Levels above ${cap} need the Second Ring.`,
  // Refusals.
  noGrit: 'Not enough Grit, Master!',
  noKeystones: 'Not enough Keystones, Master!',
  // The hall report.
  reportRecovery: (cost: number) => `The Recovery House is open! Mend a hurt hero for ${grit(cost)}.`,
  reportRing: (cost: number) => `The Second Ring is for sale, Master! ${grit(cost)}.`,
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

/** The measurers' hall: make a catalyst for Grit, or buy a sure one. */
function MagicHall(props: PlaceViewSlot) {
  const { game } = props;
  const [last, setLast] = useState<'worked' | 'failed' | 'bought' | null>(null);
  const press = catalystOffer(game);
  const sure = sureCatalystOffer(game);
  const makeOne = () => {
    const next = props.dispatch({ type: 'makeCatalyst', sure: false });
    if (next !== game) setLast(next.catalysts > game.catalysts ? 'worked' : 'failed');
  };
  const buySure = () => {
    const next = props.dispatch({ type: 'makeCatalyst', sure: true });
    if (next !== game) setLast('bought');
  };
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
      <div class="building-buy">
        <button disabled={!sure.can} onClick={buySure}>
          {W.sure(sure.cost)}
        </button>
        <p class="muted">{sure.why === 'shut' ? W.sureShut(R.sureFloor) : W.sureNote}</p>
        {whyText(sure.why, 'keystones') && <p class="muted">{whyText(sure.why, 'keystones')}</p>}
      </div>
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

/** The screen of one building on the island. Before it opens, it says what its sign has always said. */
export function BuildingView(props: PlaceViewSlot) {
  const { place } = props;
  const open = placeOpen(props.game, place);
  return (
    <Panel title={place.label} onBack={props.onBack}>
      {!open && <p class="system">{place.note ?? 'Locked.'}</p>}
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
      <span class="muted">{outText(props.game, props.hero)} </span>
      <Mend game={props.game} hero={props.hero} dispatch={props.dispatch} />
      {spent && <span class="muted"> {W.spent}</span>}
    </p>
  );
}

/** On the track screen: the training ground's level, what the next one gives, its price, and the ring if it needs one. */
export function TrackUpgrade(props: PressSlot) {
  const { game } = props;
  const offer = trainingOffer(game);
  return (
    <div class="track-upgrade">
      <p class="system">{W.trainingLevel(trainingLevel(game), R.trainingCap, rankCap(game))}</p>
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
