import type { ClusterAction } from './api/hooks'
import type { Cluster, Resources } from './api/client'

const PHASES: Record<string, string> = {
  pending: 'принят',
  provisioning: 'создаётся',
  configuring: 'настраивается',
  ready: 'готов',
  updating: 'обновляется',
  suspending: 'засыпает',
  sleeping: 'спит',
  resuming: 'просыпается',
  deleting: 'удаляется',
  cleaning_up: 'очищается',
  deleted: 'удалён',
  error: 'ошибка',
  failed: 'не создан',
}

export function phaseLabel(phase: string): string {
  return PHASES[phase] ?? phase
}

/** Вид отметки фазы: всё хорошо, идёт работа, покой, нужна помощь. */
export function phaseTone(phase: string): 'ok' | 'busy' | 'idle' | 'bad' {
  if (phase === 'ready') return 'ok'
  if (phase === 'sleeping' || phase === 'deleted') return 'idle'
  if (phase === 'error' || phase === 'failed') return 'bad'
  return 'busy'
}

export function nodesSummary(cluster: Pick<Cluster, 'node_pools'>): string {
  const wanted = cluster.node_pools.reduce((sum, pool) => sum + pool.count, 0)
  const ready = cluster.node_pools.reduce((sum, pool) => sum + pool.ready, 0)
  return ready === wanted ? String(wanted) : `${ready} из ${wanted}`
}

export function money(amount: string, currency: string): string {
  const value = Number(amount)
  if (Number.isNaN(value)) return amount
  return new Intl.NumberFormat('ru-RU', { style: 'currency', currency }).format(value)
}

const PERIODS: Record<string, string> = { hour: 'в час', month: 'в месяц' }

export function periodLabel(period: string): string {
  return PERIODS[period] ?? period
}

export function dateTime(value: string | null | undefined): string {
  if (!value) return '—'
  return new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short' }).format(
    new Date(value),
  )
}

export const RESOURCE_LABELS: Record<keyof Resources, string> = {
  clusters: 'Кластеры',
  vcpu: 'Ядра (vCPU)',
  ram_gb: 'Память, ГБ',
  disk_gb: 'Диски, ГБ',
  load_balancers: 'Балансировщики',
  public_ips: 'Внешние адреса',
}

export const ACTION_LABELS: Record<ClusterAction, string> = {
  sleep: 'Усыпить',
  wake: 'Разбудить',
  retry: 'Повторить',
  delete: 'Удалить',
}

/** Какие действия имеют смысл в текущей фазе. Права проверяет сервис. */
export function availableActions(phase: string): ClusterAction[] {
  switch (phase) {
    case 'ready':
      return ['sleep', 'delete']
    case 'sleeping':
      return ['wake', 'delete']
    case 'error':
      return ['retry', 'delete']
    case 'deleting':
    case 'cleaning_up':
    case 'deleted':
    case 'failed':
      return []
    default:
      return ['delete']
  }
}

const EVENTS: Record<string, string> = {
  created: 'создан',
  scaled: 'изменено число узлов',
  suspended: 'усыплён',
  resumed: 'разбужен',
  deleted: 'удалён',
}

export function eventLabel(type: string): string {
  return EVENTS[type] ?? type
}

const REASONS: Record<string, string> = {
  user: 'пользователь',
  schedule: 'расписание сна',
  ttl: 'срок жизни',
  create_failed: 'создание не удалось',
}

export function reasonLabel(reason: string): string {
  return REASONS[reason] ?? reason
}

/** Срок жизни в сутках в виде длительности ISO 8601. */
export function ttlDuration(days: number): string {
  return `P${days}D`
}

/** Первый день месяца и первый день следующего в виде ГГГГ-ММ-ДД. */
export function monthBounds(month: string): { from: string; to: string } {
  const [year, index] = month.split('-').map(Number)
  const next = index === 12 ? `${year + 1}-01` : `${year}-${String(index + 1).padStart(2, '0')}`
  return { from: `${month}-01`, to: `${next}-01` }
}
