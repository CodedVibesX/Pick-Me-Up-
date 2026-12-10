// The screens of hallmarks: a hero's slots and hallmarks, the marks known on the party picker, the choice of two,
// and the hallmarks a climb showed.

import { HALLMARKS, type HallmarkDef } from '../data/hallmarks';
import { awake, heldBy, isShown, slotsAt } from '../engine/hallmarks';
import type { GameState, HeroState } from '../engine/types';
import type { HeroPressSlot, HeroSlot, ReportWords, ResultSlot } from './slots';
import './css/hallmarks.css';

/** Every sentence of hallmarks on screen. A test runs the dash check over every string here. */
export const HALLMARK_WORDS = {
  title: 'Hallmarks',
  unseen: 'Not seen yet',
  unseenNote: 'It shows itself the first time it acts.',
  empty: 'Empty slot',
  emptyNote: 'Promotion offers a choice of two for it.',
  noSlot: 'No hallmark slot yet. A first slot comes with Promotion.',
  asleep: 'Hallmarks wake once floor 6 is cleared.',
  offerTitle: 'Pick a hallmark',
  offerNote: 'One press picks. A pick is for good.',
  pick: 'Pick',
  pickLabel: (name: string) => `Pick ${name}`,
  shown: (hero: string, mark: string) => `Hallmark seen! ${hero}: ${mark}.`,
};

const defOf = (id: string): HallmarkDef | undefined => HALLMARKS.find((d) => d.id === id);

type Slot = { kind: 'known'; def: HallmarkDef } | { kind: 'unseen' } | { kind: 'empty' };

/** What fills each slot of this hero's star, in order: their own from birth first, then those picked. */
function slotsOf(game: GameState, hero: HeroState): Slot[] {
  const held = heldBy(hero);
  const out: Slot[] = [];
  for (let i = 0; i < slotsAt(hero.star); i++) {
    const id = held[i];
    const def = id ? defOf(id) : undefined;
    if (!def) out.push({ kind: 'empty' });
    else if (isShown(game, hero, def.id)) out.push({ kind: 'known', def });
    else out.push({ kind: 'unseen' });
  }
  return out;
}

/** On the hero page: the hero's hallmark slots and what fills them. Nothing at all before floor 6, unless a pick or an offer is waiting. */
export function HallmarkPanel({ game, hero, dispatch }: HeroPressSlot) {
  const offer = !!hero.hallmarkOffer?.length;
  if (!awake(game) && hero.hallmarks.length === 0 && !offer) return null;
  const slots = slotsOf(game, hero);
  if (slots.length === 0 && !hero.named) return null;
  return (
    <section class="hallmarks">
      <h3>{HALLMARK_WORDS.title}</h3>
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
              {s.kind === 'empty' && (
                <>
                  <strong>{HALLMARK_WORDS.empty}</strong>
                  <br />
                  <span class="muted">{HALLMARK_WORDS.emptyNote}</span>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p class="muted">{HALLMARK_WORDS.noSlot}</p>
      )}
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
