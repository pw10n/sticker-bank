import { getArtwork } from '../artwork/catalog'
import { CARD_INSET, CARD_RADIUS, FONT_FAMILY, layoutStickerPicture } from './layout'
import type { PictureBox, PictureText, StickerPictureLayout } from './layoutTypes'
import { pictureFileName } from './input'
import type { StickerPictureInput } from './types'

/** The app icon (the PWA manifest's 192 px icon, same origin and precached). */
export const APP_MARK_SRC = '/icons/icon-192.png'

async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

type Picture = { kind: 'image'; img: HTMLImageElement } | { kind: 'glyph'; glyph: string }

/** An artwork key as an image, or as its emoji glyph when the catalog entry has no file (as `Artwork` does). */
async function loadArtwork(key: string): Promise<Picture> {
  const entry = getArtwork(key)
  if (entry?.file) return { kind: 'image', img: await loadImage(entry.file) }
  return { kind: 'glyph', glyph: entry?.emoji || '⭐' }
}

function paintPicture(ctx: CanvasRenderingContext2D, pic: Picture, box: PictureBox) {
  if (pic.kind === 'image') {
    ctx.drawImage(pic.img, box.x, box.y, box.size, box.size)
    return
  }
  ctx.save()
  ctx.font = `${Math.round(box.size * 0.8)}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#1B1B2F'
  ctx.fillText(pic.glyph, box.x + box.size / 2, box.y + box.size / 2)
  ctx.restore()
}

function paintText(ctx: CanvasRenderingContext2D, t: PictureText, color: string) {
  ctx.font = t.font
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  t.lines.forEach((line, i) => ctx.fillText(line, t.x, t.y + i * t.lineHeight))
}

function cardPath(ctx: CanvasRenderingContext2D, size: number) {
  const x = CARD_INSET
  const w = size - 2 * CARD_INSET
  const r = CARD_RADIUS
  ctx.beginPath()
  ctx.moveTo(x + r, x)
  ctx.arcTo(x + w, x, x + w, x + w, r)
  ctx.arcTo(x + w, x + w, x, x + w, r)
  ctx.arcTo(x, x + w, x, x, r)
  ctx.arcTo(x, x, x + w, x, r)
  ctx.closePath()
}

export function paintStickerPicture(
  ctx: CanvasRenderingContext2D,
  layout: StickerPictureLayout,
  pics: { artwork: Picture; earnedFor: Picture | null; mark: HTMLImageElement },
) {
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.fillStyle = layout.background
  ctx.fillRect(0, 0, layout.width, layout.height)
  ctx.fillStyle = '#FFFFFF'
  cardPath(ctx, layout.width)
  ctx.fill()
  paintPicture(ctx, pics.artwork, layout.artwork)
  paintText(ctx, layout.name, '#1B1B2F')
  if (layout.earnedFor) {
    if (layout.earnedFor.icon && pics.earnedFor) paintPicture(ctx, pics.earnedFor, layout.earnedFor.icon)
    paintText(ctx, layout.earnedFor.text, '#1B1B2F')
  }
  paintText(ctx, layout.date, '#1B1B2F')
  ctx.drawImage(pics.mark, layout.mark.icon.x, layout.mark.icon.y, layout.mark.icon.size, layout.mark.icon.size)
  paintText(ctx, layout.mark.text, '#1B1B2F')
}

/** Loads fonts and images, paints the layout, and returns the PNG as a named File. */
export async function drawStickerPicture(input: StickerPictureInput): Promise<File> {
  // A canvas silently falls back to a system font unless the faces are loaded first.
  await Promise.all([
    document.fonts.load(`700 72px ${FONT_FAMILY}`),
    document.fonts.load(`400 44px ${FONT_FAMILY}`),
  ])
  const [artwork, earnedFor, mark] = await Promise.all([
    loadArtwork(input.artworkKey),
    input.earnedForName?.trim() && input.earnedForIconKey ? loadArtwork(input.earnedForIconKey) : Promise.resolve(null),
    loadImage(APP_MARK_SRC),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1080
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No canvas')
  const layout = layoutStickerPicture(input, (text, font) => {
    ctx.font = font
    return ctx.measureText(text).width
  })
  canvas.width = layout.width
  canvas.height = layout.height
  paintStickerPicture(ctx, layout, { artwork, earnedFor, mark })
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not export the picture'))), 'image/png'),
  )
  return new File([blob], pictureFileName(input.designName), { type: 'image/png' })
}
