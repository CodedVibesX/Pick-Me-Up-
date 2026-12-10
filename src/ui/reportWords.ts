// The words for the lines of the hall report that the growth packs add. Each pack says its own lines, and the
// report asks them in turn.

import type { GameState, ReportLine } from '../engine/types';
import { reportText as buildingText } from './Buildings';
import { reportText as giftText } from './Gifts';
import { reportText as hallmarkText } from './Hallmarks';
import { reportText as requestText } from './Requests';
import { reportText as skillText } from './SkillNotes';
import { reportText as runText } from './StoneRun';
import { reportText as temperText } from './Tempering';
import type { ReportWords } from './slots';

/** The packs, in the order they are asked. Read when a line is asked about, never while the files load, so the screens may import each other in a ring. */
const packs = (): ReportWords[] => [temperText, runText, hallmarkText, giftText, requestText, buildingText, skillText];

/** The first words any pack gives for this line, or '' when no pack knows it. */
export function extraReportText(game: GameState, line: ReportLine): string {
  for (const say of packs()) {
    const words = say(game, line);
    if (words) return words;
  }
  return '';
}
