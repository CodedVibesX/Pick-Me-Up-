// The cast and pool rules from tests/fixtures/castRules.ts, run again with the fixture roster in the cast.
// summon.test.ts and adv-binding.test.ts run the same rules with the real roster file, which is empty today.

import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/data/roster.json', async () => (await import('./fixtures/rosterMock')).rosterModule());
vi.mock('../src/data/signatures.json', async () => (await import('./fixtures/rosterMock')).signaturesModule());

import { CAST } from '../src/data/cast';
import { castRules, poolDryRules } from './fixtures/castRules';

describe('the fixture is in the cast', () => {
  it('holds the 12 and the 13 fixture heroes, one of them retired', () => {
    // Without this, the rules below could pass on the 12 alone and prove nothing about roster heroes.
    expect(CAST).toHaveLength(25);
    expect(CAST.filter((h) => h.retired).map((h) => h.id)).toEqual(['corra']);
  });
});

castRules();

describe('the pool runs dry with roster heroes', () => {
  poolDryRules();
});
