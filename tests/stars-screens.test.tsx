// @vitest-environment happy-dom
// Three, four and five stars on the screens: no pips under three, plain words for a spare hand,
// no Novice label, and an Offer screen that offers who the rule would bind.

import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { castById } from '../src/data/cast';
import { firstOffer, newGame } from '../src/engine/game';
import { blankHero } from '../src/engine/hero';
import type { GameState, HeroState, SummonResult } from '../src/engine/types';
import { Stars } from '../src/ui/Hall';
import { WARDEN, pictureChain } from '../src/ui/content';
import { find, open, press, saved, tidy } from './dom';
import { giant, hall, makeHero, runClimb, setupOf } from './helpers';

afterEach(tidy);

async function drawn(node: preact.ComponentChild): Promise<HTMLElement> {
  const el = document.createElement('div');
  document.body.appendChild(el);
  await act(() => render(node, el));
  return el;
}

const svgOf = (url: string) => decodeURIComponent(url.slice(url.indexOf(',') + 1));

describe('stars on the screen', () => {
  it('draws no pips for a star under three, and one pip a star from three up', async () => {
    // Kill line: the star check at the top of Stars in src/ui/Hall.tsx.
    for (const star of [0, 1, 2]) {
      const el = await drawn(<Stars star={star} birth={star} />);
      expect(el.querySelector('.stars'), `star ${star}`).toBeNull();
      expect(el.textContent).toBe('');
      el.remove();
    }
    for (const star of [3, 4, 5]) {
      const el = await drawn(<Stars star={star} birth={3} />);
      expect(el.querySelectorAll('.pip')).toHaveLength(star);
      expect(el.querySelectorAll('.pip.earned')).toHaveLength(star - 3);
      el.remove();
    }
  });

  it('draws no pips on the stand in picture of a spare hand', () => {
    // Kill line: the named check in pictureChain in src/ui/content.ts.
    const spare = pictureChain({ id: 'spare-0001', name: 'Odo the carter', star: 1, named: false }, 'card');
    expect(spare).toHaveLength(1);
    expect(svgOf(spare[0])).not.toContain('<circle');
    const named = pictureChain({ id: 'tobin', name: 'Tobin Rudd', star: 3, named: true }, 'card');
    expect(svgOf(named[named.length - 1]).split('<circle')).toHaveLength(4);
  });
});

describe('the first ten on the screen', () => {
  it('shows each named arrival at three or four stars with its rarity line, and a spare hand with no pips and its own line', async () => {
    // Kill line: the Stars and WARDEN lines in Reveal in src/ui/App.tsx.
    const el = await open(newGame(7));
    await press(el, '.title-screen');
    await press(el, '.pick');
    // The standard rate rows: three stars at 90 and four stars at 10.
    const rows = [...el.querySelectorAll('.banner.standard .rates li')];
    expect(rows.map((li) => li.querySelectorAll('.pip').length)).toEqual([3, 4]);
    expect(rows.map((li) => (li.textContent ?? '').split(' ')[1])).toEqual(['90%', '10%']);
    await press(el, '.banner.standard button.primary');
    const results: SummonResult[] = saved().lastSummon;
    expect(results).toHaveLength(10);
    let spares = 0;
    for (const r of results) {
      const card = el.querySelector<HTMLElement>('.reveal')!;
      expect(card.querySelector('.reveal-name')!.textContent).toBe(r.name);
      const text = card.textContent ?? '';
      if (r.named) {
        expect(card.querySelectorAll('.stars .pip')).toHaveLength(r.star);
        expect(text).toContain(WARDEN.rarity[r.star]);
        expect(text).not.toMatch(/Common|Uncommon|one star|two star/);
      } else {
        spares += 1;
        expect(card.querySelector('.stars')).toBeNull();
        expect(text).toContain(WARDEN.spare);
      }
      await press(el, '.reveal');
    }
    expect(spares).toBeLessThan(10);
  });
});

describe('the Offer screen', () => {
  const arrival = (heroId: string, star: number): SummonResult => ({
    banner: 'standard', heroId, name: castById(heroId)!.name, named: true, rolledStar: star, star, fellThrough: false, pityFired: false,
  });
  function onOffer(results: SummonResult[]): GameState {
    const roster = [makeHero('tobin', 'front', 3), ...results.map((r) => makeHero(r.heroId, castById(r.heroId)!.role, r.star, { climber: r.star >= 4 }))];
    return { ...hall(roster, 4), phase: 'offer', tutorialHero: 'tobin', lastSummon: results };
  }

  it('offers the first three star arrival, never a four star that came before it, and the accept binds that one', async () => {
    // Kill line: firstOffer in the Offer screen in src/ui/App.tsx.
    const s = onOffer([arrival('everard', 4), arrival('mave', 3), arrival('vida', 3)]);
    expect(firstOffer(s)).toBe('mave');
    const el = await open(s);
    const said = find(el, '.warden-says')!.textContent ?? '';
    expect(said).toContain(WARDEN.offer('Tobin', castById('mave')!.name));
    expect(said).not.toContain(castById('everard')!.name);
    await press(el, 'button', 'Enhance');
    expect(saved().ossuary.map((d) => d.id)).toEqual(['mave']);
  });

  it('still offers in a save closed on this screen by an older build, and the accept binds that one', async () => {
    // Kill line: firstOffer in src/engine/game.ts, as the Offer screen in src/ui/App.tsx asks it.
    const old = onOffer([arrival('everard', 4), { ...arrival('mave', 1), rolledStar: 1 }]);
    const roster = old.roster.map((h) => (h.id === 'mave' ? { ...blankHero({ id: 'mave', name: castById('mave')!.name, named: true, star: 1, role: 'back' }), morale: 60 } : h));
    const el = await open({ ...old, roster });
    expect(find(el, '.warden-says')!.textContent).toContain(WARDEN.offer('Tobin', castById('mave')!.name));
    await press(el, 'button', 'Enhance');
    expect(saved().ossuary.map((d) => d.id)).toEqual(['mave']);
  });

  it('makes no offer when only a four star arrived', async () => {
    const el = await open(onOffer([arrival('everard', 4)]));
    expect(find(el, '.warden-says')!.textContent).toContain(WARDEN.noOffer);
    expect(find(el, 'button', 'Enhance')).toBeUndefined();
  });
});

describe('a hero page and a death line', () => {
  it('shows a hero brought up from one star as born at three, with the class word and no Novice label', async () => {
    // Kill line: the role line in HeroPage in src/ui/App.tsx, and broughtUp in loadGame.
    const old: HeroState = { ...blankHero({ id: 'tobin', name: 'Tobin Rudd', named: true, star: 1, role: 'front' }), level: 3, climber: true, morale: 70 };
    const el = await open(hall([old], 2));
    await press(el, 'button', 'Roster');
    await press(el, '.tile', 'Tobin');
    const facts = el.querySelector<HTMLElement>('.hero-facts')!.textContent ?? '';
    expect(facts).toContain('born 3 star');
    expect(facts).toContain('Level 3 of 40');
    expect(facts).not.toContain('Novice');
    expect(el.querySelectorAll('.hero-facts .stars .pip')).toHaveLength(3);
  });

  it('names a spare hand who died on a floor as a spare hand, with no notch count', async () => {
    // Kill line: the spare hand branch of the death line in ResultCard, src/ui/Climb.tsx.
    let s: GameState | null = null;
    for (let seed = 1; seed < 400 && !s; seed++) {
      const weak = { ...makeHero('spare-0001', 'front', 1, { named: false, name: 'Odo the carter', stats: { strength: 1, intelligence: 1, stamina: 1, agility: 1 } }) };
      const told = runClimb(hall([{ ...giant('ana'), star: 3, birthStar: 3 }, weak], seed), setupOf(1, ['spare-0001', 'ana'], 'ana'));
      if (told.ossuary.some((d) => d.id === 'spare-0001' && d.cause === 'floor')) s = told;
    }
    expect(s).not.toBeNull();
    const el = await open(s!);
    const line = find(el, '.death-line', 'Odo the carter')!.textContent ?? '';
    expect(line).toMatch(/^Odo the carter\. Spare hand\. Killed on floor 1, climbing with /);
    expect(el.textContent).not.toContain('notch');
  });

  it('names no notch count for a named hero at one star on a result card saved by an older build', async () => {
    // Kill line: the star check of the death line in ResultCard, src/ui/Climb.tsx.
    let s: GameState | null = null;
    for (let seed = 1; seed < 400 && !s; seed++) {
      const weak = makeHero('tobin', 'front', 1, { stats: { strength: 1, intelligence: 1, stamina: 1, agility: 1 } });
      const told = runClimb(hall([{ ...giant('ana'), star: 3, birthStar: 3 }, weak], seed), setupOf(1, ['tobin', 'ana'], 'ana'));
      if (told.ossuary.some((d) => d.id === 'tobin' && d.cause === 'floor')) s = told;
    }
    expect(s).not.toBeNull();
    expect(s!.lastResult!.party.find((p) => p.id === 'tobin')!.star).toBe(1);
    const el = await open(s!);
    const line = find(el, '.death-line', 'Tobin')!.textContent ?? '';
    expect(line).toMatch(/\. Killed on floor 1, climbing with /);
    expect(line).not.toContain('notch');
  });

  it('still gives the notch count for a named hero at three stars who died on a floor', async () => {
    // Kill line: the named branch of the death line in ResultCard, src/ui/Climb.tsx.
    let s: GameState | null = null;
    for (let seed = 1; seed < 400 && !s; seed++) {
      const weak = makeHero('tobin', 'front', 3, { stats: { strength: 1, intelligence: 1, stamina: 1, agility: 1 } });
      const told = runClimb(hall([{ ...giant('ana'), star: 3, birthStar: 3 }, weak], seed), setupOf(1, ['tobin', 'ana'], 'ana'));
      if (told.ossuary.some((d) => d.id === 'tobin' && d.cause === 'floor')) s = told;
    }
    expect(s).not.toBeNull();
    const el = await open(s!);
    expect(find(el, '.death-line', 'Tobin')!.textContent).toMatch(/\. 3 notches\. Killed on floor 1, climbing with /);
  });
});
