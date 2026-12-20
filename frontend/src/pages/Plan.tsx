import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { inr, range } from '../lib/format'
import { ErrorBox, Icon, Indicative, Legend, Select, Skeleton, StackedBar, useMeta } from '../components/ui'
import HospitalMap from '../components/HospitalMap'
import InputsPanel from '../components/InputsPanel'
import { loadInputs, saveInputs, type Inputs } from '../lib/state'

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
  const [weights, setWeights] = useState({ cost: 0.4, distance: 0.3, specialty: 0.2, emergency: 0.1 })
  const [rank, setRank] = useState<any>(null)
  const [yatra, setYatra] = useState<any>(null)
  const [yCat, setYCat] = useState('private_non_nabh')
  const [err, setErr] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [sel, setSel] = useState<string[]>([])
  const [view, setView] = useState<'list' | 'map'>('list')
  useEffect(() => { saveInputs(inputs) }, [inputs])
  const ready = treatment && home
  const load = () => {
    if (!ready) return
    setLoading(true); setErr(null)
    Promise.all([
      api('/api/hospitals/rank', { body: { treatment_id: treatment, home_city: home, ward, weights, inputs, limit: 8 } }),
      api('/api/yatra', { body: { treatment_id: treatment, home_city: home, ward, inputs, options: (meta?.cities || []).map((c: any) => ({ city: c.id, category: yCat })) } }),
    ]).then(([r, y]) => { setRank(r); setYatra(y); setSel(s => s.length ? s.filter(id => r.results.some((x: any) => x.hospital.id === id)) : pickDiverse(r.results)) })
      .catch(setErr).finally(() => setLoading(false))
  }
  useEffect(() => { const h = setTimeout(load, 250); return () => clearTimeout(h) }, [treatment, home, ward, JSON.stringify(inputs), JSON.stringify(weights), yCat, meta])
  const maxY = useMemo(() => Math.max(1, ...(yatra?.results || []).map((r: any) => r.trip.total.typical || 0)), [yatra])
  const tr = meta?.treatments.find((x: any) => x.id === treatment)
  const toggle = (id: string) => setSel(s => s.includes(id) ? s.filter(x => x !== id) : s.length >= 3 ? s : [...s, id])
  if (!meta) return <Skeleton />
  return <div className="space-y-5">
    <h1 className="text-2xl font-bold text-teal-900">{t('planTreatment')}</h1>
    <div className="card grid gap-3">
      <Select label={t('treatment')} value={treatment} onChange={v => set('treatment', v)}
        options={[['', hi ? '— इलाज चुनें —' : '— Choose treatment —'], ...meta.treatments.map((x: any): [string, string] => [x.id, p(x, 'name')])]} />
      <Link to="/assistant" className="text-teal-700 underline text-sm -mt-1">{hi ? 'पता नहीं कौन सा इलाज? समस्या बताएँ' : 'Not sure which treatment? Describe the problem'}</Link>
      <div className="grid grid-cols-2 gap-3">
        <Select label={t('homeCity')} value={home} onChange={v => set('home', v)} options={[['', '—'], ...meta.cities.map((c: any): [string, string] => [c.id, p(c, 'name')])]} />
        <Select label={t('ward')} value={ward} onChange={v => set('ward', v)} options={(['general', 'semi_private', 'private'] as const).map(w => [w, t(w)])} />
      </div>
    </div>
    {!ready && <div className="card muted">{hi ? 'इलाज और अपना शहर चुनें।' : 'Choose a treatment and your home city to see costs.'}</div>}
    {err && <ErrorBox error={err} onRetry={load} />}
    {ready && loading && !rank && <Skeleton rows={4} />}
    {ready && rank && <>
      <InputsPanel value={inputs} onChange={setInputs} />
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-2">
          <h2 className="text-xl font-bold text-teal-900">{hi ? 'अस्पताल (क्रम में)' : 'Hospitals, ranked'}</h2>
          <div className="flex rounded-xl overflow-hidden border border-teal-800/30 text-sm">{(['list', 'map'] as const).map(v =>
            <button key={v} onClick={() => setView(v)} className={`px-3 min-h-10 ${view === v ? 'bg-teal-800 text-white' : 'bg-white'}`}>{t(v)}</button>)}</div>
        </div>
        <details className="card"><summary className="font-semibold cursor-pointer min-h-10 flex items-center">{t('weights')}</summary>
          <p className="muted">{p(rank, 'method')}</p>
          {(['cost', 'distance', 'specialty', 'emergency'] as const).map(k => <label key={k} className="flex items-center gap-3 mt-2">
            <span className="w-28">{t(k === 'emergency' ? 'emergency' : k === 'specialty' ? 'specialty' : k === 'distance' ? 'distance' : 'cost')}</span>
            <input type="range" min={0} max={1} step={0.05} value={weights[k]} className="flex-1 accent-teal-800 h-10" onChange={e => setWeights({ ...weights, [k]: Number(e.target.value) })} />
            <span className="w-10 text-right text-sm">{Math.round(weights[k] * 100)}</span></label>)}
        </details>
        {view === 'map' && <HospitalMap hospitals={rank.results.map((r: any) => r.hospital)} home={rank.home_city} selected={sel} />}
        {rank.results.length === 0 && <div className="card muted">{t('nothing')}</div>}
        <ol className="space-y-3">{rank.results.map((r: any, i: number) => {
          const h = r.hospital, on = sel.includes(h.id)
          return <li key={h.id} className={`card ${on ? 'ring-2 ring-teal-700' : ''}`}>
            <div className="flex gap-3">
              <span className="text-2xl font-bold text-teal-700 w-7">{i + 1}</span>
              <div className="flex-1 min-w-0">
                <p className="font-bold leading-snug">{h.name}</p>
                <p className="muted">{t(h.category)} · {h.district} · {r.trip.distance_km} km ({t('approx')})</p>
                <p className="mt-1"><span className="text-sm text-black/60">{hi ? 'इलाज (श्रेणी अनुमान)' : 'Treatment (category estimate)'}: </span><b>{range(r.estimate_total?.low, r.estimate_total?.high)}</b></p>
                <p><span className="text-sm text-black/60">{hi ? 'कुल यात्रा खर्च (सामान्य)' : 'Total trip cost (typical)'}: </span><b className="text-teal-900">{inr(r.trip.total.typical)}</b></p>
                <details className="mt-1"><summary className="text-sm text-teal-700 cursor-pointer">{t('why')} · {r.score}/100</summary>
                  <ul className="text-sm list-disc pl-5 mt-1">{r.reasons.map((x: any, j: number) => <li key={j}>{x[lang]}</li>)}</ul></details>
              </div>
              <label className="flex flex-col items-center gap-1 text-xs"><input type="checkbox" className="w-6 h-6 accent-teal-800" checked={on} onChange={() => toggle(h.id)} aria-label={`${t('compare')} ${h.name}`} />{t('compare')}</label>
            </div>
          </li>
        })}</ol>
        <div className="sticky bottom-20 md:bottom-4 z-10">
          <button className="btn-accent w-full shadow-lg" disabled={sel.length < 2}
            onClick={() => nav(`/compare?treatment=${treatment}&home=${home}&ward=${ward}&ids=${sel.join(',')}`)}>
            {t('compare')} ({sel.length}/3) <Icon name="chev" /></button>
        </div>
      </section>
      {yatra && <section className="space-y-3">
        <h2 className="text-xl font-bold text-teal-900">Ilaaj Yatra — {hi ? 'शहरों में कुल खर्च' : 'total cost by city'}</h2>
        <div className="flex items-center gap-2 flex-wrap"><Indicative /><span className="muted">{p(tr, 'name')}</span></div>
        <Select label={t('category')} value={yCat} onChange={setYCat} options={(['government', 'private_non_nabh', 'private_nabh'] as const).map(c => [c, t(c)])} />
        <Legend />
        <div className="space-y-4">{[...yatra.results].sort((a: any, b: any) => (a.trip.total.typical ?? 9e12) - (b.trip.total.typical ?? 9e12)).map((r: any) => <div key={r.city.id}>
          <div className="flex justify-between text-sm mb-1"><b>{p(r.city, 'name')} <span className="font-normal text-black/55">· {r.trip.distance_km} km</span></b><b>{inr(r.trip.total.typical)}</b></div>
          <StackedBar max={maxY} parts={{ medical: r.trip.medical.typical || 0, travel: r.trip.travel, stay: r.trip.stay, food: r.trip.food, lost_wages: r.trip.lost_wages }} />
          <p className="text-xs text-black/60 mt-1">{p(r.trip, 'explain')}</p>
        </div>)}</div>
        <p className="text-xs text-black/55">{t('source')}: {yatra.results[0]?.estimate.lines[0]?.source} · {hi ? 'यात्रा/ठहरना/खाना: हमारी मान्यताएँ' : 'Travel/stay/food/wages: our assumptions'} · {t('confidence')}: low</p>
      </section>}
    </>}
  </div>
}
