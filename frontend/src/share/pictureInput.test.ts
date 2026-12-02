import { describe, expect, it } from 'vitest'
import { longDate, pictureFileName, pictureInputFromBookSticker } from '.'
import type { BookSticker } from '../api/types'

const sticker = (over: Partial<BookSticker>): BookSticker => ({
  stickerId: 1,
  childId: 7,
  chartDate: '2026-12-01',
  claimedAt: '2026-12-01T10:00:00Z',
  earnedAt: '2026-12-01T09:00:00Z',
  design: { designId: 3, name: 'Happy Whale', artworkKey: 'whale' },
  prizeRequestId: null,
  routineName: 'Morning routine',
  routineIconKey: 'toothbrush',
  source: 'ROUTINE',
  status: 'AVAILABLE',
  ...over,
})

describe('pictureInputFromBookSticker', () => {
  it('is the same for Available, Pending, and Used stickers, with only the five fields', () => {
    const a = pictureInputFromBookSticker(sticker({ status: 'AVAILABLE' }))
    const p = pictureInputFromBookSticker(sticker({ status: 'PENDING', stickerId: 2, prizeRequestId: 9 }))
    const u = pictureInputFromBookSticker(sticker({ status: 'USED', stickerId: 3, prizeRequestId: 10, childId: 8 }))
    expect(p).toEqual(a)
    expect(u).toEqual(a)
    expect(Object.keys(a).sort()).toEqual(
      ['artworkKey', 'chartDate', 'designName', 'earnedForIconKey', 'earnedForName'].sort(),
    )
    expect(a).toEqual({
      designName: 'Happy Whale',
      artworkKey: 'whale',
      earnedForName: 'Morning routine',
      earnedForIconKey: 'toothbrush',
      chartDate: '2026-12-01',
    })
  })

  it('keeps a missing routine name as null', () => {
    expect(pictureInputFromBookSticker(sticker({ routineName: null, routineIconKey: null })).earnedForName).toBeNull()
  })
})

describe('longDate', () => {
  it('keeps the weekday by default', () => {
    expect(longDate('2026-12-01')).toBe('Tuesday, December 1, 2026')
  })
  it('leaves the weekday out when asked', () => {
    expect(longDate('2026-12-01', { weekday: false })).toBe('December 1, 2026')
    expect(longDate('2026-12-01', { weekday: true })).toBe('Tuesday, December 1, 2026')
  })
})

describe('pictureFileName', () => {
  it('slugs the design name', () => {
    expect(pictureFileName('Happy Whale')).toBe('sticker-happy-whale.png')
    expect(pictureFileName("  Zoë's  Big!! Day  ")).toBe('sticker-zoe-s-big-day.png')
  })
  it('falls back to sticker.png when the slug is empty', () => {
    expect(pictureFileName('')).toBe('sticker.png')
    expect(pictureFileName('!!! ???')).toBe('sticker.png')
    expect(pictureFileName('🐳')).toBe('sticker.png')
  })
})
