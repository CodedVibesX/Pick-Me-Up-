// The floors that open the parts of growth are kept in one table, and every rule and screen reads it.

import { describe, expect, it } from 'vitest';
import { BUILDING_RULES, trainingOffer } from '../src/engine/buildings';
import { TRACK_FLOOR } from '../src/engine/game';
import { HALLMARK_FLOOR } from '../src/engine/hallmarks';
import { LOW_MOOD_FLOOR } from '../src/engine/mood';
import { OPENS } from '../src/engine/opens';
import { TRAINING_TOP, placesAt, rankCap, rankCapAt, trackPlaces } from '../src/engine/progress';
import { REQUEST_NUMBERS } from '../src/engine/requests';
import { GROWTH_FLOOR } from '../src/engine/skillGrowth';
import { RUN_FLOOR } from '../src/engine/stoneRun';
import { STORE_FLOOR } from '../src/engine/gifts';
import { HALLMARK_WORDS } from '../src/ui/Hallmarks';
import { PLACES } from '../src/ui/content';
import { hall } from './helpers';

describe('one table of the floors that open things', () => {
  it('holds the numbers of the design', () => {
    expect(OPENS).toEqual({ track: 2, run: 5, store: 5, requests: 5, sure: 5, press: 5, hallmarks: 6, lowMood: 6, growth: 6, recovery: 8, ring: 10 });
  });

  it('is what every rule reads', () => {
    expect([TRACK_FLOOR, BUILDING_RULES.trainingFloor]).toEqual([OPENS.track, OPENS.track]);
    expect([RUN_FLOOR, STORE_FLOOR, REQUEST_NUMBERS.floor, BUILDING_RULES.sureFloor, BUILDING_RULES.pressFloor]).toEqual([OPENS.run, OPENS.store, OPENS.requests, OPENS.sure, OPENS.press]);
    expect([HALLMARK_FLOOR, LOW_MOOD_FLOOR, GROWTH_FLOOR]).toEqual([OPENS.hallmarks, OPENS.lowMood, OPENS.growth]);
    expect([BUILDING_RULES.recoveryFloor, BUILDING_RULES.ringFloor]).toEqual([OPENS.recovery, OPENS.ring]);
  });

  it('is what the island and the hero page say', () => {
    const place = (id: string) => PLACES.find((p) => p.id === id)!;
    for (const [id, floor] of [['training', OPENS.track], ['recovery', OPENS.recovery], ['scaffold', OPENS.ring]] as const) {
      expect(place(id).opensAfter).toBe(floor);
      expect(place(id).note).toContain(`floor ${floor}`);
    }
    expect(HALLMARK_WORDS.asleep).toContain(`floor ${OPENS.hallmarks}`);
  });
});

describe('the rank cap and the track places are worked out in one place', () => {
  it('the training ground offer and the game read the same numbers', () => {
    for (let level = 1; level < TRAINING_TOP; level++) {
      const s = hall([], 1, { highestFloor: 10, tier: 2, buildings: { ...hall([], 1).buildings, training: level } });
      const next = { ...s, buildings: { ...s.buildings, training: level + 1 } };
      expect(trainingOffer(s)).toMatchObject({ rankCap: rankCap(next), places: trackPlaces(next) });
      expect([rankCap(s), trackPlaces(s)]).toEqual([rankCapAt(level), placesAt(level)]);
    }
    expect(BUILDING_RULES.trainingCap).toBe(TRAINING_TOP);
  });
});
