// Every floor of the tower has a backdrop of its own, and the climb window asks for the right one.

import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FLOORS } from '../src/engine/floors';
import { FLOOR_PICTURES, floorArt } from '../src/ui/Climb';

describe('floor backdrops', () => {
  it('has a picture file for every floor', () => {
    // Kill line: a floor added to the tower with no picture made for it.
    expect(FLOORS.length).toBeGreaterThanOrEqual(20);
    for (const floor of FLOORS) {
      if (floor.number > FLOOR_PICTURES) continue;
      expect(existsSync(`public/art/backgrounds/floor-${floor.number}.webp`), `floor ${floor.number}`).toBe(true);
    }
    expect(FLOOR_PICTURES).toBe(Math.min(FLOORS.length, 20));
  });

  it('asks for the picture of the floor being climbed', () => {
    // Kill line: floorArt in src/ui/Climb.tsx going back to two shared pictures.
    expect(floorArt(1)).toContain('art/backgrounds/floor-1.webp');
    expect(floorArt(7)).toContain('art/backgrounds/floor-7.webp');
    expect(floorArt(20)).toContain('art/backgrounds/floor-20.webp');
    expect(new Set(FLOORS.map((f) => floorArt(f.number))).size).toBe(Math.min(FLOORS.length, FLOOR_PICTURES));
  });

  it('keeps the last picture for a floor past the last one, and never asks for a floor under 1', () => {
    expect(floorArt(21)).toBe(floorArt(20));
    expect(floorArt(0)).toBe(floorArt(1));
  });

  it('leaves no floor picture unused', () => {
    const files = readdirSync('public/art/backgrounds').filter((f) => /^floor-\d+\.webp$/.test(f));
    expect(files.length).toBe(FLOOR_PICTURES);
  });
});
