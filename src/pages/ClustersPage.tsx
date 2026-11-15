import { Link } from 'react-router-dom'
import type { Cluster } from '../api/client'
import { useClusterAction, useClusters, type ClusterAction } from '../api/hooks'
import { ErrorNote } from '../components/ErrorNote'
import {
  ACTION_LABELS,
  availableActions,
  dateTime,
  money,
  nodesSummary,
  periodLabel,
  phaseLabel,
  phaseTone,
} from '../format'
import { useTenant } from '../tenant'

export function ClustersPage() {
  const tenant = useTenant()
  const clusters = useClusters(tenant)
  const action = useClusterAction(tenant)

  function run(cluster: Cluster, kind: ClusterAction) {
    if (kind === 'delete' && !window.confirm(`Удалить кластер ${cluster.name}? Это необратимо.`)) {
      return
    }
    action.mutate({ id: cluster.id, action: kind })
  }

  return (
    <section>
      <div className="heading">
        <h1>Кластеры</h1>
        <Link className="button primary" to="/clusters/new">
          Создать кластер
        </Link>
      </div>
      {action.error && <ErrorNote error={action.error} />}
      {clusters.error && <ErrorNote error={clusters.error} />}
      {clusters.isPending && <p className="muted">Загрузка…</p>}
      {clusters.data && clusters.data.items.length === 0 && (
        <p className="note">В команде {tenant} пока нет кластеров.</p>
      )}
      {clusters.data && clusters.data.items.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Имя</th>
                <th>Состояние</th>
                <th>Узлы</th>
                <th>Версия</th>
                <th>Стоимость</th>
                <th>Срок жизни до</th>
                <th aria-label="Действия" />
              </tr>
            </thead>
            <tbody>
              {clusters.data.items.map((cluster) => (
                <tr key={cluster.id}>
                  <td>
                    <Link to={`/clusters/${cluster.id}`}>
                      <strong>{cluster.name}</strong>
                    </Link>
                    <div className="muted small">{cluster.provider}</div>
                  </td>
                  <td>
                    <span className={`phase ${phaseTone(cluster.phase)}`}>
                      {phaseLabel(cluster.phase)}
                    </span>
                    {cluster.last_error && (
                      <div className="small bad-text">{cluster.last_error}</div>
                    )}
                  </td>
                  <td>{nodesSummary(cluster)}</td>
                  <td>{cluster.k8s_version}</td>
                  <td>
                    {cluster.estimated_cost
                      ? `${money(cluster.estimated_cost.amount, cluster.estimated_cost.currency)} ${periodLabel(cluster.estimated_cost.period)}`
                      : '—'}
                  </td>
                  <td>{dateTime(cluster.ttl_expires_at)}</td>
                  <td className="actions">
                    {availableActions(cluster.phase).map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        className={kind === 'delete' ? 'danger' : ''}
                        disabled={action.isPending}
                        onClick={() => run(cluster, kind)}
                      >
                        {ACTION_LABELS[kind]}
                      </button>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
