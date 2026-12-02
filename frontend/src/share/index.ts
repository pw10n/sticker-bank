/**
 * Sharing a sticker (TDD §9.10, FDD §6.14). The picture is drawn in the browser and handed to the Web Share API
 * (or saved as a download). This module makes no API call.
 */
export type { StickerPictureInput } from './types'
export type { MeasureText, PictureBox, PictureText, StickerPictureLayout } from './layoutTypes'
export type { ShareOutcome } from './shareTypes'
export type { StickerPicture, StickerPictureState } from './useStickerPicture'
export type { ShareButtonProps } from './ShareButton'
export { layoutStickerPicture } from './layout'
export { drawStickerPicture } from './draw'
export { canShareFiles, shareSticker, isApplePlatform } from './share'
export { useStickerPicture } from './useStickerPicture'
export { ShareButton } from './ShareButton'
export { longDate } from './date'
export { pictureInputFromBookSticker, pictureFileName } from './input'
