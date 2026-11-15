import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Cluster } from '../api/client'
import {
  useCluster,
  useClusterEvents,
  useKubeconfig,
  usePatchCluster,
  useSaveSchedule,
  useSchedule,
} from '../api/cluster-hooks'
import { useClusterAction, type ClusterAction } from '../api/hooks'
import { ErrorNote } from '../components/ErrorNote'
import { ScheduleEditor } from '../components/ScheduleEditor'
import {
  ACTION_LABELS,
  availableActions,
  dateTime,
  eventLabel,
  money,
  periodLabel,
  phaseLabel,
  phaseTone,
  reasonLabel,
  ttlDuration,
} from '../format'
import { useTenant } from '../tenant'

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/yaml' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export function ClusterPage() {
  const tenant = useTenant()
  const { id = '' } = useParams()
  const cluster = useCluster(tenant, id)

  if (cluster.isPending) return <p className="muted">Загрузка…</p>
  if (cluster.error) {
    return (
      <section>
        <ErrorNote error={cluster.error} />
        <Link to="/clusters">К списку кластеров</Link>
      </section>
    )
  }
  return <ClusterView tenant={tenant} cluster={cluster.data} />
}

function ClusterView({ tenant, cluster }: { tenant: string; cluster: Cluster }) {
  const navigate = useNavigate()
  const action = useClusterAction(tenant)
  const patch = usePatchCluster(tenant, cluster.id)
  const kubeconfig = useKubeconfig(tenant, cluster.id)
  const schedule = useSchedule(tenant, cluster.id)
  const saveSchedule = useSaveSchedule(tenant, cluster.id)
  const events = useClusterEvents(tenant, cluster.id, cluster.phase)

  const [counts, setCounts] = useState<Record<string, number>>({})
  const [ttlDays, setTtlDays] = useState('')
  const gone = cluster.phase === 'deleted' || cluster.phase === 'failed'

  function run(kind: ClusterAction) {
    if (kind === 'delete') {
      if (!window.confirm(`Удалить кластер ${cluster.name}? Это необратимо.`)) return
      action.mutate({ id: cluster.id, action: kind }, { onSuccess: () => navigate('/clusters') })
      return
    }
    action.mutate({ id: cluster.id, action: kind })
  }

  function scale(event: FormEvent) {
    event.preventDefault()
    patch.mutate({
      node_pools: cluster.node_pools.map((p) => ({
        name: p.name,
        count: counts[p.name] ?? p.count,
      })),
    })
  }

  function saveTtl(event: FormEvent) {
    event.preventDefault()
    patch.mutate({ ttl: ttlDuration(Number(ttlDays)) }, { onSuccess: () => setTtlDays('') })
  }

  return (
    <section className="cluster">
      <p>
        <Link to="/clusters">← Кластеры</Link>
      </p>
      <div className="heading">
        <h1>
          {cluster.name}{' '}
          <span className={`phase ${phaseTone(cluster.phase)}`}>{phaseLabel(cluster.phase)}</span>
        </h1>
        <div className="actions">
          {availableActions(cluster.phase).map((kind) => (
            <button
              key={kind}
              type="button"
              className={kind === 'delete' ? 'danger' : ''}
              disabled={action.isPending}
              onClick={() => run(kind)}
            >
              {ACTION_LABELS[kind]}
            </button>
          ))}
        </div>
      </div>
      {cluster.last_error && <p className="note bad">{cluster.last_error}</p>}
      {action.error && <ErrorNote error={action.error} />}

      <dl className="facts">
        <dt>Провайдер</dt>
        <dd>{cluster.provider}</dd>
        <dt>Kubernetes</dt>
        <dd>{cluster.k8s_version}</dd>
        <dt>Адрес API</dt>
        <dd>{cluster.api_endpoint ?? '—'}</dd>
        <dt>Стоимость</dt>
        <dd>
          {cluster.estimated_cost
            ? `${money(cluster.estimated_cost.amount, cluster.estimated_cost.currency)} ${periodLabel(cluster.estimated_cost.period)}`
            : '—'}
        </dd>
        <dt>Создан</dt>
        <dd>
          {dateTime(cluster.created_at)}, {cluster.created_by}
        </dd>
        <dt>Срок жизни до</dt>
        <dd>{dateTime(cluster.ttl_expires_at)}</dd>
      </dl>

      {!gone && (
        <>
          <div className="card">
            <h2>Доступ</h2>
            {cluster.kubeconfig_issued ? (
              <p className="hint">Файл kubeconfig уже выдан. Повторно он не выдаётся.</p>
            ) : (
              <>
                <p className="hint">
                  Файл kubeconfig выдаётся один раз. Сохраните его: получить повторно нельзя.
                </p>
                <button
                  type="button"
                  disabled={cluster.phase !== 'ready' || kubeconfig.isPending}
                  onClick={() =>
                    kubeconfig.mutate(undefined, {
                      onSuccess: (text) => download(`${cluster.name}.kubeconfig`, text),
                    })
                  }
                >
                  Получить kubeconfig
                </button>
              </>
            )}
            {kubeconfig.error && <ErrorNote error={kubeconfig.error} />}
          </div>

          <div className="card">
            <h2>Узлы</h2>
            <form onSubmit={scale}>
              {cluster.node_pools.map((pool) => (
                <label key={pool.name}>
                  Пул {pool.name} ({pool.flavor}), готово {pool.ready} из {pool.count}
                  <input
                    type="number"
                    min={0}
                    value={counts[pool.name] ?? pool.count}
                    onChange={(event) =>
                      setCounts({ ...counts, [pool.name]: Number(event.target.value) })
                    }
                  />
                </label>
              ))}
              <div className="buttons">
                <button type="submit" disabled={cluster.phase !== 'ready' || patch.isPending}>
                  Изменить число узлов
                </button>
              </div>
            </form>
          </div>

          <div className="card">
            <h2>Срок жизни</h2>
            <form onSubmit={saveTtl}>
              <label>
                Удалить через, суток
                <input
                  type="number"
                  min={1}
                  value={ttlDays}
                  onChange={(event) => setTtlDays(event.target.value)}
                  required
                />
              </label>
              <div className="buttons">
                <button type="submit" disabled={patch.isPending}>
                  Задать срок
                </button>
                {cluster.ttl_expires_at && (
                  <button
                    type="button"
                    disabled={patch.isPending}
                    onClick={() => patch.mutate({ ttl: null })}
                  >
                    Убрать срок
                  </button>
                )}
              </div>
            </form>
            {patch.error && <ErrorNote error={patch.error} />}
          </div>

          <div className="card">
            <h2>Расписание сна</h2>
            {schedule.isPending && <p className="muted">Загрузка…</p>}
            {schedule.error && <ErrorNote error={schedule.error} />}
            {schedule.isSuccess && (
              <ScheduleEditor
                // Форма заполняется заново, когда сервис вернул сохранённое расписание.
                key={schedule.data?.set_at ?? 'none'}
                schedule={schedule.data}
                saving={saveSchedule.isPending}
                onSave={(body) => saveSchedule.mutate(body)}
              />
            )}
            {saveSchedule.error && <ErrorNote error={saveSchedule.error} />}
          </div>
        </>
      )}

      <div className="card">
        <h2>История</h2>
        {events.error && <ErrorNote error={events.error} />}
        {events.data && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Когда</th>
                  <th>Событие</th>
                  <th>Причина</th>
                </tr>
              </thead>
              <tbody>
                {events.data.items.map((event) => (
                  <tr key={event.id}>
                    <td>{dateTime(event.at)}</td>
                    <td>{eventLabel(event.type)}</td>
                    <td>{reasonLabel(event.reason)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
