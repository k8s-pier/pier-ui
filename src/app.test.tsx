import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { configureAuth } from './api/client'
import { CLUSTER, ME, RES, serve, show, TEMPLATE } from './test-utils'

beforeEach(() => {
  configureAuth(() => 'token-1')
  window.localStorage.clear()
})

describe('вход', () => {
  it('без пользователя показывает кнопку входа и не ходит в API', async () => {
    const calls = serve({})
    const auth = show('/clusters', { user: null })
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }))
    expect(auth.login).toHaveBeenCalled()
    expect(calls).toHaveLength(0)
  })
})

describe('список кластеров', () => {
  it('показывает кластеры тенанта и прикладывает токен', async () => {
    const calls = serve({
      ...ME,
      'GET /api/v1/tenants/team-a/clusters': { json: { items: [CLUSTER], next_cursor: null } },
    })
    show('/clusters')
    const row = (await screen.findByText('lab-01')).closest('tr')!
    expect(within(row).getByText('готов')).toBeInTheDocument()
    expect(within(row).getByText(/8.416,90.*в месяц/)).toBeInTheDocument()
    expect(within(row).getByRole('button', { name: 'Усыпить' })).toBeInTheDocument()
    expect(calls.every((call) => call.auth === 'Bearer token-1')).toBe(true)
  })

  it('усыпляет кластер и показывает отказ в правах', async () => {
    const calls = serve({
      ...ME,
      'GET /api/v1/tenants/team-a/clusters': { json: { items: [CLUSTER], next_cursor: null } },
      [`POST /api/v1/tenants/team-a/clusters/${CLUSTER.id}/sleep`]: {
        status: 403,
        json: { code: 'forbidden', title: 'Запрещено', status: 403, detail: 'Действие запрещено' },
      },
    })
    show('/clusters')
    await userEvent.click(await screen.findByRole('button', { name: 'Усыпить' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Недостаточно прав')
    expect(calls.some((call) => call.method === 'POST' && call.path.endsWith('/sleep'))).toBe(true)
  })

  it('пустой список объясняет, что кластеров нет', async () => {
    serve({ ...ME, 'GET /api/v1/tenants/team-a/clusters': { json: { items: [] } } })
    show('/clusters')
    expect(await screen.findByText(/пока нет кластеров/)).toBeInTheDocument()
  })

  it('пользователь без команд видит подсказку', async () => {
    serve({ 'GET /api/v1/me': { json: { id: 'dave', tenants: [], groups: [], roles: [] } } })
    show('/clusters')
    expect(await screen.findByText(/нет ни одной команды/)).toBeInTheDocument()
  })
})

describe('создание кластера', () => {
  it('показывает оценку и отправляет запрос', async () => {
    const calls = serve({
      ...ME,
      'GET /api/v1/templates': { json: { items: [TEMPLATE], next_cursor: null } },
      'POST /api/v1/tenants/team-a/cost-estimates': {
        json: {
          currency: 'RUB',
          per_hour: '11.53',
          per_month: '8416.90',
          breakdown: [],
          catalog: { provider: 'fake', valid_from: '2026-11-01T00:00:00Z', source: 'file' },
          note: 'Оценка по каталогу цен, не является счётом',
        },
      },
      'POST /api/v1/tenants/team-a/clusters': { status: 202, json: CLUSTER },
      'GET /api/v1/tenants/team-a/clusters': { json: { items: [CLUSTER], next_cursor: null } },
    })
    show('/clusters/new')
    const submit = await screen.findByRole('button', { name: 'Создать' })
    expect(submit).toBeDisabled()
    expect(await screen.findByText(/8.416,90/)).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText(/^Имя/), 'lab-01')
    await userEvent.type(screen.getByLabelText(/Срок жизни/), '14')
    await userEvent.click(submit)

    await waitFor(() =>
      expect(calls.find((c) => c.method === 'POST' && c.path.endsWith('/clusters'))?.body).toEqual({
        name: 'lab-01',
        template_id: TEMPLATE.id,
        node_pools: [{ name: 'default', count: 2 }],
        ttl: 'P14D',
      }),
    )
    // После создания открывается список.
    expect(await screen.findByRole('heading', { name: 'Кластеры' })).toBeInTheDocument()
  })

  it('неверное имя не даёт отправить форму', async () => {
    serve({
      ...ME,
      'GET /api/v1/templates': { json: { items: [TEMPLATE] } },
      'POST /api/v1/tenants/team-a/cost-estimates': {
        status: 422,
        json: { code: 'validation_failed' },
      },
    })
    show('/clusters/new')
    await userEvent.type(await screen.findByLabelText(/^Имя/), 'Lab_01')
    expect(screen.getByRole('button', { name: 'Создать' })).toBeDisabled()
  })
})

describe('квота', () => {
  it('показывает занятое, забронированное и предел', async () => {
    serve({
      ...ME,
      'GET /api/v1/tenants/team-a/quota': {
        json: {
          tenant: 'team-a',
          limit: RES(10),
          committed: RES(6),
          reserved: RES(3),
          available: RES(1),
        },
      },
    })
    show('/quota')
    const row = (await screen.findByText('Ядра (vCPU)')).closest('tr')!
    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Ядра (vCPU)', '6', '3', '1', '10', ''])
    expect(within(row).getByRole('meter')).toHaveAttribute('aria-valuenow', '90')
  })
})
