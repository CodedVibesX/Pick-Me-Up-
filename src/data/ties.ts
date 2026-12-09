// Ties between people that are older than the Plinth. One way: the first would hold the second up without thinking.
// This is character data, read from the cast sheet. Change it when the cast changes. The engine only asks "is A tied to B".

export const OLD_TIES: [from: string, to: string][] = [
  ['vida', 'kit'],
  ['ambrose', 'hesper'],
  ['noemi', 'fergus'],
  ['fergus', 'noemi'],
  ['everard', 'wenna'],
  ['pella', 'tobin'],
  ['joss', 'mave'],
];

export function hasOldTie(from: string, to: string): boolean {
  return OLD_TIES.some(([a, b]) => a === from && b === to);
}
