import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { upcoming } from './Planner'
import { useI18n } from '../lib/i18n'
import { inr } from '../lib/format'
import { BenchmarkBar, Icon } from '../components/ui'

/** One real line from the synthetic knee bill, checked live against CGHS — the product shown, not described. */
function Specimen() {
  const { lang } = useI18n()
  const hi = lang === 'hi'
  const [row, setRow] = useState<any>(null)
  useEffect(() => {
    api('/api/bill/samples').then(async (ss: any[]) => {
      const s = ss.find(x => x.rows?.length) ; if (!s) return
      const r = await api('/api/bill/check', { body: { rows: [s.rows[0]], city: s.city, category: s.category, ward: s.ward, lang } })
      if (r.rows?.[0]?.ratio != null) setRow(r.rows[0])
    }).catch(() => {})
  }, [lang])
  if (!row) return <div className="receipt h-[13.5rem]" aria-hidden />
  const tone = { green: 'text-ok', yellow: 'text-high', red: 'text-alarm' }[row.color as string] || 'text-ink'
  return <figure className="receipt">
    <figcaption className="text-sm text-black/60">{hi ? 'एक नमूना (काल्पनिक) बिल की पंक्ति, सरकारी दर से जाँची गई' : 'A line from a sample (made-up) bill, checked against the government rate'}</figcaption>
    <div className="flex justify-between items-baseline gap-3 mt-3">
      <p className="font-semibold leading-snug">{row.description}</p>
      <p className="num text-xl font-bold whitespace-nowrap">{inr(row.amount)}</p>
    </div>
    <BenchmarkBar ratio={row.ratio} color={row.color} animate />
    <div className="flex justify-between items-baseline gap-3 text-sm">
      <p>{hi ? 'सरकारी दर (CGHS)' : 'Government rate (CGHS)'} <span className="num font-semibold">{inr(row.benchmark)}</span></p>
      <p className={`num font-bold whitespace-nowrap ${tone}`}>{row.ratio}×</p>
    </div>
    <p className="text-xs text-black/55 mt-2">{hi ? 'स्रोत' : 'Source'}: {row.match?.source}, {row.match?.date}</p>
  </figure>
}

export default function Home() {
  const { t, lang } = useI18n()
  const hi = lang === 'hi'
  const { user } = useAuth()
  const [soon, setSoon] = useState<any[]>([])
  useEffect(() => { if (user) api('/api/plans').then(ps => setSoon(upcoming(ps, 48))).catch(() => {}) }, [user])
  const more: [string, string, string, string][] = [
    ['/assistant', 'mic', t('askAssistant'), t('askAssistantSub')],
    ['/discover', 'hospital', t('findHospital'), hi ? 'नक्शा, विभाग और तुलना' : 'Map, departments and comparison'],
  ]
  return <div className="space-y-7">
    {soon.length > 0 && <Link to="/planner" className="card block bg-saffron-100 border-saffron/40" role="status">
      <p className="font-bold flex items-center gap-2"><Icon name="cal" />{hi ? 'रिमाइंडर' : 'Reminder'}</p>
      {soon.map(r => <p key={r.id} className="text-sm">{new Date(r.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}: {r.title}</p>)}</Link>}
    <section className="pt-1 space-y-3">
      <h1 className="text-[2.15rem] leading-[1.05] text-teal-900 text-balance">{t('tagline')}</h1>
      <p className="text-black/70 max-w-[34ch]">{hi
        ? 'बिल की हर पंक्ति की तुलना सरकारी CGHS दर से, हर संख्या के स्रोत के साथ।'
        : 'Every line of a hospital bill, compared with the government CGHS rate, with the source of every number.'}</p>
    </section>
    <Specimen />
    <div className="grid gap-3">
      <Link to="/bill" className="btn-accent min-h-16 py-3 text-lg justify-start px-5 leading-tight"><Icon name="bill" className="w-6 h-6" /><span className="flex-1 text-left">{t('checkBill')}<span className="block text-sm font-normal text-teal-950/75">{t('checkBillSub')}</span></span></Link>
      <Link to="/plan" className="btn-primary min-h-16 py-3 text-lg justify-start px-5 leading-tight"><Icon name="route" className="w-6 h-6" /><span className="flex-1 text-left">{t('planTreatment')}<span className="block text-sm font-normal text-white/75">{t('planTreatmentSub')}</span></span></Link>
    </div>
    <ul className="border-y border-rule divide-y divide-rule">
      {more.map(([to, icon, title, sub]) => <li key={to}><Link to={to} className="flex items-center gap-4 py-4 min-h-16">
        <Icon name={icon} className="w-6 h-6 text-teal-700 shrink-0" />
        <span className="flex-1"><span className="block font-semibold">{title}</span><span className="block text-sm text-black/60">{sub}</span></span></Link></li>)}
      <li><Link to="/discover?emergency=1" className="flex items-center gap-4 py-4 min-h-16">
        <Icon name="phone" className="w-6 h-6 text-alarm shrink-0" />
        <span className="flex-1"><span className="block font-semibold text-alarm">{t('emergency')}: 108 / 112</span><span className="block text-sm text-black/60">{hi ? 'एम्बुलेंस बुलाएँ, पास के अस्पताल देखें' : 'Call an ambulance, see nearby hospitals'}</span></span></Link></li>
    </ul>
    <section className="flex gap-3 text-sm text-black/70">
      <Icon name="shield" className="w-5 h-5 shrink-0 text-teal-700 mt-0.5" />
      <p>{hi ? 'हर खर्च के साथ स्रोत, तारीख और भरोसा दिखाया जाता है। सरकारी दर से अधिक होना गलत नहीं है: निजी अस्पताल कानूनी रूप से अधिक ले सकते हैं। हम निदान नहीं करते।'
        : 'Every cost shows its source, date and confidence. Being above the government rate is not wrongdoing: private hospitals may legally charge more. We never diagnose.'}</p>
    </section>
  </div>
}
