import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, getToken, setToken } from './api'
type User = { id: number; email: string; role: string; has_profile: boolean } | null
const Ctx = createContext<{ user: User; ready: boolean; refresh: () => Promise<void>; login: (tok: string) => Promise<void>; logout: () => void }>(null as any)
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User>(null)
  const [ready, setReady] = useState(false)
  const refresh = async () => { if (!getToken()) return setUser(null); try { setUser(await api('/api/auth/me')) } catch { setToken(null); setUser(null) } }
  useEffect(() => { refresh().finally(() => setReady(true)) }, [])
  return <Ctx.Provider value={{ user, ready, refresh, login: async t => { setToken(t); await refresh() }, logout: () => { setToken(null); setUser(null) } }}>{children}</Ctx.Provider>
}
export const useAuth = () => useContext(Ctx)
