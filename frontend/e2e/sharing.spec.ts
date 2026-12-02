import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import {
  enterParentMode,
  exitParentModeToJane,
  isCompose,
  openFirstBookSticker,
  openJaneChart,
  pictureName,
  pngSize,
  removeWebShare,
  stubWebShare,
} from './helpers'

test.skip(isCompose, 'relies on the mock default scenario (seeded stickers)')

const SCENARIO = 'default'
const SHARE = 'Share this sticker'
const SAVE = 'Save a picture of this sticker'

interface Recorded {
  shared: { keys: string[]; count: number }[]
  file: { name: string; type: string; size: number; width: number; height: number; base64: string } | null
}

async function recorded(page: Page): Promise<Recorded> {
  return page.evaluate(async () => {
    const w = window as unknown as { __shared: { keys: string[]; count: number }[]; __sharedFiles: File[] }
    const f = w.__sharedFiles[0]
    if (!f) return { shared: w.__shared, file: null }
    const bitmap = await createImageBitmap(f)
    const bytes = new Uint8Array(await f.arrayBuffer())
    let bin = ''
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return {
      shared: w.__shared,
      file: { name: f.name, type: f.type, size: f.size, width: bitmap.width, height: bitmap.height, base64: btoa(bin) },
    }
  })
}

/** Share is ready once the picture has been drawn (the button is busy until then). */
async function readyButton(page: Page, name: string) {
  const button = page.getByRole('dialog').getByRole('button', { name })
  await expect(button).toBeVisible()
  await expect(button).not.toHaveAttribute('aria-busy', 'true')
  return button
}

test('Share hands one 1080 x 1080 PNG file to the share sheet and nothing else happens', async ({ page }) => {
  await stubWebShare(page)
  await openJaneChart(page, SCENARIO)
  const { sheet, designName } = await openFirstBookSticker(page)

  const share = await readyButton(page, SHARE)
  await expect(share).toHaveText(/Share/)
  await share.click()
  await expect.poll(async () => (await recorded(page)).shared.length).toBe(1)

  const { shared, file } = await recorded(page)
  expect(shared[0].count).toBe(1)
  expect(shared[0].keys).toEqual(['files'])
  expect(file).not.toBeNull()
  expect(file!.type).toBe('image/png')
  expect(file!.name).toBe(pictureName(designName))
  expect(file!.width).toBe(1080)
  expect(file!.height).toBe(1080)

  await expect(page.getByText('Picture saved!')).toHaveCount(0)
  await expect(page.getByText("Couldn't share that one. Try again!")).toHaveCount(0)
  await expect(sheet).toBeVisible()
})

test('Save downloads the picture and says so when the browser cannot share files', async ({ page }) => {
  await removeWebShare(page)
  await openJaneChart(page, SCENARIO)
  const { sheet, designName } = await openFirstBookSticker(page)

  expect(await page.evaluate(() => typeof navigator.canShare)).toBe('undefined')
  const save = await readyButton(page, SAVE)
  await expect(save).toHaveText(/Save/)

  const downloading = page.waitForEvent('download')
  await save.click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe(pictureName(designName))
  await expect(page.getByText('Picture saved!')).toBeVisible()
  await expect(sheet).toBeVisible()

  const path = await download.path()
  const size = pngSize(await readFile(path))
  expect(size).toEqual({ width: 1080, height: 1080 })
})

test('the Settings switch hides and brings back the Share button in Child Mode', async ({ page }) => {
  await stubWebShare(page)
  await openJaneChart(page, SCENARIO)

  const { sheet } = await openFirstBookSticker(page)
  await expect(sheet.getByRole('button', { name: SHARE })).toBeVisible()
  await page.keyboard.press('Escape')

  async function setSwitch(on: boolean) {
    await enterParentMode(page)
    await page.getByRole('navigation', { name: 'Parent Mode' }).getByRole('link', { name: 'Settings' }).click()
    const toggle = page.getByRole('switch', { name: 'Children can share stickers' })
    await expect(toggle).toBeVisible()
    if ((await toggle.isChecked()) !== on) await toggle.click()
    await expect(toggle).toBeChecked({ checked: on })
    await page.getByRole('button', { name: 'Save settings' }).click()
    await expect(page.getByText('Settings saved.')).toBeVisible()
    // Leaving Parent Mode locks it, so Child Mode shows what a child sees (FR-14.13).
    await exitParentModeToJane(page)
  }

  await setSwitch(false)
  const off = await openFirstBookSticker(page)
  await expect(off.sheet.getByRole('button', { name: 'Close' })).toBeVisible()
  await expect(page.getByRole('button', { name: SHARE })).toHaveCount(0)
  await expect(page.getByRole('button', { name: SAVE })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await setSwitch(true)
  const on = await openFirstBookSticker(page)
  await expect(on.sheet.getByRole('button', { name: SHARE })).toBeVisible()
})

test('the sticker picture looks the same as the baseline', async ({ page }) => {
  // Pin today, so the seeded dates (and the date on the picture) do not move with the real day.
  await page.clock.setFixedTime(new Date('2026-03-18T12:00:00'))
  await stubWebShare(page)
  await openJaneChart(page, SCENARIO)
  await openFirstBookSticker(page)

  await (await readyButton(page, SHARE)).click()
  await expect.poll(async () => (await recorded(page)).file !== null).toBe(true)
  const { file } = await recorded(page)

  // Show the picture at its own size on a blank page (the phone viewport is narrower than 1080).
  await page.setViewportSize({ width: 1080, height: 1080 })
  await page.evaluate((b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    const img = document.createElement('img')
    img.id = 'picture-under-test'
    img.src = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
    img.style.cssText = 'position:fixed;inset:0 auto auto 0;width:1080px;height:1080px;z-index:99999;background:#fff'
    document.body.replaceChildren(img)
  }, file!.base64)
  const img = page.locator('#picture-under-test')
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBe(1080)
  await expect(img).toHaveScreenshot('sticker-picture.png', { maxDiffPixelRatio: 0.01 })
})
