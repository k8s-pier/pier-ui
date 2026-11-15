import { ApiError } from '../api/client'

const HINTS: Record<string, string> = {
  forbidden: 'Недостаточно прав для этого действия.',
  quota_exceeded: 'Не хватает квоты команды.',
  name_conflict: 'Кластер с таким именем уже есть.',
  cluster_busy: 'Кластер занят другой операцией, повторите позже.',
  authz_unavailable: 'Платформа не ответила на запрос о правах, повторите позже.',
}

/** Сообщение об ошибке API: понятная подсказка и текст сервиса. */
export function ErrorNote({ error }: { error: unknown }) {
  const hint = error instanceof ApiError ? HINTS[error.code] : undefined
  const detail = error instanceof Error ? error.message : String(error)
  return (
    <p className="note bad" role="alert">
      {hint && <strong>{hint} </strong>}
      {detail}
    </p>
  )
}
