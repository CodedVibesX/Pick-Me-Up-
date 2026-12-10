// The screens of gifts and mood: the Guild Store and the bond fill on the hero page, and the Low Mood tag.
// Not built yet: every slot draws nothing.

import type { HeroPressSlot, HeroSlot, ReportWords } from './slots';
import './css/gifts.css';

/** Every sentence of gifts and mood on screen. A test runs the dash check over every string here. */
export const GIFT_WORDS = {};

/** On the hero page: the store and the bond fill. */
export function GiftPanel(_props: HeroPressSlot) {
  return null;
}

/** By the Mood meter on the hero page, and on each row of the party picker: Low Mood. Draws no button. */
export function MoodTag(_props: HeroSlot) {
  return null;
}

/** The words for the gifts' own lines of the hall report. */
export const reportText: ReportWords = () => '';
