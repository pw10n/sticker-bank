import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { getFakeState, resetFakeApi, setFakeParentSession } from '../../mocks/fakeApi'
import { server } from '../../mocks/server'
import SettingsScreen from './SettingsScreen'

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <SettingsScreen />
    </QueryClientProvider>,
  )
  return client
}

beforeEach(() => {
  resetFakeApi()
  setFakeParentSession(true)
})

describe('Children can share stickers toggle', () => {
  it('shows the stored value', async () => {
    setup()
    expect(await screen.findByRole('switch', { name: 'Children can share stickers' })).toBeChecked()
  })

  it('shows off when stored off', async () => {
    getFakeState().settings.childSharingEnabled = false
    setup()
    expect(await screen.findByRole('switch', { name: 'Children can share stickers' })).not.toBeChecked()
  })

  it('sends false with the single Save and refetches bootstrap', async () => {
    const user = userEvent.setup()
    let body: Record<string, unknown> | null = null
    let bootstraps = 0
    server.use(
      http.get('*/api/bootstrap', () => {
        bootstraps += 1
        return HttpResponse.json({ ...fakeBootstrap(), childSharingEnabled: getFakeState().settings.childSharingEnabled })
      }),
    )
    const client = setup()
    await client.prefetchQuery({ queryKey: ['bootstrap'], queryFn: () => fetch('/api/bootstrap').then((r) => r.json()) })
    const before = bootstraps
    const toggle = await screen.findByRole('switch', { name: 'Children can share stickers' })
    await user.click(toggle)
    expect(toggle).not.toBeChecked()
    server.use(
      http.put('*/api/parent/settings', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({ timeZone: 'UTC', parentIdleTimeoutSeconds: 300, pinSetAt: null, lastPinReset: null, childSharingEnabled: false })
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Save settings' }))
    await waitFor(() => expect(body).not.toBeNull())
    expect(body).toMatchObject({ childSharingEnabled: false })
    await waitFor(() => expect(bootstraps).toBeGreaterThan(before))
  })

  it('leaves the key out when the toggle is untouched, and sends the new value when flipped', async () => {
    const user = userEvent.setup()
    const bodies: Record<string, unknown>[] = []
    server.use(
      http.put('*/api/parent/settings', async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>)
        return HttpResponse.json({ timeZone: 'UTC', parentIdleTimeoutSeconds: 300, pinSetAt: null, lastPinReset: null, childSharingEnabled: true })
      }),
    )
    setup()
    const toggle = await screen.findByRole('switch', { name: 'Children can share stickers' })
    await user.click(screen.getByRole('button', { name: 'Save settings' }))
    await waitFor(() => expect(bodies).toHaveLength(1))
    expect('childSharingEnabled' in bodies[0]).toBe(false)
    await user.click(toggle)
    await user.click(screen.getByRole('button', { name: 'Save settings' }))
    await waitFor(() => expect(bodies).toHaveLength(2))
    expect(bodies[1].childSharingEnabled).toBe(false)
  })
})

function fakeBootstrap() {
  return {
    setupRequired: false,
    today: '2030-01-01',
    nextDayStartsAt: '2030-01-02T00:00:00Z',
    serverTime: '2030-01-01T12:00:00Z',
    timeZone: 'UTC',
    children: [],
    pendingPrizeRequestCount: 0,
    parentIdleTimeoutSeconds: 300,
    appVersion: 'dev',
  }
}
