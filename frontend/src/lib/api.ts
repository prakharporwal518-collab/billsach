export class ApiError extends Error { status: number; constructor(m: string, s: number) { super(m); this.status = s } }
export function getToken() { return localStorage.getItem('bs_token') }
export function setToken(t: string | null) { t ? localStorage.setItem('bs_token', t) : localStorage.removeItem('bs_token') }
export async function api<T = any>(path: string, opts: { method?: string; body?: any; form?: FormData } = {}): Promise<T> {
  const headers: Record<string, string> = {}
  const tok = getToken()
  if (tok) headers.Authorization = `Bearer ${tok}`
  let body: any
  if (opts.form) body = opts.form
  else if (opts.body !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.body) }
  let r: Response
  try { r = await fetch(path, { method: opts.method || (body ? 'POST' : 'GET'), headers, body }) }
  catch { throw new ApiError('Network error. Please check your connection.', 0) }
  if (!r.ok) {
    let msg = r.statusText
    try { const j = await r.json(); msg = typeof j.detail === 'string' ? j.detail : JSON.stringify(j.detail) } catch {}
    throw new ApiError(msg, r.status)
  }
  const ct = r.headers.get('content-type') || ''
  return (ct.includes('json') ? r.json() : r.text()) as Promise<T>
}
