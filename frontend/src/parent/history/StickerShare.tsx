import { useEffect, useRef, useState } from 'react'
import type { ChartSticker } from '../../api/types'
import { ShareButton } from '../../share'

type Props = {
  sticker: ChartSticker | null | undefined
  /** The routine's or chore's name and icon, as the row shows them. */
  name: string
  iconKey: string
  /** The sticker's chart date (the day). Without one there is nothing to put on the picture, so no button. */
  chartDate: string | null | undefined
  /** Draw only while the button is on screen (long, paged lists). */
  lazy?: boolean
}

/** One 48 px slot, so a lazy row doesn't jump when its button mounts. */
function Slot({ children, lazy }: { children: (visible: boolean) => React.ReactNode; lazy: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = useState(!lazy || typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (!lazy || typeof IntersectionObserver === 'undefined' || !ref.current) return
    const io = new IntersectionObserver(([e]) => setVisible(e?.isIntersecting ?? false), { rootMargin: '200px' })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [lazy])
  return (
    <span ref={ref} className="inline-flex h-12 w-12 shrink-0 items-center justify-center">
      {children(visible)}
    </span>
  )
}

/**
 * The small share icon on a row that shows a claimed sticker (TDD §9.10, FR-14.13). Nothing for an unclaimed
 * sticker (no design yet) or a revoked one. The sticker's own tap and the row's controls are not involved.
 */
export function StickerShare({ sticker, name, iconKey, chartDate, lazy = false }: Props) {
  if (!sticker?.design || sticker.status === 'UNCLAIMED' || sticker.status === 'REVOKED' || !chartDate) return null
  const { design } = sticker
  return (
    <Slot lazy={lazy}>
      {(visible) =>
        visible ? (
          <ShareButton
            variant="icon"
            input={{
              designName: design.name,
              artworkKey: design.artworkKey,
              earnedForName: name,
              earnedForIconKey: iconKey,
              chartDate,
            }}
          />
        ) : null
      }
    </Slot>
  )
}
