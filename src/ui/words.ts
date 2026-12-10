// Every words object of the growth packs, in one place, so one test can run the dash check over all of them.
// A pack keeps its words in its own screen file. A new words object is added here once, by name.

import { BUILDING_WORDS } from './Buildings';
import { GIFT_WORDS } from './Gifts';
import { HALLMARK_WORDS } from './Hallmarks';
import { REQUEST_WORDS } from './Requests';
import { SKILL_WORDS } from './SkillNotes';
import { RUN_WORDS } from './StoneRun';
import { TEMPER_WORDS } from './Tempering';

export const ALL_WORDS: Record<string, object> = {
  tempering: TEMPER_WORDS,
  run: RUN_WORDS,
  hallmarks: HALLMARK_WORDS,
  gifts: GIFT_WORDS,
  requests: REQUEST_WORDS,
  buildings: BUILDING_WORDS,
  skills: SKILL_WORDS,
};
