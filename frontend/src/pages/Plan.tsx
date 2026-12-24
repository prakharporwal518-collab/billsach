import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { inr, range } from '../lib/format'
import { ErrorBox, Icon, Indicative, Legend, Select, Skeleton, SourceLine, StackedBar, useMeta, PageHero } from '../components/ui'
import { SpeakButton, ShareButtons, SITE } from '../components/share'
import HospitalMap from '../components/HospitalMap'
import InputsPanel from '../components/InputsPanel'
import { loadInputs, loadWeights, saveInputs, saveWeights, type Inputs } from '../lib/state'
import { More } from '@/components/ui/more'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Slider } from '@/components/ui/slider'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'

// default compare set: best-ranked hospital of each category, so the user sees government vs private side by side
function pickDiverse(results: any[]) {
  const out: string[] = []
  for (const c of ['government', 'private_non_nabh', 'private_nabh', 'private_unstated']) { const h = results.find(x => x.hospital.category === c); if (h) out.push(h.hospital.id) }
  for (const x of results) if (out.length < 3 && !out.includes(x.hospital.id)) out.push(x.hospital.id)
  return out.slice(0, 3)
}
export default function Plan() {
  const { t, p, lang } = useI18n()
  const hi = lang === 'hi'
  const { meta } = useMeta()
  const [sp, setSp] = useSearchParams()
  const nav = useNavigate()
  const treatment = sp.get('treatment') || ''
  const home = sp.get('home') || ''
  const ward = sp.get('ward') || 'general'
  const set = (k: string, v: string) => { sp.set(k, v); setSp(sp, { replace: true }) }
  const [inputs, setInputs] = useState<Inputs>(() => loadInputs())
  const [weights, setWeights] = useState(() => loadWeights())
  const [rank, setRank] = useState<any>(null)
  const [yatra, setYatra] = useState<any>(null)
  const [yCat, setYCat] = useState('private_non_nabh')
  const [err, setErr] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [sel, setSel] = useState<string[]>([])
  const [view, setView] = useState<'list' | 'map'>('list')
  const [budgetIn, setBudgetIn] = useState(sp.get('budget') || ''), [budget, setBudget] = useState(Number(sp.get('budget')) || 0)
  useEffect(() => { const h = setTimeout(() => setBudget(Number(budgetIn) || 0), 400); return () => clearTimeout(h) }, [budgetIn])
  useEffect(() => { saveInputs(inputs); saveWeights(weights) }, [inputs, weights])  // Compare uses the same choices
  const ready = treatment && home
  const last = useRef(0)  // sliders send many requests: only the newest answer may set the page
  const load = () => {
    if (!ready || !meta) return
    const me = ++last.current
    setLoading(true); setErr(null)
    Promise.all([
      api('/api/hospitals/rank', { body: { treatment_id: treatment, home_city: home, ward, weights, inputs, limit: 8, ...(budget > 0 && { max_budget: budget }) } }),
      api('/api/yatra', { body: { treatment_id: treatment, home_city: home, ward, inputs, options: (meta?.cities || []).map((c: any) => ({ city: c.id, category: yCat })) } }),
    ]).then(([r, y]) => { if (me !== last.current) return; setRank(r); setYatra(y); setSel(s => s.length ? s.filter(id => r.results.some((x: any) => x.hospital.id === id)) : pickDiverse(r.results)) })
      .catch(e => { if (me === last.current) setErr(e) }).finally(() => { if (me === last.current) setLoading(false) })
  }
  useEffect(() => { const h = setTimeout(load, 250); return () => clearTimeout(h) }, [treatment, home, ward, JSON.stringify(inputs), JSON.stringify(weights), yCat, meta, budget])
  const maxY = useMemo(() => Math.max(1, ...(yatra?.results || []).map((r: any) => r.trip.total.typical || 0)), [yatra])
  const tr = meta?.treatments.find((x: any) => x.id === treatment)
  const toggle = (id: string) => setSel(s => s.includes(id) ? s.filter(x => x !== id) : s.length >= 3 ? s : [...s, id])
  if (!meta) return <Skeleton />
  const yRows = yatra ? [...yatra.results].sort((a: any, b: any) => (a.trip.total.typical ?? 9e12) - (b.trip.total.typical ?? 9e12)) : []
  const yShown = yRows.filter((r: any) => r.trip.total.typical != null)
  const catName = t(yCat as any)
  const yatraText = !yatra || !yShown.length ? '' : (hi
    ? [`BillSach इलाज यात्रा: ${p(tr, 'name')} (सांकेतिक अनुमान, ${catName})`, 'पूरा खर्च (इलाज + यात्रा + ठहरना + खाना + कमाई का नुकसान), सामान्य:',
       ...yShown.map((r: any) => `• ${p(r.city, 'name')} (${r.trip.distance_km} km): ${inr(r.trip.total.typical)}`),
       'यह अस्पताल की श्रेणी का अनुमान है, किसी अस्पताल का बताया दाम नहीं। यात्रा, ठहरना, खाना हमारी मान्यताएँ हैं; भरोसा कम।', `अपनी योजना बनाएँ: ${SITE}/plan`]
    : [`BillSach Ilaaj Yatra: ${p(tr, 'name')} (indicative estimate, ${catName})`, 'Whole cost (treatment + travel + stay + food + lost wages), typical:',
       ...yShown.map((r: any) => `• ${p(r.city, 'name')} (${r.trip.distance_km} km): ${inr(r.trip.total.typical)}`),
       'This is an estimate for a hospital category, not a price quoted by any hospital. Travel, stay and food are our assumptions; low confidence.', `Plan yours: ${SITE}/plan`]).join('\n')
  const yatraSpoken = !yShown.length ? '' : (hi
    ? `${p(tr, 'name')} के लिए सबसे कम कुल खर्च ${p(yShown[0].city, 'name')} में है, लगभग ${inr(yShown[0].trip.total.typical)}। ` + yShown.slice(1).map((r: any) => `${p(r.city, 'name')} में ${inr(r.trip.total.typical)}`).join('। ') + '। यह केवल अनुमान है।'
    : `For ${p(tr, 'name')}, the lowest whole-trip cost is in ${p(yShown[0].city, 'name')}, about ${inr(yShown[0].trip.total.typical)}. ` + yShown.slice(1).map((r: any) => `${p(r.city, 'name')}: ${inr(r.trip.total.typical)}`).join('. ') + '. This is only an estimate.')
  return <div className="space-y-6">
    <PageHero icon="route" title={<>{t('planTreatment')}</>} sub={<>{t('planTreatmentSub')}</>} />
    <div className="grid gap-6 lg:grid-cols-[23rem_1fr] lg:gap-8 lg:items-start">
    <aside className="space-y-4 min-w-0 lg:sticky lg:top-24">
    <div className="card grid gap-3">
      <Select label={t('treatment')} value={treatment} onChange={v => set('treatment', v)}
        options={[['', hi ? 'इलाज चुनें' : 'Choose treatment'], ...meta.treatments.map((x: any): [string, string] => [x.id, p(x, 'name')])]} />
      <Link to="/assistant" className="text-teal-700 underline text-sm -mt-1 min-h-8 inline-flex items-center">{hi ? 'पता नहीं कौन सा इलाज? समस्या बताएँ' : 'Not sure which treatment? Describe the problem'}</Link>
      <div className="grid grid-cols-2 gap-3">
        <Select label={t('homeCity')} value={home} onChange={v => set('home', v)} options={[['', hi ? 'चुनें' : 'Choose'], ...meta.cities.map((c: any): [string, string] => [c.id, p(c, 'name')])]} />
        <Select label={t('ward')} value={ward} onChange={v => set('ward', v)} options={(['general', 'semi_private', 'private'] as const).map(w => [w, t(w)])} />
      </div>
      <label className="block"><span className="label">{hi ? 'मेरा बजट, पूरी यात्रा (वैकल्पिक)' : 'My budget for the whole trip (optional)'}</span>
        <span className="relative block"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-black/60" aria-hidden>₹</span>
          <input className="field num pl-7" type="number" inputMode="numeric" min={0} max={100000000} value={budgetIn} onChange={e => setBudgetIn(e.target.value.replace(/[^0-9]/g, ''))}
            placeholder={hi ? 'जैसे 200000' : 'e.g. 200000'} /></span>
        <span className="block text-sm text-black/60 mt-1">{budget > 0 ? (hi ? `सिर्फ़ वे अस्पताल जिनका सामान्य अनुमान ${inr(budget)} या कम है` : `Only hospitals whose typical estimate is ${inr(budget)} or less`) : (hi ? 'खाली छोड़ें तो सभी दिखेंगे' : 'Leave empty to see all')}</span></label>
    </div>
    {ready && rank && <InputsPanel value={inputs} onChange={setInputs} />}
    </aside>
    <div className="space-y-6 min-w-0">
    {!ready && <p className="text-black/65 border-l-4 border-saffron pl-3">{hi ? 'इलाज और अपना शहर चुनें। फिर हम हर अस्पताल श्रेणी का अनुमान और आने-जाने, ठहरने, खाने का खर्च जोड़कर दिखाएँगे।' : 'Choose a treatment and your home city. We then add the category estimate to travel, stay and food for each hospital.'}</p>}
    {err && <ErrorBox error={err} onRetry={load} />}
    {ready && loading && !rank && <Skeleton rows={4} />}
    {ready && rank && <>
      <section className="space-y-3" aria-labelledby="ranked">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 id="ranked" className="text-xl font-bold text-teal-900">{hi ? 'अस्पताल, क्रम में' : 'Hospitals, ranked'}</h2>
            <p className="muted">{hi ? 'तुलना के लिए 2 या 3 चुनें' : 'Pick 2 or 3 to compare'}</p>
          </div>
          <ToggleGroup type="single" variant="outline" spacing={0} className="shrink-0" value={view} onValueChange={v => v && setView(v as 'list' | 'map')} aria-label={hi ? 'दिखाने का तरीका' : 'View'}>{(['list', 'map'] as const).map(v =>
            <ToggleGroupItem key={v} value={v}>{t(v)}</ToggleGroupItem>)}</ToggleGroup>
        </div>
        <More className="rounded-xl border border-rule bg-sand/60 px-4" triggerClassName="font-semibold text-teal-900 min-h-12" label={t('weights')}>
          <p className="muted">{p(rank, 'method')}</p>
          <div className="pb-3">{(['cost', 'distance', 'specialty', 'emergency'] as const).map(k => <label key={k} className="flex items-center gap-3 mt-1">
            <span className="w-28">{t(k)}</span>
            <Slider min={0} max={1} step={0.05} value={[weights[k]]} className="flex-1" aria-label={t(k)} onValueChange={([v]) => setWeights({ ...weights, [k]: v })} />
            <span className="w-10 text-right num">{Math.round(weights[k] * 100)}</span></label>)}</div>
        </More>
        {rank.over_budget > 0 && <p className="border-l-4 border-saffron pl-3 text-sm" role="status">{hi
          ? `${rank.over_budget} अस्पताल छिपाए गए: उनका सामान्य अनुमान आपके बजट ${inr(rank.max_budget)} से ज़्यादा है। यह अनुमान है, असली बिल अलग हो सकता है।`
          : `${rank.over_budget} hospitals hidden: their typical estimate is above your budget of ${inr(rank.max_budget)}. This is an estimate; the real bill can differ.`}
          {' '}<button className="underline text-teal-800 font-semibold min-h-10" onClick={() => setBudgetIn('')}>{hi ? 'बजट हटाएँ' : 'Remove budget'}</button></p>}
        {view === 'map' && <HospitalMap hospitals={rank.results.map((r: any) => r.hospital)} home={rank.home_city} selected={sel} />}
        {rank.results.length === 0 && <p className="card muted">{rank.over_budget > 0 ? (hi ? 'इस बजट में कोई अस्पताल नहीं। सामान्य वार्ड या ज़्यादा बजट आज़माएँ, या नीचे Ilaaj Yatra में दूसरे शहर देखें।' : 'No hospital fits this budget. Try the general ward or a higher budget, or see other cities in Ilaaj Yatra below.') : t('nothing')}</p>}
        {rank.results.length > 0 && <ol className="card p-0 divide-y divide-rule overflow-hidden">{rank.results.map((r: any, i: number) => {
          const h = r.hospital, on = sel.includes(h.id), full = !on && sel.length >= 3
          return <li key={h.id} className={`flex gap-3 px-4 py-4 transition-colors ${on ? 'bg-teal-50 shadow-[inset_4px_0_0_var(--color-saffron)]' : ''}`}>
            <span className="display num text-3xl font-bold text-teal-700 w-7 leading-none pt-0.5" aria-hidden>{i + 1}</span>
            <div className="flex-1 min-w-0">
              <p className="font-bold leading-snug">{h.name}</p>
              <p className="muted flex flex-wrap gap-x-3"><span>{t(h.category)}</span><span>{h.district}</span><span className="num">{r.trip.distance_km} km ({h.location_precision === 'city' ? (hi ? 'शहर केंद्र तक' : 'to city centre') : t('approx')})</span></p>
              <dl className="mt-2">
                <dt className="text-xs text-black/60">{hi ? 'कुल यात्रा खर्च, सामान्य' : 'Whole trip, typical'}</dt><dd className="num text-2xl font-bold text-teal-900 leading-tight">{inr(r.trip.total.typical)}</dd>
                <dt className="sr-only">{hi ? 'इलाज, श्रेणी अनुमान' : 'Treatment, category estimate'}</dt>
                <dd className="text-sm text-black/65">{hi ? 'इलाज (श्रेणी अनुमान)' : 'Treatment (category estimate)'} <span className="num font-semibold text-ink whitespace-nowrap">{range(r.estimate_total?.low, r.estimate_total?.high)}</span></dd>
              </dl>
              <More className="mt-1" triggerClassName="text-sm text-teal-700 underline" label={<>{t('why')} ({hi ? 'स्कोर' : 'score'} <span className="num ml-1">{r.score}/100</span>)</>}>
                <ul className="text-sm list-disc pl-5 pb-1">{r.reasons.map((x: any, j: number) => <li key={j}>{x[lang]}</li>)}</ul></More>
            </div>
            <label className={`flex flex-col items-center gap-1 text-xs font-semibold min-w-12 pt-1 ${full ? 'opacity-40' : 'text-teal-900 cursor-pointer'}`}>
              <Checkbox checked={on} disabled={full} onCheckedChange={() => toggle(h.id)} aria-label={`${t('compare')} ${h.name}`} />{t('compare')}</label>
          </li>
        })}</ol>}
        {rank.results.length > 0 && <div className="sticky bottom-20 lg:bottom-4 z-10">
          <button className="btn-accent w-full shadow-[0_6px_20px_-6px_rgba(14,59,57,.45)]" disabled={sel.length < 2}
            onClick={() => nav(`/compare?treatment=${treatment}&home=${home}&ward=${ward}&ids=${sel.join(',')}`)}>
            {t('compare')} <span className="num">({sel.length}/3)</span> <Icon name="chev" /></button>
        </div>}
      </section>
      {yatra && <section className="space-y-3" aria-labelledby="yatra">
        <div>
          <h2 id="yatra" className="text-xl font-bold text-teal-900">Ilaaj Yatra</h2>
          <p className="text-black/65">{hi ? `${p(tr, 'name')} — हर शहर में जाने का पूरा खर्च, इलाज से घर लौटने तक` : `${p(tr, 'name')}: the whole cost of going to each city, from treatment to the trip home`}</p>
        </div>
        <div className="flex items-end gap-3 flex-wrap">
          <div className="flex-1 min-w-48"><Select label={t('category')} value={yCat} onChange={setYCat} options={(['government', 'private_non_nabh', 'private_nabh'] as const).map(c => [c, t(c)])} /></div>
          <div className="pb-3"><Indicative /></div>
        </div>
        <div className="card p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-rule bg-sand/60"><Legend /></div>
          <ul className="divide-y divide-rule">{yRows.map((r: any, i: number) => <li key={r.city.id} className="px-4 py-4">
            <div className="flex justify-between items-baseline gap-3 mb-2">
              <p><b className="text-lg">{p(r.city, 'name')}</b> <span className="muted num">{r.trip.distance_km} km</span>
                {i === 0 && r.trip.total.typical != null && <Badge className="bg-teal-100 text-ok ml-2 align-middle">{hi ? 'सबसे कम कुल' : 'Lowest total'}</Badge>}
                {budget > 0 && r.trip.total.typical > budget && <Badge className="bg-saffron-100 text-high ml-2 align-middle">{hi ? 'बजट से ज़्यादा' : 'Above your budget'}</Badge>}</p>
              <b className="num text-lg text-teal-900 whitespace-nowrap">{inr(r.trip.total.typical)}</b>
            </div>
            <StackedBar max={maxY} parts={{ medical: r.trip.medical.typical || 0, travel: r.trip.travel, stay: r.trip.stay, food: r.trip.food, lost_wages: r.trip.lost_wages }} />
            <p className="text-sm text-black/60 mt-2">{p(r.trip, 'explain')}</p>
          </li>)}</ul>
        </div>
        <SourceLine source={yatra.results[0]?.estimate.lines[0]?.source} date={yatra.results[0]?.estimate.lines[0]?.date} confidence="low" />
        <p className="text-xs text-black/55">{hi ? 'यात्रा, ठहरना, खाना और कमाई का नुकसान: हमारी मान्यताएँ, ऊपर बदल सकते हैं।' : 'Travel, stay, food and lost wages: our assumptions, which you can change above.'}</p>
        {yatraText && <div className="card space-y-2">
          <p className="font-semibold text-teal-900">{hi ? 'परिवार के साथ साझा करें' : 'Share with your family'}</p>
          <SpeakButton text={yatraSpoken} hi={hi} className="w-full" />
          <ShareButtons text={yatraText} hi={hi} />
        </div>}
      </section>}
    </>}
    </div>
    </div>
  </div>
}
