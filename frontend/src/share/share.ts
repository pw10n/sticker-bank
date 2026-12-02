import type { ShareOutcome } from './shareTypes'

let canShareCache: boolean | undefined

/** Whether this browser can share a PNG file. Checked once per page load. */
export function canShareFiles(): boolean {
  if (canShareCache !== undefined) return canShareCache
  let ok = false
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && typeof navigator.share === 'function') {
      const probe = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'probe.png', { type: 'image/png' })
      ok = navigator.canShare({ files: [probe] })
    }
  } catch {
    ok = false
  }
  canShareCache = ok
  return ok
}

/** For tests: forget the memoized answer of `canShareFiles`. */
export function resetCanShareFilesForTests() {
  canShareCache = undefined
}

function saveFile(file: File) {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Shares the file with `navigator.share({ files })`, or saves it as a download when files can't be shared. */
export function shareSticker(file: File): Promise<ShareOutcome> {
  // `navigator.share` is called in the first synchronous step, so the tap's allowance is still valid.
  if (canShareFiles()) {
    let pending: Promise<void>
    try {
      pending = navigator.share({ files: [file] })
    } catch (e) {
      return Promise.resolve(outcomeOf(e))
    }
    return pending.then(
      () => 'shared' as const,
      (e: unknown) => outcomeOf(e),
    )
  }
  try {
    saveFile(file)
    return Promise.resolve('saved')
  } catch {
    return Promise.resolve('failed')
  }
}

function outcomeOf(e: unknown): ShareOutcome {
  return (e as { name?: string } | null)?.name === 'AbortError' ? 'dismissed' : 'failed'
}

/** Apple's own share symbol on iOS, iPadOS, and macOS. iPadOS reports itself as a Mac, so the Mac UA counts too. */
export function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') return false
  const uaData = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
  if (uaData?.platform) return /^(macOS|iOS)$/i.test(uaData.platform)
  return /iPhone|iPad|iPod|Macintosh|Mac OS X/.test(navigator.userAgent) || /^(Mac|iPhone|iPad|iPod)/.test(navigator.platform ?? '')
}
