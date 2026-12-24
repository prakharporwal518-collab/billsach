import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { inr, range } from '../lib/format'
import { ErrorBox, Icon, Indicative, SEG, Skeleton, useMeta, PageHero } from '../components/ui'
import EstimateLines from '../components/EstimateLines'
import HospitalMap from '../components/HospitalMap'
import { loadInputs, loadWeights, saveDraft } from '../lib/state'
import { More } from '@/components/ui/more'

export default function Compare() {
  const { t, p, lang } = useI18n()
  const hi = lang === 'hi'
  const { meta } = useMeta()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const treatment = sp.get('treatment') || '', home = sp.get('home') || '', ward = sp.get('ward') || 'general'
  const ids = (sp.get('ids') || '').split(',').filter(Boolean)
  const [data, setData] = useState<any>(null), [ests, setEsts] = useState<Record<string, any>>({}), [err, setErr] = useState<any>(null)
  const chosen = !!(treatment && home && ids.length)
  const load = () => {
    if (!chosen) return
    setErr(null)
    api('/api/hospitals/rank', { body: { treatment_id: treatment, home_city: home, ward, inputs: loadInputs(), weights: loadWeights(), limit: 50 } })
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
  const pickAgain = (msg: string) => <div className="card text-center py-8 space-y-4"><p className="text-lg">{msg}</p>
    <Link to={treatment && home ? `/plan?treatment=${treatment}&home=${home}&ward=${ward}` : '/plan'} className="btn-primary">{hi ? 'अस्पताल चुनें' : 'Choose hospitals'}</Link></div>
  if (!chosen) return pickAgain(hi ? 'तुलना के लिए पहले इलाज, शहर और 2 या 3 अस्पताल चुनें।' : 'To compare, first choose a treatment, your city and 2 or 3 hospitals.')
  if (err) return <div className="space-y-4"><ErrorBox error={err} onRetry={load} />{err.status === 404 && pickAgain(hi ? 'यह लिंक पुराना या गलत है।' : 'This link is old or not correct.')}</div>
  if (!data || !meta) return <Skeleton rows={3} />
  const tr = meta.treatments.find((x: any) => x.id === treatment)
  const rows = data.rows
  if (!rows.length) return pickAgain(hi ? 'चुने गए अस्पताल अब सूची में नहीं हैं।' : 'The hospitals in this link are no longer in the list.')
  const max = Math.max(1, ...rows.map((r: any) => r.trip.total.high || r.trip.total.typical || 0))
  const cheapest = Math.min(...rows.map((r: any) => r.trip.total.typical ?? 9e12))
  const best = rows[0]
  const pct = (v: number) => `${Math.min(100, (v / max) * 100)}%`
  const save = (r: any) => {
    saveDraft({ title: `${p(tr, 'name')} — ${r.hospital.district}`, treatment_id: treatment, city: r.hospital.city,
      hospital_label: `${r.hospital.name} (${t(r.hospital.category)})`, budget: r.trip.total.high || r.trip.total.typical || 0,
      estimate: { medical: r.trip.medical, travel: r.trip.travel, stay: r.trip.stay, food: r.trip.food, lost_wages: r.trip.lost_wages, total: r.trip.total } })
    nav('/planner?new=1')
  }
  return <div className="space-y-6">
    <Link to={`/plan?treatment=${treatment}&home=${home}&ward=${ward}`} className="text-teal-700 underline min-h-10 inline-flex items-center">{t('back')}</Link>
    <PageHero icon="route" title={<>{p(tr, 'name')}</>}><div className="flex gap-2 items-center flex-wrap"><Indicative /><span className="muted">{hi ? 'हर अस्पताल की श्रेणी का अनुमान, किसी अस्पताल का बताया दाम नहीं' : 'Estimates for each hospital\u2019s category, not prices quoted by these hospitals'}</span></div></PageHero>

    <section className="rounded-2xl border-2 border-teal-900 bg-white overflow-hidden" aria-labelledby="scale">
      <div className="bg-teal-900 text-white px-4 py-3">
        <h2 id="scale" className="text-lg font-bold">{hi ? 'पूरी यात्रा का खर्च, एक ही पैमाने पर' : 'Whole trip cost, on one scale'}</h2>
        <p className="text-sm text-white/75">{hi ? 'मोटी पट्टी: सामान्य खर्च। पतली रेखा: कम से ज़्यादा तक का दायरा।' : 'Thick bar: typical cost. Thin line: the low to high range.'}</p>
      </div>
      <ul className="space-y-5 p-4">{rows.map((r: any) => {
        const tot = r.trip.total, parts: Record<string, number> = { medical: r.trip.medical.typical || 0, travel: r.trip.travel, stay: r.trip.stay, food: r.trip.food, lost_wages: r.trip.lost_wages }
        const sum = Object.values(parts).reduce((a, b) => a + (b || 0), 0) || 1
        const extra = tot.typical != null && tot.typical - cheapest > cheapest * 0.01 ? tot.typical - cheapest : 0, same = !extra && tot.typical != null && tot.typical > cheapest
        return <li key={r.hospital.id}>
          <div className="flex justify-between items-baseline gap-3">
            <p className="font-semibold leading-snug min-w-0">{r.hospital.name}</p>
            <b className="num text-xl text-teal-900 whitespace-nowrap">{inr(tot.typical)}</b>
          </div>
          <p className="text-sm text-black/60 flex flex-wrap gap-x-3"><span>{t(r.hospital.category)}</span><span className="num">{r.trip.distance_km} km</span>
            <span className={extra ? 'text-high font-semibold' : 'text-ok font-semibold'}>{extra ? (hi ? `सबसे सस्ते से ${inr(extra)} ज़्यादा` : `${inr(extra)} more than the lowest`) : same ? (hi ? 'लगभग सबसे कम के बराबर' : 'About the same as the lowest') : (hi ? 'सबसे कम' : 'Lowest')}</span></p>
          <div className="relative h-9 mt-1.5" role="img" aria-label={`${r.hospital.name}: ${range(tot.low, tot.high)}`}>
            <div className="absolute inset-x-0 top-0 h-6 rounded-md bg-sand" />
            <div className="absolute left-0 top-0 h-6 flex rounded-md overflow-hidden bs-grow" style={{ width: pct(tot.typical || 0) }}>
              {Object.entries(parts).map(([k, v]) => v > 0 && <div key={k} style={{ width: `${(v / sum) * 100}%`, background: SEG[k] }} />)}
            </div>
            {tot.low != null && tot.high != null && <div className="absolute top-7 h-2 border-x-2 border-teal-900" style={{ left: pct(tot.low), width: `calc(${pct(tot.high)} - ${pct(tot.low)})` }}>
              <div className="absolute inset-x-0 top-[3px] h-0.5 bg-teal-900" /></div>}
          </div>
        </li>
      })}</ul>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm px-4 py-3 border-t border-rule bg-sand/60">{Object.entries(SEG).map(([k, c]) =>
        <span key={k} className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm" style={{ background: c }} />{t(k as any)}</span>)}</div>
    </section>

    {best && <p className="border-l-4 border-saffron pl-3">{hi ? 'आपके चुने वज़न के हिसाब से सबसे ऊपर: ' : 'Top for your chosen weights: '}<b>{best.hospital.name}</b>. {best.reasons.map((x: any) => x[lang]).join('; ')}.</p>}
    <HospitalMap hospitals={rows.map((r: any) => r.hospital)} home={data.home_city} selected={ids} />

    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{rows.map((r: any) => {
      const est = ests[r.hospital.city + '|' + r.hospital.category]
      return <article key={r.hospital.id} className="card p-0 overflow-hidden flex flex-col">
        <div className="p-4 space-y-1">
          <h2 className="font-bold text-lg leading-snug">{r.hospital.name}</h2>
          <p className="muted flex flex-wrap gap-x-3"><span>{t(r.hospital.category)}</span><span className="num">{r.trip.distance_km} km ({r.hospital.location_precision === 'city' ? (hi ? 'शहर केंद्र तक' : 'to city centre') : t('approx')})</span></p>
          <dl className="text-sm text-black/65 grid grid-cols-[auto_1fr] gap-x-3">
            <dt>NABH</dt><dd>{t(r.hospital.nabh)}</dd><dt>{hi ? 'फ़ोन' : 'Phone'}</dt><dd className="num">{t(r.hospital.phone)}</dd></dl>
        </div>
        <div className="px-4 py-3 bg-sand/60 border-y border-rule">
          <p className="text-sm text-black/65">{t('total')} ({t('typical').toLowerCase()})</p>
          <p className="num text-3xl font-bold text-teal-900 leading-tight">{inr(r.trip.total.typical)}</p>
          <p className="num text-sm text-black/65">{range(r.trip.total.low, r.trip.total.high)}</p>
        </div>
        <table className="w-full text-sm"><tbody className="divide-y divide-rule">{(['medical', 'travel', 'stay', 'food', 'lost_wages'] as const).map(k =>
          <tr key={k}><th scope="row" className="text-left font-normal py-2 pl-4"><span className="inline-block w-2.5 h-2.5 rounded-sm mr-2" style={{ background: SEG[k] }} />{t(k)}</th>
            <td className="num text-right py-2 pr-4">{k === 'medical' ? range(r.trip.medical.low, r.trip.medical.high) : inr(r.trip[k])}</td></tr>)}</tbody></table>
        <div className="p-4 pt-2 space-y-3 flex-1 flex flex-col">
          <p className="text-xs text-black/60">{p(r.trip, 'explain')}</p>
          <ul className="text-sm list-disc pl-5">{r.reasons.map((x: any, j: number) => <li key={j}>{x[lang]}</li>)}</ul>
          <More triggerClassName="text-teal-700 underline text-sm" label={hi ? 'खर्च का पूरा ब्योरा और स्रोत' : 'Full cost breakdown and sources'}><EstimateLines est={est} /></More>
          <button className="btn-primary w-full mt-auto" onClick={() => save(r)}><Icon name="cal" />{t('savePlan')}</button>
        </div>
      </article>
    })}</div>
    <p className="text-sm text-black/60">{t('privateNote')}</p>
  </div>
}
