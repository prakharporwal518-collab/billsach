import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { inr, range } from '../lib/format'
import { ErrorBox, Icon, Indicative, Legend, Skeleton, StackedBar, useMeta } from '../components/ui'
import EstimateLines from '../components/EstimateLines'
import HospitalMap from '../components/HospitalMap'
import { loadInputs, saveDraft } from '../lib/state'

export default function Compare() {
  const { t, p, lang } = useI18n()
  const hi = lang === 'hi'
  const { meta } = useMeta()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const treatment = sp.get('treatment')!, home = sp.get('home')!, ward = sp.get('ward') || 'general'
  const ids = (sp.get('ids') || '').split(',').filter(Boolean)
  const [data, setData] = useState<any>(null), [ests, setEsts] = useState<Record<string, any>>({}), [err, setErr] = useState<any>(null)
  const load = () => {
    setErr(null)
    api('/api/hospitals/rank', { body: { treatment_id: treatment, home_city: home, ward, inputs: loadInputs(), limit: 50 } })
      .then(async r => {
        const rows = r.results.filter((x: any) => ids.includes(x.hospital.id))
        setData({ ...r, rows })
        const e: Record<string, any> = {}
        for (const x of rows) {
          const k = x.hospital.city + '|' + x.hospital.category
          if (!e[k]) e[k] = await api('/api/estimate', { body: { treatment_id: treatment, city: x.hospital.city, category: x.hospital.category, ward } })
        }
        setEsts(e)
      }).catch(setErr)
  }
  useEffect(load, [sp.toString()])
  if (err) return <ErrorBox error={err} onRetry={load} />
  if (!data || !meta) return <Skeleton rows={3} />
  const tr = meta.treatments.find((x: any) => x.id === treatment)
  const max = Math.max(1, ...data.rows.map((r: any) => r.trip.total.typical || 0))
  const best = data.rows[0]
  const save = (r: any) => {
    saveDraft({ title: `${p(tr, 'name')} — ${r.hospital.district}`, treatment_id: treatment, city: r.hospital.city,
      hospital_label: `${r.hospital.name} (${t(r.hospital.category)})`, budget: r.trip.total.high || r.trip.total.typical,
      estimate: { medical: r.trip.medical, travel: r.trip.travel, stay: r.trip.stay, food: r.trip.food, lost_wages: r.trip.lost_wages, total: r.trip.total } })
    nav('/planner?new=1')
  }
  return <div className="space-y-5">
    <Link to={`/plan?treatment=${treatment}&home=${home}&ward=${ward}`} className="text-teal-700 underline">← {t('back')}</Link>
    <h1 className="text-2xl font-bold text-teal-900">{t('compare')}: {p(tr, 'name')}</h1>
    <div className="flex gap-2 items-center flex-wrap"><Indicative /><span className="muted">{hi ? 'अस्पताल की श्रेणी के अनुमान — किसी अस्पताल का बताया दाम नहीं' : 'Estimates for each hospital\u2019s category — not prices quoted by these hospitals'}</span></div>
    {best && <div className="card bg-teal-50 border-teal-100"><p>{hi ? `आपके चुने वज़न के हिसाब से सबसे ऊपर: ` : `Top for your chosen weights: `}<b>{best.hospital.name}</b> — {best.reasons.map((x: any) => x[lang]).join('; ')}.</p></div>}
    <HospitalMap hospitals={data.rows.map((r: any) => r.hospital)} home={data.home_city} selected={ids} />
    <Legend />
    <div className="grid gap-4 md:grid-cols-3">{data.rows.map((r: any) => {
      const est = ests[r.hospital.city + '|' + r.hospital.category]
      return <article key={r.hospital.id} className="card space-y-3">
        <div><h2 className="font-bold leading-snug">{r.hospital.name}</h2>
          <p className="muted">{t(r.hospital.category)} · {r.trip.distance_km} km ({t('approx')})</p>
          <p className="text-xs text-black/55">NABH: {r.hospital.nabh} · {hi ? 'फ़ोन' : 'Phone'}: {r.hospital.phone}</p></div>
        <div><p className="text-sm text-black/60">{t('total')} ({t('typical')})</p><p className="text-2xl font-bold text-teal-900">{inr(r.trip.total.typical)}</p>
          <p className="text-sm text-black/60">{range(r.trip.total.low, r.trip.total.high)}</p></div>
        <StackedBar max={max} parts={{ medical: r.trip.medical.typical || 0, travel: r.trip.travel, stay: r.trip.stay, food: r.trip.food, lost_wages: r.trip.lost_wages }} />
        <table className="w-full text-sm"><tbody>{(['medical', 'travel', 'stay', 'food', 'lost_wages'] as const).map(k =>
          <tr key={k} className="border-b border-black/5"><td className="py-1">{t(k)}</td><td className="text-right">{k === 'medical' ? range(r.trip.medical.low, r.trip.medical.high) : inr(r.trip[k])}</td></tr>)}</tbody></table>
        <p className="text-xs text-black/60">{p(r.trip, 'explain')}</p>
        <ul className="text-sm list-disc pl-5">{r.reasons.map((x: any, j: number) => <li key={j}>{x[lang]}</li>)}</ul>
        <details><summary className="text-teal-700 cursor-pointer text-sm min-h-10 flex items-center">{hi ? 'खर्च का पूरा ब्योरा और स्रोत' : 'Full cost breakdown and sources'}</summary><EstimateLines est={est} /></details>
        <button className="btn-primary w-full" onClick={() => save(r)}><Icon name="cal" />{t('savePlan')}</button>
      </article>
    })}</div>
    <p className="text-xs text-black/55">{t('privateNote')}</p>
  </div>
}
