// The screens of hallmarks: a hero's slots and hallmarks, the marks known on the party picker, the choice of two,
// and the hallmarks a climb showed. Not built yet: every slot draws nothing.

import type { HeroPressSlot, HeroSlot, ReportWords, ResultSlot } from './slots';
import './css/hallmarks.css';

/** Every sentence of hallmarks on screen. A test runs the dash check over every string here. */
export const HALLMARK_WORDS = {};

/** On the hero page: the hero's hallmark slots and what fills them. */
export function HallmarkPanel(_props: HeroPressSlot) {
  return null;
}

/** On each row of the party picker: the hallmarks known. The row is a button, so this draws no button of its own. */
export function PickerMarks(_props: HeroSlot) {
  return null;
}

/** On the result card: hallmarks that showed themselves for the first time. */
export function ResultMarks(_props: ResultSlot) {
  return null;
}

/** The choice of two hallmarks, with a pick button. Not placed by the screens: the tempering card and HallmarkPanel use it. */
export function OfferChoice(_props: HeroPressSlot) {
  return null;
}

/** The words for the hallmarks' own lines of the hall report. */
export const reportText: ReportWords = () => '';
