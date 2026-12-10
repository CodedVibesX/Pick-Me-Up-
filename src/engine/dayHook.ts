// The shape every system's day turn hook shares. The day turn calls each in a fixed order.

import type { GameState, ReportLine } from './types';

/**
 * What a hook gives back when a day turns: the game as it changed it, and lines for the hall report.
 * A hook never draws from the game's dice.
 */
export interface DayTurn {
  state: GameState;
  lines: ReportLine[];
}

/** Why the day turned: a return on a later date, or the first clear of a floor. */
export type DayCause = 'away' | 'clear';
