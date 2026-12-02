import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ShareButton } from '.'
import { resetCanShareFilesForTests } from './share'
import type { StickerPictureInput } from './types'

const draw = vi.hoisted(() => vi.fn())
vi.mock('./draw', () => ({ drawStickerPicture: draw }))

const input: StickerPictureInput = {
  designName: 'Happy Whale',
  artworkKey: 'whale',
  earnedForName: 'Morning routine',
  earnedForIconKey: 'toothbrush',
  chartDate: '2026-12-01',
}
const png = () => new File([new Uint8Array([1])], 'sticker-happy-whale.png', { type: 'image/png' })

function stub(nav: { share?: unknown; canShare?: unknown; userAgent?: string; platform?: string }) {
  for (const k of ['share', 'canShare']) {
    Object.defineProperty(navigator, k, { value: nav[k as 'share' | 'canShare'], configurable: true })
  }
  Object.defineProperty(navigator, 'userAgent', { value: nav.userAgent ?? 'Mozilla/5.0 (Linux; Android 14)', configurable: true })
  Object.defineProperty(navigator, 'platform', { value: nav.platform ?? 'Linux armv8l', configurable: true })
}

beforeEach(() => {
  resetCanShareFilesForTests()
  draw.mockReset()
  draw.mockResolvedValue(png())
})
afterEach(() => {
  stub({})
  vi.restoreAllMocks()
})

const shareMode = (share: unknown, extra = {}) => stub({ share, canShare: () => true, ...extra })

describe('ShareButton', () => {
  it('has the share name in share mode, and starts drawing on mount', async () => {
    shareMode(vi.fn())
    render(<ShareButton input={input} />)
    expect(draw).toHaveBeenCalledWith(input)
    const btn = screen.getByRole('button', { name: 'Share this sticker' })
    expect(btn).toHaveTextContent('Share')
    expect(btn.className).toMatch(/w-full/)
    await waitFor(() => expect(screen.queryByTestId('share-spinner')).toBeNull())
  })

  it('has the save name, a down arrow, and "Save" without file sharing', async () => {
    stub({})
    render(<ShareButton input={input} />)
    const btn = screen.getByRole('button', { name: 'Save a picture of this sticker' })
    expect(btn).toHaveTextContent('Save')
    await waitFor(() => expect(screen.getByTestId('share-icon-save')).toBeInTheDocument())
  })

  it.each([
    ['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 'iPhone'],
    ['iPadOS as a Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel'],
  ])('shows the Apple icon on %s', async (_n, userAgent, platform) => {
    shareMode(vi.fn(), { userAgent, platform })
    render(<ShareButton input={input} />)
    expect(await screen.findByTestId('share-icon-apple')).toBeInTheDocument()
  })

  it('shows the three linked dots elsewhere', async () => {
    shareMode(vi.fn())
    render(<ShareButton input={input} />)
    expect(await screen.findByTestId('share-icon-dots')).toBeInTheDocument()
  })

  it('shows a spinner and ignores taps until the picture is ready', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    shareMode(share)
    let finish!: (f: File) => void
    draw.mockReturnValue(new Promise<File>((r) => (finish = r)))
    render(<ShareButton input={input} />)
    expect(screen.getByTestId('share-spinner')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button'))
    expect(share).not.toHaveBeenCalled()
    await act(async () => finish(png()))
    expect(screen.queryByTestId('share-spinner')).toBeNull()
    await userEvent.click(screen.getByRole('button'))
    expect(share).toHaveBeenCalledTimes(1)
  })

  it('shows nothing after a share, or after the share sheet is dismissed', async () => {
    const share = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new DOMException('x', 'AbortError'))
    shareMode(share)
    render(<ShareButton input={input} />)
    await waitFor(() => expect(screen.queryByTestId('share-spinner')).toBeNull())
    await userEvent.click(screen.getByRole('button'))
    await userEvent.click(screen.getByRole('button'))
    await waitFor(() => expect(share).toHaveBeenCalledTimes(2))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('ignores a second tap while a share is open', async () => {
    let resolve!: () => void
    const share = vi.fn(() => new Promise<void>((r) => (resolve = r)))
    shareMode(share)
    render(<ShareButton input={input} />)
    await waitFor(() => expect(screen.queryByTestId('share-spinner')).toBeNull())
    await userEvent.click(screen.getByRole('button'))
    await userEvent.click(screen.getByRole('button'))
    expect(share).toHaveBeenCalledTimes(1)
    await act(async () => resolve())
    await userEvent.click(screen.getByRole('button'))
    expect(share).toHaveBeenCalledTimes(2)
  })

  it('calls navigator.share inside the tap with only the file', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    shareMode(share)
    render(<ShareButton input={input} />)
    await waitFor(() => expect(screen.queryByTestId('share-spinner')).toBeNull())
    await userEvent.click(screen.getByRole('button'))
    expect(Object.keys(share.mock.calls[0][0])).toEqual(['files'])
  })

  it('says "Picture saved!" after a save', async () => {
    stub({})
    Object.assign(URL, { createObjectURL: () => 'blob:https://example.com/x', revokeObjectURL: vi.fn() })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    render(<ShareButton input={input} />)
    await waitFor(() => expect(screen.queryByTestId('share-spinner')).toBeNull())
    await userEvent.click(screen.getByRole('button'))
    expect(await screen.findByRole('status')).toHaveTextContent('Picture saved!')
  })

  it('says it could not share on another error, and the toast goes away by itself', async () => {
    shareMode(vi.fn().mockRejectedValue(new DOMException('x', 'NotAllowedError')))
    render(<ShareButton input={input} variant="icon" />)
    await waitFor(() => expect(draw).toHaveBeenCalled())
    await waitFor(() => expect(screen.getByRole('button')).not.toHaveAttribute('aria-busy'))
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole('button'))
      expect(await screen.findByRole('status')).toHaveTextContent("Couldn't share that one. Try again!")
      await act(async () => {
        vi.advanceTimersByTime(5000)
      })
      expect(screen.queryByRole('status')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('says it could not share when the picture could not be drawn, then draws again', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    shareMode(share)
    draw.mockRejectedValueOnce(new Error('no canvas'))
    render(<ShareButton input={input} />)
    await waitFor(() => expect(screen.getByRole('button')).not.toHaveAttribute('aria-busy'))
    await userEvent.click(screen.getByRole('button'))
    expect(await screen.findByRole('status')).toHaveTextContent("Couldn't share that one. Try again!")
    expect(share).not.toHaveBeenCalled()
    expect(draw).toHaveBeenCalledTimes(2)
    await waitFor(() => expect(screen.getByRole('button')).not.toHaveAttribute('aria-busy'))
    await userEvent.click(screen.getByRole('button'))
    expect(share).toHaveBeenCalledTimes(1)
  })

  it('draws again when the input changes', async () => {
    shareMode(vi.fn())
    const { rerender } = render(<ShareButton input={input} />)
    await waitFor(() => expect(draw).toHaveBeenCalledTimes(1))
    rerender(<ShareButton input={{ ...input, designName: 'Renamed' }} />)
    await waitFor(() => expect(draw).toHaveBeenCalledTimes(2))
    expect(draw).toHaveBeenLastCalledWith({ ...input, designName: 'Renamed' })
  })

  it('has an icon variant with the same names and a 48 px target', async () => {
    shareMode(vi.fn())
    render(<ShareButton input={input} variant="icon" />)
    const btn = screen.getByRole('button', { name: 'Share this sticker' })
    expect(btn.className).toMatch(/min-h-12/)
    expect(btn).toHaveTextContent('')
    await waitFor(() => expect(btn).not.toHaveAttribute('aria-busy'))
  })
})
