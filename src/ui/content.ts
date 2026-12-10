// Words and places that the screens need. The warden's lines are fixed here: he never improvises.

import { CLASS_WORDS, RACE_WORDS, tagsOf } from '../data/roster';
import { OPENS } from '../engine/opens';
import type { HeroDef, Stone } from '../engine/types';

export const TITLE = 'Everyone Holds';

const base = import.meta.env.BASE_URL;
export const cardUrl = (id: string) => `${base}art/characters/${id}/card.webp`;
export const thumbUrl = (id: string) => `${base}art/characters/${id}/thumb.webp`;
/** The size of thumb.webp as the importer makes it. A list picture carries it, so its place is kept before it loads. */
export const THUMB_SIZE = { width: 312, height: 468 };
export const spriteUrl = (id: string) => `${base}art/characters/${id}/sprite.png`;
export const backgroundUrl = (id: string) => `${base}art/backgrounds/${id}.webp`;
/** A picture of the island map: a platform, a bridge or the water. */
export const isleUrl = (id: string) => `${base}art/isle/${id}.webp`;
/** The small square picture of a thing: a stone, a catalyst, a gift or a sign. */
export const thingUrl = (id: string) => `${base}art/things/${id}.webp`;
/** The size of a thing's picture as it was made. A screen draws it smaller. */
export const THING_SIZE = 192;
/** The size of a room picture as it was made. */
export const ROOM_SIZE = { width: 1280, height: 720 };
/** The picture of each stone. */
export const STONE_PICTURE: Record<Stone, string> = { ember: 'stone-ember', tide: 'stone-tide', gale: 'stone-gale' };
/** The pictures of the things that are not stones and not for sale. */
export const SIGN_PICTURE = { catalyst: 'catalyst', hallmark: 'hallmark', request: 'request', lowMood: 'low-mood' };

/**
 * The pictures to try for one hero, best first. A list asks for the small thumb, then the card.
 * A page or a reveal asks for the card. The initials tile is always last, and it never fails to load,
 * so a picture that keeps failing stops there. A spare hand has no file and goes straight to initials.
 */
export function pictureChain(hero: { id: string; name: string; star: number; named: boolean }, size: 'thumb' | 'card'): string[] {
  // A spare hand is no hero and gets no pips.
  const initials = placeholder(hero.name, hero.named ? hero.star : 0);
  if (!hero.named) return [initials];
  return size === 'thumb' ? [thumbUrl(hero.id), cardUrl(hero.id), initials] : [cardUrl(hero.id), initials];
}

/** Race and class in the words a screen shows, such as "Dwarf rune smith". Empty when the hero has neither. */
export function kindWords(def: HeroDef): string {
  const { race, heroClass } = tagsOf(def);
  const raceWord = race ? RACE_WORDS[race] : undefined;
  const classWord = heroClass ? CLASS_WORDS[heroClass] : undefined;
  if (raceWord && classWord) return raceWord + ' ' + classWord.toLowerCase();
  return raceWord ?? classWord ?? '';
}

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];

/** "one star", "three stars". */
export function starWords(star: number): string {
  return (NUMBER_WORDS[star] ?? String(star)) + (star === 1 ? ' star' : ' stars');
}

/** The one line a hero with no voice file gets where a spoken line would stand, built from fields only. */
export function builtLine(def: HeroDef): string {
  const kind = kindWords(def);
  const stars = starWords(def.star);
  return kind ? `${kind}, ${stars}.` : stars[0].toUpperCase() + stars.slice(1) + '.';
}

/**
 * Trade and town, as the 12 written heroes show them: the trade, a comma, the town. A hero without a trade
 * shows race and class words in the trade's place, unless the screen shows those words elsewhere.
 * A missing part is left out, never filled with other words.
 */
export function placeLine(def: HeroDef, kindInPlace = true): string {
  return [def.trade ?? (kindInPlace ? kindWords(def) : undefined), def.town].filter((p) => !!p).join(', ');
}

/** A flat stand in picture, for any art file that is missing. */
export function placeholder(name: string, star: number): string {
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2);
  const pips = Array.from({ length: star }, (_, i) => `<circle cx="${24 + i * 14}" cy="278" r="4" fill="#c9a25e"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><rect width="200" height="300" fill="#16323c"/><text x="100" y="170" font-family="serif" font-size="72" fill="#8fb8b8" text-anchor="middle">${initials}</text>${pips}</svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

export const WARDEN = {
  titleLine: 'Hold up the sky. Summon your heroes today!',
  welcome: 'Welcome, Master! I am Warden Sorrel, and this is your Hall. First, a hero to get you started. Choose one!',
  gift: 'A gift from the Guild, Master! Your dormitory now sleeps twelve.',
  firstTen: 'You have 10000 Grit. That is one Standard Summon of ten, with change. Shall we meet your heroes?',
  rarity: { 1: 'Common.', 2: 'Uncommon.', 3: 'Rare!', 4: 'Super rare!', 5: 'Legendary!' } as Record<number, string>,
  spare: 'Common. A spare hand.',
  offer: (host: string, donor: string) => `Efficient tip, Master! Enhance ${host} with ${donor}. One strong hero is worth two weak ones. Shall I?`,
  offerAccepted: 'Enhancement complete!',
  offerRefused: 'Of course, Master! Maybe later!',
  /** Said in place of the offer when the first ten brought nobody the tutorial hero could take in. */
  noOffer: 'Good day, Master! Your Hall is ready.',
  rest: 'They are at rest now!',
  /** What the app says about any scout run, whoever came back. The words are fixed in the story bible. */
  scout: 'Recon bonus! Thank you for scouting, Master!',
  /** Said once, after the first death the player causes. Fixed in the story bible. */
  wrongOne: 'I knew a man who held a whole floor alone, Master. Nobody wrote down who was holding him.',
  noBeds: 'No free beds, Master! Upgrade the dormitory to summon more.',
  noGrit: 'Not enough Grit, Master!',
  noKeystones: 'Not enough Keystones, Master!',
  /** Said in the hall report on the day a place opens. */
  opened: {
    track: 'The Training Ground is open, Master! Assign heroes and watch their skills grow!',
    binding: 'Good news, Master! Enhancement is open. Efficient growth, one tap away!',
    dining: 'The Dining Hall is open, Master! Assign a Chef. Climbers eat first!',
  },
  /** His answer to the day's feedback. He only ever sells what is on his board. */
  feedbackTip: {
    beds: 'Upgrade the Dormitory, Master! More beds, more bunks, more heroes!',
    idle: 'Idle heroes are wasted heroes, Master! Assign a job, or Enhance your extras!',
    death: 'They are at rest now! A new Summon will fill that bunk, Master!',
  },
  /** At the top of the Enhancement screen. */
  bindingPitch: 'Efficient growth, Master! One strong hero is worth two weak ones.',
  tips: ['Enhance your extras for fast growth!', 'Do not get attached to three star heroes.', 'Scout with heroes you can spare.', 'Spend Keystones for better summons!'],
  rumors: [
    'They say the Dripstone crews climbed in threes and never lost a three.',
    'A cook in the old days kept a whole floor standing. Nobody wrote down how.',
    'The sea was a hand higher last feast day. Someone measured.',
    'Trainees who eat with climbers last longer. Nobody knows why.',
  ],
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** A date such as 2026-12-09 as it is said: "9 December". Anything else reads as an unknown date, so digits joined by dashes are never shown. */
export function dateWords(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined;
  return m && month ? `${Number(m[3])} ${month}` : 'an unknown date';
}

/** The facts a slot card needs, the same shape as SummaryFacts in src/ports/saves.ts. */
interface Facts {
  day: number;
  floor: number;
  people: number;
  named: number;
  first: string | null;
}

/**
 * Every sentence of the Saves feature. Plain system words, no lore. A test runs the guard's dash check
 * over every string here, and over what every function here returns.
 */
export const SAVES = {
  title: 'Saves',
  intro: 'You can have three games here. Each one saves itself after every move, but only in this browser. If the browser clears its data, they are gone. A backup brings a game back.',
  noStorage: 'This browser is not keeping saves. Make a backup before you close the page.',
  game: (slot: number) => `Game ${slot}`,
  playingNow: 'Playing now',
  /** The muted note after the Saves button in the Hall footer. */
  footer: (slot: number, day: number | null) => (day === null ? `Game ${slot}, no backup yet` : `Game ${slot}, backup from day ${day}`),
  summary: (f: Facts) =>
    [`Day ${f.day}.`, f.floor > 0 ? `Floor ${f.floor} cleared.` : 'No floor cleared yet.', `${f.people} on the island, ${f.named} of them named.`, f.first ? `Started with ${f.first}.` : '']
      .filter((p) => !!p)
      .join(' '),
  empty: 'Empty.',
  unreadable: 'This game cannot be read. Its text is still here, and a backup of it may be read by another build.',
  backupLine: (date: string, day: number) => `Backup last taken on ${dateWords(date)}, at day ${day}.`,
  changedSince: 'This game has changed since then.',
  noBackup: 'No backup yet.',
  play: 'Play this game',
  startHere: 'Start a new game here',
  makeBackup: 'Make a backup',
  loadHere: 'Load a backup here',
  erase: 'Erase',
  allInUse: 'All three are in use. Erase one to start a new game.',
  back: 'Back',
  // The backup panel.
  asFile: 'Save as a file',
  copyText: 'Copy the text',
  showText: 'Show the text',
  selectAll: 'Select all',
  fileAsk: 'Did a file get saved?',
  fileYes: 'Yes, I have it',
  fileNo: 'No, nothing happened',
  afterNoFile: 'Then copy the text and keep it in a note or an email to yourself.',
  copied: 'Copied. Paste it into a note or an email to yourself.',
  copyRefused: 'This browser would not copy it. Press Select all, then copy it by hand.',
  textLabel: 'The text of the backup',
  // The load panel.
  chooseFile: 'Choose a file',
  pasteLabel: 'Or paste the text of a backup here',
  readIt: 'Read it',
  reasons: {
    empty: 'There is nothing to read yet.',
    'too large': 'That is too large to be a backup. Nothing was changed.',
    'cut short': 'That text is not a whole backup. It may have been cut short. Copy all of it again. Nothing was changed.',
    newer: 'That backup is from a newer build of the game. Nothing was changed.',
    'not a save': 'That is not a backup of this game. Nothing was changed.',
    damaged: 'That backup is damaged and cannot be used. Nothing was changed.',
  } as Record<string, string>,
  noRoom: 'This browser has no room for it. Nothing was changed.',
  notChanged: 'This browser would not make that change. Nothing was changed.',
  found: 'Found a game: ',
  putIn: (slot: number) => `Put it in Game ${slot}`,
  holds: (slot: number) => `Game ${slot} holds a game: `,
  replaceWarning: 'It will be replaced and cannot be brought back.',
  goBack: 'No, go back',
  replace: (slot: number) => `Replace Game ${slot} for good`,
  loaded: (slot: number) => `Done. Game ${slot} now holds that backup.`,
  // Erasing.
  eraseAsk: (slot: number) => `Erase Game ${slot}? `,
  eraseWarning: 'Everyone in it is gone for good.',
  eraseCurrent: 'This is the game you are playing.',
  eraseYes: (slot: number) => `Erase Game ${slot} for good`,
  erased: (slot: number) => `Game ${slot} was erased. It is empty now.`,
  // A write that did not stick.
  unsaved: (slot: number) => `Game ${slot}'s last moves are not kept in this browser. Make a backup first.`,
  makeBackupOf: (slot: number) => `Make a backup of Game ${slot}`,
  goOn: 'Go on without one',
  // A slot changed by another tab while its card was on screen.
  changedOther: (slot: number) => `Game ${slot} was changed in another tab or window, so nothing was done. Look at its card again.`,
  nowPlaying: (slot: number, day: number) => `Now playing Game ${slot}. Day ${day}.`,
  failedWrite: 'This browser did not keep your last move. Open Saves and make a backup.',
  failedAway: 'This browser did not keep your last move. In the Hall, open Saves and make a backup.',
  changedElsewhere: 'This game was changed in another tab or window. This tab has stopped saving, so it cannot write over it.',
  loadNewest: 'Load the newest',
  rescue: 'This game could not be opened. Your other games and your backups are still here.',
  rawTitle: 'The saved text of each game',
};

/**
 * Every sentence the floor screens add: the gate's list and cards, the pauses on a climb, the result card and
 * the Hall doors. Two voices, as the story bible sets them. The app's words are bright and vague, and sit in
 * brass. The plain lines are what the climbers and those who came home say. A test runs the guard's dash
 * check over every string here, and over what every function here returns.
 */
export const FLOOR_WORDS = {
  // The app's tags.
  condition: 'Floor Condition',
  boss: 'Boss Floor',
  landing: 'Safe Landing',
  elite: 'Elite Threat',
  bonus: 'Full Return Bonus',
  replay: 'Replay',
  /** The app's names for the four conditions, after "Floor Condition: ". */
  ruleName: { dark: 'Low Light', steep: 'Steep Climb', flooded: 'Flooded', narrow: 'Narrow' } as Record<string, string>,
  bossLine: 'A big moment awaits, Master!',
  landingLine: 'A gentler stretch, Master! Catch your breath.',
  eliteLine: 'Something special is waiting!',

  // The gate and its list.
  gateTitle: 'Rift Gate',
  next: 'Next floor',
  chapter: (n: number, name: string) => `Chapter ${n}: ${name}`,
  clearedTitle: 'Cleared Floors',
  clearedHint: 'Tap a cleared floor to climb it again.',
  allBraced: 'Every open floor is braced, Master! More floors arrive with the next chapter!',
  pickCleared: 'Tap a cleared floor above to send a party up it again.',
  chosen: 'Chosen',
  choose: 'Choose this floor',
  /** The condition of a floor nobody has come home from, whatever it holds. */
  unknown: 'Floor Condition: Unknown. Nobody has reported back yet, Master!',
  /** A narrow floor, before anyone has come home. Anyone can see the way in is narrow. */
  narrowSeen: 'Floor Condition: Narrow. Only one can stand in front.',
  /** A floor someone came home from, with no condition on it. */
  normal: 'Floor Condition: Normal. Nothing unusual reported, Master!',
  /** Before the plain line of those who came home. */
  theySay: 'Those who came home say:',
  secondUnknown: 'Then a second task.',
  secondKnown: (sentence: string) => `Then a second task: ${sentence}`,
  secondSaw: (what: string) => `Past the first task, they saw: ${what}.`,
  bonusOpen: (n: number) => `Full Return Bonus: +${n} Keystones. Bring everyone home for extra Keystones!`,
  bonusPaid: 'Full Return Bonus claimed!',
  firstPay: (grit: number, keys: number, xp: number) => `First clear: +${grit} Grit, +${keys} Keystones, +${xp} experience each.`,
  replayPay: (line: number) => `Replay! Fresh lessons for heroes at level ${line} or under, Master! No Grit, no Keystones.`,
  whoGoes: (n: number) => `Who goes to floor ${n}`,
  /** Under the picker: how many go, and how many places stay empty, as a plain fact. */
  going: (n: number, empty: number) => (empty > 0 ? `${n} going, ${empty} ${empty === 1 ? 'place' : 'places'} empty.` : `${n} going.`),
  /** What those who came home, or saw it from the landing below, saw on a floor. */
  sawHere: (what: string) => `Those who came home saw: ${what}.`,
  rowsNarrow: 'Tap a person to place them. Tap again to change rows, and once more to take them out. One in front on this floor, three behind. Empty places stay empty.',

  // The window on a climb.
  secondTask: 'Second task',
  chargeTitle: 'Elite Threat!',
  chargeNoOrders: 'No orders left. It strikes next round.',
  /** At a charge pause when a Focus order on the keeper is still in force. */
  chargeAnswered: 'The party is already on it, Master!',
  focusIt: 'Focus on it',
  goOn: 'Go on',
  breakTitle: 'First task complete!',
  breakLine: 'The first task is done. Anyone who is down stays down until the end.',
  goSecond: 'Go on to the second task',
  fallBack: 'Fall back',
  fallBackNote: 'Costs no order. Everyone standing comes home.',

  // The result card.
  replayDone: (floor: number) => `Floor ${floor}: Replay complete!`,
  learned: (names: string) => `A second clear. ${names} learned something.`,
  nobodyLearned: 'A second clear. Nobody learned anything new here.',
  xpFor: (xp: number, names: string) => `+${xp} experience for ${names}.`,
  bonusWon: (n: number) => `Full Return Bonus! +${n} Keystones`,
  everyoneHome: 'Everyone came home.',
  sawFrom: (names: string, floor: number) => `From the landing, ${names} saw floor ${floor}.`,
  firstDone: 'The first task was done. The second was not.',
  secondKnownNow: 'Someone came back from past the first task. What waits there is known now.',

  // The Hall doors.
  doorNext: (n: number) => `floor ${n}`,
  doorNone: 'more floors soon!',
  exploreLater: 'ready in a later build',
  /** The Daily Expedition door once floor 5 is cleared. It is not in this build, and no build is promised. */
  dailyLater: 'ready in a later build',
};

/** Names joined as they are said: "Ana", "Ana and Bo", "Ana, Bo and Cy". */
export function nameList(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

export const ROLE_WORD: Record<string, string> ={ front: 'Front', back: 'Back', medic: 'Medic', scout: 'Scout', caster: 'Measurer' };

/** A place on the island: a building on one platform, in that platform picture's own 1024 by 1024 pixels. */
export interface Place {
  id: string;
  /** The platform it stands on. It is on the map once that platform stands, and in the list under the map before. */
  plate: string;
  /** What the app calls it. */
  label: string;
  /** What the people call it, when that differs. */
  plain?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** The screen it opens. 'building' opens the screen of that building, by the place's id. */
  opens?: 'summon' | 'roster' | 'wall' | 'warden' | 'climb' | 'binding' | 'track' | 'dining' | 'tempering' | 'building' | 'locked';
  /** What the sign says while the place is shut. */
  note?: string;
  /** The floor that has to be cleared before the place opens. */
  opensAfter?: number;
}

/** The sign on a place that has opened but has nothing inside it in this build. */
export const COMING_SOON = 'Unlocked! Coming soon, Master!';

export const PLACES: Place[] = [
  { id: 'gate', plate: 'home', label: 'Rift Gate', plain: 'the Leak', x: 430, y: 35, w: 150, h: 150, opens: 'climb' },
  { id: 'ring', plate: 'home', label: 'Summoning Hall', plain: 'the hoist ring', x: 155, y: 170, w: 190, h: 200, opens: 'summon' },
  { id: 'magic', plate: 'measurers', label: 'Magic Hall', plain: 'the measurers', x: 260, y: 20, w: 510, h: 378, opens: 'building', note: 'Opens with your first measurer.' },
  { id: 'binding', plate: 'home', label: 'Enhancement', plain: 'the Binding House', x: 228, y: 615, w: 150, h: 158, opens: 'binding', note: 'A dark sealed door. It opens after floor 3.', opensAfter: 3 },
  { id: 'tempering', plate: 'measurers', label: 'Promotion', plain: 'the Tempering House', x: 115, y: 404, w: 250, h: 240, opens: 'tempering' },
  { id: 'pavilion', plate: 'home', label: 'Warden', x: 435, y: 285, w: 135, h: 190, opens: 'warden' },
  { id: 'dormitory', plate: 'home', label: 'Dormitory', x: 685, y: 185, w: 250, h: 220, opens: 'roster' },
  { id: 'dining', plate: 'kitchen', label: 'Dining Hall', x: 115, y: 45, w: 312, h: 288, opens: 'dining', note: 'Opens after floor 4.', opensAfter: 4 },
  { id: 'wall', plate: 'home', label: 'Hall of Rest', plain: 'the Plumb Wall', x: 600, y: 585, w: 240, h: 220, opens: 'wall' },
  { id: 'craft', plate: 'craft', label: 'Craft Row', x: 108, y: 140, w: 824, h: 248, opens: 'locked', note: 'Opens after floor 6.', opensAfter: 6 },
  { id: 'recovery', plate: 'recovery', label: 'Recovery House', x: 124, y: 42, w: 304, h: 266, opens: 'building', note: `Opens after floor ${OPENS.recovery}.`, opensAfter: OPENS.recovery },
  { id: 'training', plate: 'yard', label: 'Training Ground', x: 140, y: 460, w: 752, h: 296, opens: 'track', note: `Opens after floor ${OPENS.track}.`, opensAfter: OPENS.track },
  { id: 'scaffold', plate: 'ring', label: 'Second Ring', x: 76, y: 52, w: 352, h: 376, opens: 'building', note: `Tier 2. Opens after floor ${OPENS.ring}, for a price.`, opensAfter: OPENS.ring },
  // Three places that come with what the Master builds. Each opens a screen that an older place opens too.
  { id: 'wing', plate: 'wing', label: 'Dormitory Wing', x: 630, y: 72, w: 294, h: 262, opens: 'roster' },
  { id: 'far', plate: 'far', label: 'Far Dormitory', x: 155, y: 130, w: 222, h: 210, opens: 'roster' },
  { id: 'drill', plate: 'drill', label: 'Drill Field', x: 84, y: 396, w: 336, h: 440, opens: 'track', opensAfter: OPENS.track },
];
