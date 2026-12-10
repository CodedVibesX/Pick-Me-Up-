// @vitest-environment happy-dom
// Skills that grow, on screen: the rank against the cap and the tag Seasoned on the hero page and the track,
// what the next rank of a skill with no number gives, the result card's lines for skills that grew by use,
// and the short report strip for the kinds of line that growth added.

import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import type { ClimbOutcome, ClimbReport, GameState, HeroState } from '../src/engine/types';
import { SKILL_WORDS, nextGain, rankTag, skillNotes } from '../src/ui/SkillNotes';
import { Track, reportStrip, skillRows, trainingNote } from '../src/ui/Island';
import { effectOf } from '../src/data/skills';
import { find, open, press, tidy } from './dom';
import { hall, makeHero } from './helpers';

afterEach(tidy);

const withLevel = (s: GameState, training: number): GameState => ({ ...s, buildings: { ...s.buildings, training } });

let host: HTMLElement | null = null;
async function draw(node: preact.ComponentChild): Promise<HTMLElement> {
  if (host) await act(() => render(null, host!));
  host?.remove();
  host = document.createElement('div');
  document.body.appendChild(host);
  await act(() => render(node, host!));
  return host;
}

async function heroPage(roster: HeroState[], name: string, extra: Partial<GameState> = {}, level = 1): Promise<HTMLElement> {
  const el = await open(withLevel(hall(roster, 1, extra), level));
  await press(el, 'button', 'Roster');
  await press(el, '.tile', name);
  return el;
}

describe('the hero page', () => {
  it('shows each skill\'s rank against the cap the training ground sets', async () => {
    const kit = makeHero('kit', 'back', 3, { skillRanks: { kit_dark_shot: 3 } });
    let el = await heroPage([kit], 'Kit');
    expect(find(el, '.skills li', 'Dark Shot')!.textContent).toContain('Rank 3 of 5');
    // Before floor 6 the cap holds at 5 whatever the level.
    el = await heroPage([kit], 'Kit', {}, 3);
    expect(find(el, '.skills li', 'Dark Shot')!.textContent).toContain('Rank 3 of 5');
    el = await heroPage([kit], 'Kit', { highestFloor: 6 }, 3);
    expect(find(el, '.skills li', 'Dark Shot')!.textContent).toContain('Rank 3 of 7');
    // Kill line: skillRows called without the game reads the cap as 5.
    expect(find(el, '.skills li', 'Dark Shot')!.textContent).not.toContain('Rank 3 of 5');
  });

  it('tags a skill of rank 6 Seasoned and says what that adds, and says nothing of it at rank 5', async () => {
    const vida = (rank: number) => makeHero('vida', 'scout', 3, { skillRanks: { vida_read_the_hands: rank } });
    let el = await heroPage([vida(6)], 'Vida', { highestFloor: 7 }, 3);
    let row = find(el, '.skills li', 'Read the Hands')!.textContent!;
    expect(row).toContain('Rank 6 of 7 · Seasoned');
    expect(row).toContain('Seasoned: the mark lasts 1 more round.');
    el = await heroPage([vida(5)], 'Vida', { highestFloor: 7 }, 3);
    row = find(el, '.skills li', 'Read the Hands')!.textContent!;
    expect(row).toContain('Rank 5 of 7');
    expect(row).not.toContain('Seasoned:');
    // The next rank that changes more than numbers is named.
    expect(row).toContain('Rank 6: Seasoned!');
  });

  it('says what the next rank of a skill with no number gives', async () => {
    const fergus = makeHero('fergus', 'front', 4, { skillRanks: { fergus_gate_shove: 1, fergus_next_watch: 2, fergus_hold_the_door: 1 } });
    const el = await heroPage([fergus], 'Fergus');
    expect(find(el, '.skills li', 'Next Watch')!.textContent).toContain('Rank 4: the watch lasts one more round.');
    // Hold the Door has no number to grow either: its next step is named.
    expect(find(el, '.skills li', 'Hold the Door')!.textContent).toContain('Rank 1 of 5');
    expect(find(el, '.skills li', 'Hold the Door')!.textContent).toContain('Rank 5: loses only 1 turn after holding.');
  });
});

describe('the notes on a skill', () => {
  it('names the next step of each row of the table, with the numbers shown', () => {
    expect(nextGain(effectOf('fergus_next_watch')!, 1, 5)).toBe('Rank 4: the watch lasts one more round.');
    expect(nextGain(effectOf('fergus_next_watch')!, 4, 5)).toBeNull();
    expect(nextGain(effectOf('fergus_next_watch')!, 4, 10)).toBe('Rank 6: Seasoned!');
    expect(nextGain(effectOf('fergus_next_watch')!, 6, 10)).toBe('Rank 8: the watch lasts one more round.');
    expect(nextGain(effectOf('everard_ruled_brace')!, 1, 5)).toBe('Rank 2: steps in when an ally is under 37 in 100 health.');
    expect(nextGain(effectOf('everard_ruled_brace')!, 6, 10)).toBeNull();
    expect(nextGain(effectOf('joss_lifeline')!, 2, 5)).toBe('Rank 3: the one reached gets 4 more in 100 on each roll to pull through.');
    expect(nextGain(effectOf('joss_sure_knot')!, 1, 5)).toBe('Rank 2: the ally stays up with 1 health plus 3 in 100 of their health.');
    expect(nextGain(effectOf('wenna_long_night')!, 1, 5)).toBe('Rank 5: the enemy loses one more turn.');
    expect(nextGain(effectOf('wenna_long_night')!, 4, 6)).toBe('Rank 5: the enemy loses one more turn.');
    expect(nextGain(effectOf('wenna_long_night')!, 5, 6)).toBe('Rank 6: Seasoned!');
    // A skill with a number says nothing until the step to Seasoned, and nothing at all under a cap of 5.
    expect(nextGain(effectOf('kit_dark_shot')!, 1, 5)).toBeNull();
    expect(nextGain(effectOf('kit_dark_shot')!, 1, 6)).toBe('Rank 6: Seasoned!');
  });

  it('says what each kind does once seasoned, from the one table of numbers', () => {
    expect(skillNotes('mave_ripple_gig', 6, 6)).toEqual(['Seasoned: the next hit on that enemy this round lands 10 in 100 harder.']);
    expect(skillNotes('tobin_set_wedge', 6, 6)).toEqual(['Seasoned: the enemy loses 1 more turn, unless it is a keeper.']);
    expect(skillNotes('hesper_warm_broth', 6, 6)).toEqual(['Seasoned: the next most hurt ally gets 25 in 100 of the heal too.']);
    expect(skillNotes('ambrose_form_the_line', 6, 6)).toEqual(['Seasoned: the back row gets 50 in 100 of the cut too.']);
    expect(skillNotes('fergus_next_watch', 6, 6)).toEqual(['Seasoned: the watcher takes 10 in 100 less while watching.']);
    // Brace, save and knot have no second effect: their rank table grows them.
    expect(skillNotes('everard_ruled_brace', 7, 7)).toEqual([]);
    expect(rankTag('everard_ruled_brace', 7, 7)).toBe('Rank 7 of 7');
    expect(rankTag('mave_ripple_gig', 7, 7)).toBe('Rank 7 of 7 · Seasoned');
    // A skill whose rank gives nothing names no top rank.
    expect(rankTag('wenna_taste_the_drip', 1, 5)).toBe('Rank 1');
  });

  it('keeps the rows the same for a game that has no training ground level above 1', () => {
    const noemi = makeHero('noemi', 'medic', 3, { skillRanks: { noemi_strap_and_stick: 1, noemi_lift_the_weight: 2 }, skillProgress: { noemi_lift_the_weight: 1 } });
    const rows = skillRows(noemi, hall([noemi], 1));
    expect(rows.map((r) => r.tag)).toEqual(['Rank 1 of 5', 'Rank 2 of 5']);
    expect(rows[1].progress).toBe('1 of 4 points to Rank 3');
    expect(skillRows(noemi)).toEqual(rows);
  });
});

describe('the track', () => {
  const trainee = (ranks: Record<string, number>, extra: Partial<HeroState> = {}) => makeHero('kit', 'back', 3, { job: 'training', skillRanks: ranks, ...extra });

  it('says the top rank, and how growth wakes', async () => {
    const asleep = hall([trainee({ kit_dark_shot: 2 })], 1, { highestFloor: 3 });
    let el = await draw(<Track game={asleep} dispatch={() => asleep} onBack={() => {}} />);
    expect(el.textContent).toContain('Skills can reach Rank 5 here. From Rank 6 a skill is Seasoned and does a little more!');
    expect(el.textContent).toContain('Once Floor 6 is cleared, skills grow in the field too, and rank bonuses and Seasoned skills start to work!');
    const awake = withLevel(hall([trainee({ kit_dark_shot: 2 })], 1, { highestFloor: 6 }), 4);
    el = await draw(<Track game={awake} dispatch={() => awake} onBack={() => {}} />);
    expect(el.textContent).toContain('Skills can reach Rank 8 here.');
    expect(el.textContent).toContain('Skills used on a new floor clear gain 1 point each!');
    expect(find(el, '.job-list li', 'Kit')!.textContent).toContain('Dark Shot, Rank 2: 0 of 4 points to Rank 3. Top rank for now: 8.');
  });

  it('names the skill in training with its rank, Seasoned once it is, and what the very next rank gives', () => {
    const s = withLevel(hall([], 1, { highestFloor: 6 }), 6);
    expect(trainingNote(trainee({ kit_dark_shot: 6 }), s)).toBe('Dark Shot (Seasoned), Rank 6: 0 of 12 points to Rank 7. Top rank for now: 10.');
    expect(trainingNote(trainee({ kit_dark_shot: 5 }), s)).toBe('Dark Shot, Rank 5: 0 of 10 points to Rank 6. Top rank for now: 10. Rank 6: Seasoned!');
    const fergus = makeHero('fergus', 'front', 4, { job: 'training', skillRanks: { fergus_gate_shove: 5, fergus_next_watch: 3 } });
    expect(trainingNote(fergus, hall([], 1))).toBe('Next Watch, Rank 3: 0 of 6 points to Rank 4. Top rank for now: 5. Rank 4: the watch lasts one more round.');
    // At the top rank of a game whose training ground could go higher, the note says so.
    expect(trainingNote(trainee({ kit_dark_shot: 5 }), hall([], 1))).toBe(SKILL_WORDS.allTop(5));
    expect(trainingNote(trainee({ kit_dark_shot: 10 }), s)).toBe('Nothing left to learn here.');
    // With no game at hand the cap is 5, as before.
    expect(trainingNote(trainee({ kit_dark_shot: 1 }))).toBe('Dark Shot, Rank 1: 0 of 2 points to Rank 2. Top rank for now: 5.');
  });
});

describe('the result card', () => {
  const outcome = (o: Partial<ClimbOutcome>): ClimbOutcome => ({
    floor: 8, cleared: true, retreated: false, standing: ['kit', 'vida'], checks: [], mvp: 'kit', xp: { kit: 80, vida: 80 },
    grit: 400, keystones: 10, calledBack: false, outOfTime: false, shown: [], revealsFloor: true, hiddenFlag: null, firstClear: true,
    bonus: 0, revealsSecond: false, reachedSecond: false, showsFloor: null, repeat: false,
    ...o,
  });
  async function cardOf(o: ClimbOutcome): Promise<HTMLElement> {
    const roster = [makeHero('kit', 'back', 3, { skillRanks: { kit_dark_shot: 2 } }), makeHero('vida', 'scout', 3, { skillRanks: { vida_read_the_hands: 3 } })];
    const report: ClimbReport = { outcome: o, party: roster.map((h) => ({ id: h.id, name: h.name, star: 3, named: true })), scout: false, wardenAside: false, ate: false };
    return open({ ...hall(roster, 1, { highestFloor: 8 }), lastResult: report });
  }

  it('lists the skills that grew by use, in the app\'s bright voice, with the rank where one was reached', async () => {
    const el = await cardOf(outcome({ grew: [{ heroId: 'kit', skillId: 'kit_dark_shot' }, { heroId: 'vida', skillId: 'vida_read_the_hands', rank: 3 }] }));
    expect(el.textContent).toContain('Practice pays off! Kit: Dark Shot +1 point.');
    expect(el.textContent).toContain('Rank up in the field! Vida: Read the Hands is now Rank 3!');
    expect(el.querySelectorAll('.grew-line')).toHaveLength(2);
  });

  it('says nothing of growth on a card that has none, or from a build before growth', async () => {
    const el = await cardOf(outcome({}));
    expect(el.querySelectorAll('.grew-line')).toHaveLength(0);
    expect(el.textContent).not.toContain('Practice pays off');
  });
});

describe('the report strip', () => {
  it('counts the kinds of line that growth added', () => {
    const s = hall([makeHero('kit', 'back', 3)], 1);
    const withLines = (lines: GameState['reports'][number]['lines']): GameState => ({ ...s, reports: [{ day: 4, cause: 'away', lines, complaint: null }] });
    // The Tempering House was always on the island: the strip says Promotion is open, not that a place opened.
    expect(reportStrip(withLines([{ kind: 'lit' }]))).toBe('Day 4: Promotion is open.');
    expect(reportStrip(withLines([{ kind: 'promise', id: 'kit', outcome: 'kept' }]))).toBe('Day 4: a promise settled.');
    expect(reportStrip(withLines([{ kind: 'opens', what: 'run' }, { kind: 'opened', place: 'track' }]))).toBe('Day 4: a new place opened.');
    expect(reportStrip(withLines([{ kind: 'request', id: 'kit', ask: 'rest' }]))).toBe('Day 4: a new request.');
    expect(reportStrip(withLines([{ kind: 'requestLapsed', id: 'kit' }]))).toBe('Day 4: a request lapsed.');
  });
});

describe('the words', () => {
  it('has no dash between words in any line', () => {
    const texts: string[] = [];
    const walk = (v: unknown) => {
      if (typeof v === 'string') texts.push(v);
      else if (typeof v === 'function') texts.push(String((v as (...a: unknown[]) => unknown)(7, 8, 9)));
      else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    walk(SKILL_WORDS);
    expect(texts.length).toBeGreaterThan(20);
    for (const t of texts) expect(t, t).not.toMatch(/[–—]|[A-Za-z]-[A-Za-z]/);
  });
});
