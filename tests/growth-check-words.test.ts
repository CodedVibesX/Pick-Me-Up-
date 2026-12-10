// Every new word of growth that a player can read, held to the two voices: the app is bright and never says harm
// plainly, the people speak plainly and never use the app's words. Also no dash in the data files, which the
// check over the words objects does not reach, and no place word, and no word for what is seen inside.

import { describe, expect, it } from 'vitest';
import { dashLines } from '../scripts/guard.mjs';
import { ASK_LINES, ASK_MEMORY, ASK_PHRASES } from '../src/data/asks';
import { GIFTS, GIFT_KINDS, GIFT_MEMORY } from '../src/data/gifts';
import { HALLMARKS } from '../src/data/hallmarks';
import { SEASONED_LINES, SKILL_PLAY } from '../src/data/skills';
import { PRIDE_MEMORY, TEMPER_LINE_ANY, TEMPER_MEMORY } from '../src/data/temperLines';
import { RUN_LINES } from '../src/engine/stoneRun';
import { GIFT_WORDS } from '../src/ui/Gifts';
import { TEMPER_WORDS } from '../src/ui/Tempering';
import { ALL_WORDS } from '../src/ui/words';

/** Every string a value holds, with functions called on sample arguments. */
function sentences(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value === 'function') {
    const samples: unknown[][] = [[], ['Ana'], [1], [2], ['Ana', 'Bo'], [3, 'Tide'], [1, 2, 3, 4], ['Ana', 'Bo', 3, 2], [4, 5]];
    return samples.flatMap((args) => {
      try {
        return sentences((value as (...a: unknown[]) => unknown)(...args));
      } catch {
        return [];
      }
    });
  }
  if (value && typeof value === 'object') return Object.values(value).flatMap(sentences);
  return [];
}

const FIVE = ['ambrose_dry_feet', 'kit_spring_hand', 'pella_slow_fall', 'fergus_hold_the_door', 'wenna_taste_the_drip'];

/** Lines the people say or keep, and the fight log's new lines. */
const PEOPLE: string[] = [
  ...sentences(RUN_LINES),
  ...Object.values(ASK_LINES),
  ...Object.values(ASK_MEMORY),
  ...Object.values(ASK_PHRASES),
  ...Object.values(GIFT_MEMORY),
  ...sentences(GIFT_WORDS.taken),
  ...HALLMARKS.map((h) => h.line),
  TEMPER_LINE_ANY,
  TEMPER_MEMORY,
  PRIDE_MEMORY,
  TEMPER_WORDS.wall(3, 4),
  ...FIVE.flatMap((id) => sentences(SKILL_PLAY[id])),
  ...Object.values(SEASONED_LINES),
  '{name} has little heart today.',
  '{name} holds back.',
];

/** Everything else the new screens and data say. */
const APP: string[] = [...sentences(ALL_WORDS), ...GIFTS.map((g) => g.name), ...GIFT_KINDS.map((k) => k.name), ...HALLMARKS.flatMap((h) => [h.name, h.what])];

const APP_WORDS = /\b(Promotion|Promote|Expedition|Hallmark|Catalyst|Guild|Request|Mood|Bond|Stress|Grit|Keystones?|Seasoned|Mend|Recovery House)\b/;
const PLACE_WORDS = /\b(town|village|city|cave|caves|deeper|below|underground|mine|harbour|harbor|market)\b/i;
const HARM_PLAIN = /\b(die|dies|died|dead|death|kill|killed|blood|bleed|wound|wounded|corpse)\b/i;
const INSIDE = /\b(vision|dream|inside|sees|saw|seen|light|voice|whisper)\b/i;

describe('the people and the fight log', () => {
  it('never use the app words', () => {
    // The pattern does find the app words where they are.
    expect(APP.filter((s) => APP_WORDS.test(s)).length).toBeGreaterThan(20);
    const bad = PEOPLE.filter((s) => APP_WORDS.test(s));
    expect(bad).toEqual([]);
  });

  it('speak plainly, with no bright exclamation', () => {
    expect(PEOPLE.filter((s) => s.includes('!'))).toEqual([]);
  });
});

describe('every new word', () => {
  it('has no dash and no hyphen between words, in the data files as well as the words objects', () => {
    const all = [...PEOPLE, ...APP];
    expect(all.length).toBeGreaterThan(150);
    const bad = all.filter((s) => dashLines(s, 'message').length > 0);
    expect(bad).toEqual([]);
  });

  it('names no place', () => {
    expect([...PEOPLE, ...APP].filter((s) => PLACE_WORDS.test(s))).toEqual([]);
  });

  it('the app never says death or a wound plainly', () => {
    expect(APP.filter((s) => HARM_PLAIN.test(s))).toEqual([]);
  });

  it('nothing of tempering says or hints what is seen inside', () => {
    const temper = [...sentences(TEMPER_WORDS), TEMPER_LINE_ANY, TEMPER_MEMORY, PRIDE_MEMORY];
    expect(temper.filter((s) => INSIDE.test(s))).toEqual([]);
  });
});
