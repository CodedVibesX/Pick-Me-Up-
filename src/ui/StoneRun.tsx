// The screens of the stone run: the door in the Hall footer, the run itself, stones in hand and stones a clear
// paid. Not built yet: the door says what it has always said, and the other slots draw nothing.

import { RUN_FLOOR } from '../engine/stoneRun';
import { FLOOR_WORDS } from './content';
import { Panel } from './parts';
import type { DoorSlot, GameSlot, ReportWords, ResultSlot, ViewSlot } from './slots';
import './css/stoneRun.css';

/** Every sentence of the stone run on screen. A test runs the dash check over every string here. */
export const RUN_WORDS = {
  /** What the app calls the door. */
  door: 'Daily Expedition',
  /** The note on the door before its floor is cleared. */
  locked: (floor: number) => `locked until floor ${floor}`,
};

/** The Daily Expedition door in the Hall footer. */
export function RunDoor(props: DoorSlot) {
  return (
    <span class="door">
      {RUN_WORDS.door} {props.game.highestFloor >= RUN_FLOOR ? <em>{FLOOR_WORDS.dailyLater}</em> : <em>{RUN_WORDS.locked(RUN_FLOOR)}</em>}
    </span>
  );
}

/** The run's own screen. While a run is open it holds the screen, as a climb does. */
export function RunScreen(props: ViewSlot) {
  return (
    <Panel title={RUN_WORDS.door} onBack={props.game.run ? undefined : props.onBack}>
      <p class="system">{FLOOR_WORDS.dailyLater}</p>
    </Panel>
  );
}

/** In the Hall bar: the stones in hand. */
export function StonePurse(_props: GameSlot) {
  return null;
}

/** On the result card: the stones this clear paid. */
export function ResultStones(_props: ResultSlot) {
  return null;
}

/** The words for the run's own lines of the hall report. */
export const reportText: ReportWords = () => '';
