import { createContext, useContext } from 'react'

/** Тенант, с которым сейчас работает пользователь. */
export const TenantContext = createContext<string | null>(null)

export function useTenant(): string {
  const value = useContext(TenantContext)
  if (!value) throw new Error('useTenant вызван вне выбранного тенанта')
  return value
}
