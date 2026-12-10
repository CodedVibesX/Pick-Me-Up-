// The screens of requests: the open request in the Hall and on its hero's page, with Yes and No, and the lines of
// the hall report. Every number an answer moves is shown before the press.

import { useState } from 'preact/hooks';
import { GIFT_TIERS } from '../data/gifts';
import { GIFT_MOOD, cheapestOf, priceOf } from '../engine/gifts';
import { REQUEST_NUMBERS as N, answerRefusal, askLine, nameOf } from '../engine/requests';
import type { GameState, RequestState } from '../engine/types';
import type { HallSlot, HeroPressSlot, ReportWords, Send } from './slots';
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
  yesRest: (name: string, mood: number, favour: number) => `Yes: ${name} rests until the day turns. Kept: +${mood} Mood and ${favour} Bond progress.`,
  yesThing: (thing: string, price: string, mood: number, favour: number) =>
    `Yes: buys ${thing} for ${price} and gives it. +${mood} Mood, ${favour} Bond progress and a point of skill practice.`,
  yesCompany: (name: string, other: string, mood: number, favour: number) => `Yes: a Promise. Take ${other} on ${name}'s next climb. Kept: +${mood} Mood and ${favour} Bond progress.`,
  broken: (cost: number, favour: number) => `A broken Promise costs ${cost} Mood and ${favour} Bond progress.`,
  noCost: (cost: number) => `No: costs ${cost} Mood.`,
  waits: (day: number, cost: number) => `Waits until the end of Day ${day}. Left unanswered, it costs ${cost} Mood.`,
  short: (mood: number, cost: number) => `Yes: +${mood} Mood. No: costs ${cost} Mood.`,
  out: (name: string) => `${name} has been out today. A day off can start tomorrow!`,
  price: 'Not enough to pay.',
  promiseRest: (name: string) => `${name} rests until the day turns. Going out before then breaks it.`,
  promiseCompany: (name: string, other: string) => `Take ${other} on ${name}'s next climb. Going up without ${other} breaks it. If ${other} cannot go, it costs nothing.`,
  granted: 'Request granted!',
  promised: 'Promise made!',
  declined: 'Request declined.',
  reportAsk: (name: string) => `${name} has a Request, Master! Answer it in the Hall.`,
  reportLapsed: (name: string) => `${name}'s Request went unanswered.`,
};

const W = REQUEST_WORDS;

/** The thing a yes would buy, with its name in small letters and its price in words. */
function thingOf(r: RequestState): { name: string; price: string; favour: number } | null {
  const thing = r.kind === 'thing' && r.what ? cheapestOf(r.what) : undefined;
  if (!thing) return null;
  const p = priceOf(thing);
  return { name: thing.name[0].toLowerCase() + thing.name.slice(1), price: p.keystones > 0 ? W.keystones(p.keystones) : W.grit(p.grit), favour: GIFT_TIERS[thing.tier].favour };
}

/** What a yes does, in one sentence. */
function yesText(game: GameState, r: RequestState): string {
  const name = nameOf(game, r.id);
  if (r.kind === 'rest') return W.yesRest(name, N.keptMood, N.keptFavour);
  if (r.kind === 'company') return W.yesCompany(name, nameOf(game, r.what ?? ''), N.keptMood, N.keptFavour);
  const t = thingOf(r)!;
  return W.yesThing(t.name, t.price, N.keptMood + GIFT_MOOD, N.keptFavour + t.favour);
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
  return '';
};
