/**
 * Everything the sticker picture may show (TDD §9.10, BR-28).
 *
 * There is deliberately no field for the child, the sticker's status, its tasks,
 * or a prize, so the drawing code cannot show them, and a Used or Pending sticker
 * comes out like any other (FR-14.5).
 */
export interface StickerPictureInput {
  /** The sticker design's name (at most 40 characters). */
  designName: string
  /** The design's artwork key: `/artwork/<key>.webp`, or an emoji-only catalog entry. */
  artworkKey: string
  /** The routine's or chore's name saved with the sticker (I-43). Empty or null leaves the row out. */
  earnedForName: string | null
  /** The routine's or chore's icon key saved with the sticker. */
  earnedForIconKey: string | null
  /** The sticker's chart date, `YYYY-MM-DD` (I-42). */
  chartDate: string
}
