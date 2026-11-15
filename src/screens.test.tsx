import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { configureAuth } from './api/client'
import { monthBounds } from './format'
import { CLUSTER, ME, serve, show } from './test-utils'

const BASE = `/api/v1/tenants/team-a/clusters/${CLUSTER.id}`
const NOT_FOUND = { status: 404, json: { code: 'not_found', title: 'Не найдено', status: 404 } }
const EVENTS = {
  json: {
    items: [
      { id: 'e1', type: 'created', at: '2026-11-14T09:00:00Z', reason: 'user', resources: {} },
      {
        id: 'e2',
        type: 'suspended',
        at: '2026-11-14T20:00:00Z',
        reason: 'schedule',
        resources: {},
      },
    ],
  },
}
const SCHEDULE = {
  timezone: 'Europe/Moscow',
  enabled: true,
  windows: [{ days: ['mon', 'tue'], from: '20:00', to: '08:00' }],
  set_by: 'bob',
  set_at: '2026-11-14T09:00:00Z',
  next: { at: '2026-11-16T17:00:00Z', action: 'sleep' },
}

beforeEach(() => {
  configureAuth(() => 'token-1')
  window.localStorage.clear()
})

describe('страница кластера', () => {
  it('показывает сведения и историю с причинами', async () => {
    serve({
      ...ME,
      [`GET ${BASE}`]: { json: CLUSTER },
      [`GET ${BASE}/schedule`]: NOT_FOUND,
      [`GET ${BASE}/events`]: EVENTS,
    })
    show(`/clusters/${CLUSTER.id}`)
    expect(await screen.findByRole('heading', { name: /lab-01/ })).toHaveTextContent('готов')
    const row = (await screen.findByText('усыплён')).closest('tr')!
    expect(within(row).getByText('расписание сна')).toBeInTheDocument()
    expect(await screen.findByText(/Расписания нет/)).toBeInTheDocument()
  })

  it('меняет число узлов', async () => {
    const calls = serve({
      ...ME,
      [`GET ${BASE}`]: { json: CLUSTER },
      [`GET ${BASE}/schedule`]: NOT_FOUND,
      [`GET ${BASE}/events`]: EVENTS,
      [`PATCH ${BASE}`]: { status: 202, json: { ...CLUSTER, phase: 'updating' } },
    })
    show(`/clusters/${CLUSTER.id}`)
    const input = await screen.findByLabelText(/Пул default/)
    await userEvent.clear(input)
    await userEvent.type(input, '4')
    await userEvent.click(screen.getByRole('button', { name: 'Изменить число узлов' }))
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({
        node_pools: [{ name: 'default', count: 4 }],
      }),
    )
    expect(await screen.findByRole('heading', { name: /lab-01/ })).toHaveTextContent('обновляется')
  })

  it('задаёт и убирает срок жизни', async () => {
    const calls = serve({
      ...ME,
      [`GET ${BASE}`]: { json: { ...CLUSTER, ttl_expires_at: '2026-11-20T09:00:00Z' } },
      [`GET ${BASE}/schedule`]: NOT_FOUND,
      [`GET ${BASE}/events`]: EVENTS,
      [`PATCH ${BASE}`]: { json: { ...CLUSTER, ttl_expires_at: '2026-11-22T09:00:00Z' } },
    })
    show(`/clusters/${CLUSTER.id}`)
    await userEvent.type(await screen.findByLabelText(/Удалить через/), '7')
    await userEvent.click(screen.getByRole('button', { name: 'Задать срок' }))
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ ttl: 'P7D' }),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Убрать срок' }))
    await waitFor(() =>
      expect(calls.filter((c) => c.method === 'PATCH').at(-1)?.body).toEqual({ ttl: null }),
    )
  })

  it('сохраняет расписание сна', async () => {
    const calls = serve({
      ...ME,
      [`GET ${BASE}`]: { json: CLUSTER },
      [`GET ${BASE}/schedule`]: { json: SCHEDULE },
      [`GET ${BASE}/events`]: EVENTS,
      [`PUT ${BASE}/schedule`]: (call) => ({
        json: { ...SCHEDULE, ...(call.body as object), set_at: '2026-11-15T09:00:00Z' },
      }),
      [`DELETE ${BASE}/schedule`]: { status: 204 },
    })
    show(`/clusters/${CLUSTER.id}`)
    expect(await screen.findByText(/Ближайшее действие: сон/)).toHaveTextContent('Настроил bob')
    // Добавить среду к окну и сохранить.
    await userEvent.click(screen.getByRole('checkbox', { name: 'ср' }))
    await userEvent.click(screen.getByRole('button', { name: 'Сохранить расписание' }))
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({
        timezone: 'Europe/Moscow',
        enabled: true,
        windows: [{ days: ['mon', 'tue', 'wed'], from: '20:00', to: '08:00' }],
      }),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Убрать расписание' }))
    expect(await screen.findByText(/Расписания нет/)).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'DELETE' && c.path.endsWith('/schedule'))).toBe(true)
  })

  it('выдаёт kubeconfig файлом и предупреждает, что это один раз', async () => {
    const calls = serve({
      ...ME,
      [`GET ${BASE}`]: { json: CLUSTER },
      [`GET ${BASE}/schedule`]: NOT_FOUND,
      [`GET ${BASE}/events`]: EVENTS,
      [`POST ${BASE}/kubeconfig`]: { json: 'apiVersion: v1' },
    })
    const created = vi.fn(() => 'blob:kubeconfig')
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: created, revokeObjectURL: vi.fn() }))
    show(`/clusters/${CLUSTER.id}`)
    expect(await screen.findByText(/выдаётся один раз/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Получить kubeconfig' }))
    await waitFor(() => expect(created).toHaveBeenCalled())
    expect(calls.some((c) => c.method === 'POST' && c.path.endsWith('/kubeconfig'))).toBe(true)
  })

  it('уже выданный kubeconfig получить нельзя', async () => {
    serve({
      ...ME,
      [`GET ${BASE}`]: { json: { ...CLUSTER, kubeconfig_issued: true } },
      [`GET ${BASE}/schedule`]: NOT_FOUND,
      [`GET ${BASE}/events`]: EVENTS,
    })
    show(`/clusters/${CLUSTER.id}`)
    expect(await screen.findByText(/уже выдан/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Получить kubeconfig' })).not.toBeInTheDocument()
  })

  it('чужой или несуществующий кластер даёт сообщение, а не пустой экран', async () => {
    serve({ ...ME, [`GET ${BASE}`]: NOT_FOUND })
    show(`/clusters/${CLUSTER.id}`)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'К списку кластеров' })).toBeInTheDocument()
  })
})

describe('стоимость', () => {
  it('границы месяца, в том числе декабря', () => {
    expect(monthBounds('2026-11')).toEqual({ from: '2026-11-01', to: '2026-12-01' })
    expect(monthBounds('2026-12')).toEqual({ from: '2026-12-01', to: '2027-01-01' })
  })

  it('показывает расходы и экономию по причинам', async () => {
    const calls = serve({
      ...ME,
      'GET /api/v1/tenants/team-a/costs': {
        json: {
          tenant: 'team-a',
          currency: 'RUB',
          period: { from: '2026-11-01T00:00:00Z', to: '2026-12-01T00:00:00Z' },
          total: '5400.00',
          saved: { by_schedule: '6100.00', by_manual_sleep: '0.00', by_ttl: '2300.00' },
          clusters: [
            {
              id: CLUSTER.id,
              name: 'lab-01',
              cost: '5400.00',
              saved: '6100.00',
              hours_running: 300,
              hours_sleeping: 420.5,
            },
          ],
        },
      },
    })
    show('/costs')
    const tile = (await screen.findByText('Сэкономлено расписанием сна')).closest('.tile')!
    expect(tile).toHaveTextContent(/6.100,00/)
    const row = screen.getByText('lab-01').closest('tr')!
    expect(within(row).getByText('420,5')).toBeInTheDocument()
    expect(calls.some((c) => c.path.endsWith('/costs'))).toBe(true)
  })
})
