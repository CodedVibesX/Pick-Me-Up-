// The screens of gifts and mood: the Guild Store on the hero page, the fill of the Bond meter, and the Low Mood tag.

import { useState } from 'preact/hooks';
import { GIFTS, GIFT_KINDS, GIFT_TIERS, type GiftDef } from '../data/gifts';
import { favourShare, FAVOUR_FILL } from '../engine/favour';
import { GIFT_MOOD, GIFT_STING, giftRefusal, knownReaction, priceOf, reactionOf, storeOpen, type Reaction } from '../engine/gifts';
import { lowInFight } from '../engine/mood';
import type { HeroState } from '../engine/types';
import type { HeroPressSlot, HeroSlot, ReportWords } from './slots';
import './css/gifts.css';

/** Every sentence of gifts and mood on screen. A test runs the dash check over every string here. */
export const GIFT_WORDS = {
  open: 'Guild Store',
  close: 'Close the store',
  heading: 'Guild Store',
  intro: (name: string) => `Treat ${name}! One gift a day for each hero.`,
  odds: `A gift they like: +${GIFT_MOOD} Mood, a point of skill practice, and Bond progress. Some heroes are picky: a gift they mind costs ${GIFT_STING} Mood.`,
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
};

/** The fill of the Bond meter out of 1: the bond, plus the share toward its next step while favour can still raise it. */
export function bondFill(hero: HeroState): number {
  const toNext = hero.bond < FAVOUR_FILL.length ? favourShare(hero) : 0;
  return Math.min(5, hero.bond + toNext) / 5;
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
      <p class="muted">{GIFT_WORDS.odds}</p>
      <p class="muted">{GIFT_WORDS.bondTiers(t.low.favour, t.high.favour, t.keys.favour)}</p>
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

/** By the Mood meter on the hero page, and on each row of the party picker: Low Mood, and what it means. Draws no button. */
export function MoodTag(props: HeroSlot) {
  if (!lowInFight(props.game, props.hero)) return null;
  return (
    <span class="mood-tag">
      <strong>{GIFT_WORDS.lowMood}</strong>: {GIFT_WORDS.lowMoodMeans}
    </span>
  );
}

/** The words for the gifts' own lines of the hall report. */
export const reportText: ReportWords = (_game, line) => (line.kind === 'opens' && line.what === 'store' ? GIFT_WORDS.storeOpens : '');
