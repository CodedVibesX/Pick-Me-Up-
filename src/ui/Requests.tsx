// The screens of requests: the open request on its hero's page and in the Hall. Not built yet: every slot draws
// nothing.

import type { HallSlot, HeroPressSlot, ReportWords } from './slots';
import './css/requests.css';

/** Every sentence of requests on screen. A test runs the dash check over every string here. */
export const REQUEST_WORDS = {};

/** On the hero page: an open request of this hero. */
export function RequestNote(_props: HeroPressSlot) {
  return null;
}

/** In the Hall, by the report strip: the open request. */
export function HallNotes(_props: HallSlot) {
  return null;
}

/** The words for the requests' own lines of the hall report. */
export const reportText: ReportWords = () => '';
