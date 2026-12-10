// A probe that prints what a careful game holds on the day floor 5 is first cleared, and on the day floor 6 is,
// so the path to a first promotion can be read. It asserts nothing about balance. Run it alone with PROBE=1.

import { describe, expect, it } from 'vitest';
import { carefulGame } from './campaign';
import { temperNeeds, isLit } from '../src/engine/tempering';
import { hallOpen } from '../src/engine/buildings';
import type { GameState } from '../src/engine/types';

const on = !!process.env.PROBE;

function at(seed: number, floor: number): GameState | null {
  for (let n = 1; n <= 150; n++) {
    const s = carefulGame(seed, n);
    if (s.highestFloor >= floor) return s;
  }
  return null;
}

function show(s: GameState): string {
  const named = s.roster.filter((h) => h.named);
  const heroes = named
    .map((h) => {
      const n = temperNeeds(s, h);
      const short = n.needs.filter((x) => x.have < x.need).map((x) => `${x.kind} ${x.have}/${x.need}`).join(' ');
      return `${h.id}:${h.star}* L${h.level} ${h.climber ? 'C' : 'T'} m${h.morale}${short ? ' lacks ' + short : ' READY'}`;
    })
    .join('\n    ');
  return `floor ${s.highestFloor} day ${s.day} grit ${s.grit} keys ${s.keystones} stones ${JSON.stringify(s.stones)} cat ${s.catalysts} caster ${hallOpen(s)} lit ${isLit(s)} request ${JSON.stringify(s.request)}\n    ${heroes}`;
}

describe.runIf(on)('probe: a careful game at floors 5 and 6', () => {
  it('prints', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const five = at(seed, 5);
      const six = at(seed, 6);
      console.log(`seed ${seed}\n  at 5: ${five ? show(five) : 'never'}\n  at 6: ${six ? show(six) : 'never'}`);
    }
    expect(true).toBe(true);
  }, 600000);
});
