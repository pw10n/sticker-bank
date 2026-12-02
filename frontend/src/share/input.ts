import type { BookSticker } from '../api/types'
import type { StickerPictureInput } from './types'

/** The picture input from a Sticker Book sticker. Never copies the child, status, or prize. */
export function pictureInputFromBookSticker(sticker: BookSticker): StickerPictureInput {
  return {
    designName: sticker.design.name,
    artworkKey: sticker.design.artworkKey,
    earnedForName: sticker.routineName,
    earnedForIconKey: sticker.routineIconKey,
    chartDate: sticker.chartDate,
  }
}

/** `sticker-<slug of the design name>.png`, or `sticker.png` when the slug is empty. Never holds the child's name. */
export function pictureFileName(designName: string): string {
  const slug = designName
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '')
  return slug ? `sticker-${slug}.png` : 'sticker.png'
}
