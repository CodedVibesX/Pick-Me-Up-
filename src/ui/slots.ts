// The props that the screens hand to the slots of each growth pack. A slot is a component from a pack's own file,
// placed once by the screens. Every slot gets the game, and a press only where one is possible.

import type { Action, ClimbOutcome, ClimbReport, DeadRecord, GameState, HeroState, ReportLine } from '../engine/types';
import type { Place } from './content';

/** Sends one action and gives back the game after it. */
export type Send = (a: Action) => GameState;

/** A slot that only shows something about the whole game. */
export interface GameSlot {
  game: GameState;
}

/** A slot that shows something about the whole game and may send an action. */
export interface PressSlot extends GameSlot {
  dispatch: Send;
}

/** A slot about one hero that only shows. */
export interface HeroSlot extends GameSlot {
  hero: HeroState;
}

/** A slot about one hero that may send an action. */
export interface HeroPressSlot extends HeroSlot {
  dispatch: Send;
}

/** A slot on the result card. The card is read once the climb is folded into the game, so `game` is the game after it. */
export interface ResultSlot extends GameSlot {
  report: ClimbReport;
  outcome: ClimbOutcome;
  /** Ids of everyone who came home, on their feet or carried. */
  cameBack: string[];
}

/** A slot on one row of the wall of the dead. */
export interface WallSlot extends GameSlot {
  dead: DeadRecord;
}

/** A slot in the Hall that may also open a hero's page. */
export interface HallSlot extends PressSlot {
  onHero: (id: string) => void;
}

/** A whole screen of a pack. Back goes to the Hall. */
export interface ViewSlot extends PressSlot {
  onBack: () => void;
  onHero: (id: string) => void;
}

/** The screen of one place on the island. */
export interface PlaceViewSlot extends ViewSlot {
  place: Place;
}

/** The door in the Hall footer. Opening it shows the pack's screen. */
export interface DoorSlot extends GameSlot {
  onOpen: () => void;
}

/** What a pack says for one line of the hall report: the words, or '' when the line is not its own. */
export type ReportWords = (game: GameState, line: ReportLine) => string;
