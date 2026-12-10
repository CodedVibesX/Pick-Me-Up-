// A hero's own way of growing from level 6: one number grows a little faster and one a little slower.
// Not built yet: nobody leans.

import type { HeroState, Stats } from './types';

/** One number that grows as if a step higher, and one as if a step lower. */
export interface Lean {
  up: keyof Stats;
  down: keyof Stats;
}

/** The lean of this hero, or null for none. */
export function leanOf(_hero: HeroState): Lean | null {
  return null;
}
