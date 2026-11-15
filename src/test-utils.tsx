import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { App } from './App'
import { AuthContext, type AuthState } from './auth/context'

export const TEMPLATE = {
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

export const CLUSTER = {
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

export const RES = (n: number) => ({
  vcpu: n,
  ram_gb: n,
  disk_gb: n,
  load_balancers: n,
  public_ips: n,
  clusters: n,
})

export interface Call {
  method: string
  path: string
  auth: string | null
  body: unknown
}

type Reply = { status?: number; json?: unknown }

/** Сервис под управлением теста: ответ по методу и пути, все запросы записываются. */
export function serve(routes: Record<string, Reply | ((call: Call) => Reply)>): Call[] {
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
    if (reply.status === 204) return new Response(null, { status: 204 })
    return new Response(JSON.stringify(reply.json ?? {}), {
      status: reply.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  return calls
}

export function show(path: string, auth: Partial<AuthState> = {}) {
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

export const ME = {
  'GET /api/v1/me': { json: { id: 'alice', tenants: ['team-a'], groups: [], roles: [] } },
}
