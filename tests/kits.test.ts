import { describe, expect, it } from 'vitest';
import { dashLines } from '../scripts/guard.mjs';
import { CAST } from '../src/data/cast';
import codes from '../src/data/codes.json';
import { KITS, KIT_CLASSES, KIT_PLAY, PASSIVE_FOR_ROLE, PRESETS, SIGNATURE_EFFECTS, firstLine, signatureEntry, type PresetName, type Signature } from '../src/data/kits';
import rosterFile from '../src/data/roster.json';
import { CLASS_ROLE, ORIGINAL_TAGS, type RosterRow } from '../src/data/roster';
import signatureFile from '../src/data/signatures.json';
import { SKILL_PLAY, fillLine } from '../src/data/skills';
import type { SkillEffect } from '../src/engine/types';
import original from './fixtures/original-cast.json';
import { fileProblems } from './fixtures/rosterChecks';

// The numbers the plan allows, written out here on purpose rather than read from PRESETS,
// so a change to a preset in kits.ts is caught.
const ALLOWED: SkillEffect[] = [
  { kind: 'strike', power: 2.6 },
  { kind: 'strike', power: 2.4, sure: true },
  { kind: 'heal', power: 1.6 },
  { kind: 'heal', power: 1.5 },
  { kind: 'stagger', power: 2.0, turns: 1 },
  { kind: 'stagger', power: 0, turns: 2 },
  { kind: 'mark', power: 1.8, bonus: 0.3 },
  { kind: 'guard', cut: 0.2 },
  { kind: 'watch' },
  { kind: 'brace' },
  { kind: 'save' },
  { kind: 'knot' },
];

const KIT_ID = /^cls_(?:[a-z]+(?:_[a-z]+)*_[abBC]|p_knot|p_save)$/;
const rows = rosterFile as RosterRow[];
const sigs = signatureFile as Signature[];

describe('the class kits', () => {
  it('has 54 entries: four for each of the 13 classes and the two shared passives', () => {
    // Kill line: KITS in src/data/kits.ts, the loop over KIT_TABLE and the two passive lines.
    expect(KIT_CLASSES).toEqual(Object.keys(codes.classes));
    expect(Object.keys(KITS)).toHaveLength(54);
    for (const cls of KIT_CLASSES) for (const slot of ['a', 'b', 'B', 'C']) expect(KITS[`cls_${cls}_${slot}`]).toBeDefined();
    expect(KITS.cls_p_knot.def.kind).toBe('passive');
    expect(KITS.cls_p_save.def.kind).toBe('passive');
  });

  it('every id follows the pattern and every def carries its own id', () => {
    // Kill line: kitId in src/data/kits.ts.
    for (const [id, k] of Object.entries(KITS)) {
      expect(id).toMatch(KIT_ID);
      expect(k.def.id).toBe(id);
    }
  });

  it('every entry has play, and its effect is one of the presets the plan lists', () => {
    // Kill line: effectOf(preset) in entry() in src/data/kits.ts, and the PRESETS table.
    for (const [id, k] of Object.entries(KITS)) {
      expect(SKILL_PLAY[id]).toBe(k.play);
      expect(ALLOWED).toContainEqual(k.play.effect);
    }
    for (const preset of Object.values(PRESETS)) expect(ALLOWED).toContainEqual(preset);
  });

  it('each entry has its own effect object, so a change to one cannot leak into another', () => {
    // Kill line: the spread in effectOf in src/data/kits.ts.
    expect(KITS.cls_sword_a.play.effect).not.toBe(KITS.cls_berserker_a.play.effect);
    expect(KITS.cls_sword_a.play.effect).not.toBe(PRESETS.strike);
  });

  it('kinds: talents and B are skills, C is an exclusive', () => {
    // Kill line: the kind arguments in the KITS loop in src/data/kits.ts.
    for (const cls of KIT_CLASSES) {
      expect(KITS[`cls_${cls}_a`].def.kind).toBe('skill');
      expect(KITS[`cls_${cls}_b`].def.kind).toBe('skill');
      expect(KITS[`cls_${cls}_B`].def.kind).toBe('skill');
      expect(KITS[`cls_${cls}_C`].def.kind).toBe('exclusive');
    }
  });

  it('every talent and passive has a first use line that names its user, and every line names its user', () => {
    // Kill line: the first entry of each a and b row, and of PASSIVE_TABLE, in src/data/kits.ts.
    for (const cls of KIT_CLASSES) {
      for (const slot of ['a', 'b']) expect(KITS[`cls_${cls}_${slot}`].play.first).toContain('{name}');
    }
    expect(KITS.cls_p_knot.play.first).toContain('{name}');
    expect(KITS.cls_p_save.play.first).toContain('{name}');
    for (const k of Object.values(KITS)) {
      expect(k.play.line).toContain('{name}');
      // A first line is said with the user's name only.
      expect(k.play.first ?? '').not.toMatch(/\{target\}|\{n\}/);
    }
  });

  it('a line uses {n} only where the effect gives a number, and {target} only where it has one', () => {
    // Kill line: the lines in KIT_TABLE in src/data/kits.ts, against what combat.ts passes to fillLine.
    for (const k of Object.values(KITS)) {
      const e = k.play.effect;
      const hasN = e.kind === 'strike' || e.kind === 'mark' || e.kind === 'heal' || (e.kind === 'stagger' && e.power > 0);
      const noTarget = e.kind === 'guard' || e.kind === 'brace';
      if (!hasN) expect(k.play.line, k.def.id).not.toContain('{n}');
      if (noTarget) expect(k.play.line, k.def.id).not.toContain('{target}');
      else expect(k.play.line, k.def.id).toContain('{target}');
    }
  });

  it('the two talents of one class differ in kind', () => {
    // Kill line: the a and b rows of each class in KIT_TABLE in src/data/kits.ts.
    for (const cls of KIT_CLASSES) {
      expect(KITS[`cls_${cls}_a`].play.effect.kind, cls).not.toBe(KITS[`cls_${cls}_b`].play.effect.kind);
    }
  });

  it('pins the preset in every slot, as the balance probes left it', () => {
    // Kill line: the preset of every row in KIT_TABLE in src/data/kits.ts. The knight's b and B were swapped so a
    // one star knight never fights with only a watch; the watches on summoner b and ranger b, the braces on every
    // C, the berserker's hold, the alchemist's stagger talent and the medics' B were changed after the probes in
    // the fix round put them more than 10 points or 0.15 deaths a climb from the heroes of the same star and seat.
    const TABLE: Record<string, [PresetName, PresetName, PresetName, PresetName]> = {
      sword: ['strike', 'stagger', 'mark', 'hold'],
      knight: ['guard', 'stagger', 'watch', 'knot'],
      lancer: ['sure_strike', 'stagger', 'guard', 'strike'],
      berserker: ['strike', 'mark', 'stagger', 'guard'],
      archer: ['sure_strike', 'mark', 'strike', 'hold'],
      crossbow: ['stagger', 'sure_strike', 'mark', 'guard'],
      mage: ['strike', 'stagger', 'mark', 'hold'],
      summoner: ['sure_strike', 'stagger', 'mark', 'hold'],
      rune_smith: ['guard', 'mark', 'sure_strike', 'hold'],
      healer: ['light_heal', 'guard', 'save', 'heal'],
      alchemist: ['light_heal', 'hold', 'save', 'stagger'],
      rogue: ['mark', 'sure_strike', 'stagger', 'strike'],
      ranger: ['stagger', 'sure_strike', 'mark', 'save'],
    };
    expect(Object.keys(TABLE)).toEqual(KIT_CLASSES);
    for (const [cls, presets] of Object.entries(TABLE)) {
      ['a', 'b', 'B', 'C'].forEach((slot, k) => expect(KITS[`cls_${cls}_${slot}`].play.effect, `${cls} ${slot}`).toEqual(PRESETS[presets[k]]));
    }
    expect(KITS.cls_knight_b.def.name).toBe('Shield Bash');
    expect(KITS.cls_knight_B.def.name).toBe('Cover');
  });

  it('a first use line only names the skill, and only the talents and the shared passives have one', () => {
    // Kill line: firstLine and the hides argument of entry() in src/data/kits.ts.
    expect(firstLine('Hard Cut')).toBe('{name} shows a skill nobody had seen: Hard Cut.');
    for (const k of Object.values(KITS)) {
      const hides = k.def.kind === 'passive' || /_[ab]$/.test(k.def.id);
      expect(k.play.first, k.def.id).toBe(hides ? firstLine(k.def.name) : undefined);
    }
  });

  it('a heal line still reads when a medic heals their own wounds', () => {
    // Kill line: the heal lines in KIT_TABLE in src/data/kits.ts. Combat passes 'their own wounds' as the target.
    const heals = Object.values(KITS).filter((k) => k.play.effect.kind === 'heal');
    expect(heals.length).toBeGreaterThan(0);
    for (const k of heals) {
      expect(fillLine(k.play.line, { name: 'Ana', target: 'their own wounds', n: 5 }), k.def.id).not.toMatch(/(of|into|gives) their own wounds/);
    }
  });

  it('the shared passive follows the role: knot for front and scout, save for the rest', () => {
    // Kill line: PASSIVE_FOR_ROLE in src/data/kits.ts.
    expect(PASSIVE_FOR_ROLE).toEqual({ front: 'cls_p_knot', scout: 'cls_p_knot', medic: 'cls_p_save', back: 'cls_p_save', caster: 'cls_p_save' });
    expect(KITS.cls_p_knot.play.effect).toEqual({ kind: 'knot' });
    expect(KITS.cls_p_save.play.effect).toEqual({ kind: 'save' });
  });

  it('a signature effect word maps to its preset, and a word off the menu is refused', () => {
    // Kill line: SIGNATURE_EFFECTS and the throw in signatureEntry in src/data/kits.ts.
    expect(Object.keys(SIGNATURE_EFFECTS).sort()).toEqual(['brace', 'guard', 'heal', 'hold', 'knot', 'mark', 'save', 'stagger', 'strike', 'sure_strike', 'watch']);
    const sig = (effect: string): Signature => ({ id: 'ana', name: 'Test', line: '{name} acts.', effect });
    expect(signatureEntry(sig('strike')).play.effect).toEqual({ kind: 'strike', power: 2.6 });
    expect(signatureEntry(sig('sure_strike')).play.effect).toEqual({ kind: 'strike', power: 2.4, sure: true });
    expect(signatureEntry(sig('heal')).play.effect).toEqual({ kind: 'heal', power: 1.6 });
    expect(signatureEntry(sig('stagger')).play.effect).toEqual({ kind: 'stagger', power: 2.0, turns: 1 });
    expect(signatureEntry(sig('hold')).play.effect).toEqual({ kind: 'stagger', power: 0, turns: 2 });
    expect(signatureEntry(sig('mark')).play.effect).toEqual({ kind: 'mark', power: 1.8, bonus: 0.3 });
    expect(signatureEntry(sig('guard')).play.effect).toEqual({ kind: 'guard', cut: 0.2 });
    expect(signatureEntry(sig('hold')).def).toMatchObject({ id: 'ana_sig', name: 'Test', kind: 'exclusive' });
    expect(() => signatureEntry(sig('fireball'))).toThrow();
  });
});

describe('SKILL_PLAY with the kits', () => {
  it('holds the 23 written entries, the 54 kit entries and one per signature, and nothing else', () => {
    // Kill line: the two spreads at the end of SKILL_PLAY in src/data/skills.ts.
    expect(Object.keys(SKILL_PLAY)).toHaveLength(23 + 54 + sigs.length);
    for (const id of Object.keys(KIT_PLAY)) expect(SKILL_PLAY[id]).toBeDefined();
    for (const s of sigs) expect(SKILL_PLAY[`${s.id}_sig`]).toBeDefined();
  });
});

describe('the cast with the real roster file', () => {
  it('the 12 written heroes come first and are the same as before, field for field', () => {
    // Kill line: the WRITTEN entries and the CAST line in src/data/cast.ts.
    expect(CAST.slice(0, 12)).toStrictEqual(original);
  });

  it('the cast is the 12 then one hero per roster row, in file order', () => {
    // Kill line: the CAST line in src/data/cast.ts.
    expect(CAST.map((h) => h.id)).toEqual([...original.map((h) => h.id), ...rows.map((r) => r.id)]);
  });

  it('has exactly three tutorial picks: hesper, tobin and mave', () => {
    // Kill line: tutorialPick: false in fromRoster in src/data/roster.ts, and the three picks in cast.ts.
    expect(CAST.filter((h) => h.tutorialPick).map((h) => h.id)).toEqual(['hesper', 'tobin', 'mave']);
  });

  it('ORIGINAL_TAGS gives each of the 12 the race and draft class from the plan', () => {
    // Kill line: ORIGINAL_TAGS in src/data/roster.ts.
    const plan: Record<string, string> = {
      hesper: 'healer', tobin: 'sword', mave: 'archer', vida: 'rogue', ambrose: 'knight', joss: 'ranger',
      kit: 'crossbow', noemi: 'healer', pella: 'mage', everard: 'rune_smith', fergus: 'knight', wenna: 'alchemist',
    };
    expect(Object.keys(ORIGINAL_TAGS).sort()).toEqual(original.map((h) => h.id).sort());
    for (const h of original) {
      expect(ORIGINAL_TAGS[h.id]).toEqual({ race: 'human', heroClass: plan[h.id] });
      // A label only. Wenna fights as a caster while her draft class is a medic class; that waits on the owner.
      if (h.id !== 'wenna') expect(CLASS_ROLE[ORIGINAL_TAGS[h.id].heroClass], h.id).toBe(h.role);
    }
    expect(CLASS_ROLE[ORIGINAL_TAGS.wenna.heroClass]).toBe('medic');
    expect(original.find((h) => h.id === 'wenna')!.role).toBe('caster');
  });

  it('every row in roster.json and every signature passes the checks', () => {
    // Kill line: rowProblems and signatureProblems in tests/fixtures/rosterChecks.ts, over the real files.
    const names = original.flatMap((h) => [h.name, h.name.split(' ')[0]]);
    expect(fileProblems(rows, sigs, original.map((h) => h.id), names)).toEqual([]);
  });
});

describe('the dash rule on every string a screen can show', () => {
  const strings = (): string[] => [
    ...Object.values(KITS).flatMap((k) => [k.def.name, k.def.what, k.play.line, k.play.first ?? '', k.play.held ?? '']),
    signatureEntry({ id: 'x', name: 'X', line: '{name} acts.', effect: 'brace' }).play.held ?? '',
    ...sigs.flatMap((s) => [s.name, s.line]),
    ...rows.map((r) => r.name),
    ...Object.values(codes.classWords),
    ...Object.values(codes.races),
  ];

  it('the guard rule this test uses does catch a hyphen between words', () => {
    // Kill line: WORD_HYPHEN in scripts/guard.mjs. Without this, an empty result below would prove nothing.
    expect(dashLines(['half', 'giant'].join('-'), 'message')).toEqual([1]);
  });

  it('no kit, signature or roster string has a hyphen between words, an em dash or an en dash', () => {
    // Kill line: every name, what, line and first string in src/data/kits.ts.
    for (const s of strings()) expect(dashLines(s, 'message'), s).toEqual([]);
  });
});
