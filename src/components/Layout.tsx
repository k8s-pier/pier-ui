import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useMe } from '../api/hooks'
import { useAuth } from '../auth/context'
import { TenantContext } from '../tenant'
import { ErrorNote } from './ErrorNote'

const STORAGE_KEY = 'pier.tenant'

function remembered(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

/** Шапка с выбором тенанта и разделами. Страницы получают тенант из контекста. */
export function Layout() {
  const auth = useAuth()
  const me = useMe()
  const [chosen, setChosen] = useState<string | null>(remembered)

  const tenants = me.data?.tenants ?? []
  const tenant = chosen && tenants.includes(chosen) ? chosen : (tenants[0] ?? null)

  function choose(next: string) {
    setChosen(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Хранилище недоступно: выбор действует до перезагрузки страницы.
    }
  }

  return (
    <div className="shell">
      <header className="topbar">
        <span className="brand">Pier</span>
        <nav>
          <NavLink to="/clusters">Кластеры</NavLink>
          <NavLink to="/quota">Квота</NavLink>
          <NavLink to="/costs">Стоимость</NavLink>
        </nav>
        <div className="spacer" />
        {tenants.length > 0 && (
          <label className="tenant">
            Команда
            <select value={tenant ?? ''} onChange={(event) => choose(event.target.value)}>
              {tenants.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        <span className="who">{auth.user?.name}</span>
        <button type="button" className="quiet" onClick={auth.logout}>
          Выйти
        </button>
      </header>
      <main>
        {me.isPending && <p className="muted">Загрузка…</p>}
        {me.error && <ErrorNote error={me.error} />}
        {me.data && !tenant && (
          <p className="note">У вас нет ни одной команды. Обратитесь к администратору платформы.</p>
        )}
        {tenant && (
          <TenantContext.Provider value={tenant}>
            <Outlet />
          </TenantContext.Provider>
        )}
      </main>
    </div>
  )
}
