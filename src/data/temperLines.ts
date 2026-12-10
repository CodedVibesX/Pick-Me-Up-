// The lines of tempering that the people say or keep. Fixed data, so the owner can rewrite them in one place.
// "{name}" is where a name goes, "{count}" where a count of notches goes, as a word.

/** The line said on the card after a hero's tempering, by hero id. Empty until the lines are written. */
export const TEMPER_LINES: Record<string, string> = {};

/** The line on the card for a hero who has no line of their own in TEMPER_LINES. A stand in for everyone today. */
export const TEMPER_LINE_ANY = '{name} comes out and says nothing for a while.';

/** What a tempered hero keeps in memory, each time. */
export const TEMPER_MEMORY = 'I was tempered to {count} notches.';

/** What a climber keeps when a trainee of the same role is tempered past them. */
export const PRIDE_MEMORY = '{name} was tempered past me.';

/** Counts as words, for the lines above. */
export const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];

/** A count as a word, or as digits past the list. */
export const countWord = (n: number): string => COUNT_WORDS[n] ?? String(n);

/** The card's line for this hero, with the name in place. */
export function temperLineFor(id: string, name: string): string {
  return (TEMPER_LINES[id] ?? TEMPER_LINE_ANY).split('{name}').join(name);
}
