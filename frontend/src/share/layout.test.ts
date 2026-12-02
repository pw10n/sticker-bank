import { describe, expect, it } from 'vitest'
import { layoutStickerPicture, type MeasureText, type StickerPictureLayout } from '.'
import type { StickerPictureInput } from './types'

/** A fake font: every character is half as wide as the font is tall. */
const measure: MeasureText = (text, font) => text.length * (Number(/(\d+)px/.exec(font)![1]) * 0.5)

const base: StickerPictureInput = {
  designName: 'Happy Whale',
  artworkKey: 'whale',
  earnedForName: 'Morning routine',
  earnedForIconKey: 'toothbrush',
  chartDate: '2026-12-01',
}

function expectInsideCardAndClear(l: StickerPictureLayout) {
  const lo = l.card.inset + l.card.radius / 4
  const hi = l.width - l.card.inset - l.card.radius / 4
  const boxes: { top: number; bottom: number }[] = []
  const text = (t: { lines: string[]; font: string; lineHeight: number; x: number; y: number }) => {
    const size = Number(/(\d+)px/.exec(t.font)![1])
    const top = t.y - size
    const bottom = top + t.lineHeight * t.lines.length
    for (const line of t.lines) {
      const w = measure(line, t.font)
      expect(t.x - w / 2).toBeGreaterThanOrEqual(lo)
      expect(t.x + w / 2).toBeLessThanOrEqual(hi)
    }
    return { top, bottom }
  }
  boxes.push({ top: l.artwork.y, bottom: l.artwork.y + l.artwork.size })
  boxes.push(text(l.name))
  if (l.earnedFor) {
    const t = text(l.earnedFor.text)
    boxes.push(t)
    if (l.earnedFor.icon) {
      expect(l.earnedFor.icon.size).toBe(56)
      expect(l.earnedFor.icon.x).toBeGreaterThanOrEqual(lo)
      // The icon sits left of the text.
      const widest = Math.max(...l.earnedFor.text.lines.map((x) => measure(x, l.earnedFor!.text.font)))
      expect(l.earnedFor.icon.x + 56).toBeLessThanOrEqual(l.earnedFor.text.x - widest / 2)
    }
  }
  boxes.push(text(l.date))
  for (let i = 1; i < boxes.length; i++) expect(boxes[i].top).toBeGreaterThanOrEqual(boxes[i - 1].bottom - 12)
  // The mark is in the bottom-right corner, below everything else, inside the card.
  expect(l.mark.icon.size).toBe(56)
  expect(l.contentBottom).toBeLessThanOrEqual(l.mark.icon.y)
  expect(l.mark.icon.y + 56).toBeLessThanOrEqual(l.height - l.card.inset)
  expect(l.mark.text.x + measure('Sticker Bank', l.mark.text.font) / 2).toBeLessThanOrEqual(hi)
  expect(l.mark.icon.x).toBeGreaterThan(l.width / 2)
  expect(boxes.at(-1)!.bottom).toBeLessThanOrEqual(l.mark.icon.y)
}

describe('layoutStickerPicture', () => {
  it('lays out a short name on one line at 72 px', () => {
    const l = layoutStickerPicture(base, measure)
    expect([l.width, l.height]).toEqual([1080, 1080])
    expect(l.card).toEqual({ inset: 56, radius: 72 })
    expect(l.background).toBe('#FFB703')
    expect(l.artwork).toMatchObject({ x: 284, size: 512 })
    expect(l.name.lines).toEqual(['Happy Whale'])
    expect(l.name.font).toBe('700 72px Andika')
    expect(l.earnedFor!.text.font).toBe('400 44px Andika')
    expect(l.earnedFor!.text.lines).toEqual(['Earned for Morning routine'])
    expect(l.earnedFor!.icon).not.toBeNull()
    expect(l.date.lines).toEqual(['December 1, 2026'])
    expect(l.date.font).toBe('400 40px Andika')
    expect(l.mark.text.font).toBe('700 32px Andika')
    expectInsideCardAndClear(l)
  })

  it('shrinks then wraps a 40-character name', () => {
    const name = 'Super Duper Extra Sparkly Rainbow Unicorn'.slice(0, 40)
    expect(name).toHaveLength(40)
    const mid = layoutStickerPicture({ ...base, designName: 'x'.repeat(26) }, measure)
    expect(mid.name.lines).toHaveLength(1)
    expect(mid.name.font).not.toBe('700 72px Andika')
    const l = layoutStickerPicture({ ...base, designName: name }, measure)
    expect(l.name.font).toBe('700 48px Andika')
    expect(l.name.lines.length).toBe(2)
    expect(l.name.lines.join(' ')).toBe(name)
    expectInsideCardAndClear(l)
  })

  it('gives a 60-character earned-for line two lines then an ellipsis', () => {
    const earned = 'Brush teeth and wash face and comb hair and get dressed now!'
    expect(earned).toHaveLength(60)
    const wide: MeasureText = (t, f) => t.length * (Number(/(\d+)px/.exec(f)![1]) * 0.6)
    const l = layoutStickerPicture({ ...base, earnedForName: earned }, wide)
    expect(l.earnedFor!.text.lines).toHaveLength(2)
    expect(l.earnedFor!.text.lines[1].endsWith('…')).toBe(true)
    expectInsideCardAndClear(l)
    const worst = layoutStickerPicture({ ...base, designName: 'W'.repeat(40), earnedForName: 'Q'.repeat(60) }, measure)
    expectInsideCardAndClear(worst)
  })

  it.each([null, '', '   '])('leaves the row out when earnedForName is %j', (earnedForName) => {
    const l = layoutStickerPicture({ ...base, earnedForName, earnedForIconKey: null }, measure)
    expect(l.earnedFor).toBeNull()
    expectInsideCardAndClear(l)
  })

  it('lays out a chore sticker like any other', () => {
    const l = layoutStickerPicture({ ...base, earnedForName: 'Clean my room', earnedForIconKey: 'broom' }, measure)
    expect(l.earnedFor!.text.lines).toEqual(['Earned for Clean my room'])
    expectInsideCardAndClear(l)
  })
})
