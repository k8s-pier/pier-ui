import createClient, { type Middleware } from 'openapi-fetch'
import { config } from '../config'
import type { components, paths } from './schema'

export type Cluster = components['schemas']['ClusterOut']
export type ClusterCreate = components['schemas']['ClusterCreate']
export type Template = components['schemas']['TemplateOut']
export type Quota = components['schemas']['QuotaOut']
export type Resources = components['schemas']['Resources']
export type CostEstimate = components['schemas']['CostEstimateOut']
export type Me = components['schemas']['MeOut']
export type Problem = components['schemas']['Problem']

/** Ошибка API в формате RFC 9457. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, problem: Partial<Problem>) {
    super(problem.detail || problem.title || `Ошибка ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.code = problem.code || 'unknown'
  }
}

type TokenSource = () => string | null
let tokenSource: TokenSource = () => null
let onUnauthorized: () => void = () => {}

/** Откуда брать токен и что делать, если сервис его не принял. */
export function configureAuth(source: TokenSource, unauthorized: () => void = () => {}): void {
  tokenSource = source
  onUnauthorized = unauthorized
}

const auth: Middleware = {
  onRequest({ request }) {
    const token = tokenSource()
    if (token) request.headers.set('Authorization', `Bearer ${token}`)
    return request
  },
  onResponse({ response }) {
    if (response.status === 401) onUnauthorized()
    return response
  },
}

export const api = createClient<paths>({
  baseUrl: config.apiBase || window.location.origin,
  // Тесты подменяют глобальный fetch: брать его в момент запроса, а не при создании клиента.
  fetch: (request) => globalThis.fetch(request),
})
api.use(auth)

/** Достать данные из ответа или бросить ApiError. */
export function unwrap<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (result.error !== undefined || !result.response.ok) {
    throw new ApiError(result.response.status, (result.error as Partial<Problem>) || {})
  }
  return result.data as T
}
