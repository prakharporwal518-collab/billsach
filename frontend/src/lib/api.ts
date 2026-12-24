export class ApiError extends Error { status: number; constructor(m: string, s: number) { super(m); this.status = s } }
export function getToken() { return localStorage.getItem('bs_token') }
export function setToken(t: string | null) { t ? localStorage.setItem('bs_token', t) : localStorage.removeItem('bs_token') }

const isHi = () => (localStorage.getItem('bs_lang') || 'hi') === 'hi'
// The server answers in English. These are the messages a patient can meet, in Hindi.
const HI: Record<string, string> = {
  'Wrong email or password': 'ईमेल या पासवर्ड गलत है',
  'Account already exists': 'इस ईमेल से खाता पहले से बना है। लॉगिन करें।',
  'Too many requests, please wait a minute': 'बहुत सारे अनुरोध हो गए। एक मिनट रुककर फिर कोशिश करें।',
  'Please upload a JPG, PNG, WEBP or PDF': 'कृपया JPG, PNG, WEBP या PDF फ़ाइल डालें',
  'Could not read the image. Please upload a JPG, PNG or PDF.': 'तस्वीर पढ़ी नहीं जा सकी। कृपया JPG, PNG या PDF डालें।',
  'Could not open this PDF. It may be damaged or password-protected. Please upload a photo instead.': 'यह PDF नहीं खुली। शायद खराब है या पासवर्ड लगा है। इसकी जगह फ़ोटो डालें।',
  'This photo is too large to read. Please take it at a lower resolution.': 'यह फ़ोटो बहुत बड़ी है। कम रेज़ोल्यूशन में फ़ोटो लें।',
  'PDF has more than 10 pages': 'PDF में 10 से ज़्यादा पेज हैं',
  'The file is empty. Please choose it again.': 'फ़ाइल खाली है। कृपया दोबारा चुनें।',
  'File too large (max 5 MB)': 'फ़ाइल 5 MB से बड़ी है',
  'Unknown treatment or city': 'यह इलाज या शहर हमारी सूची में नहीं है',
  'Unknown specialty or city': 'यह विभाग या शहर हमारी सूची में नहीं है',
  'Unknown city': 'यह शहर हमारी सूची में नहीं है',
  'Please give consent before saving health information': 'स्वास्थ्य जानकारी सहेजने से पहले सहमति दें',
  'Plan not found': 'योजना नहीं मिली',
}
function message(detail: any, status: number): string {
  const hi = isHi()
  if (status === 401 && detail !== 'Wrong email or password') return hi ? 'आपका लॉगिन समाप्त हो गया है। कृपया फिर से लॉगिन करें।' : 'Your login has expired. Please log in again.'
  if (typeof detail === 'string') return (hi && HI[detail]) || detail
  if (Array.isArray(detail)) {  // form errors: say which box, never show raw JSON
    const field = String([...(detail[0]?.loc || [])].reverse().find((x: any) => typeof x === 'string') || '')
    if (field === 'email') return hi ? 'कृपया सही ईमेल लिखें' : 'Please enter a valid email address'
    if (field === 'password') return hi ? 'पासवर्ड कम से कम 8 अक्षर का होना चाहिए' : 'The password must be at least 8 characters'
    return hi ? 'कुछ जानकारी सही नहीं है। संख्याएँ और खाली खाने जाँचकर फिर कोशिश करें।' : 'Some details are not valid. Check the numbers and empty boxes, then try again.'
  }
  return hi ? 'सर्वर से जवाब नहीं मिला। थोड़ी देर बाद फिर कोशिश करें।' : 'The server did not answer. Please try again in a moment.'
}

export async function api<T = any>(path: string, opts: { method?: string; body?: any; form?: FormData } = {}): Promise<T> {
  const headers: Record<string, string> = {}
  const tok = getToken()
  if (tok) headers.Authorization = `Bearer ${tok}`
  let body: any
  if (opts.form) body = opts.form
  else if (opts.body !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.body) }
  let r: Response
  try { r = await fetch(path, { method: opts.method || (body ? 'POST' : 'GET'), headers, body }) }
  catch { throw new ApiError(isHi() ? 'इंटरनेट नहीं मिला। कनेक्शन जाँचकर फिर कोशिश करें।' : 'Network error. Please check your connection.', 0) }
  if (!r.ok) {
    let detail: any
    try { detail = (await r.json()).detail } catch {}
    if (r.status === 401 && tok && path !== '/api/auth/login') { setToken(null); window.dispatchEvent(new Event('bs-expired')) }  // AuthProvider shows the login step
    throw new ApiError(message(detail, r.status), r.status)
  }
  const ct = r.headers.get('content-type') || ''
  return (ct.includes('json') ? r.json() : r.text()) as Promise<T>
}
