import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { ClusterCreate } from '../api/client'
import { useCreateCluster, useEstimate, useTemplates } from '../api/hooks'
import { ErrorNote } from '../components/ErrorNote'
import { money, ttlDuration } from '../format'
import { useTenant } from '../tenant'

const NAME = /^[a-z]([a-z0-9-]{0,61}[a-z0-9])?$/

export function CreateClusterPage() {
  const tenant = useTenant()
  const navigate = useNavigate()
  const templates = useTemplates()
  const create = useCreateCluster(tenant)

  const [name, setName] = useState('')
  const [templateId, setTemplateId] = useState('')
  const [count, setCount] = useState<number | null>(null)
  const [ttlDays, setTtlDays] = useState('')

  const items = templates.data?.items ?? []
  const template = items.find((t) => t.id === templateId) ?? items[0]
  const pool = template?.defaults.node_pools[0]
  const nodes = count ?? pool?.count ?? 0
  const nameValid = NAME.test(name)

  const body: ClusterCreate | null =
    template && pool
      ? {
          name: nameValid ? name : 'estimate',
          template_id: template.id,
          node_pools: [{ name: pool.name, count: nodes }],
          ...(ttlDays ? { ttl: ttlDuration(Number(ttlDays)) } : {}),
        }
      : null
  const estimate = useEstimate(tenant, body)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!body || !nameValid) return
    create.mutate({ ...body, name }, { onSuccess: () => navigate('/clusters') })
  }

  if (templates.isPending) return <p className="muted">Загрузка…</p>
  if (templates.error) return <ErrorNote error={templates.error} />
  if (!template || !pool) {
    return <p className="note">Нет шаблонов. Их создаёт администратор платформы.</p>
  }

  return (
    <section className="narrow">
      <h1>Новый кластер</h1>
      <form onSubmit={submit}>
        <label>
          Имя
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="lab-01"
            autoFocus
            required
            aria-invalid={name !== '' && !nameValid}
          />
          <span className="hint">Строчные латинские буквы, цифры и дефис, начинается с буквы.</span>
        </label>
        <label>
          Шаблон
          <select
            value={template.id}
            onChange={(event) => {
              setTemplateId(event.target.value)
              setCount(null)
            }}
          >
            {items.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} · {t.provider} · Kubernetes {t.k8s_version}
              </option>
            ))}
          </select>
          {template.description && <span className="hint">{template.description}</span>}
        </label>
        <label>
          Рабочих узлов ({pool.flavor})
          <input
            type="number"
            min={template.limits.min_nodes_per_pool}
            max={template.limits.max_nodes_per_pool}
            value={nodes}
            onChange={(event) => setCount(Number(event.target.value))}
          />
        </label>
        <label>
          Срок жизни, суток
          <input
            type="number"
            min={1}
            value={ttlDays}
            onChange={(event) => setTtlDays(event.target.value)}
            placeholder="без срока"
          />
          <span className="hint">По истечении срока кластер удаляется.</span>
        </label>

        <div className="estimate" aria-live="polite">
          <h2>Оценка стоимости</h2>
          {estimate.data && (
            <p>
              <strong>{money(estimate.data.per_hour, estimate.data.currency)}</strong> в час,{' '}
              <strong>{money(estimate.data.per_month, estimate.data.currency)}</strong> в месяц
            </p>
          )}
          {estimate.data && <p className="hint">{estimate.data.note}</p>}
          {estimate.error && <ErrorNote error={estimate.error} />}
        </div>

        {create.error && <ErrorNote error={create.error} />}
        <div className="buttons">
          <button type="submit" className="primary" disabled={!nameValid || create.isPending}>
            {create.isPending ? 'Создаём…' : 'Создать'}
          </button>
          <Link className="button" to="/clusters">
            Отмена
          </Link>
        </div>
      </form>
    </section>
  )
}
