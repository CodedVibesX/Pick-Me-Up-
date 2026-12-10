// The screens of tempering: the Tempering House, what a hero still lacks, what the last level added, and a
// tempered hero's notches on the wall. Not built yet: every slot draws nothing, and the house shows the words
// it has always shown.

import { PLACES } from './content';
import { Panel } from './parts';
import type { GameState } from '../engine/types';
import type { HeroPressSlot, HeroSlot, ReportWords, ViewSlot, WallSlot } from './slots';
import './css/tempering.css';

/** Every sentence of tempering on screen. A test runs the dash check over every string here. */
export const TEMPER_WORDS = {
  /** The sign on the Tempering House while nobody qualifies. */
  shut: 'A lit door that stays shut. It opens when a hero qualifies.',
  /** The last sentence of the training ground's first line. */
  trackHint: 'Rank 2 will count toward Promotion, which is not open yet.',
};

/** True while the Tempering House is drawn as shut on the island picture. */
export function temperingShut(_game: GameState): boolean {
  return false;
}

/** The screen of the Tempering House. */
export function TemperingView(props: ViewSlot) {
  const label = PLACES.find((p) => p.id === 'tempering')?.label ?? '';
  return (
    <Panel title={label} onBack={props.onBack}>
      <p class="system">{TEMPER_WORDS.shut}</p>
    </Panel>
  );
}

/** On the hero page: what this hero still lacks for the next star. */
export function TemperPanel(_props: HeroPressSlot) {
  return null;
}

/** On the hero page, under the four numbers: what the last level added. */
export function RiseLine(_props: HeroSlot) {
  return null;
}

/** On each row of the wall of the dead: a tempered hero's notches. */
export function WallNote(_props: WallSlot) {
  return null;
}

/** The words for tempering's own lines of the hall report. */
export const reportText: ReportWords = () => '';
