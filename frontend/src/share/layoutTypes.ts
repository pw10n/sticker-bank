/** Width of `text` in px when drawn with the CSS `font` shorthand given (canvas `measureText`). */
export type MeasureText = (text: string, font: string) => number

export interface PictureText {
  lines: string[]
  /** CSS font shorthand, e.g. `700 72px Andika`. */
  font: string
  /** Line height in px. */
  lineHeight: number
  /** Center x of every line. */
  x: number
  /** Baseline y of the first line. */
  y: number
}

export interface PictureBox {
  x: number
  y: number
  size: number
}

/** The positions and sizes of everything in the 1080 × 1080 picture (pure data). */
export interface StickerPictureLayout {
  width: number
  height: number
  card: { inset: number; radius: number }
  artwork: PictureBox
  name: PictureText
  /** Left out when `earnedForName` is empty (I-43). */
  earnedFor: { icon: PictureBox | null; text: PictureText } | null
  date: PictureText
  mark: { icon: PictureBox; text: PictureText }
  /** The page color behind the card. */
  background: string
  /** Bottom of the date line box (everything above the mark's top). */
  contentBottom: number
}
