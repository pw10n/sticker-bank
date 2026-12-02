import { expect, type Locator, type Page } from '@playwright/test'

/** Demo PIN of the mock scenarios (mock mode only). */
export const DEMO_PIN = '1234'

export const isCompose = process.env.E2E_TARGET === 'compose'

/** Taps the digits on the on-screen PIN pad. */
export async function enterPin(page: Page, pin: string): Promise<void> {
  const keypad = page.getByRole('group', { name: 'PIN keypad' })
  for (const digit of pin) {
    await keypad.getByRole('button', { name: digit, exact: true }).click()
  }
}

/** Press-and-hold (1 s) on the Parent Mode button, using pointer events as a finger would. */
export async function holdParentMode(page: Page): Promise<void> {
  const button = page.getByRole('button', { name: 'Parent Mode', exact: true })
  await holdButton(button)
}

export async function holdButton(button: Locator): Promise<void> {
  await button.dispatchEvent('pointerdown')
  await button.page().waitForTimeout(1300)
  // The hold already navigated away, so the button may be gone: releasing is best effort.
  await button.dispatchEvent('pointerup', undefined, { timeout: 1000 }).catch(() => undefined)
}

/** Holds Parent Mode and unlocks with the demo PIN. */
export async function enterParentMode(page: Page): Promise<void> {
  await holdParentMode(page)
  await expect(page.getByRole('heading', { name: 'Grown-ups only' })).toBeVisible()
  await enterPin(page, DEMO_PIN)
  await expect(page.getByRole('navigation', { name: 'Parent Mode' })).toBeVisible()
}

/** Opens the app on Jane Doe's chart (the child picker is skipped once a child is remembered). */
export async function openJaneChart(page: Page, scenario: string): Promise<void> {
  await page.goto(`/?scenario=${scenario}`)
  await page.getByRole('button', { name: 'Jane Doe' }).first().click()
  await expect(page.getByRole('button', { name: 'Parent Mode', exact: true })).toBeVisible()
}

/** Parent Mode -> Children -> History for Jane Doe (call after `openJaneChart` + `enterParentMode`). */
export async function openJaneHistory(page: Page): Promise<void> {
  await page.getByRole('navigation', { name: 'Parent Mode' }).getByRole('link', { name: 'Children' }).click()
  await page.getByRole('link', { name: 'History for Jane Doe' }).click()
  await expect(page.getByRole('heading', { name: "Jane Doe's history" })).toBeVisible()
  await expect(page.locator('[data-testid^="day-"]').first()).toBeVisible()
}

/** Local calendar date (YYYY-MM-DD) `daysAgo` days before the browser-side today. */
export function localDate(daysAgo: number): string {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Leaves Parent Mode and lands on Jane Doe's chart (picking her if the app shows the child picker). */
export async function exitParentModeToJane(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Exit Parent Mode' }).click()
  const parentMode = page.getByRole('button', { name: 'Parent Mode', exact: true })
  const jane = page.getByRole('button', { name: 'Jane Doe', exact: true })
  await expect(parentMode.or(jane)).toBeVisible()
  if (!(await parentMode.isVisible())) await jane.click()
  await expect(parentMode).toBeVisible()
}

/** I'm Done! ignores taps for a moment after it appears (600 ms guard), so the tap that checked the last task cannot press it. */
export async function pressImDone(done: Locator): Promise<void> {
  await expect(done).toBeVisible()
  await done.page().waitForTimeout(700)
  await done.click()
}

/** The sticker choices on the pick screen (every button except "Not now"). */
export function pickChoices(page: Page): Locator {
  return page.getByRole('main').getByRole('button').filter({ hasNotText: 'Not now' })
}

/** Init script: `navigator.canShare` accepts files, and `navigator.share` records its argument on `window.__shared` and resolves. */
export async function stubWebShare(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __shared: unknown[]; __sharedFiles: File[] }
    w.__shared = []
    w.__sharedFiles = []
    Object.defineProperty(navigator, 'canShare', {
      configurable: true,
      value: (data?: { files?: unknown[] }) => !!data?.files?.length,
    })
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: (data: { files?: File[] }) => {
        w.__shared.push({ keys: Object.keys(data), count: data.files?.length ?? 0 })
        for (const f of data.files ?? []) w.__sharedFiles.push(f)
        return Promise.resolve()
      },
    })
  })
}

/** Init script: this browser cannot share files (no `navigator.canShare` / `navigator.share`), so the button saves. */
export async function removeWebShare(page: Page): Promise<void> {
  await page.addInitScript(() => {
    for (const target of [Navigator.prototype, navigator] as object[]) {
      for (const key of ['canShare', 'share']) {
        try {
          delete (target as Record<string, unknown>)[key]
        } catch {
          /* ignore */
        }
      }
    }
  })
}

/** Child Mode -> Sticker Book, then opens the first sticker. Returns the sticker sheet (a dialog) and the design name. */
export async function openFirstBookSticker(page: Page): Promise<{ sheet: Locator; designName: string }> {
  await page.getByRole('navigation', { name: 'Pages' }).getByRole('link', { name: /Sticker Book/ }).click()
  await expect(page.getByRole('heading', { name: 'My Sticker Book' })).toBeVisible()
  const tile = page.getByTestId('book-sticker').first()
  await expect(tile).toBeVisible()
  const designName = (await tile.locator('span.text-lg.font-bold').first().innerText()).trim()
  await tile.click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()
  return { sheet, designName }
}

/** `sticker-<slug>.png` the way the app names the picture (TDD 9.10). */
export function pictureName(designName: string): string {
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

/** Width and height from the IHDR chunk of a PNG, or null when the bytes are not a PNG. */
export function pngSize(bytes: Buffer): { width: number; height: number } | null {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  if (bytes.length < 24 || !bytes.subarray(0, 8).equals(signature)) return null
  if (bytes.subarray(12, 16).toString('latin1') !== 'IHDR') return null
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}
