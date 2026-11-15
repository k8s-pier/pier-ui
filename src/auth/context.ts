import { createContext, useContext } from 'react'

export interface AuthState {
  status: 'loading' | 'ready' | 'failed'
  error: string | null
  user: { name: string } | null
  login: () => void
  logout: () => void
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth вызван вне AuthProvider')
  return value
}
