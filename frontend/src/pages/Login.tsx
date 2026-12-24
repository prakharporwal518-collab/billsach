import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { ErrorBox, Icon, PageHero } from '../components/ui'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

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
      const next = sp.get('next') || ''
      nav(admin ? '/admin' : /^\/(?!\/)/.test(next) ? next : '/planner')  // only paths inside this site
    } catch (e) { setErr(e) } finally { setBusy(false) }
  }
  const points = hi ? ['बिल जाँच और खर्च तुलना बिना लॉगिन के चलती है', 'बिल की तस्वीर कभी सहेजी नहीं जाती', 'कभी भी अपना सारा डेटा हमेशा के लिए मिटा सकते हैं']
    : ['Bill Check and cost comparison work without login', 'Bill images are never stored', 'You can permanently delete all your data at any time']
  return <div className="space-y-5 max-w-md mx-auto">
    <PageHero icon="user" title={<>{admin ? 'Admin login' : mode === 'login' ? t('login') : t('register')}</>} sub={<>{admin ? 'For the person who maintains BillSach data.' : hi ? 'खाता केवल योजना, बजट और रिमाइंडर सहेजने के लिए चाहिए।' : 'You need an account only to save plans, budgets and reminders.'}</>} />
    <form className="card p-0 overflow-hidden" onSubmit={submit}>
      <div className={`h-1.5 ${admin ? 'bg-teal-900' : 'bg-saffron'}`} />
      <div className="p-4 space-y-4">
        {!admin && <Tabs value={mode} onValueChange={v => { setMode(v as 'login' | 'register'); setErr(null) }}>
          <TabsList className="w-full" aria-label={hi ? 'लॉगिन या नया खाता' : 'Login or new account'}>
            <TabsTrigger value="login">{t('login')}</TabsTrigger>
            <TabsTrigger value="register">{hi ? 'नया खाता बनाएँ' : 'Create account'}</TabsTrigger>
          </TabsList></Tabs>}
        <label className="block"><span className="label">{t('email')}</span><input className="field" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label className="block"><span className="label">{t('password')}</span><input className="field" type="password" minLength={mode === 'register' ? 8 : undefined} required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={pw} onChange={e => setPw(e.target.value)} aria-describedby={mode === 'register' ? 'pwhint' : undefined} />
          {mode === 'register' && <span id="pwhint" className="block text-sm text-black/60 mt-1">{hi ? 'कम से कम 8 अक्षर' : 'At least 8 characters'}</span>}</label>
        {err && <ErrorBox error={err} />}
        <button className={`${mode === 'register' ? 'btn-accent' : 'btn-primary'} w-full`} disabled={busy}>{busy ? (hi ? 'रुकिए…' : 'Please wait…') : mode === 'login' ? t('login') : t('register')}</button>
      </div>
    </form>
    {!admin && <ul className="space-y-2 text-black/75">{points.map(x => <li key={x} className="flex gap-3 items-start"><Icon name="shield" className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" /><span>{x}</span></li>)}</ul>}
  </div>
}
