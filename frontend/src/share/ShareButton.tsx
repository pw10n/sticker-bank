import { useCallback, useRef, useState, type ReactElement } from 'react'
import { Button } from '../ui/Button'
import { isApplePlatform, canShareFiles, shareSticker } from './share'
import { Toast } from './Toast'
import { useStickerPicture } from './useStickerPicture'
import type { StickerPictureInput } from './types'

export interface ShareButtonProps {
  input: StickerPictureInput
  /** `full`: the Sticker Book's 64 px full-width button. `icon`: the small icon button on Parent rows. */
  variant?: 'full' | 'icon'
}

const SAVED = 'Picture saved!'
const FAILED = "Couldn't share that one. Try again!"

function Svg({ children, testId }: { children: ReactElement | ReactElement[]; testId: string }) {
  return (
    <svg
      aria-hidden="true"
      data-testid={testId}
      viewBox="0 0 24 24"
      className="h-6 w-6 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

/** Apple's box with an up arrow. */
function AppleShareIcon() {
  return (
    <Svg testId="share-icon-apple">
      <path d="M12 15V3" />
      <path d="M8 7l4-4 4 4" />
      <path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2" />
    </Svg>
  )
}

/** Three linked dots. */
function LinkedDotsIcon() {
  return (
    <Svg testId="share-icon-dots">
      <path d="M18 5.5L6 12l12 6.5" />
      <circle cx="18" cy="5.5" r="2.5" fill="currentColor" />
      <circle cx="6" cy="12" r="2.5" fill="currentColor" />
      <circle cx="18" cy="18.5" r="2.5" fill="currentColor" />
    </Svg>
  )
}

function DownArrowIcon() {
  return (
    <Svg testId="share-icon-save">
      <path d="M12 3v12" />
      <path d="M7 11l5 5 5-5" />
      <path d="M5 21h14" />
    </Svg>
  )
}

function BusySpinner() {
  return (
    <svg
      aria-hidden="true"
      data-testid="share-spinner"
      viewBox="0 0 24 24"
      className="h-6 w-6 shrink-0 animate-spin motion-reduce:animate-none"
      fill="none"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="9" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" />
    </svg>
  )
}

/** The Share (or Save) button. Shows its own toasts. Visibility is decided by the caller. */
export function ShareButton({ input, variant = 'full' }: ShareButtonProps): ReactElement {
  const picture = useStickerPicture(input)
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)
  const sharing = useRef(false)
  const toastId = useRef(0)
  const clearToast = useCallback(() => setToast(null), [])
  const showToast = (message: string) => setToast({ id: ++toastId.current, message })

  const saveMode = !canShareFiles()
  const label = saveMode ? 'Save a picture of this sticker' : 'Share this sticker'
  const word = saveMode ? 'Save' : 'Share'
  const drawing = picture.state.status === 'drawing'

  const onClick = () => {
    if (sharing.current || drawing) return
    const { state } = picture
    if (state.status !== 'ready') {
      // The picture couldn't be drawn: say so, and draw it again for the next tap.
      showToast(FAILED)
      picture.retry()
      return
    }
    // No await before this call: the share must start inside the tap.
    sharing.current = true
    const done = shareSticker(state.file)
    void done.then((outcome) => {
      sharing.current = false
      if (outcome === 'saved') showToast(SAVED)
      else if (outcome === 'failed') showToast(FAILED)
    })
  }

  const icon = drawing ? <BusySpinner /> : saveMode ? <DownArrowIcon /> : isApplePlatform() ? <AppleShareIcon /> : <LinkedDotsIcon />

  const toastNode = toast && <Toast key={toast.id} message={toast.message} onDone={clearToast} />

  if (variant === 'icon') {
    return (
      <>
        <button
          type="button"
          aria-label={label}
          aria-busy={drawing || undefined}
          onClick={onClick}
          className="inline-flex min-h-12 min-w-12 touch-manipulation items-center justify-center rounded-full border-2 border-ink/20 bg-white text-ink shadow-[0_3px_0_rgba(27,27,47,0.15)] transition active:translate-y-0.5 focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {icon}
        </button>
        {toastNode}
      </>
    )
  }
  return (
    <>
      <Button
        variant="secondary"
        size="xl"
        aria-label={label}
        aria-busy={drawing || undefined}
        onClick={onClick}
        className="w-full min-h-[72px]"
      >
        {icon}
        <span aria-hidden="true">{word}</span>
      </Button>
      {toastNode}
    </>
  )
}
