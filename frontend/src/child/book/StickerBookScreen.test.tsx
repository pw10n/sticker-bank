import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { qk } from '../../api/queryKeys'
import { bootstrapFixture, mockBootstrap } from '../../app/testUtils'
import { getFakeState, resetFakeApi } from '../../mocks/fakeApi'
vi.mock('../../share/draw', () => ({
  drawStickerPicture: vi.fn().mockResolvedValue(new File([new Uint8Array([1])], 'sticker.png', { type: 'image/png' })),
}))

import StickerBookScreen from './StickerBookScreen'

function setup(childId = 1, opts: { parentSession?: boolean } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  if (opts.parentSession) client.setQueryData(qk.parent.session(), { expiresAt: '2030-01-01T00:10:00Z' })
  const router = createMemoryRouter(
    [
      { path: '/c/:childId/book', element: <StickerBookScreen /> },
      { path: '/c/:childId', element: <div>chart stub</div> },
    ],
    { initialEntries: [`/c/${childId}/book`] },
  )
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

const num = (id: string) => Number(within(screen.getByTestId(id)).getAllByText(/^\d+$/)[0].textContent)

describe('StickerBookScreen', () => {
  it('shows counters matching the fake and date headings', async () => {
    resetFakeApi('default')
    setup()
    await screen.findAllByTestId('book-sticker')
    const mine = getFakeState().stickers.filter((s) => s.childId === 1)
    await waitFor(() => expect(num('count-available')).toBe(mine.filter((s) => s.status === 'AVAILABLE').length))
    expect(num('count-used')).toBe(mine.filter((s) => s.status === 'USED').length)
    expect(num('count-pending')).toBe(mine.filter((s) => s.status === 'PENDING').length)
    expect(num('count-total')).toBe(mine.filter((s) => s.status !== 'UNCLAIMED').length)
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings.some((h) => h === 'Today' || h === 'Yesterday')).toBe(true)
  })

  it('marks USED faded and filters to Ready to spend', async () => {
    resetFakeApi('default')
    const user = userEvent.setup()
    setup()
    await screen.findAllByTestId('book-sticker')
    expect(screen.getAllByTestId('used-mark').length).toBe(3)
    await user.click(screen.getByRole('button', { name: 'Ready to spend' }))
    await waitFor(() => {
      const tiles = screen.getAllByTestId('book-sticker')
      expect(tiles.every((t) => t.getAttribute('data-status') === 'AVAILABLE')).toBe(true)
    })
  })

  it('shows the prize when tapping a USED sticker', async () => {
    resetFakeApi('default')
    const user = userEvent.setup()
    setup()
    const tiles = await screen.findAllByTestId('book-sticker')
    await user.click(tiles.find((t) => t.getAttribute('data-status') === 'USED') as HTMLElement)
    expect(await screen.findByText(/Trip to the playground/)).toBeInTheDocument()
  })

  it('shows an hourglass for PENDING stickers', async () => {
    resetFakeApi('pending-request')
    setup()
    await screen.findAllByTestId('book-sticker')
    expect(screen.getAllByTestId('pending-mark')).toHaveLength(2)
  })

  it('shows the unclaimed callout for John', async () => {
    resetFakeApi('default')
    setup(2)
    const callout = await screen.findByTestId('unclaimed-callout')
    expect(callout).toHaveTextContent('1 sticker to pick!')
    expect(callout).toHaveAttribute('href', '/c/2')
  })

  describe('Share button', () => {
    const shareButton = () => screen.queryByRole('button', { name: /Share this sticker|Save a picture of this sticker/ })
    const openFirst = async (status?: string) => {
      const user = userEvent.setup()
      const tiles = await screen.findAllByTestId('book-sticker')
      const tile = status ? tiles.find((t) => t.getAttribute('data-status') === status) : tiles[0]
      await user.click(tile as HTMLElement)
      await screen.findByRole('dialog')
    }

    it('is hidden when sharing is off', async () => {
      resetFakeApi('default')
      mockBootstrap(() => bootstrapFixture({ childSharingEnabled: false }))
      setup()
      await openFirst('AVAILABLE')
      expect(shareButton()).toBeNull()
    })

    it('is hidden when the field is missing', async () => {
      resetFakeApi('default')
      mockBootstrap(() => {
        const b: Record<string, unknown> = { ...bootstrapFixture() }
        delete b.childSharingEnabled
        return b as ReturnType<typeof bootstrapFixture>
      })
      setup()
      await openFirst('AVAILABLE')
      expect(shareButton()).toBeNull()
    })

    it('is shown when sharing is on, in the body and not the footer, and Earned on keeps the weekday', async () => {
      resetFakeApi('default')
      mockBootstrap(() => bootstrapFixture({ childSharingEnabled: true }))
      setup()
      await openFirst('AVAILABLE')
      expect(await screen.findByRole('button', { name: /Share this sticker|Save a picture of this sticker/ })).toBeInTheDocument()
      expect(screen.getByText(/^Earned on (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), /)).toBeInTheDocument()
      const close = screen.getByRole('button', { name: 'Close' })
      expect(close.parentElement).not.toContainElement(shareButton())
    })

    it('is shown for an open parent session even when sharing is off', async () => {
      resetFakeApi('default')
      mockBootstrap(() => bootstrapFixture({ childSharingEnabled: false }))
      setup(1, { parentSession: true })
      await openFirst('AVAILABLE')
      expect(await screen.findByRole('button', { name: /Share this sticker|Save a picture of this sticker/ })).toBeInTheDocument()
    })

    it.each([
      ['default', 'AVAILABLE'],
      ['pending-request', 'PENDING'],
      ['default', 'USED'],
    ])('is shown on a %s %s sticker', async (scenario, status) => {
      resetFakeApi(scenario as 'default')
      mockBootstrap(() => bootstrapFixture({ childSharingEnabled: true }))
      setup()
      await openFirst(status)
      expect(await screen.findByRole('button', { name: /Share this sticker|Save a picture of this sticker/ })).toBeInTheDocument()
    })
  })
})
