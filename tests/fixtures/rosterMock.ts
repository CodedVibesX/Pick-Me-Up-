// Feeds the fixture roster and signatures into the game in place of the real files, for one test file.
// vi.mock is hoisted inside each test file, so the call has to sit in that file. Write it like this:
//
//   vi.mock('../src/data/roster.json', async () => (await import('./fixtures/rosterMock')).rosterModule());
//   vi.mock('../src/data/signatures.json', async () => (await import('./fixtures/rosterMock')).signaturesModule());
//
// Every module that reads the cast then sees the 12 written heroes followed by the fixture heroes.

import rows from './roster-sample.json';
import sigs from './signatures-sample.json';

export const FIXTURE_ROWS = rows;
export const FIXTURE_SIGNATURES = sigs;

export function rosterModule(): { default: typeof rows } {
  return { default: structuredClone(rows) };
}

export function signaturesModule(): { default: typeof sigs } {
  return { default: structuredClone(sigs) };
}
