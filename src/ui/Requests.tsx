// The screens of requests: the open request in the Hall and on its hero's page, with Yes and No, and the lines of
// the hall report. Every number an answer moves is shown before the press.

import { useState } from 'preact/hooks';
import { GIFT_TIERS } from '../data/gifts';
import { GIFT_MOOD, cheapestOf, priceOf } from '../engine/gifts';
import { REQUEST_NUMBERS as N, answerRefusal, askLine, nameOf } from '../engine/requests';
import type { GameState, PromiseOutcome, RequestState } from '../engine/types';
import { canGainBond, canPractise } from './Gifts';
import { SIGN_PICTURE } from './content';
import { ThingPicture } from './parts';
import type { GameSlot, HallSlot, HeroPressSlot, ReportWords, ResultSlot, Send } from './slots';
import './css/requests.css';

/** Every sentence of requests on screen. A test runs the dash check over every string here. */
export const REQUEST_WORDS = {
  request: 'Request',
  promise: 'Promise',
  yes: 'Yes',
  yesFor: (price: string) => `Yes, for ${price}`,
  no: 'No',
  grit: (n: number) => `${n} Grit`,
  keystones: (n: number) => `${n} Keystones`,
  /** What a kept request gives this hero: Mood always, Bond progress and practice only when they can be had. */
  gains: (mood: number, favour: number | null, practice: boolean) => {
    const parts = [`+${mood} Mood`, ...(favour !== null ? [`${favour} Bond progress`] : []), ...(practice ? ['a point of skill practice'] : [])];
    return parts.length === 1 ? parts[0] : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
  },
  yesRest: (name: string, gains: string) => `Yes: ${name} rests until the day turns, then goes back to the job they had. Kept: ${gains}.`,
  yesThing: (thing: string, price: string, gains: string) => `Yes: buys ${thing} for ${price} and gives it. ${gains}.`,
  yesCompany: (name: string, other: string, gains: string) => `Yes: a Promise. Take ${other} on ${name}'s next climb. Kept: ${gains}.`,
  broken: (cost: number, favour: number) => `A broken Promise costs ${cost} Mood and ${favour} Bond progress.`,
  noCost: (cost: number) => `No: costs ${cost} Mood.`,
  waits: (day: number, cost: number) => `Waits until the end of Day ${day}. Left unanswered, it costs ${cost} Mood.`,
  short: (mood: number, cost: number) => `Yes: +${mood} Mood. No: costs ${cost} Mood.`,
  out: (name: string) => `${name} has been out today. A day off can start tomorrow!`,
  price: 'Not enough to pay.',
  promiseRest: (name: string) => `${name} rests until the day turns. Going out before then breaks it.`,
  promiseCompany: (name: string, other: string) => `Take ${other} on ${name}'s next climb. Going up without ${other} breaks it. If ${other} cannot go, it costs nothing.`,
  promiseEnds: (day: number) => `If no climb settles it by the end of Day ${day}, it ends and costs nothing.`,
  granted: 'Request granted!',
  promised: 'Promise made!',
  declined: 'Request declined.',
  reportAsk: (name: string) => `${name} has a Request, Master! Answer it in the Hall.`,
  reportLapsed: (name: string) => `${name}'s Request went unanswered.`,
  /** How a promise ended: on the result card when a climb settled it, and in the hall report when a day turn did. */
  promiseKept: (name: string, mood: number) => `Promise kept for ${name}! +${mood} Mood.`,
  promiseBroken: (name: string, cost: number) => `The Promise to ${name} was broken. It cost ${cost} Mood.`,
  promiseVoid: (name: string) => `The Promise to ${name} came to nothing. It costs nothing!`,
  /** On the party picker while a promise is open. */
  pickerPromise: (text: string) => `Promise: ${text}`,
  /** The short form on the report strip. */
  stripPromise: 'a promise settled',
};

const W = REQUEST_WORDS;

/** The thing a yes would buy, with its name in small letters and its price in words. */
function thingOf(r: RequestState): { name: string; price: string; favour: number } | null {
  const thing = r.kind === 'thing' && r.what ? cheapestOf(r.what) : undefined;
  if (!thing) return null;
  const p = priceOf(thing);
  return { name: thing.name[0].toLowerCase() + thing.name.slice(1), price: p.keystones > 0 ? W.keystones(p.keystones) : W.grit(p.grit), favour: GIFT_TIERS[thing.tier].favour };
}

/** What a yes does, in one sentence. It promises only what this hero can be given. */
function yesText(game: GameState, r: RequestState): string {
  const name = nameOf(game, r.id);
  const hero = game.roster.find((h) => h.id === r.id);
  const bond = !!hero && canGainBond(hero);
  if (r.kind === 'rest') return W.yesRest(name, W.gains(N.keptMood, bond ? N.keptFavour : null, false));
  if (r.kind === 'company') return W.yesCompany(name, nameOf(game, r.what ?? ''), W.gains(N.keptMood, bond ? N.keptFavour : null, false));
  const t = thingOf(r)!;
  return W.yesThing(t.name, t.price, W.gains(N.keptMood + GIFT_MOOD, bond ? N.keptFavour + t.favour : null, !!hero && canPractise(game, hero)));
}

/** How a settled promise ended, in one line. */
function promiseLine(game: GameState, id: string, outcome: PromiseOutcome): string {
  const name = nameOf(game, id);
  if (outcome === 'kept') return W.promiseKept(name, N.keptMood);
  if (outcome === 'broken') return W.promiseBroken(name, N.brokenCost);
  return W.promiseVoid(name);
}

/** On the party picker: the open promise, in one line, before the party is sent. */
export function PickerPromise(props: GameSlot) {
  const r = liveRequest(props.game);
  if (!r || !r.promised) return null;
  return <p class="system picker-promise">{W.pickerPromise(promiseText(props.game, r))}</p>;
}

/** On the result card: a promise this climb settled as it set out. */
export function ResultPromise(props: ResultSlot) {
  const p = props.report.promise;
  if (!p) return null;
  return <p class="system result-promise">{promiseLine(props.game, p.id, p.outcome)}</p>;
}

/** The mood a yes brings, for the short line on the hero page. */
const yesMood = (r: RequestState) => N.keptMood + (r.kind === 'thing' ? GIFT_MOOD : 0);

/** The words on the Yes button: with the price for a thing. */
function yesLabel(r: RequestState): string {
  const t = thingOf(r);
  return t ? W.yesFor(t.price) : W.yes;
}

/** What an open promise says. */
function promiseText(game: GameState, r: RequestState): string {
  const name = nameOf(game, r.id);
  return r.kind === 'company' ? W.promiseCompany(name, nameOf(game, r.what ?? '')) : W.promiseRest(name);
}

/** Why Yes is off, in words, or null when it is on. */
function yesBlock(game: GameState, r: RequestState): string | null {
  const why = answerRefusal(game, true);
  if (why === 'out') return W.out(nameOf(game, r.id));
  if (why === 'price') return W.price;
  return null;
}

/** Yes and No, and the line for what was done once one is pressed. */
function Answers({ game, dispatch, onSaid }: { game: GameState; dispatch: Send; onSaid: (line: string) => void }) {
  const r = game.request!;
  const send = (yes: boolean) => {
    const after = dispatch({ type: 'answerRequest', yes });
    if (after === game) return;
    onSaid(!yes ? W.declined : after.request?.promised ? W.promised : W.granted);
  };
  return (
    <div class="row request-answers">
      <button class="primary" disabled={!!answerRefusal(game, true)} onClick={() => send(true)}>
        {yesLabel(r)}
      </button>
      <button disabled={!!answerRefusal(game, false)} onClick={() => send(false)}>
        {W.no}
      </button>
    </div>
  );
}

/** The open request of the island, if its hero lives. */
function liveRequest(game: GameState): RequestState | null {
  const r = game.request;
  return r && game.roster.some((h) => h.id === r.id && h.named) ? r : null;
}

/** On the hero page: an open request of this hero, in one line, with Yes and No. Or the promise. */
export function RequestNote(props: HeroPressSlot) {
  const { game, hero, dispatch } = props;
  const [said, setSaid] = useState<string | null>(null);
  const r = liveRequest(game);
  if (!r || r.id !== hero.id) return said ? <p class="request-note system">{said}</p> : null;
  if (r.promised) {
    return (
      <p class="request-note">
        <strong class="system">{W.promise}: </strong>
        <span class="muted">{promiseText(game, r)}</span>
      </p>
    );
  }
  const block = yesBlock(game, r);
  return (
    <div class="request-note">
      <p>
        <strong class="system">{W.request}: </strong>
        <span class="plain">{askLine(game, r)}</span>
      </p>
      <p class="muted">{W.short(yesMood(r), N.noCost)}</p>
      {block && <p class="plain request-block">{block}</p>}
      <Answers game={game} dispatch={dispatch} onSaid={setSaid} />
    </div>
  );
}

/** In the Hall, by the report strip: the open request with Yes and No, or the promise that waits. */
export function HallNotes(props: HallSlot) {
  const { game, dispatch, onHero } = props;
  const [said, setSaid] = useState<string | null>(null);
  const r = liveRequest(game);
  if (!r) return said ? <p class="request-card request-said system">{said}</p> : null;
  const head = (word: string) => (
    <p class="request-head">
      <ThingPicture id={SIGN_PICTURE.request} size={28} />
      <strong class="system">{word}</strong>{' '}
      <button class="small quiet request-who" onClick={() => onHero(r.id)}>
        {nameOf(game, r.id)}
      </button>
    </p>
  );
  if (r.promised) {
    return (
      <section class="request-card promise">
        {head(W.promise)}
        <p class="muted">{promiseText(game, r)}</p>
        {r.kind === 'company' && <p class="muted promise-ends">{W.promiseEnds(r.since + N.promiseDays - 1)}</p>}
      </section>
    );
  }
  const block = yesBlock(game, r);
  return (
    <section class="request-card">
      {head(W.request)}
      <p class="plain request-line">{askLine(game, r)}</p>
      <p class="muted">{yesText(game, r)}</p>
      {r.kind !== 'thing' && <p class="muted">{W.broken(N.brokenCost, N.brokenFavour)}</p>}
      <p class="muted">{W.noCost(N.noCost)}</p>
      <p class="muted">{W.waits(r.since + N.lapse - 1, N.lapseCost)}</p>
      {block && <p class="plain request-block">{block}</p>}
      <Answers game={game} dispatch={dispatch} onSaid={setSaid} />
    </section>
  );
}

/** The words for the requests' own lines of the hall report. */
export const reportText: ReportWords = (game, line) => {
  if (line.kind === 'request') return W.reportAsk(nameOf(game, line.id));
  if (line.kind === 'requestLapsed') return W.reportLapsed(nameOf(game, line.id));
  if (line.kind === 'promise') return promiseLine(game, line.id, line.outcome);
  return '';
};
