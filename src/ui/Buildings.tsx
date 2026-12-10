// The screens of buildings: the measurers' hall, the recovery house and the second ring, the training ground's
// level, and mending a hurt hero. Not built yet: each place says what its sign has always said, and the slots
// draw nothing.

import type { GameState } from '../engine/types';
import { COMING_SOON, type Place } from './content';
import { Panel } from './parts';
import type { HeroPressSlot, PlaceViewSlot, PressSlot, ReportWords } from './slots';
import './css/buildings.css';

/** Every sentence of buildings on screen. A test runs the dash check over every string here. */
export const BUILDING_WORDS = {};

/** True while a building's place is drawn as shut on the island picture. */
export function buildingShut(_game: GameState, _place: Place): boolean {
  return true;
}

/** True once a building's place has opened. Today's rule: after its floor, or for the measurers' hall, with the first measurer. */
function placeOpen(game: GameState, place: Place): boolean {
  if (place.opensAfter !== undefined) return game.highestFloor >= place.opensAfter;
  return place.id === 'magic' && game.roster.some((h) => h.named && h.role === 'caster');
}

/** The screen of one building on the island. */
export function BuildingView(props: PlaceViewSlot) {
  const { place } = props;
  return (
    <Panel title={place.label} onBack={props.onBack}>
      <p class="system">{placeOpen(props.game, place) ? COMING_SOON : (place.note ?? 'Locked.')}</p>
    </Panel>
  );
}

/** On the hero page: mend a hurt hero. */
export function MendButton(_props: HeroPressSlot) {
  return null;
}

/** On the track screen: the training ground's level. */
export function TrackUpgrade(_props: PressSlot) {
  return null;
}

/** The words for the buildings' own lines of the hall report. */
export const reportText: ReportWords = () => '';
