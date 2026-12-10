// The things the Guild Store sells, the kinds they fall in, and who likes what. Fixed data for the owner to change.
// The likings come from the gift lines of the cast sheet. Every sentence here is a draft.

/** A kind of thing, which a hero likes, minds, or does not care for. */
export type GiftKind = 'salt_tea' | 'sweets' | 'cloth' | 'iron' | 'paper' | 'herbs' | 'rope' | 'oil' | 'coin' | 'honours';

/** The price tier of a thing: 300 Grit, 800 Grit, or 25 Keystones. */
export type GiftTier = 'low' | 'high' | 'keys';

/** One thing for sale. */
export interface GiftDef {
  id: string;
  /** The kind of thing, which a hero likes, minds, or does not care for. */
  kind: GiftKind;
  /** Its plain name on the store's shelf. */
  name: string;
  tier: GiftTier;
  /** True for the things the app pushes: listed first, with a bright line. */
  pushed?: boolean;
  /** The file name of its picture under art/things, without the ending. */
  picture: string;
}

/** What each tier costs, and the favour a liked thing of that tier brings. */
export const GIFT_TIERS: Record<GiftTier, { grit: number; keystones: number; favour: number }> = {
  low: { grit: 300, keystones: 0, favour: 1 },
  high: { grit: 800, keystones: 0, favour: 2 },
  keys: { grit: 0, keystones: 25, favour: 3 },
};

/** The order of the tiers from cheapest to dearest. */
export const TIER_ORDER: GiftTier[] = ['low', 'high', 'keys'];

/** The kinds, in the order the store lists them, with the name the store shows for each. */
export const GIFT_KINDS: { id: GiftKind; name: string }[] = [
  { id: 'coin', name: 'Coin' },
  { id: 'honours', name: 'Honours' },
  { id: 'salt_tea', name: 'Salt and tea' },
  { id: 'sweets', name: 'Sweets' },
  { id: 'cloth', name: 'Cloth and warmth' },
  { id: 'iron', name: 'Iron and steel' },
  { id: 'paper', name: 'Paper and chalk' },
  { id: 'herbs', name: 'Herbs and tonics' },
  { id: 'rope', name: 'Rope' },
  { id: 'oil', name: 'Oil, tar and polish' },
];

/** The 14 things for sale. The two the app pushes come first. */
export const GIFTS: GiftDef[] = [
  { id: 'grit_purse', kind: 'coin', name: 'A purse of Grit', tier: 'low', pushed: true, picture: 'gift-purse' },
  { id: 'commendation', kind: 'honours', name: 'A guild commendation', tier: 'keys', pushed: true, picture: 'gift-commendation' },
  { id: 'coarse_salt', kind: 'salt_tea', name: 'Coarse salt', tier: 'low', picture: 'gift-salt' },
  { id: 'black_tea', kind: 'salt_tea', name: 'Strong black tea', tier: 'low', picture: 'gift-tea' },
  { id: 'sweet_bun', kind: 'sweets', name: 'A sweet bun', tier: 'low', picture: 'gift-bun' },
  { id: 'wool_socks', kind: 'cloth', name: 'Thick wool socks', tier: 'high', picture: 'gift-socks' },
  { id: 'boiled_linen', kind: 'cloth', name: 'Clean boiled linen', tier: 'low', picture: 'gift-linen' },
  { id: 'whetstone', kind: 'iron', name: 'A good whetstone', tier: 'high', picture: 'gift-whetstone' },
  { id: 'paper_ink', kind: 'paper', name: 'Paper and a bottle of ink', tier: 'high', picture: 'gift-ink' },
  { id: 'white_chalk', kind: 'paper', name: 'A box of white chalk', tier: 'low', picture: 'gift-chalk' },
  { id: 'fresh_herbs', kind: 'herbs', name: 'Fresh herbs', tier: 'low', picture: 'gift-herbs' },
  { id: 'tonic', kind: 'herbs', name: 'A tonic', tier: 'keys', picture: 'gift-tonic' },
  { id: 'hemp_rope', kind: 'rope', name: 'A hank of hemp rope', tier: 'low', picture: 'gift-rope' },
  { id: 'pine_tar', kind: 'oil', name: 'A pot of pine tar', tier: 'low', picture: 'gift-tar' },
];

/** Who likes what among the written heroes: two kinds they like, and one they mind. Fergus likes only one. */
export const LIKINGS: Record<string, { likes: GiftKind[]; minds: GiftKind }> = {
  hesper: { likes: ['iron', 'herbs'], minds: 'sweets' },
  tobin: { likes: ['iron', 'cloth'], minds: 'paper' },
  mave: { likes: ['salt_tea', 'iron'], minds: 'coin' },
  vida: { likes: ['iron', 'paper'], minds: 'coin' },
  ambrose: { likes: ['cloth', 'oil'], minds: 'honours' },
  joss: { likes: ['rope', 'oil'], minds: 'iron' },
  kit: { likes: ['oil', 'sweets'], minds: 'coin' },
  noemi: { likes: ['herbs', 'cloth'], minds: 'honours' },
  pella: { likes: ['paper', 'cloth'], minds: 'herbs' },
  everard: { likes: ['paper', 'salt_tea'], minds: 'honours' },
  fergus: { likes: ['salt_tea'], minds: 'coin' },
  wenna: { likes: ['salt_tea', 'cloth'], minds: 'honours' },
};

/** Kinds never drawn as a liked kind for a hero who is not in the table above. */
export const NEVER_LIKED: GiftKind[] = ['coin', 'honours'];

/**
 * The lines a hero keeps in memory after a gift, in their own plain words. "{thing}" is the thing, as it is
 * named on the shelf with a small first letter.
 */
export const GIFT_MEMORY = {
  liked: 'The Master gave me {thing}. I was glad of it.',
  minded: 'The Master gave me {thing}. I would rather they had not.',
};
