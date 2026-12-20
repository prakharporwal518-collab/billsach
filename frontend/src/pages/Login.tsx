import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { ErrorBox } from '../components/ui'

export default function Login({ admin }: { admin?: boolean }) {
  const { t, lang } = useI18n()
  const hi = lang === 'hi'
  const { login } = useAuth()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState<any>(null), [busy, setBusy] = useState(false)
  const submit = async (e: any) => {
    e.preventDefault(); setErr(null); setBusy(true)
    try {
      const r = await api(`/api/auth/${mode}`, { body: { email, password: pw } })
      if (admin && r.role !== 'admin') throw new Error(hi ? 'यह एडमिन खाता नहीं है' : 'This is not an admin account')
      await login(r.token)
      nav(admin ? '/admin' : sp.get('next') || '/planner')
    } catch (e) { setErr(e) } finally { setBusy(false) }
  }
  return <div className="space-y-4 max-w-md mx-auto">
    <h1 className="text-2xl font-bold text-teal-900">{admin ? 'Admin login' : mode === 'login' ? t('login') : t('register')}</h1>
    {!admin && <p className="muted">{hi ? 'योजना सहेजने के लिए खाता चाहिए। बिल जाँच और खर्च तुलना बिना लॉगिन के चलती है।' : 'An account is needed only to save plans. Bill Check and cost comparison work without login.'}</p>}
    <form className="card space-y-3" onSubmit={submit}>
      <label className="block"><span className="label">{t('email')}</span><input className="field" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label className="block"><span className="label">{t('password')}</span><input className="field" type="password" minLength={8} required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={pw} onChange={e => setPw(e.target.value)} />
        {mode === 'register' && <span className="text-xs text-black/55">{hi ? 'कम से कम 8 अक्षर' : 'At least 8 characters'}</span>}</label>
      {err && <ErrorBox error={err} />}
      <button className="btn-primary w-full" disabled={busy}>{mode === 'login' ? t('login') : t('register')}</button>
      {!admin && <button type="button" className="text-teal-700 underline w-full min-h-10" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
        {mode === 'login' ? (hi ? 'नया खाता बनाएँ' : 'New here? Create an account') : (hi ? 'पहले से खाता है? लॉगिन करें' : 'Have an account? Login')}</button>}
    </form>
  </div>
}
