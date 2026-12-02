import { useCallback, useEffect, useState } from 'react'
import { drawStickerPicture } from './draw'
import type { StickerPictureInput } from './types'

export type StickerPictureState =
  | { status: 'drawing'; file: null }
  | { status: 'ready'; file: File }
  | { status: 'error'; file: null }

export interface StickerPicture {
  state: StickerPictureState
  /** Draw again, after an error. */
  retry(): void
}

type Result = { key: string; file: File | null }

/** Draws the picture as soon as it is called (when the sheet opens), and again when the input changes. */
export function useStickerPicture(input: StickerPictureInput): StickerPicture {
  const { designName, artworkKey, earnedForName, earnedForIconKey, chartDate } = input
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<Result | null>(null)
  const key = JSON.stringify([designName, artworkKey, earnedForName, earnedForIconKey, chartDate, attempt])

  useEffect(() => {
    let cancelled = false
    drawStickerPicture({ designName, artworkKey, earnedForName, earnedForIconKey, chartDate }).then(
      (file) => {
        if (!cancelled) setResult({ key, file })
      },
      () => {
        if (!cancelled) setResult({ key, file: null })
      },
    )
    return () => {
      cancelled = true
    }
  }, [key, designName, artworkKey, earnedForName, earnedForIconKey, chartDate])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  const state: StickerPictureState =
    result === null || result.key !== key
      ? { status: 'drawing', file: null }
      : result.file
        ? { status: 'ready', file: result.file }
        : { status: 'error', file: null }
  return { state, retry }
}
