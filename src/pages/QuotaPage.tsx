import type { Resources } from '../api/client'
import { useQuota } from '../api/hooks'
import { ErrorNote } from '../components/ErrorNote'
import { RESOURCE_LABELS } from '../format'
import { useTenant } from '../tenant'

const ORDER: Array<keyof Resources> = [
  'clusters',
  'vcpu',
  'ram_gb',
  'disk_gb',
  'load_balancers',
  'public_ips',
]

export function QuotaPage() {
  const tenant = useTenant()
  const quota = useQuota(tenant)

  return (
    <section>
      <h1>Квота команды {tenant}</h1>
      {quota.isPending && <p className="muted">Загрузка…</p>}
      {quota.error && <ErrorNote error={quota.error} />}
      {quota.data && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Ресурс</th>
                <th>Занято</th>
                <th>Забронировано</th>
                <th>Свободно</th>
                <th>Предел</th>
                <th aria-label="Доля" />
              </tr>
            </thead>
            <tbody>
              {ORDER.map((key) => {
                const limit = quota.data.limit[key] ?? 0
                const committed = quota.data.committed[key] ?? 0
                const reserved = quota.data.reserved[key] ?? 0
                const used = committed + reserved
                const share = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0
                return (
                  <tr key={key}>
                    <td>{RESOURCE_LABELS[key]}</td>
                    <td>{committed}</td>
                    <td>{reserved}</td>
                    <td>{quota.data.available[key] ?? 0}</td>
                    <td>{limit}</td>
                    <td className="meter-cell">
                      <div
                        className={`meter ${share >= 90 ? 'bad' : ''}`}
                        role="meter"
                        aria-label={`${RESOURCE_LABELS[key]}: занято ${share}%`}
                        aria-valuenow={share}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <span style={{ width: `${share}%` }} />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="hint">
        Забронировано: ресурсы кластеров, которые ещё создаются или меняются. Предел выдаёт
        администратор платформы.
      </p>
    </section>
  )
}
