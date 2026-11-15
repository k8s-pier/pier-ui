import { useState } from 'react'
import { useCosts } from '../api/cluster-hooks'
import { ErrorNote } from '../components/ErrorNote'
import { money, monthBounds } from '../format'
import { useTenant } from '../tenant'

function currentMonth(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

const hours = (value: number) =>
  new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(value)

export function CostsPage() {
  const tenant = useTenant()
  const [month, setMonth] = useState(currentMonth)
  const { from, to } = monthBounds(month)
  const costs = useCosts(tenant, from, to)
  const report = costs.data

  return (
    <section>
      <div className="heading">
        <h1>Стоимость команды {tenant}</h1>
        <label className="inline">
          Месяц
          <input
            type="month"
            value={month}
            onChange={(event) => event.target.value && setMonth(event.target.value)}
          />
        </label>
      </div>
      {costs.isPending && <p className="muted">Загрузка…</p>}
      {costs.error && <ErrorNote error={costs.error} />}
      {report && (
        <>
          <div className="tiles">
            <div className="tile">
              <span className="muted">Потрачено</span>
              <strong>{money(report.total, report.currency)}</strong>
            </div>
            <div className="tile">
              <span className="muted">Сэкономлено расписанием сна</span>
              <strong>{money(report.saved.by_schedule, report.currency)}</strong>
            </div>
            <div className="tile">
              <span className="muted">Сэкономлено ручным сном</span>
              <strong>{money(report.saved.by_manual_sleep, report.currency)}</strong>
            </div>
            <div className="tile">
              <span className="muted">Сэкономлено сроком жизни</span>
              <strong>{money(report.saved.by_ttl, report.currency)}</strong>
            </div>
          </div>
          {report.clusters.length === 0 ? (
            <p className="note">За этот месяц кластеров не было.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Кластер</th>
                    <th>Работал, ч</th>
                    <th>Спал, ч</th>
                    <th>Стоимость</th>
                    <th>Экономия</th>
                  </tr>
                </thead>
                <tbody>
                  {report.clusters.map((line) => (
                    <tr key={line.id}>
                      <td>{line.name}</td>
                      <td>{hours(line.hours_running)}</td>
                      <td>{hours(line.hours_sleeping)}</td>
                      <td>{money(line.cost, report.currency)}</td>
                      <td>{money(line.saved, report.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="hint">
            Расчёт по каталогу цен провайдера, не является счётом. В отчёт входят и удалённые
            кластеры.
          </p>
        </>
      )}
    </section>
  )
}
