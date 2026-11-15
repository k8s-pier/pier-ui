import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/context'
import { Layout } from './components/Layout'
import { ClusterPage } from './pages/ClusterPage'
import { ClustersPage } from './pages/ClustersPage'
import { CostsPage } from './pages/CostsPage'
import { CreateClusterPage } from './pages/CreateClusterPage'
import { QuotaPage } from './pages/QuotaPage'

export function App() {
  const auth = useAuth()

  if (auth.status === 'loading') return <p className="center muted">Загрузка…</p>
  if (!auth.user) {
    return (
      <div className="center">
        <h1>Pier</h1>
        <p className="muted">Кластеры Kubernetes для вашей команды</p>
        {auth.error && (
          <p className="note bad" role="alert">
            Не удалось войти: {auth.error}
          </p>
        )}
        <button type="button" className="primary" onClick={auth.login}>
          Войти
        </button>
      </div>
    )
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/clusters" element={<ClustersPage />} />
        <Route path="/clusters/new" element={<CreateClusterPage />} />
        <Route path="/clusters/:id" element={<ClusterPage />} />
        <Route path="/quota" element={<QuotaPage />} />
        <Route path="/costs" element={<CostsPage />} />
        <Route path="*" element={<Navigate to="/clusters" replace />} />
      </Route>
    </Routes>
  )
}
