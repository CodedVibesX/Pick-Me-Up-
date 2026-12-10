// The screens of hallmarks: a hero's slots and hallmarks, the marks known on the party picker, the choice of two,
// and the hallmarks a climb showed.

import { HALLMARKS, type HallmarkDef } from '../data/hallmarks';
import { awake, heldBy, isShown } from '../engine/hallmarks';
import { TEMPER_STEPS } from '../engine/tempering';
import { OPENS } from '../engine/opens';
import type { GameState, HeroState } from '../engine/types';
import { SIGN_PICTURE } from './content';
import { ThingPicture } from './parts';
import type { HeroPressSlot, HeroSlot, ReportWords, ResultSlot } from './slots';
import './css/hallmarks.css';

/** Every sentence of hallmarks on screen. A test runs the dash check over every string here. */
export const HALLMARK_WORDS = {
  title: 'Hallmarks',
  unseen: 'Not seen yet',
  unseenNote: 'It shows itself the first time it acts.',
  noSlot: 'No hallmark slot yet. Promotion adds one, with a choice of two.',
  moreSlots: 'Each Promotion adds a slot, with a choice of two.',
  asleep: `Hallmarks wake once floor ${OPENS.hallmarks} is cleared.`,
  offerTitle: 'Pick a hallmark',
  offerNote: 'One press picks. A pick is for good.',
  pick: 'Pick',
  pickLabel: (name: string) => `Pick ${name}`,
  shown: (hero: string, mark: string) => `Hallmark seen! ${hero}: ${mark}.`,
};

/** The floor from which the hero page shows the hallmarks: the floor where stones and catalysts can first be had. */
const PANEL_FLOOR = OPENS.sure;

/** The highest star a Promotion reaches in this build. */
const TOP_STAR = Math.max(...Object.keys(TEMPER_STEPS).map(Number));

const defOf = (id: string): HallmarkDef | undefined => HALLMARKS.find((d) => d.id === id);

type Slot = { kind: 'known'; def: HallmarkDef } | { kind: 'unseen' };

/**
 * The hallmarks this hero holds, in order: their own from birth first, then those picked. A slot a tempering added
 * and that waits for its pick is not drawn as a slot: the choice of two stands in its place.
 */
function filledOf(game: GameState, hero: HeroState): Slot[] {
  const out: Slot[] = [];
  for (const id of heldBy(hero)) {
    const def = defOf(id);
    if (!def) continue;
    out.push(isShown(game, hero, def.id) ? { kind: 'known', def } : { kind: 'unseen' });
  }
  return out;
}

/** On the hero page: the hero's hallmark slots and what fills them. Nothing at all before floor 6, unless a pick or an offer is waiting. */
export function HallmarkPanel({ game, hero, dispatch }: HeroPressSlot) {
  const offer = !!hero.hallmarkOffer?.length;
  if (!awake(game) && hero.hallmarks.length === 0 && !offer) return null;
  // Before floor 5 a player can do nothing with hallmarks, whatever an old save holds.
  if (game.highestFloor < PANEL_FLOOR && !offer) return null;
  const slots = filledOf(game, hero);
  if (slots.length === 0 && !hero.named) return null;
  // Below the top of the ladder a Promotion still adds a slot. At the top nothing more is promised.
  const more = hero.named && hero.star < TOP_STAR;
  return (
    <section class="hallmarks">
      <h3 class="hallmarks-head">
        <ThingPicture id={SIGN_PICTURE.hallmark} size={28} />
        {HALLMARK_WORDS.title}
      </h3>
      {slots.length > 0 ? (
        <ul class="hallmark-slots">
          {slots.map((s, i) => (
            <li key={i} class={'hallmark-slot ' + s.kind}>
              {s.kind === 'known' && (
                <>
                  <strong>{s.def.name}</strong>
                  <br />
                  <span class="muted">{s.def.what}</span>
                </>
              )}
              {s.kind === 'unseen' && (
                <>
                  <strong>{HALLMARK_WORDS.unseen}</strong>
                  <br />
                  <span class="muted">{HALLMARK_WORDS.unseenNote}</span>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : (
        !offer && more && <p class="muted">{HALLMARK_WORDS.noSlot}</p>
      )}
      {slots.length > 0 && !offer && more && <p class="muted">{HALLMARK_WORDS.moreSlots}</p>}
      {!awake(game) && <p class="muted">{HALLMARK_WORDS.asleep}</p>}
      {offer && <OfferChoice game={game} hero={hero} dispatch={dispatch} />}
    </section>
  );
}

/** On each row of the party picker: the hallmarks known, once they act. The row is a button, so this draws no button of its own. */
export function PickerMarks({ game, hero }: HeroSlot) {
  if (!awake(game)) return null;
  const names = heldBy(hero)
    .filter((id) => isShown(game, hero, id))
    .map((id) => defOf(id)?.name)
    .filter((n): n is string => !!n);
  if (names.length === 0) return null;
  return <span class="picker-marks">{names.join(', ')}</span>;
}

/** On the result card: hallmarks that showed themselves for the first time. */
export function ResultMarks({ game, report, outcome }: ResultSlot) {
  const marks = (outcome.marks ?? []).map((m) => ({ m, def: defOf(m.id) })).filter((x) => x.def);
  if (marks.length === 0) return null;
  const nameOf = (id: string) => report.party.find((p) => p.id === id)?.name ?? game.roster.find((h) => h.id === id)?.name ?? id;
  return (
    <>
      {marks.map(({ m, def }) => (
        <p key={m.heroId + m.id} class="system result-mark">
          {HALLMARK_WORDS.shown(nameOf(m.heroId), def!.name)} <span class="muted">{def!.what}</span>
        </p>
      ))}
    </>
  );
}

/** The choice of two hallmarks, with a pick button. Not placed by the screens: the tempering card and HallmarkPanel use it. */
export function OfferChoice({ hero, dispatch }: HeroPressSlot) {
  const choices = (hero.hallmarkOffer ?? []).map(defOf).filter((d): d is HallmarkDef => !!d);
  if (choices.length === 0) return null;
  return (
    <div class="hallmark-offer">
      <h4>{HALLMARK_WORDS.offerTitle}</h4>
      <p class="muted">{HALLMARK_WORDS.offerNote}</p>
      <div class="hallmark-choices">
        {choices.map((d) => (
          <div key={d.id} class="hallmark-choice">
            <ThingPicture id={SIGN_PICTURE.hallmark} size={40} />
            <strong>{d.name}</strong>
            <p class="muted">{d.what}</p>
            <button aria-label={HALLMARK_WORDS.pickLabel(d.name)} onClick={() => dispatch({ type: 'pickHallmark', id: hero.id, hallmark: d.id })}>
              {HALLMARK_WORDS.pick}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The words for the hallmarks' own lines of the hall report. Hallmarks have none. */
export const reportText: ReportWords = () => '';
