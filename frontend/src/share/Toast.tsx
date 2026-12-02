import { useEffect } from 'react'
import { createPortal } from 'react-dom'

const TOAST_MS = 4000

/**
 * A small transient message, fixed at the bottom of the screen (same look as the New chore toast). It is rendered into
 * `document.body` so no sheet or transform can clip it, and it asks its owner to remove it after a few seconds.
 */
export function Toast({ message, onDone }: { message: string; onDone(): void }) {
  useEffect(() => {
    const id = setTimeout(onDone, TOAST_MS)
    return () => clearTimeout(id)
  }, [message, onDone])
  return createPortal(
    <div
      role="status"
      aria-live="polite"
      data-testid="share-toast"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-[70] flex justify-center px-4"
    >
      <p className="max-w-[min(100%,26rem)] rounded-[2.25rem] border-4 border-ink bg-sunshine px-5 py-3 text-center text-[1.4rem] leading-tight font-bold text-ink shadow-[0_6px_0_rgba(27,27,47,0.2)]">
        {message}
      </p>
    </div>,
    document.body,
  )
}
