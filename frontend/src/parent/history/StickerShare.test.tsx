import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChartChore, ChartRoutine, ChartSticker, DailyChart } from '../../api/types'
import { resetFakeApi, setFakeParentSession } from '../../mocks/fakeApi'
import { server } from '../../mocks/server'
import { DayDetail } from './DayDetail'

const draw = vi.hoisted(() => vi.fn())
vi.mock('../../share/draw', () => ({ drawStickerPicture: draw }))

const DATE = '2026-11-30'

const sticker = (over: Partial<ChartSticker> = {}): ChartSticker => ({
  stickerId: 90,
  status: 'AVAILABLE',
  design: { designId: 5, name: 'Happy Frog', artworkKey: 'sticker-frog' },
  prizeRequestId: null,
  revocable: true,
  autoFinished: false,
  ...over,
})

const routine = (over: Partial<ChartRoutine> = {}): ChartRoutine => ({
  routineId: 7,
  name: 'Morning Routine',
  iconKey: 'sun',
  color: null,
  state: 'EARNED',
  doneCount: 1,
  taskCount: 1,
  sticker: sticker(),
  tasks: [{ taskId: 71, label: 'Brush teeth', iconKey: 'tooth', done: true }],
  ...over,
})

const chore = (over: Partial<ChartChore> = {}): ChartChore => ({
  choreId: 8,
  name: 'Wash the car',
  iconKey: 'car',
  state: 'EARNED',
  doneCount: 1,
  taskCount: 1,
  dueDate: null,
  sticker: sticker({ stickerId: 91, design: { designId: 6, name: 'Brave Fox', artworkKey: 'sticker-fox' } }),
  tasks: [{ taskId: 81, label: 'Soap', iconKey: 'soap', done: true }],
  ...over,
})

function renderDay(routines: ChartRoutine[], chores: ChartChore[]) {
  const chart: DailyChart = { childId: 1, date: DATE, isToday: false, routines, chores, unclaimedFromEarlierDays: [] }
  server.use(http.get('*/api/children/:childId/days/:date', () => HttpResponse.json(chart)))
  const router = createMemoryRouter(
    [{ path: '/', element: <DayDetail childId={1} childName="Jane Doe" date={DATE} onClose={() => {}} onChanged={() => {}} /> }],
    { initialEntries: ['/'] },
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  resetFakeApi()
  setFakeParentSession(true)
  draw.mockReset()
  draw.mockResolvedValue(new File([new Uint8Array([1])], 'x.png', { type: 'image/png' }))
})

const SHARE = { name: /Share this sticker|Save a picture of this sticker/ }

describe('Share button in the day detail', () => {
  it('is on a claimed routine sticker, with the routine and the day', async () => {
    renderDay([routine()], [])
    const row = await screen.findByRole('listitem', { name: 'Morning Routine' })
    expect(within(row).getByRole('button', SHARE)).toBeInTheDocument()
    await waitFor(() =>
      expect(draw).toHaveBeenCalledWith({
        designName: 'Happy Frog',
        artworkKey: 'sticker-frog',
        earnedForName: 'Morning Routine',
        earnedForIconKey: 'sun',
        chartDate: DATE,
      }),
    )
  })

  it('is on a claimed chore sticker, with the chore', async () => {
    renderDay([], [chore()])
    const row = await screen.findByRole('listitem', { name: 'Wash the car' })
    expect(within(row).getByRole('button', SHARE)).toBeInTheDocument()
    await waitFor(() =>
      expect(draw).toHaveBeenCalledWith({
        designName: 'Brave Fox',
        artworkKey: 'sticker-fox',
        earnedForName: 'Wash the car',
        earnedForIconKey: 'car',
        chartDate: DATE,
      }),
    )
  })

  it('is not on an unclaimed sticker, or on a row with no sticker', async () => {
    const unclaimed = sticker({ status: 'UNCLAIMED', design: null })
    renderDay(
      [routine({ sticker: unclaimed }), routine({ routineId: 9, name: 'Bedtime', state: 'IN_PROGRESS', sticker: null })],
      [chore({ sticker: unclaimed })],
    )
    await screen.findByRole('listitem', { name: 'Wash the car' })
    expect(screen.getByTestId('day-chores')).toBeInTheDocument()
    expect(screen.queryByRole('button', SHARE)).not.toBeInTheDocument()
    expect(draw).not.toHaveBeenCalled()
  })

  it('is not on a revoked sticker', async () => {
    renderDay([routine({ sticker: sticker({ status: 'REVOKED' }) })], [])
    await screen.findByRole('listitem', { name: 'Morning Routine' })
    expect(screen.queryByRole('button', SHARE)).not.toBeInTheDocument()
  })
})
