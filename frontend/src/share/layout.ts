import { longDate } from './date'
import type { MeasureText, PictureBox, PictureText, StickerPictureLayout } from './layoutTypes'
import type { StickerPictureInput } from './types'

export const PICTURE_SIZE = 1080
export const CARD_INSET = 56
export const CARD_RADIUS = 72
export const YELLOW = '#FFB703'
export const ARTWORK_SIZE = 512
export const ICON_SIZE = 56
export const FONT_FAMILY = 'Andika'
const CENTER_X = PICTURE_SIZE / 2
/** Width the centered text may use: the card minus 48 px of padding on both sides. */
const CONTENT_WIDTH = PICTURE_SIZE - 2 * (CARD_INSET + 48)
const CONTENT_TOP = 80
const CONTENT_BOTTOM = 928
const MARK_RIGHT = PICTURE_SIZE - CARD_INSET - 48
const MARK_TOP = 940
const NAME_SIZES = [72, 64, 56, 48]
const GAP_ART = 20
const GAP_NAME = 16
const GAP_DATE = 12

const font = (weight: 400 | 700, size: number) => `${weight} ${size}px ${FONT_FAMILY}`
const lineHeightFor = (size: number) => Math.round(size * 1.2)
/** Baseline of a first line whose line box starts at `top`. */
const baselineFor = (top: number, size: number) => Math.round(top + (lineHeightFor(size) - size) / 2 + size * 0.82)

/** Greedy word wrap into at most `maxLines`; the last line ends with an ellipsis when text is left over. */
export function wrapText(text: string, fnt: string, maxWidth: number, maxLines: number, measure: MeasureText): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const all: string[] = []
  let current = ''
  for (let word of words) {
    for (;;) {
      const candidate = current ? `${current} ${word}` : word
      if (measure(candidate, fnt) <= maxWidth) {
        current = candidate
        break
      }
      if (current) {
        all.push(current)
        current = ''
        continue
      }
      // A single word wider than the line: break it by characters.
      let n = word.length
      while (n > 1 && measure(word.slice(0, n), fnt) > maxWidth) n--
      all.push(word.slice(0, n))
      word = word.slice(n)
      if (!word) break
    }
  }
  if (current) all.push(current)
  if (all.length <= maxLines) return all.length ? all : ['']
  const lines = all.slice(0, maxLines)
  let last = lines[maxLines - 1]
  last = last.replace(/[\s.,;:!?-]+$/, '')
  while (last.length > 0 && measure(`${last}…`, fnt) > maxWidth) last = last.slice(0, -1).trimEnd()
  lines[maxLines - 1] = `${last}…`
  return lines
}

/** Pure layout of the picture; testable without a canvas. */
export function layoutStickerPicture(input: StickerPictureInput, measureText: MeasureText): StickerPictureLayout {
  // Name: shrink in steps to fit one line, then wrap to two at the smallest size.
  let nameSize = NAME_SIZES[NAME_SIZES.length - 1]
  let nameLines: string[] | null = null
  for (const size of NAME_SIZES) {
    if (measureText(input.designName, font(700, size)) <= CONTENT_WIDTH) {
      nameSize = size
      nameLines = [input.designName]
      break
    }
  }
  nameLines ??= wrapText(input.designName, font(700, nameSize), CONTENT_WIDTH, 2, measureText)
  const nameFont = font(700, nameSize)
  const nameLH = lineHeightFor(nameSize)
  const nameHeight = nameLines.length * nameLH

  // Earned for: icon plus up to two lines.
  const earnedName = input.earnedForName?.trim() ?? ''
  const hasIcon = earnedName !== '' && !!input.earnedForIconKey
  const earnedSize = 44
  const earnedFont = font(400, earnedSize)
  const earnedLH = lineHeightFor(earnedSize)
  const earnedTextWidth = hasIcon ? CONTENT_WIDTH - ICON_SIZE - 16 : CONTENT_WIDTH
  const earnedLines =
    earnedName === '' ? null : wrapText(`Earned for ${earnedName}`, earnedFont, earnedTextWidth, 2, measureText)
  const earnedHeight = earnedLines ? Math.max(earnedLines.length * earnedLH, hasIcon ? ICON_SIZE : 0) : 0

  const dateSize = 40
  const dateLH = lineHeightFor(dateSize)

  const total =
    ARTWORK_SIZE + GAP_ART + nameHeight + (earnedLines ? GAP_NAME + earnedHeight : 0) + GAP_DATE + dateLH
  let y = CONTENT_TOP + Math.max(0, Math.floor((CONTENT_BOTTOM - CONTENT_TOP - total) / 2))

  const artwork: PictureBox = { x: (PICTURE_SIZE - ARTWORK_SIZE) / 2, y, size: ARTWORK_SIZE }
  y += ARTWORK_SIZE + GAP_ART
  const name: PictureText = { lines: nameLines, font: nameFont, lineHeight: nameLH, x: CENTER_X, y: baselineFor(y, nameSize) }
  y += nameHeight

  let earnedFor: StickerPictureLayout['earnedFor'] = null
  if (earnedLines) {
    y += GAP_NAME
    const textWidth = Math.max(...earnedLines.map((l) => measureText(l, earnedFont)))
    const rowWidth = hasIcon ? ICON_SIZE + 16 + textWidth : textWidth
    const left = CENTER_X - rowWidth / 2
    const textTop = y + (earnedHeight - earnedLines.length * earnedLH) / 2
    earnedFor = {
      icon: hasIcon ? { x: Math.round(left), y: Math.round(y + (earnedHeight - ICON_SIZE) / 2), size: ICON_SIZE } : null,
      text: {
        lines: earnedLines,
        font: earnedFont,
        lineHeight: earnedLH,
        x: Math.round(hasIcon ? left + ICON_SIZE + 16 + textWidth / 2 : CENTER_X),
        y: baselineFor(textTop, earnedSize),
      },
    }
    y += earnedHeight
  }
  y += GAP_DATE
  const date: PictureText = {
    lines: [longDate(input.chartDate, { weekday: false })],
    font: font(400, dateSize),
    lineHeight: dateLH,
    x: CENTER_X,
    y: baselineFor(y, dateSize),
  }

  const markSize = 32
  const markFont = font(700, markSize)
  const markWidth = measureText('Sticker Bank', markFont)
  const mark = {
    icon: { x: Math.round(MARK_RIGHT - markWidth - 12 - ICON_SIZE), y: MARK_TOP, size: ICON_SIZE },
    text: {
      lines: ['Sticker Bank'],
      font: markFont,
      lineHeight: lineHeightFor(markSize),
      x: Math.round(MARK_RIGHT - markWidth / 2),
      y: baselineFor(MARK_TOP + (ICON_SIZE - lineHeightFor(markSize)) / 2, markSize),
    },
  }

  return {
    width: PICTURE_SIZE,
    height: PICTURE_SIZE,
    card: { inset: CARD_INSET, radius: CARD_RADIUS },
    artwork,
    name,
    earnedFor,
    date,
    mark,
    background: YELLOW,
    contentBottom: y + dateLH,
  }
}
