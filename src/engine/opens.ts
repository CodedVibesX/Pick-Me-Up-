// The floors whose first clear opens each part of growth. The one place a tuner changes them: every rule and every
// screen reads this table.

export const OPENS = {
  /** The training track, and the training ground's levels. */
  track: 2,
  /** The Daily Expedition. */
  run: 5,
  /** The Guild Store. */
  store: 5,
  /** Requests. */
  requests: 5,
  /** A sure catalyst from the Guild. */
  sure: 5,
  /** The Grit press at the measurers' hall. */
  press: 5,
  /** Hallmarks wake in the fight. */
  hallmarks: 6,
  /** Low Mood acts in the fight. */
  lowMood: 6,
  /** Skills grow by use, their rank tables and seasoned effects act, and ranks may pass 5. */
  growth: 6,
  /** The recovery house. */
  recovery: 8,
  /** The second ring is put on offer. */
  ring: 10,
} as const;
