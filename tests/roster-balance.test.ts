// The balance probe from the build contract, ruling 8. A party of kit heroes must be about as strong as
// today's heroes of the same stars and roles. Four of the written three stars are Tobin (front), Vida (scout),
// Mave (back) and Hesper (medic). The fixture's four three stars in the same roles are Orrin (sword),
// Corra (rogue), Tamsin (archer) and Brin (healer). Both parties have the same levels and the same numbers,
// so the only difference is the skills. Over 400 seeded climbs each of floors 1, 2 and 3, the kit party
// must clear within 10 points of today's party and lose within 0.15 heroes a climb of it. Both parties climb at the
// floor's level line, levelled with the same dice, so a party of four meets real danger there and is not simply
// wiped out, which would hide any difference in the skills.

import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/data/roster.json', async () => (await import('./fixtures/rosterMock')).rosterModule());
vi.mock('../src/data/signatures.json', async () => (await import('./fixtures/rosterMock')).signaturesModule());

import { castById } from '../src/data/cast';
import { concludeClimb, skipClimb, startClimb } from '../src/engine/combat';
import { floorByNumber } from '../src/engine/floors';
import { blankHero } from '../src/engine/hero';
import { gainXp } from '../src/engine/leveling';
import { seedRng } from '../src/engine/rng';
import { xpForLevel } from './probe';
import type { HeroState, Role } from '../src/engine/types';
import { hall, setupOf } from './helpers';

const CLIMBS = 400;
/** Front first, so the front row is the front hero and the scout, as the party screen places them. */
const ROLES: Role[] = ['front', 'scout', 'back', 'medic'];
const TODAY: Record<string, string> = { front: 'tobin', scout: 'vida', back: 'mave', medic: 'hesper' };
const KIT: Record<string, string> = { front: 'orrin', scout: 'corra', back: 'tamsin', medic: 'brin' };

/** A fresh three star at level 1, with the numbers every three star of that role starts with. */
const fresh = (id: string, role: Role): HeroState => ({ ...blankHero({ id, name: castById(id)!.name, named: true, star: 3, role }), climber: true, morale: 70 });

/** The same hero grown to this level. The dice depend on the seed and the seat only, so both parties grow alike. */
const grown = (id: string, role: Role, level: number, seed: number): HeroState => gainXp(fresh(id, role), xpForLevel(level), seedRng(seed))[0];

function probe(party: Record<string, string>, floor: number): { clear: number; deaths: number } {
  let clears = 0;
  let deaths = 0;
  for (let seed = 1; seed <= CLIMBS; seed++) {
    const level = floorByNumber(floor)!.levelLine;
    const roster = ROLES.map((r, k) => grown(party[r], r, level, seed * 31 + k));
    const state = hall(roster, seed, { highestFloor: floor - 1 });
    const climb = skipClimb(startClimb(state, setupOf(floor, roster.map((h) => h.id), roster[0].id)));
    const outcome = concludeClimb(state, climb);
    if (outcome.cleared) clears += 1;
    deaths += outcome.checks.filter((k) => !k.survived).length;
  }
  return { clear: (100 * clears) / CLIMBS, deaths: deaths / CLIMBS };
}

describe('the balance probe', () => {
  it('both parties are three stars of the same roles, and only the kit party fights with kit skills', () => {
    for (const r of ROLES) {
      expect(castById(TODAY[r])).toMatchObject({ star: 3, role: r });
      expect(castById(KIT[r])).toMatchObject({ star: 3, role: r });
      expect(castById(KIT[r])!.skills.every((s) => s.id.startsWith('cls_'))).toBe(true);
      expect(castById(TODAY[r])!.skills.some((s) => s.id.startsWith('cls_'))).toBe(false);
    }
  });

  for (const floor of [1, 2, 3]) {
    it(`floor ${floor}: the kit party clears within 10 points and loses within 0.15 heroes a climb of today's party`, () => {
      // Kill line: the presets each kit skill uses in KIT_TABLE in src/data/kits.ts.
      const today = probe(TODAY, floor);
      const kit = probe(KIT, floor);
      expect(Math.abs(kit.clear - today.clear), `clear ${kit.clear} against ${today.clear}`).toBeLessThanOrEqual(10);
      expect(Math.abs(kit.deaths - today.deaths), `deaths ${kit.deaths} against ${today.deaths}`).toBeLessThanOrEqual(0.15);
    }, 60_000);
  }
});
