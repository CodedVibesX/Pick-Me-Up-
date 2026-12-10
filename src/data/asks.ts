// Requests: what a hero asks the Master for, what each hero never asks, and the lines for each. Fixed data for the
// owner to change. Every sentence here is a draft.

/** The three kinds of request. */
export type AskKind = 'rest' | 'thing' | 'company';

/** How a request ended, for the hero's memory. */
export type AskOutcome = 'kept' | 'no' | 'lapsed' | 'broken' | 'void';

/** What each hero never asks for. */
export const NEVER_ASKS: {
  /** Heroes who never ask for a day off. */
  rest: string[];
  /** Pairs: the first never asks to climb beside the second. */
  company: [from: string, to: string][];
} = {
  rest: ['fergus', 'hesper'],
  company: [['vida', 'kit']],
};

/**
 * What the hero says when they ask, in their own plain words. "{name}" is the one who asks, "{thing}" the cheapest
 * thing of the kind in small letters (such as "a pot of pine tar"), "{other}" the one they want beside them.
 */
export const ASK_LINES: Record<AskKind, string> = {
  rest: '{name} asks for a day off.',
  thing: '{name} asks if {thing} can be had.',
  company: '{name} asks to go up beside {other} next time.',
};

/** What was asked, as the hero names it in memory. Same slots as the lines above. */
export const ASK_PHRASES: Record<AskKind, string> = {
  rest: 'a day off',
  thing: '{thing}',
  company: 'a place beside {other} on the next climb',
};

/** The line the hero keeps in memory for each way a request can end. "{ask}" is the phrase above. */
export const ASK_MEMORY: Record<AskOutcome, string> = {
  kept: 'I asked the Master for {ask}, and I got it.',
  no: 'I asked the Master for {ask}. The answer was no.',
  lapsed: 'I asked the Master for {ask}. Nobody answered.',
  broken: 'I asked the Master for {ask}. I was promised it, and it did not happen.',
  void: 'I asked the Master for {ask}. It came to nothing, and nobody is to blame.',
};
