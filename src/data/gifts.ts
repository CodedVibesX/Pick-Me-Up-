// The things the Guild Store sells, and who likes what. Empty until the store is written.

/** One thing for sale. */
export interface GiftDef {
  id: string;
  /** The kind of thing, which a hero likes, minds, or does not care for. */
  kind: string;
  name: string;
}

export const GIFTS: GiftDef[] = [];
