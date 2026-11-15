import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { configureAuth } from './api/client'
import { App } from './App'
import { AuthContext, type AuthState } from './auth/context'

const TEMPLATE = {
  id: '0b0e6f3a-3f0e-4a59-8f5c-1a2b3c4d5e6f',
  name: 'small',
  description: 'Учебный кластер',
  provider: 'fake',
  k8s_version: '1.31',
  active: true,
  addons: [],
  defaults: {
    control_plane: { count: 1, flavor: '2vcpu-4gb', disk_gb: 50 },
    node_pools: [{ name: 'default', flavor: '2vcpu-4gb', disk_gb: 50, count: 2 }],
    zone: 'zone-a',
    public_api: true,
  },
  limits: { min_nodes_per_pool: 0, max_nodes_per_pool: 5 },
}

const CLUSTER = {
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  tenant: 'team-a',
  name: 'lab-01',
  provider: 'fake',
  template_id: TEMPLATE.id,
  k8s_version: '1.31',
  control_plane: { count: 1, flavor: '2vcpu-4gb', disk_gb: 50 },
  node_pools: [{ name: 'default', flavor: '2vcpu-4gb', disk_gb: 50, count: 2, ready: 2 }],
  desired_state: 'running',
  phase: 'ready',
  phase_since: '2026-11-14T09:00:00Z',
  last_error: null,
  api_endpoint: null,
  resources: { vcpu: 6, ram_gb: 12, disk_gb: 150, load_balancers: 1, public_ips: 1, clusters: 1 },
  ttl_expires_at: null,
  kubeconfig_issued: false,
  estimated_cost: { amount: '8416.90', currency: 'RUB', period: 'month' },
  created_by: 'alice',
  created_at: '2026-11-14T09:00:00Z',
}

const RES = (n: number) => ({
  vcpu: n,
  ram_gb: n,
  disk_gb: n,
  load_balancers: n,
  public_ips: n,
  clusters: n,
})

interface Call {
  method: string
  path: string
  auth: string | null
  body: unknown
}

type Reply = { status?: number; json?: unknown }

/** Сервис под управлением теста: ответ по методу и пути, все запросы записываются. */
function serve(routes: Record<string, Reply | ((call: Call) => Reply)>): Call[] {
  const calls: Call[] = []
  vi.stubGlobal('fetch', async (request: Request) => {
    const url = new URL(request.url)
    const text = await request.text()
    const call: Call = {
      method: request.method,
      path: url.pathname,
      auth: request.headers.get('Authorization'),
      body: text ? JSON.parse(text) : null,
    }
    calls.push(call)
    const route = routes[`${call.method} ${call.path}`]
    if (!route)
      return new Response(JSON.stringify({ title: 'нет ответа в тесте' }), { status: 500 })
    const reply = typeof route === 'function' ? route(call) : route
    return new Response(JSON.stringify(reply.json ?? {}), {
      status: reply.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  return calls
}

function show(path: string, auth: Partial<AuthState> = {}) {
  const state: AuthState = {
    status: 'ready',
    error: null,
    user: { name: 'alice' },
    login: vi.fn(),
    logout: vi.fn(),
    ...auth,
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={state}>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
  return state
}

const ME = {
  'GET /api/v1/me': { json: { id: 'alice', tenants: ['team-a'], groups: [], roles: [] } },
}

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
