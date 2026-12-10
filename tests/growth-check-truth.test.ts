// What a player is told against what is drawn and taken. Each chance the screens show is measured over many lots,
// and each price against what leaves the purse.

import { describe, expect, it } from 'vitest';
import { CATALYST_ODDS, pressWorks } from '../src/engine/buildings';
import { lot } from '../src/engine/lots';
import { RUN } from '../src/engine/stoneRun';
import type { GameState } from '../src/engine/types';

const share = (hits: number, n: number) => hits / n;

describe('the chances the screens show, measured', () => {
  it('a catalyst press works about 8 times in 10, over many games and many presses', () => {
    let hits = 0;
    let n = 0;
    for (let salt = 1; salt <= 4000; salt++) {
      for (let presses = 0; presses < 10; presses++) {
        n++;
        if (pressWorks({ salt } as GameState, presses)) hits++;
      }
    }
    expect(Math.abs(share(hits, n) - CATALYST_ODDS)).toBeLessThan(0.01);
  });

  it('the first press of a game works about 8 times in 10 too', () => {
    let hits = 0;
    for (let salt = 1; salt <= 20000; salt++) if (pressWorks({ salt } as GameState, 0)) hits++;
    expect(Math.abs(share(hits, 20000) - CATALYST_ODDS)).toBeLessThan(0.01);
  });

  it('a run hurt drawn at a shown chance lands that often, for each part and place', () => {
    for (const chance of [RUN.hurtMin, RUN.outHurt, RUN.onHurt, RUN.hurtMax]) {
      for (const part of [1, 2]) {
        for (const place of [0, 1, 2]) {
          let hits = 0;
          const N = 6000;
          for (let k = 0; k < N; k++) {
            const salt = 1 + (k % 600);
            const day = 1 + Math.floor(k / 600);
            if (lot(salt, 'run', day, part, place) * 100 < chance) hits++;
          }
          expect(Math.abs(share(hits, N) * 100 - chance), `chance ${chance} part ${part} place ${place}`).toBeLessThan(2);
        }
      }
    }
  });

  it('the second stone lands as often as shown', () => {
    for (const chance of [RUN.secondMin, RUN.second, RUN.secondMax]) {
      let hits = 0;
      const N = 6000;
      for (let k = 0; k < N; k++) if (lot(1 + (k % 600), 'run2', 1 + Math.floor(k / 600)) * 100 < chance) hits++;
      expect(Math.abs(share(hits, N) * 100 - chance)).toBeLessThan(2);
    }
  });

  it('the hurt of one place and the second stone of the same day are not tied together', () => {
    // If they moved together, keeping going would be safer exactly on the days it pays.
    let both = 0;
    let hurt = 0;
    let found = 0;
    const N = 6000;
    for (let k = 0; k < N; k++) {
      const salt = 1 + (k % 600);
      const day = 1 + Math.floor(k / 600);
      const h = lot(salt, 'run', day, 2, 0) < 0.3;
      const f = lot(salt, 'run2', day) < 0.5;
      if (h) hurt++;
      if (f) found++;
      if (h && f) both++;
    }
    expect(Math.abs(both / N - (hurt / N) * (found / N))).toBeLessThan(0.02);
  });
});
