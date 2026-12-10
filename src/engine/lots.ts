// Lots: numbers that look random but never touch the game's dice. A lot is fixed by the game's salt, a name for
// the system that draws it, and counts the save already holds, so loading a backup and trying again draws the same.

/**
 * A number from 0 up to but not 1, fixed by the salt, the name and the parts.
 * The name and parts are joined with a bar and hashed (FNV 1a), the hash is mixed with the salt,
 * and one step of the same mulberry32 mix the dice use finishes it.
 */
export function lot(salt: number, name: string, ...parts: (string | number)[]): number {
  const text = [name, ...parts].map(String).join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  const s = ((h ^ Math.imul(salt | 0, 0x9e3779b9)) + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), s | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
