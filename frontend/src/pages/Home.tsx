import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { upcoming } from './Planner'
import { useI18n } from '../lib/i18n'
import { inr } from '../lib/format'
import { BenchmarkBar, Icon, useMeta } from '../components/ui'

/** Lines from the made-up knee bill, checked live against CGHS: one per colour, revealed one after another. */
function Specimen() {
  const { lang } = useI18n()
  const hi = lang === 'hi'
  const [rows, setRows] = useState<any[] | null>(null)
  useEffect(() => {
    api('/api/bill/samples').then(async (ss: any[]) => {
      const s = ss.find(x => x.rows?.length); if (!s) return
      const r = await api('/api/bill/check', { body: { rows: s.rows, city: s.city, category: s.category, ward: s.ward, lang } })
      const pick = ['yellow', 'red', 'green'].map(c => r.rows.find((o: any) => o.color === c && o.ratio != null)).filter(Boolean)
      if (pick.length) setRows(pick)
    }).catch(() => {})
  }, [lang])
  if (!rows) return <div className="receipt h-[19rem]" aria-hidden />
  const tone: Record<string, string> = { green: 'text-ok', yellow: 'text-high', red: 'text-alarm' }
  const word: Record<string, [string, string]> = { green: ['Close to the government rate', 'सरकारी दर के करीब'], yellow: ['Above government benchmark', 'सरकारी मानक से अधिक'], red: ['Well above government benchmark', 'सरकारी मानक से काफ़ी अधिक'] }
  return <figure className="receipt space-y-1">
    <figcaption className="text-sm text-black/60">{hi ? 'एक नमूना (काल्पनिक) बिल, सरकारी दर से जाँचा गया' : 'A sample (made-up) bill, checked against the government rate'}</figcaption>
    <ul className="divide-y divide-rule">{rows.map((row, k) => <li key={row.index} className="py-3 bs-rise" style={{ animationDelay: `${k * 0.35}s` }}>
      <div className="flex justify-between items-baseline gap-3">
        <p className="font-semibold leading-snug">{row.description}</p>
        <p className="num text-lg font-bold whitespace-nowrap">{inr(row.amount)}</p>
      </div>
      <BenchmarkBar ratio={row.ratio} color={row.color} animate fast />
      <div className="flex justify-between items-baseline gap-3 text-sm -mt-1">
        <p className={`font-semibold ${tone[row.color]}`}>{word[row.color][hi ? 1 : 0]}</p>
        <p className="whitespace-nowrap"><span className="text-black/60">CGHS</span> <span className="num font-semibold">{inr(row.benchmark)}</span> <b className={`num ${tone[row.color]}`}>{row.ratio}×</b></p>
      </div>
    </li>)}</ul>
    <p className="text-xs text-black/55">{hi ? 'स्रोत' : 'Source'}: {rows.map(r => r.match?.source).join('; ')}. {rows[0].match?.date}</p>
  </figure>
}

/** Three small drawings for the bill-check story. Plain strokes in the brand colours. */
function Step({ kind }: { kind: 'photo' | 'compare' | 'ask' }) {
  const c = 'stroke-teal-900', a = 'stroke-saffron'
  return <svg viewBox="0 0 96 72" className="w-16 h-12 md:w-24 md:h-18 shrink-0" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {kind === 'photo' && <><rect x="26" y="6" width="44" height="60" rx="7" className={c} /><path d="M36 22h24M36 32h24M36 42h14" className={c} /><path d="M58 46l6 6 12-14" className={a} /></>}
    {kind === 'compare' && <><path d="M10 26h56" className={a} strokeWidth="9" /><path d="M10 46h36" className={c} strokeWidth="9" /><path d="M46 14v44" className={c} strokeDasharray="3 5" /><circle cx="80" cy="26" r="8" className={a} /></>}
    {kind === 'ask' && <><path d="M14 14h56a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H38l-14 12v-12h-10a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8z" className={c} /><path d="M36 28a6 6 0 1 1 8 5.6c-1.5.6-2 1.6-2 3" className={a} /><path d="M42 43h.01" className={a} strokeWidth="4" /></>}
  </svg>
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
    [count('cghs_rates'), hi ? 'सरकारी CGHS दरें, स्रोत सहित' : 'government CGHS rates, with source'],
    [count('hospitals'), hi ? 'अस्पताल, राष्ट्रीय सूची से' : 'hospitals, national directory'],
  ]
  const features: [string, string, string, string][] = [
    ['/prices', 'search', hi ? 'जाँच और फ़ीस के दाम' : 'Test and visit prices', hi ? 'MRI, CBC, डॉक्टर की फ़ीस: 3,996 सरकारी दरों में खोजें।' : 'MRI, CBC, doctor\'s fee: search 3,996 government rates.'],
    ['/report', 'report', hi ? 'लैब रिपोर्ट समझें' : 'Understand a lab report', hi ? 'फ़ोटो डालें। हर मान रिपोर्ट की रेंज से, सरल भाषा में।' : 'Add a photo. Each value against the report\'s own range, in plain words.'],
    ['/plan', 'route', 'Ilaaj Yatra', hi ? 'इलाज, यात्रा, ठहरना, खाना और छूटी कमाई: पूरा खर्च।' : 'Treatment, travel, stay, food and lost wages: the whole cost.'],
    ['/discover', 'hospital', hi ? 'पास के अस्पताल' : 'Hospitals near you', hi ? 'विभाग, दूरी, सेवा और 24x7 इमरजेंसी से छाँटें।' : 'Filter by department, distance, service and 24x7 emergency.'],
    ['/assistant', 'chat', hi ? 'हिंदी और English' : 'Hindi and English', hi ? 'अपनी भाषा में लिखें या बोलें। सही विभाग का सुझाव मिलेगा।' : 'Type or speak in your language and get the right department.'],
  ]
  const steps: ['photo' | 'compare' | 'ask', string, string][] = [
    ['photo', hi ? 'बिल डालें' : 'Add the bill', hi ? 'फ़ोटो, PDF या नमूना बिल। फ़ोटो कभी सहेजी नहीं जाती।' : 'A photo, a PDF or a sample. The photo is never saved.'],
    ['compare', hi ? 'सरकारी दर से मिलान' : 'Match the government rate', hi ? 'हर पंक्ति आपके शहर की CGHS दर से, स्रोत और पेज के साथ।' : 'Each line against your city\'s CGHS rate, with source and page.'],
    ['ask', hi ? 'विनम्र सवाल पूछें' : 'Ask polite questions', hi ? 'ऊपर वाली पंक्तियों के लिए सवाल, WhatsApp पर भेजने को तैयार।' : 'Questions for lines above the rate, ready to send on WhatsApp.'],
  ]
  return <div className="space-y-8 md:space-y-12">
    {soon.length > 0 && <Link to="/planner" className="card block tap bg-saffron-100 border-saffron/40" role="status">
      <p className="font-bold flex items-center gap-2"><Icon name="cal" />{hi ? 'रिमाइंडर' : 'Reminder'}</p>
      {soon.map(r => <p key={r.id} className="text-sm">{new Date(r.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}: {r.title}</p>)}</Link>}

    <section className="grid gap-6 lg:gap-x-12 lg:grid-cols-[1fr_1.05fr] lg:pt-4">
      <div className="order-1 space-y-4 lg:space-y-5 lg:self-end">
        <p className="inline-flex items-center gap-2 rounded-full bg-teal-50 border border-teal-100 text-teal-900 text-sm font-semibold px-3 py-1.5">
          <Icon name="pin" className="w-4 h-4 text-saffron" />{hi ? 'भोपाल, इंदौर, सीहोर, विदिशा, रायसेन' : 'Bhopal, Indore, Sehore, Vidisha, Raisen'}</p>
        <h1 className="text-[2.4rem] md:text-[3rem] lg:text-[3.6rem] leading-[1.02] text-teal-900 text-balance">{t('tagline')}</h1>
        <p className="text-base md:text-lg text-black/70 max-w-[44ch]">{hi
          ? 'अस्पताल बिल की हर पंक्ति की तुलना सरकारी CGHS दर से करें, और इलाज के पूरे सफ़र का खर्च पहले से जानें।'
          : 'Compare every line of a hospital bill with the government CGHS rate, and know the cost of the whole treatment journey before you go.'}</p>
      </div>

      <div className="order-3 lg:order-2 relative lg:row-span-2 lg:self-center mt-2 lg:mt-0">
        <div className="absolute -inset-3 md:-inset-6 rounded-[2.5rem] bg-teal-50 rotate-[-2deg]" aria-hidden />
        <div className="relative rounded-2xl bg-white border border-rule shadow-[0_24px_60px_-24px_rgba(8,40,38,.45)] overflow-hidden">
          <div className="bg-teal-900 text-white px-4 h-11 flex items-center gap-2 text-sm font-semibold">
            <img src="/favicon.svg" alt="" className="w-5 h-5" />{hi ? 'बिल जाँच, लाइव' : 'Bill check, live'}
            <span className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-white/75"><span className="w-2 h-2 rounded-full bg-saffron" aria-hidden />{hi ? 'सरकारी CGHS दरें' : 'Government CGHS rates'}</span></div>
          <div className="p-3 md:p-4 bg-cream"><Specimen /></div>
        </div>
      </div>

      <div className="order-2 lg:order-3 space-y-5 lg:self-start">
        <div className="grid gap-3 sm:flex sm:flex-wrap">
          <Link to="/bill" className="btn-accent min-h-14 px-6 text-lg"><Icon name="bill" />{t('checkBill')}</Link>
          <Link to="/plan" className="btn-ghost bg-white min-h-14 px-6 text-lg border-teal-900/30"><Icon name="route" />{t('planTreatment')}</Link>
        </div>
        <dl className="grid grid-cols-2 gap-4 max-w-md">{facts.filter(f => f[0]).map(([n, l]) =>
          <div key={l} className="border-l-4 border-saffron pl-3"><dt className="sr-only">{l}</dt><dd><span className="display num block text-3xl font-bold text-teal-900 leading-tight">{n!.toLocaleString('en-IN')}</span><span className="block text-sm leading-snug text-black/65">{l}</span></dd></div>)}</dl>
      </div>
    </section>

    <section aria-labelledby="how" className="rounded-2xl bg-teal-900 text-white p-5 md:p-8">
      <h2 id="how" className="text-2xl md:text-3xl font-bold mb-5">{hi ? 'बिल जाँच कैसे होती है' : 'How a bill check works'}</h2>
      <ol className="grid gap-4 md:grid-cols-3">{steps.map(([kind, title, body], k) =>
        <li key={kind} className="rounded-xl bg-white text-ink p-4 flex md:flex-col gap-4 items-center md:items-start">
          <Step kind={kind} />
          <span><span className="flex items-center gap-2 font-bold text-lg text-teal-900"><span className="num w-7 h-7 rounded-full bg-saffron text-teal-950 grid place-items-center text-sm shrink-0">{k + 1}</span>{title}</span>
            <span className="block text-black/70 mt-1">{body}</span></span></li>)}</ol>
      <Link to="/bill" className="btn-accent mt-5 w-full sm:w-auto min-h-13"><Icon name="bill" />{hi ? 'नमूना बिल से आज़माएँ' : 'Try it with a sample bill'}</Link>
    </section>

    <section aria-labelledby="what" className="space-y-4">
      <h2 id="what" className="text-xl md:text-2xl font-bold text-teal-900">{hi ? 'BillSach और क्या करता है' : 'More ways BillSach helps'}</h2>
      <ul className="grid gap-3 md:grid-cols-3">{features.map(([to, icon, title, body]) =>
        <li key={to}><Link to={to} className="card tap h-full flex gap-4 items-start hover:border-teal-700/40">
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
