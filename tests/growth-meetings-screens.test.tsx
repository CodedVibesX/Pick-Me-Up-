// @vitest-environment happy-dom
// What the hero page says about the hallmark slots of a hero at the top of the ladder.

import { afterEach, describe, expect, it } from 'vitest';
import { HALLMARK_WORDS } from '../src/ui/Hallmarks';
import { open, press, tidy } from './dom';
import { hall, makeHero } from './helpers';

afterEach(tidy);

describe('the hallmark slots of a hero at the top of the ladder', () => {
  it('a six star born at five shows the two slots held, and is not told that a Promotion adds another', async () => {
    const wenna = makeHero('wenna', 'caster', 5, { star: 6, hallmarks: ['heavy_hand'] });
    const el = await open(hall([wenna, makeHero('ana', 'front', 3)], 1, { highestFloor: 16 }));
    await press(el, 'button', 'Roster');
    await press(el, '.roster .tile', 'Wenna');
    const slots = [...el.querySelectorAll<HTMLElement>('.hallmark-slot')].map((s) => s.textContent ?? '');
    expect(slots.length).toBe(2);
    const text = el.querySelector('section.hallmarks')!.textContent ?? '';
    expect(text).not.toContain(HALLMARK_WORDS.moreSlots);
    expect(text).not.toContain(HALLMARK_WORDS.noSlot);
  });
});
