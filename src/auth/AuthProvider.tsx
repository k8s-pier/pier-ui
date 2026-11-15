import { UserManager, WebStorageStateStore, type User } from 'oidc-client-ts'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { configureAuth } from '../api/client'
import { config } from '../config'
import { AuthContext, type AuthState } from './context'

/**
 * Вход через поставщика удостоверений платформы: OIDC, код авторизации с PKCE.
 * Токен хранится в sessionStorage вкладки и обновляется по токену обновления.
 */
const manager = new UserManager({
  authority: config.oidcAuthority,
  client_id: config.oidcClientId,
  redirect_uri: `${window.location.origin}/callback`,
  post_logout_redirect_uri: `${window.location.origin}/`,
  response_type: 'code',
  scope: config.oidcScope,
  automaticSilentRenew: true,
  userStore: new WebStorageStateStore({ store: window.sessionStorage }),
})

function displayName(user: User): string {
  const profile = user.profile
  return String(profile.preferred_username || profile.name || profile.sub)
}

// Обмен кода на токен выполняется один раз, даже если компонент смонтирован дважды.
let callback: Promise<User | null> | null = null

async function restore(): Promise<User | null> {
  if (window.location.pathname === '/callback') {
    callback ??= manager.signinCallback().then((user) => user ?? null)
    const user = await callback
    window.history.replaceState({}, '', (user?.state as string | undefined) || '/')
    return user
  }
  const user = await manager.getUser()
  return user && !user.expired ? user : null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    restore()
      .then((restored) => {
        if (cancelled) return
        setUser(restored)
        setStatus('ready')
      })
      .catch((reason: unknown) => {
        if (cancelled) return
        setError(reason instanceof Error ? reason.message : String(reason))
        setStatus('failed')
      })
    const loaded = (next: User) => setUser(next)
    const unloaded = () => setUser(null)
    manager.events.addUserLoaded(loaded)
    manager.events.addUserUnloaded(unloaded)
    manager.events.addSilentRenewError(unloaded)
    return () => {
      cancelled = true
      manager.events.removeUserLoaded(loaded)
      manager.events.removeUserUnloaded(unloaded)
      manager.events.removeSilentRenewError(unloaded)
    }
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      status,
      error,
      user: user ? { name: displayName(user) } : null,
      login: () =>
        void manager.signinRedirect({ state: window.location.pathname + window.location.search }),
      logout: () => void manager.signoutRedirect(),
    }),
    [status, error, user],
  )
  // Запросы уходят только после того, как источник токена настроен.
  configureAuth(
    () => user?.access_token ?? null,
    () => void manager.removeUser(),
  )
  // Пока вход не разобран, дочерние компоненты не показываются: маршрутизатор должен
  // стартовать уже с адреса, на который пользователь шёл до входа, а не с /callback.
  if (status === 'loading') return <p className="center muted">Загрузка…</p>
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
