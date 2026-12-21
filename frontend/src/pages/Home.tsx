import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { upcoming } from './Planner'
import { useI18n } from '../lib/i18n'
import { inr } from '../lib/format'
import { BenchmarkBar, Icon, useMeta } from '../components/ui'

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
  const { meta } = useMeta()
  const [soon, setSoon] = useState<any[]>([])
  useEffect(() => { if (user) api('/api/plans').then(ps => setSoon(upcoming(ps, 48))).catch(() => {}) }, [user])
  const count = (name: string) => meta?.sources?.find((x: any) => x.name === name)?.rows
  const facts: [number | undefined, string][] = [
    [count('cghs_rates'), hi ? 'सरकारी CGHS दरें, स्रोत के साथ' : 'government CGHS rates, each with its source'],
    [count('hospitals'), hi ? 'अस्पताल, राष्ट्रीय निर्देशिका से' : 'hospitals from the national directory'],
  ]
  const features: [string, string, string, string][] = [
    ['/bill', 'bill', hi ? 'बिल जाँच' : 'Bill check', hi ? 'हर पंक्ति सरकारी CGHS दर से मिलाई जाती है, स्रोत और तारीख के साथ।' : 'Each line matched to the CGHS rate, with source and date.'],
    ['/plan', 'route', 'Ilaaj Yatra', hi ? 'इलाज, यात्रा, ठहरना, खाना और छूटी कमाई: पूरा खर्च।' : 'Treatment, travel, stay, food and lost wages: the whole cost.'],
    ['/discover', 'hospital', hi ? 'पास के अस्पताल' : 'Hospitals near you', hi ? 'विभाग, दूरी, सेवा और 24x7 इमरजेंसी से छाँटें।' : 'Filter by department, distance, service and 24x7 emergency.'],
    ['/assistant', 'chat', hi ? 'हिंदी और English' : 'Hindi and English', hi ? 'अपनी भाषा में लिखें या बोलें। सही विभाग का सुझाव मिलेगा।' : 'Type or speak in your language and get the right department.'],
  ]
  return <div className="space-y-8 md:space-y-12">
    {soon.length > 0 && <Link to="/planner" className="card block bg-saffron-100 border-saffron/40" role="status">
      <p className="font-bold flex items-center gap-2"><Icon name="cal" />{hi ? 'रिमाइंडर' : 'Reminder'}</p>
      {soon.map(r => <p key={r.id} className="text-sm">{new Date(r.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}: {r.title}</p>)}</Link>}

    <section className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:pt-6">
      <div className="space-y-5">
        <p className="inline-flex items-center gap-2 rounded-full bg-teal-50 border border-teal-100 text-teal-900 text-sm font-semibold px-3 py-1.5">
          <Icon name="pin" className="w-4 h-4 text-saffron" />{hi ? 'भोपाल, इंदौर, सीहोर, विदिशा और रायसेन के मरीज़ों के लिए' : 'For patients in Bhopal, Indore, Sehore, Vidisha and Raisen'}</p>
        <h1 className="text-[2.4rem] md:text-[3rem] lg:text-[3.6rem] leading-[1.02] text-teal-900 text-balance">{t('tagline')}</h1>
        <p className="text-lg text-black/70 max-w-[44ch]">{hi
          ? 'अस्पताल बिल की हर पंक्ति की तुलना सरकारी CGHS दर से करें, और इलाज के पूरे सफ़र का खर्च पहले से जानें।'
          : 'Compare every line of a hospital bill with the government CGHS rate, and know the cost of the whole treatment journey before you go.'}</p>
        <div className="grid gap-3 sm:flex sm:flex-wrap">
          <Link to="/bill" className="btn-accent min-h-14 px-6 text-lg"><Icon name="bill" />{t('checkBill')}</Link>
          <Link to="/plan" className="btn-ghost bg-white min-h-14 px-6 text-lg border-teal-900/30"><Icon name="route" />{t('planTreatment')}</Link>
        </div>
        <dl className="grid grid-cols-2 sm:flex sm:flex-wrap gap-x-8 gap-y-3 pt-2">{facts.filter(f => f[0]).map(([n, l]) =>
          <div key={l}><dt className="sr-only">{l}</dt><dd><span className="display num block text-3xl font-bold text-teal-900">{n!.toLocaleString('en-IN')}</span><span className="text-sm text-black/60">{l}</span></dd></div>)}</dl>
      </div>

      <div className="relative max-w-xl lg:max-w-none">
        <div className="absolute -inset-4 md:-inset-8 rounded-[2.5rem] bg-teal-50 rotate-[-2deg]" aria-hidden />
        <div className="relative rounded-2xl bg-white border border-rule shadow-[0_20px_50px_-20px_rgba(8,40,38,.35)] overflow-hidden">
          <div className="bg-teal-900 text-white px-4 h-11 flex items-center gap-2 text-sm font-semibold">
            <img src="/favicon.svg" alt="" className="w-5 h-5" />{hi ? 'बिल जाँच, लाइव' : 'Bill check, live'}</div>
          <div className="p-3 md:p-4 bg-cream"><Specimen /></div>
        </div>
      </div>
    </section>

    <section aria-labelledby="what" className="space-y-4">
      <h2 id="what" className="sr-only">{hi ? 'BillSach क्या करता है' : 'What BillSach does'}</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{features.map(([to, icon, title, body]) =>
        <li key={to}><Link to={to} className="card h-full flex gap-4 items-start hover:border-teal-700/40 transition-colors">
          <span className="w-12 h-12 rounded-full bg-teal-50 text-teal-800 grid place-items-center shrink-0"><Icon name={icon} /></span>
          <span><span className="block font-bold text-lg text-teal-900">{title}</span><span className="block text-black/65">{body}</span></span></Link></li>)}</ul>
    </section>

    <div className="grid gap-3 md:grid-cols-2">
      <Link to="/discover?emergency=1" className="card flex items-center gap-4 border-alarm/40">
        <span className="w-12 h-12 rounded-full bg-alarm/10 text-alarm grid place-items-center shrink-0"><Icon name="phone" /></span>
        <span className="flex-1"><span className="block font-bold text-alarm">{t('emergency')}: 108 / 112</span><span className="block text-sm text-black/60">{hi ? 'एम्बुलेंस बुलाएँ, पास के अस्पताल देखें' : 'Call an ambulance, see nearby hospitals'}</span></span></Link>
      <section className="card flex gap-4 items-start bg-sand/60">
        <span className="w-12 h-12 rounded-full bg-white text-teal-800 grid place-items-center shrink-0"><Icon name="shield" /></span>
        <p className="text-sm text-black/75">{hi ? 'हर खर्च के साथ स्रोत, तारीख और भरोसा दिखाया जाता है। सरकारी दर से अधिक होना गलत नहीं है: निजी अस्पताल कानूनी रूप से अधिक ले सकते हैं। हम निदान नहीं करते।'
          : 'Every cost shows its source, date and confidence. Being above the government rate is not wrongdoing: private hospitals may legally charge more. We never diagnose.'}</p>
      </section>
    </div>

    <p className="flex items-center gap-4 text-teal-900 font-semibold justify-center text-center">
      <span className="h-px flex-1 max-w-24 bg-rule" aria-hidden />{hi ? 'BillSach: भुगतान से पहले सच जानें' : 'BillSach: the truth before you pay'}<span className="h-px flex-1 max-w-24 bg-rule" aria-hidden /></p>
  </div>
}
