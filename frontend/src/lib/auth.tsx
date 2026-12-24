import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, getToken, setToken } from './api'
type User = { id: number; email: string; role: string; has_profile: boolean } | null
const Ctx = createContext<{ user: User; ready: boolean; refresh: () => Promise<void>; login: (tok: string) => Promise<void>; logout: () => void }>(null as any)
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User>(null)
  const [ready, setReady] = useState(false)
  const refresh = async () => { if (!getToken()) return setUser(null); try { setUser(await api('/api/auth/me')) } catch (e: any) { setUser(null); if (e?.status !== 401) setTimeout(refresh, 4000) } }  // server waking up or no internet: keep the login and try again
  useEffect(() => { const out = () => setUser(null); window.addEventListener('bs-expired', out); refresh().finally(() => setReady(true)); return () => window.removeEventListener('bs-expired', out) }, [])
  return <Ctx.Provider value={{ user, ready, refresh, login: async t => { setToken(t); await refresh() }, logout: () => { setToken(null); setUser(null) } }}>{children}</Ctx.Provider>
}
export const useAuth = () => useContext(Ctx)
