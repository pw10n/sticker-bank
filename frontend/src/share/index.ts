/**
 * Sharing a sticker (TDD §9.10, FDD §6.14). Phase 1 contract: the exported
 * signatures every later task compiles against. Bodies are filled in by task F1.
 * This module makes no API call.
 */
import type { BookSticker } from '../api/types'
import type { StickerPictureInput } from './types'

export type { StickerPictureInput } from './types'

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
}

/** What happened when the child tapped Share or Save. */
export type ShareOutcome = 'shared' | 'dismissed' | 'saved' | 'failed'

export type StickerPictureState =
  | { status: 'drawing'; file: null }
  | { status: 'ready'; file: File }
  | { status: 'error'; file: null }

export interface StickerPicture {
  state: StickerPictureState
  /** Draw again, after an error. */
  retry(): void
}

export interface ShareButtonProps {
  input: StickerPictureInput
  /** `full`: the Sticker Book's 64 px full-width button. `icon`: the small icon button on Parent rows. */
  variant?: 'full' | 'icon'
}

function notImplemented(name: string): never {
  throw new Error(`${name}: not implemented`)
}

/** Pure layout of the picture; testable without a canvas. */
export function layoutStickerPicture(input: StickerPictureInput, measureText: MeasureText): StickerPictureLayout {
  void input
  void measureText
  return notImplemented('layoutStickerPicture')
}

/** Loads fonts and images, paints the layout, and returns the PNG as a named File. */
export function drawStickerPicture(input: StickerPictureInput): Promise<File> {
  void input
  return notImplemented('drawStickerPicture')
}

/** Whether this browser can share a PNG file. Checked once per page load. */
export function canShareFiles(): boolean {
  return notImplemented('canShareFiles')
}

/** Shares the file with `navigator.share({ files })`, or saves it as a download when files can't be shared. */
export function shareSticker(file: File): Promise<ShareOutcome> {
  void file
  return notImplemented('shareSticker')
}

/** Draws the picture as soon as it is called (when the sheet opens), and again when the input changes. */
export function useStickerPicture(input: StickerPictureInput): StickerPicture {
  void input
  return notImplemented('useStickerPicture')
}

/** The Share (or Save) button. Shows its own toasts. Visibility is decided by the caller. */
export function ShareButton(props: ShareButtonProps): never {
  void props
  return notImplemented('ShareButton')
}

/** A plain `YYYY-MM-DD` as "Monday, December 1, 2026" in en-US, pinned to UTC; without the weekday when asked. */
export function longDate(date: string, options?: { weekday?: boolean }): string {
  void date
  void options
  return notImplemented('longDate')
}

/** The picture input from a Sticker Book sticker. Never copies the child, status, or prize. */
export function pictureInputFromBookSticker(sticker: BookSticker): StickerPictureInput {
  void sticker
  return notImplemented('pictureInputFromBookSticker')
}
