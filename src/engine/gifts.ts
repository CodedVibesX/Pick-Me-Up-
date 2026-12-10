// Gifts from the Guild Store, and the favour they bring. Not built yet: nothing is sold and nothing is given.

import type { DayCause, DayTurn } from './dayHook';
import type { Action, GameState, HeroState } from './types';

/** The floor whose first clear opens the store. */
export const STORE_FLOOR = 5;

/** Handles the action 'giveGift'. */
export function giftsAct(state: GameState, _action: Action): GameState {
  return state;
}

/** A loaded hero with the gift fields in their shape: favour and the day whole and 0 or more, the kinds a list of text. */
export function repairGifts(hero: HeroState): HeroState {
  const whole = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);
  const favour = whole(hero.favour);
  const giftDay = whole(hero.giftDay);
  const giftsKnown = Array.isArray(hero.giftsKnown) && hero.giftsKnown.every((x) => typeof x === 'string') ? hero.giftsKnown : [];
  return favour === hero.favour && giftDay === hero.giftDay && giftsKnown === hero.giftsKnown ? hero : { ...hero, favour, giftDay, giftsKnown };
}

/** What gifts do when a day turns. */
export function giftsOnDay(state: GameState, _prior: GameState, _cause: DayCause): DayTurn {
  return { state, lines: [] };
}
