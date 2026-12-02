import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { canShareFiles, shareSticker } from '.'
import { resetCanShareFilesForTests } from './share'

const file = () => new File([new Uint8Array([1, 2, 3])], 'sticker-happy-whale.png', { type: 'image/png' })

function stubNavigator(nav: Record<string, unknown>) {
  for (const k of ['share', 'canShare']) Object.defineProperty(navigator, k, { value: nav[k], configurable: true })
}

beforeEach(() => resetCanShareFilesForTests())
afterEach(() => {
  stubNavigator({})
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('canShareFiles', () => {
  it('is false without navigator.canShare', () => {
    stubNavigator({ share: vi.fn() })
    expect(canShareFiles()).toBe(false)
  })
  it('asks canShare with one small PNG file, and remembers the answer', () => {
    const canShare = vi.fn(() => true)
    stubNavigator({ share: vi.fn(), canShare })
    expect(canShareFiles()).toBe(true)
    expect(canShareFiles()).toBe(true)
    expect(canShare).toHaveBeenCalledTimes(1)
    const arg = (canShare.mock.calls[0] as unknown as [{ files: File[] }])[0]
    expect(arg.files).toHaveLength(1)
    expect(arg.files[0].type).toBe('image/png')
  })
  it('is false when canShare refuses files', () => {
    stubNavigator({ share: vi.fn(), canShare: () => false })
    expect(canShareFiles()).toBe(false)
  })
})

describe('shareSticker in share mode', () => {
  it('shares exactly one PNG file and nothing else', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    stubNavigator({ share, canShare: () => true })
    const f = file()
    await expect(shareSticker(f)).resolves.toBe('shared')
    expect(share).toHaveBeenCalledTimes(1)
    const data = share.mock.calls[0][0] as Record<string, unknown>
    expect(Object.keys(data)).toEqual(['files'])
    expect(data.files).toEqual([f])
    expect((data.files as File[])[0].type).toBe('image/png')
  })
  it('calls navigator.share synchronously', () => {
    const share = vi.fn().mockResolvedValue(undefined)
    stubNavigator({ share, canShare: () => true })
    void shareSticker(file())
    expect(share).toHaveBeenCalledTimes(1)
  })
  it('gives dismissed on AbortError', async () => {
    stubNavigator({ share: vi.fn().mockRejectedValue(new DOMException('x', 'AbortError')), canShare: () => true })
    await expect(shareSticker(file())).resolves.toBe('dismissed')
  })
  it('gives failed on any other error', async () => {
    stubNavigator({ share: vi.fn().mockRejectedValue(new DOMException('x', 'NotAllowedError')), canShare: () => true })
    await expect(shareSticker(file())).resolves.toBe('failed')
  })
  it('gives failed when share throws', async () => {
    stubNavigator({
      share: vi.fn(() => {
        throw new TypeError('no')
      }),
      canShare: () => true,
    })
    await expect(shareSticker(file())).resolves.toBe('failed')
  })
})

describe('shareSticker in save mode', () => {
  it('downloads through a temporary link and revokes the URL afterward', async () => {
    vi.useFakeTimers()
    stubNavigator({})
    const create = vi.fn(() => 'blob:https://example.com/abc')
    const revoke = vi.fn()
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke })
    const clickedLinks: HTMLAnchorElement[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clickedLinks.push(this)
    })
    await expect(shareSticker(file())).resolves.toBe('saved')
    expect(clickedLinks[0].getAttribute('href')).toBe('blob:https://example.com/abc')
    expect(clickedLinks[0].download).toBe('sticker-happy-whale.png')
    expect(document.querySelector('a[download]')).toBeNull()
    vi.runAllTimers()
    expect(revoke).toHaveBeenCalledWith('blob:https://example.com/abc')
  })
})
