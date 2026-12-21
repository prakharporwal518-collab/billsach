import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import { useI18n } from '../lib/i18n'
import { Icon, useMeta } from './ui'
import { useAuth } from '../lib/auth'

export default function Layout() {
  const { t, lang, setLang } = useI18n()
  const { meta } = useMeta()
  const { user } = useAuth()
  const loc = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  if (loc.pathname.startsWith('/admin')) return <AdminShell />
  const nav: [string, string, string][] = [['/', 'home', 'home'], ['/bill', 'bill', 'checkBill'], ['/plan', 'route', 'planTreatment'], ['/planner', 'cal', 'plans']]
  return <div className="min-h-dvh flex flex-col pb-20 md:pb-0">
    {meta?.placeholder && <div className="bg-saffron text-white text-sm font-semibold px-4 py-2 text-center" role="status">{meta.sources.some((x: any) => x.name === 'cghs_rates' && x.is_placeholder) ? t('placeholder') : t('placeholderHosp')}</div>}
    <header className="bg-teal-900 text-white sticky top-0 z-[1000]">
      <div className="max-w-3xl mx-auto px-3 h-14 flex items-center gap-2">
        <Link to="/" className="flex items-center gap-2 font-bold text-xl display"><img src="/favicon.svg" alt="" className="w-7 h-7" />BillSach</Link>
        <div className="flex-1" />
        <Link to="/discover?emergency=1" className="chip bg-alarm text-white py-1.5 px-3 text-sm min-h-9" aria-label={t('emergency')}><Icon name="phone" className="w-4 h-4 min-[400px]:mr-1" /><span className="hidden min-[400px]:inline">{t('emergency')}</span> 108</Link>
        <button className="chip bg-white/15 py-1.5 px-3 text-sm min-h-9" onClick={() => setLang(lang === 'en' ? 'hi' : 'en')} aria-label="Switch language">{lang === 'en' ? 'हिंदी' : 'English'}</button>
        <Link to={user ? '/account' : '/login'} aria-label={t('login')} className="p-1"><Icon name="user" /></Link>
      </div>
    </header>
    <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-5"><Outlet /></main>
    <footer className="max-w-3xl mx-auto px-4 py-6 text-xs text-black/55 space-y-1">
      <p>{t('notDiagnosis')} {t('privateNote')}</p>
      <p className="flex gap-3 flex-wrap"><Link className="underline" to="/transparency">{t('transparency')}</Link><Link className="underline" to="/discover">{t('findHospital')}</Link>{user?.role === 'admin' && <Link className="underline" to="/admin">{t('admin')}</Link>}<Link className="underline" to="/admin/login">Admin login</Link></p>
    </footer>
    <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-rule grid grid-cols-4 z-[1000]" aria-label="Main">
      {nav.map(([to, icon, key]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex flex-col items-center justify-center gap-0.5 py-2 min-h-14 text-[0.8rem] leading-tight text-center ${isActive ? 'text-teal-900 font-bold shadow-[inset_0_3px_0_var(--color-saffron)]' : 'text-black/60'}`}>
        <Icon name={icon} className="w-6 h-6" />{t(key as any)}</NavLink>)}
    </nav>
  </div>
}


// Healthcare administrators get their own shell: no patient menu, emergency chip or language toggle; a clear
// "Admin" mark so it never looks like the patient app; and a way back to it.
function AdminShell() {
  const { user, logout } = useAuth()
  const nav = useNavigate()
  return <div className="min-h-dvh flex flex-col bg-[#f1efe9]">
    <header className="bg-ink text-white sticky top-0 z-[1000] border-b-4 border-saffron">
      <div className="max-w-5xl mx-auto px-4 h-14 flex items-center gap-3">
        <Link to="/admin" className="flex items-center gap-2 font-bold text-lg display"><img src="/favicon.svg" alt="" className="w-7 h-7" />BillSach</Link>
        <span className="chip bg-saffron text-teal-950">Admin</span>
        <div className="flex-1" />
        <Link to="/" className="text-sm underline min-h-11 inline-flex items-center whitespace-nowrap">Patient app</Link>
        {user && <button className="text-sm font-semibold bg-white/15 rounded-[10px] px-3 min-h-10" onClick={() => { logout(); nav('/admin/login') }}>Logout</button>}
      </div>
    </header>
    <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-6"><Outlet /></main>
    <footer className="max-w-5xl mx-auto w-full px-4 py-5 text-xs text-black/55">Enter only verified information and name the source. Missing means "Not available".</footer>
  </div>
}
