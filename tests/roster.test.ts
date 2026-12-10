import { describe, expect, it, vi } from 'vitest';

// The fixture roster and signatures stand in for the real files in this test file only.
vi.mock('../src/data/roster.json', async () => (await import('./fixtures/rosterMock')).rosterModule());
vi.mock('../src/data/signatures.json', async () => (await import('./fixtures/rosterMock')).signaturesModule());

import { CAST, castById } from '../src/data/cast';
import { KITS, type Signature } from '../src/data/kits';
import { SIGNATURES, fromRoster, tagsOf, talentLetter, type RosterRow } from '../src/data/roster';
import { SKILL_PLAY } from '../src/data/skills';
import { FIXTURE_ROWS, FIXTURE_SIGNATURES } from './fixtures/rosterMock';
import original from './fixtures/original-cast.json';
import { fileProblems, rowProblems } from './fixtures/rosterChecks';

const rows = FIXTURE_ROWS as RosterRow[];
const sigs = FIXTURE_SIGNATURES as Signature[];
const row = (id: string): RosterRow => rows.find((r) => r.id === id)!;
const skillIds = (id: string): string[] => castById(id)!.skills.map((s) => s.id);

describe('the fixture is fed in', () => {
  it('covers every star, every role, several races and classes, and one retired row', () => {
    expect(new Set(rows.map((r) => r.star))).toEqual(new Set([3, 4, 5]));
    expect(new Set(rows.map((r) => fromRoster(r).role))).toEqual(new Set(['front', 'back', 'medic', 'scout', 'caster']));
    expect(new Set(rows.map((r) => r.race)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(rows.map((r) => r.class)).size).toBeGreaterThanOrEqual(10);
    expect(rows.filter((r) => r.retired)).toHaveLength(1);
    expect(sigs).toHaveLength(2);
  });

  it('passes the row checks, and the checks refuse a bad row', () => {
    // Kill line: rowProblems in tests/fixtures/rosterChecks.ts.
    const names = original.flatMap((h) => [h.name, h.name.split(' ')[0]]);
    expect(fileProblems(rows, sigs, original.map((h) => h.id), names)).toEqual([]);
    const taken = new Set(original.map((h) => h.id));
    const good = row('orrin');
    expect(rowProblems({ ...good, id: 'kit' }, taken, new Set())).not.toEqual([]);
    expect(rowProblems({ ...good, id: 'cls' }, taken, new Set())).not.toEqual([]);
    expect(rowProblems({ ...good, id: 'or_rin' }, taken, new Set())).not.toEqual([]);
    expect(rowProblems({ ...good, class: 'priest' }, taken, new Set())).not.toEqual([]);
    expect(rowProblems({ ...good, accent: 'red' }, taken, new Set())).not.toEqual([]);
    expect(rowProblems({ ...good, star: 6 }, taken, new Set())).not.toEqual([]);
    // Kill line: starProblem in src/data/roster.ts, called by rowProblems in tests/fixtures/rosterChecks.ts.
    for (const star of [0, 1, 2]) {
      expect(rowProblems({ ...good, star }, taken, new Set())).toEqual([`star of orrin is ${star}: a hero is 3, 4 or 5 star. Set the star in the row to 3, 4 or 5.`]);
    }
    for (const star of [3, 4, 5]) expect(rowProblems({ ...good, star }, taken, new Set())).toEqual([]);
    expect(rowProblems({ ...good, name: ['Or', 'rin'].join('-') }, taken, new Set())).not.toEqual([]);
    // Kill line: the SPARE_GIVEN check in rowProblems in tests/fixtures/rosterChecks.ts.
    expect(rowProblems({ ...good, name: 'Quill' }, taken, new Set())).toEqual(["name of orrin is a spare hand's given name"]);
    expect(rowProblems({ ...good, name: 'Bryn Ashdown' }, taken, new Set())).toEqual(["name of orrin is a spare hand's given name"]);
    expect(fileProblems([{ ...good, star: 3 }], [{ id: 'orrin', name: 'X', line: '{name} acts.', effect: 'strike' }], [], [])).not.toEqual([]);
  });
});

describe('the cast with roster heroes', () => {
  it('the 12 written heroes come first and are the same as before, field for field', () => {
    // Kill line: the CAST line in src/data/cast.ts.
    expect(CAST.slice(0, 12)).toStrictEqual(original);
  });

  it('roster heroes follow the 12 in file order', () => {
    // Kill line: the CAST line in src/data/cast.ts.
    expect(CAST.map((h) => h.id)).toEqual([...original.map((h) => h.id), ...rows.map((r) => r.id)]);
  });

  it('castById finds a fixture hero with the right fields and skills', () => {
    // Kill line: BY_ID and castById in src/data/cast.ts, and fromRoster in src/data/roster.ts.
    const brannoc = castById('brannoc')!;
    expect(brannoc).toBe(CAST.find((h) => h.id === 'brannoc'));
    expect(brannoc).toMatchObject({ id: 'brannoc', name: 'Brannoc', star: 3, role: 'caster', race: 'dwarf', heroClass: 'rune_smith', accent: '#b5651d', tutorialPick: false });
    expect(skillIds('brannoc')).toEqual(['cls_rune_smith_b', 'cls_rune_smith_B']);
    expect(brannoc.skills[0]).toEqual(KITS.cls_rune_smith_b.def);
    expect(castById('nobody')).toBeUndefined();
    expect(castById('hesper')!.name).toBe('Hesper Callow');
  });

  it('a roster hero has no trade, town, concept or sample line, and an age only when the row has one', () => {
    // Kill line: the def literal and the age line in fromRoster in src/data/roster.ts.
    const orrin = castById('orrin')!;
    expect(orrin.trade).toBeUndefined();
    expect(orrin.town).toBeUndefined();
    expect(orrin.concept).toBeUndefined();
    expect(orrin.sampleLine).toBeUndefined();
    expect(orrin.age).toBe(24);
    expect('age' in castById('tamsin')!).toBe(false);
  });

  it('a retired row stays in the cast, marked retired', () => {
    // Kill line: the retired line in fromRoster in src/data/roster.ts.
    expect(castById('corra')!.retired).toBe(true);
    expect(castById('orrin')!.retired).toBeUndefined();
  });

  it('race and class come from the row, or from ORIGINAL_TAGS for the 12', () => {
    // Kill line: tagsOf in src/data/roster.ts.
    expect(tagsOf(castById('maren')!)).toEqual({ race: 'half_giant', heroClass: 'berserker' });
    expect(tagsOf(castById('everard')!)).toEqual({ race: 'human', heroClass: 'rune_smith' });
    expect(castById('everard')!.race).toBeUndefined();
  });
});

describe('the ladder', () => {
  it('gives the right number of skills for each star', () => {
    // Kill line: the star branches in ladderOf in src/data/roster.ts.
    const want: Record<number, number> = { 3: 2, 4: 3, 5: 3 };
    for (const r of rows) expect(castById(r.id)!.skills, r.id).toHaveLength(want[r.star]);
  });

  it('a star under three is refused: the ladder throws with the fix line', () => {
    // Kill line: the throw at the top of ladderOf in src/data/roster.ts.
    for (const star of [0, 1, 2]) {
      expect(() => fromRoster({ ...row('orrin'), star })).toThrow(`Roster row orrin: star of orrin is ${star}: a hero is 3, 4 or 5 star. Set the star in the row to 3, 4 or 5.`);
    }
    expect(skillIds('orrin')).toEqual(['cls_sword_a', 'cls_sword_B']);
  });

  it('nobody is born with a shared passive, and both stay in the kits as data', () => {
    // Kill line: the ladder in src/data/roster.ts, which no longer hands out PASSIVE_FOR_ROLE.
    for (const h of CAST) for (const s of h.skills) expect(['cls_p_knot', 'cls_p_save'], h.id).not.toContain(s.id);
    expect(skillIds('edda')).toEqual(['cls_knight_a', 'cls_knight_B']);
    expect(skillIds('hollis')).toEqual(['cls_ranger_b', 'cls_ranger_B']);
    expect(KITS.cls_p_knot.def.kind).toBe('passive');
    expect(KITS.cls_p_save.def.kind).toBe('passive');
  });

  it('three star: the talent and B', () => {
    expect(skillIds('ivo')).toEqual(['cls_alchemist_a', 'cls_alchemist_B']);
  });

  it('four and five star: the talent, B and C when no signature is written', () => {
    // Kill line: the C fallback in ladderOf in src/data/roster.ts.
    expect(skillIds('quinn')).toEqual(['cls_crossbow_b', 'cls_crossbow_B', 'cls_crossbow_C']);
    expect(skillIds('tavish')).toEqual(['cls_lancer_b', 'cls_lancer_B', 'cls_lancer_C']);
  });

  it('a signature replaces C, as an exclusive with its own name and play', () => {
    // Kill line: the sig branch in ladderOf in src/data/roster.ts, and signaturePlays in skills.ts.
    expect(skillIds('maren')).toEqual(['cls_berserker_b', 'cls_berserker_B', 'maren_sig']);
    expect(skillIds('sorren')).toEqual(['cls_summoner_b', 'cls_summoner_B', 'sorren_sig']);
    expect(castById('maren')!.skills[2]).toMatchObject({ id: 'maren_sig', name: 'Breaking Roar', kind: 'exclusive' });
    expect(SKILL_PLAY.maren_sig).toEqual({ effect: { kind: 'stagger', power: 0, turns: 2 }, line: '{name} roars at {target} until it stops moving.' });
    expect(SKILL_PLAY.sorren_sig.effect).toEqual({ kind: 'brace' });
  });

  it('a signature on a three star is not used: the ladder stops at B', () => {
    // Kill line: the star 3 return in ladderOf, before the signature lookup.
    // The row checks refuse such a signature, so the ladder is tested by putting one in the map for a moment.
    SIGNATURES.set('brannoc', { id: 'brannoc', name: 'X', line: '{name} acts.', effect: 'strike' });
    try {
      expect(fromRoster(row('brannoc')).skills.map((s) => s.id)).toEqual(['cls_rune_smith_b', 'cls_rune_smith_B']);
      // The same map does reach a four star, so the line above proves the star 3 return and not a missed lookup.
      SIGNATURES.set('quinn', { id: 'quinn', name: 'X', line: '{name} acts.', effect: 'strike' });
      expect(fromRoster(row('quinn')).skills.map((s) => s.id)).toEqual(['cls_crossbow_b', 'cls_crossbow_B', 'quinn_sig']);
    } finally {
      SIGNATURES.delete('brannoc');
      SIGNATURES.delete('quinn');
    }
    expect(SIGNATURES.size).toBe(2);
  });

  it('the talent letter in the row picks the talent', () => {
    // Kill line: kitId(row.class, row.talent) in ladderOf in src/data/roster.ts.
    expect(fromRoster({ ...row('orrin'), talent: 'b' }).skills[0].id).toBe('cls_sword_b');
  });

  it('a row with an unknown class is refused', () => {
    // Kill line: the throw in fromRoster in src/data/roster.ts.
    expect(() => fromRoster({ ...row('orrin'), class: 'priest' })).toThrow();
  });
});

describe('shared ids and counts', () => {
  it('a shared id has the same name, kind and description on every hero', () => {
    // Kill line: skillOf in src/data/roster.ts, which copies the one def from KITS.
    const seen = new Map<string, unknown>();
    let shared = 0;
    // Each class appears once in the fixture, so a twin of each row under another id makes every kit id shared.
    const twins = rows.map((r) => fromRoster({ ...r, id: r.id + 'x' }));
    for (const h of [...CAST, ...twins]) {
      for (const s of h.skills) {
        if (!s.id.startsWith('cls_')) continue;
        if (seen.has(s.id)) shared += 1;
        else seen.set(s.id, s);
        expect(s).toEqual(seen.get(s.id));
        expect(s).toEqual(KITS[s.id].def);
      }
    }
    expect(shared).toBeGreaterThan(0);
  });

  it('a hero cannot change a shared skill for everyone else', () => {
    // Kill line: the copy in skillOf in src/data/roster.ts.
    const twin = fromRoster({ ...row('edda'), id: 'eddax' });
    expect(twin.skills[1]).toEqual(castById('edda')!.skills[1]);
    expect(castById('edda')!.skills[1]).not.toBe(twin.skills[1]);
    expect(castById('edda')!.skills[1]).not.toBe(KITS.cls_knight_B.def);
  });

  it('SKILL_PLAY holds the 23 written entries, the 54 kit entries and one per signature', () => {
    // Kill line: the two spreads at the end of SKILL_PLAY in src/data/skills.ts.
    expect(Object.keys(SKILL_PLAY)).toHaveLength(23 + 54 + sigs.length);
    expect(SIGNATURES.size).toBe(2);
  });

  it('every skill a fixture hero holds has play', () => {
    for (const r of rows) for (const s of castById(r.id)!.skills) expect(SKILL_PLAY[s.id], s.id).toBeDefined();
  });

  it('the talent letter rule: an even sum of character codes is a, an odd sum is b', () => {
    // Kill line: talentLetter in src/data/roster.ts.
    expect(talentLetter('ana')).toBe('a'); // 97 + 110 + 97 = 304
    expect(talentLetter('bob')).toBe('b'); // 98 + 111 + 98 = 307
    for (const r of rows) expect(r.talent, r.id).toBe(talentLetter(r.id));
  });

  it('still has exactly three tutorial picks', () => {
    expect(CAST.filter((h) => h.tutorialPick).map((h) => h.id)).toEqual(['hesper', 'tobin', 'mave']);
  });
});
