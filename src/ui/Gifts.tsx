// The screens of gifts and mood: the Guild Store on the hero page, the fill of the Bond meter, and the Low Mood tag.

import { useState } from 'preact/hooks';
import { GIFTS, GIFT_KINDS, GIFT_TIERS, type GiftDef } from '../data/gifts';
import { favourShare, FAVOUR_FILL } from '../engine/favour';
import { GIFT_MOOD, GIFT_STING, cheapestOf, giftRefusal, knownReaction, priceOf, reactionOf, storeOpen, type Reaction } from '../engine/gifts';
import { MEAL_MOOD } from '../engine/island';
import { lowInFight } from '../engine/mood';
import { rankCap, trainingTarget } from '../engine/progress';
import type { GameState, HeroState } from '../engine/types';
import { SIGN_PICTURE } from './content';
import { ThingPicture } from './parts';
import type { HeroPressSlot, HeroSlot, ReportWords } from './slots';
import './css/gifts.css';

/** Every sentence of gifts and mood on screen. A test runs the dash check over every string here. */
export const GIFT_WORDS = {
  open: 'Guild Store',
  close: 'Close the store',
  heading: 'Guild Store',
  intro: (name: string) => `Treat ${name}! One gift a day for each hero.`,
  /** What a liked gift gives this hero: Mood always, practice and Bond progress only when they can be had. */
  odds: (practice: boolean, bond: boolean) =>
    `A gift they like: +${GIFT_MOOD} Mood${practice && bond ? ', a point of skill practice, and Bond progress' : practice ? ' and a point of skill practice' : bond ? ' and Bond progress' : ''}. Some heroes are picky: a gift they mind costs ${GIFT_STING} Mood.`,
  bondTiers: (low: number, high: number, keys: number) => `Bond progress for a liked gift: ${low} for ${GIFT_TIERS.low.grit} Grit, ${high} for ${GIFT_TIERS.high.grit} Grit, ${keys} for ${GIFT_TIERS.keys.keystones} Keystones.`,
  wallet: (grit: number, keystones: number) => `You have ${grit} Grit and ${keystones} Keystones.`,
  pushed: 'Top picks! Everyone loves these!',
  give: (price: string) => `Give for ${price}`,
  grit: (n: number) => `${n} Grit`,
  keystones: (n: number) => `${n} Keystones`,
  short: 'Not enough to pay.',
  marks: { liked: 'Favourite!', none: 'Tried', minded: 'Not a favourite' } as Record<Reaction, string>,
  refusal: {
    refusing: (name: string) => `${name} is taking a break and takes no gifts today.`,
    climbing: (name: string) => `${name} is out on a climb.`,
    today: (name: string) => `${name} has had today's gift. Another one tomorrow!`,
  },
  taken: {
    liked: (name: string) => `${name} is glad of it.`,
    none: (name: string) => `${name} takes it and says nothing.`,
    minded: (name: string) => `${name} would rather you had not.`,
  } as Record<Reaction, (name: string) => string>,
  lowMood: 'Low Mood',
  lowMoodMeans: 'softer hits, skips Focus orders',
  storeOpens: 'The Guild Store is open, Master! Treat your heroes from their page!',
  /** The one press gift on the roster list. */
  quick: (thing: string, price: string) => `Give ${thing}: ${price}`,
  quickToday: "Today's gift is given!",
};

/** The fill of the Bond meter out of 1: the bond, plus the share toward its next step while favour can still raise it. */
export function bondFill(hero: HeroState): number {
  const toNext = hero.bond < FAVOUR_FILL.length ? favourShare(hero) : 0;
  return Math.min(5, hero.bond + toNext) / 5;
}

/** True when a liked gift would give this hero a point of skill practice: some skill can still take it. */
export function canPractise(game: GameState, hero: HeroState): boolean {
  return trainingTarget(hero, rankCap(game)) !== null;
}

/** True when a liked gift would give this hero Bond progress: favour fills the bond only up to its third step. */
export function canGainBond(hero: HeroState): boolean {
  return hero.bond < FAVOUR_FILL.length;
}

const priceText = (thing: GiftDef): string => {
  const p = priceOf(thing);
  return p.keystones > 0 ? GIFT_WORDS.keystones(p.keystones) : GIFT_WORDS.grit(p.grit);
};

/** The plain line that says why no gift can be given to this hero today, or null. */
function heroBlock(props: HeroSlot): string | null {
  const any = GIFTS[0];
  const why = giftRefusal(props.game, props.hero.id, any.id);
  if (why === 'refusing' || why === 'climbing' || why === 'today') return GIFT_WORDS.refusal[why](props.hero.name);
  return null;
}

function Mark({ hero, kind }: { hero: HeroState; kind: string }) {
  const known = knownReaction(hero, kind);
  if (!known) return null;
  return (
    <>
      {' '}
      <span class={'gift-mark ' + known}>{GIFT_WORDS.marks[known]}</span>
    </>
  );
}

/** On the hero page, once the store is open: a button that opens the store for this hero inside the page. */
export function GiftPanel(props: HeroPressSlot) {
  const { game, hero, dispatch } = props;
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  if (!storeOpen(game) || !hero.named) return null;

  if (!open) {
    return (
      <div class="gift-panel">
        <button class="small" onClick={() => setOpen(true)}>
          {GIFT_WORDS.open}
        </button>
      </div>
    );
  }

  const blocked = heroBlock(props);
  const give = (thing: GiftDef) => {
    const after = dispatch({ type: 'giveGift', id: hero.id, thing: thing.id });
    if (after !== game) setSaid(GIFT_WORDS.taken[reactionOf(hero, thing.id)](hero.name));
  };
  const row = (thing: GiftDef, marked = false) => {
    const why = giftRefusal(game, hero.id, thing.id);
    return (
      <li key={thing.id} class="gift-row">
        <ThingPicture id={thing.picture} size={32} />
        <span class="gift-name">{thing.name}</span>
        {marked && <Mark hero={hero} kind={thing.kind} />}
        <button class="small" disabled={!!why} title={why === 'price' ? GIFT_WORDS.short : undefined} onClick={() => give(thing)}>
          {GIFT_WORDS.give(priceText(thing))}
        </button>
        {why === 'price' && <span class="muted"> {GIFT_WORDS.short}</span>}
      </li>
    );
  };

  const pushed = GIFTS.filter((g) => g.pushed);
  const pushedKinds = new Set(pushed.map((g) => g.kind));
  const kinds = GIFT_KINDS.filter((k) => GIFTS.some((g) => g.kind === k.id && !g.pushed) && !pushedKinds.has(k.id));
  // Kinds this hero is known to like come first. The rest keep the store's order.
  const ordered = [...kinds.filter((k) => knownReaction(hero, k.id) === 'liked'), ...kinds.filter((k) => knownReaction(hero, k.id) !== 'liked')];
  const t = GIFT_TIERS;

  return (
    <div class="gift-panel open">
      <h3>{GIFT_WORDS.heading}</h3>
      <p class="system">{GIFT_WORDS.intro(hero.name)}</p>
      <p class="muted">{GIFT_WORDS.odds(canPractise(game, hero), canGainBond(hero))}</p>
      {canGainBond(hero) && <p class="muted">{GIFT_WORDS.bondTiers(t.low.favour, t.high.favour, t.keys.favour)}</p>}
      <p class="muted gift-wallet">{GIFT_WORDS.wallet(game.grit, game.keystones)}</p>
      {said && <p class="plain gift-said">{said}</p>}
      {blocked && <p class="plain gift-blocked">{blocked}</p>}
      <div class="gift-kind pushed">
        <p class="system">{GIFT_WORDS.pushed}</p>
        <ul class="gift-list">
          {pushed.map((thing) => row(thing, true))}
        </ul>
      </div>
      {ordered.map((k) => (
        <div key={k.id} class="gift-kind">
          <h4>
            {k.name}
            <Mark hero={hero} kind={k.id} />
          </h4>
          <ul class="gift-list">{GIFTS.filter((g) => g.kind === k.id).map((g) => row(g))}</ul>
        </div>
      ))}
      <button class="small quiet" onClick={() => setOpen(false)}>
        {GIFT_WORDS.close}
      </button>
    </div>
  );
}

/**
 * By the Mood meter on the hero page, and on each row of the party picker: Low Mood, and what it means. Draws no
 * button. It judges mood as the fight will: a climber eats a meal that is ready before the climb starts.
 */
export function MoodTag(props: HeroSlot) {
  const { game, hero } = props;
  const fed = game.meal && hero.named && hero.climber;
  const going = fed ? { ...hero, morale: Math.min(100, hero.morale + MEAL_MOOD) } : hero;
  if (!lowInFight(game, going)) return null;
  return (
    <span class="mood-tag">
      <ThingPicture id={SIGN_PICTURE.lowMood} size={20} />
      <strong>{GIFT_WORDS.lowMood}</strong>: {GIFT_WORDS.lowMoodMeans}
    </span>
  );
}

/** The cheapest thing of a kind this hero is known to like, or null when no liked kind is known yet. */
function quickThing(hero: HeroState): GiftDef | null {
  const known = GIFT_KINDS.filter((k) => knownReaction(hero, k.id) === 'liked')
    .map((k) => cheapestOf(k.id))
    .filter((g): g is GiftDef => !!g);
  const cost = (g: GiftDef) => priceOf(g).grit + priceOf(g).keystones * 1000;
  return [...known].sort((a, b) => cost(a) - cost(b))[0] ?? null;
}

/**
 * On the roster list, beside a named hero whose liked kind is known: one press gives the cheapest thing of that kind.
 * Off, with why, when today's gift is given or the price cannot be paid. The store on the hero page stays for finding
 * out what a hero likes.
 */
export function QuickGift(props: HeroPressSlot) {
  const { game, hero, dispatch } = props;
  const thing = quickThing(hero);
  if (!thing || !QuickGift.shows(game, hero)) return null;
  const why = giftRefusal(game, hero.id, thing.id);
  const name = thing.name[0].toLowerCase() + thing.name.slice(1);
  return (
    <div class="quick-gift">
      <button class="small" disabled={!!why} onClick={() => dispatch({ type: 'giveGift', id: hero.id, thing: thing.id })}>
        <ThingPicture id={thing.picture} size={28} />
        {GIFT_WORDS.quick(name, priceText(thing))}
      </button>
      {why === 'today' && <span class="muted">{GIFT_WORDS.quickToday}</span>}
      {why === 'price' && <span class="muted">{GIFT_WORDS.short}</span>}
      {(why === 'refusing' || why === 'climbing') && <span class="muted">{GIFT_WORDS.refusal[why](hero.name)}</span>}
    </div>
  );
}

/** True when the roster list shows a one press gift for this hero: the store is open and a liked kind is known. */
QuickGift.shows = (game: GameState, hero: HeroState): boolean => storeOpen(game) && hero.named && quickThing(hero) !== null;

/** The words for the gifts' own lines of the hall report. */
export const reportText: ReportWords = (_game, line) => (line.kind === 'opens' && line.what === 'store' ? GIFT_WORDS.storeOpens : '');
