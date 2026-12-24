import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { inr } from '../lib/format'
import { ErrorBox, Icon, Loading, Select, SourceLine, useAsync, useMeta, PageHero } from '../components/ui'
import { More } from '@/components/ui/more'
import { SpeakButton, ShareButtons } from '../components/share'
import { SPECIALTIES } from './Discover'

type Row = { name: string; value: number | string; unit: string; low: number | string | null; high: number | string | null }
const num = (v: any) => (v === '' || v === null || v === undefined ? null : Number(v))
const fmt = (x: number) => x >= 1000 ? x.toLocaleString('en-IN') : String(x)

// Where the value sits against the range printed on the report. The band is the range; the dot is the value.
function RangeBar({ value, low, high, status }: { value: number; low: number | null; high: number | null; status: string }) {
  const top = Math.max(high ?? (low ?? value) * 1.6, value) * 1.15 || 1
  const pc = (x: number) => Math.min(100, Math.max(0, (x / top) * 100))
  const a = pc(low ?? 0), b = high === null ? 100 : pc(high)
  return <div className="relative h-3 rounded-full bg-sand mt-2" aria-hidden="true">
    <div className="absolute inset-y-0 bg-ok/35 rounded-full" style={{ left: `${a}%`, width: `${Math.max(2, b - a)}%` }} />
    <div className={`absolute -top-1 w-5 h-5 -ml-2.5 rounded-full border-2 border-white shadow ${status === 'within' ? 'bg-ok' : 'bg-high'}`} style={{ left: `${pc(value)}%` }} />
  </div>
}

export default function Report() {
  const { t, p, lang } = useI18n()
  const hi = lang === 'hi'
  const { meta } = useMeta()
  const { data: samples } = useAsync<any[]>(() => api('/api/report/samples'), [])
  const [rows, setRows] = useState<Row[]>([]), [sample, setSample] = useState<any>(null), [paste, setPaste] = useState('')
  const [city, setCity] = useState('bhopal'), [busy, setBusy] = useState(''), [err, setErr] = useState<any>(null), [res, setRes] = useState<any>(null), [note, setNote] = useState('')
  const got = (r: any) => { setRows(r.rows); setRes(null); setNote(r.rows.length ? '' : (hi ? 'कोई जाँच-पंक्ति नहीं पढ़ी जा सकी। साफ़ फ़ोटो लें, या टेक्स्ट चिपकाएँ।' : 'No test lines could be read. Take a clearer photo, or paste the text.')) }
  const go = async (label: string, f: () => Promise<any>) => { setBusy(label); setErr(null); try { got(await f()) } catch (e) { setErr(e) } finally { setBusy('') } }
  const upload = (file: File) => {
    if (file.size > 5 * 1024 * 1024) return setErr(new Error(hi ? 'फ़ाइल 5 MB से बड़ी है' : 'File is larger than 5 MB'))
    setSample(null); setRows([]); const fd = new FormData(); fd.append('file', file); go(hi ? 'रिपोर्ट पढ़ी जा रही है… पहली बार एक मिनट तक लग सकता है।' : 'Reading the report… The first time can take up to a minute.', () => api('/api/report/read', { form: fd })) }
  const fromText = (text: string, s: any = null) => { setSample(s); go(hi ? 'पढ़ा जा रहा है…' : 'Reading…', () => api('/api/report/read-text', { body: { text } })) }
  const upd = (i: number, k: keyof Row, v: string) => setRows(rs => rs.map((r, j) => j === i ? { ...r, [k]: v } : r))
  // An old explanation must not sit next to changed values; and the text is written by the server in one language.
  useEffect(() => { setRes(null) }, [rows, city])
  const shownLang = useRef(lang)
  useEffect(() => { if (shownLang.current !== lang) { shownLang.current = lang; if (res) explain(false) } }, [lang])
  const explain = async (scroll = true) => {
    // Say which row is incomplete instead of leaving it out silently.
    const ok = (v: any) => v !== '' && v != null && Number.isFinite(Number(v)) && Number(v) >= 0
    const blank = (v: any) => v === '' || v == null
    const used = rows.filter(r => r.name.trim() || !blank(r.value))
    const bad = used.find(r => !r.name.trim() || !ok(r.value) || (blank(r.low) && blank(r.high)) || (!blank(r.low) && !ok(r.low)) || (!blank(r.high) && !ok(r.high))
      || (ok(r.low) && ok(r.high) && Number(r.low) > Number(r.high)))
    if (bad || !used.length) return setErr(new Error(!used.length ? (hi ? 'कम से कम एक जाँच भरें।' : 'Fill in at least one test.')
      : hi ? `"${bad!.name || 'बिना नाम की जाँच'}" की पंक्ति अधूरी है। नाम, मान और रिपोर्ट पर छपी रेंज संख्या में भरें, या पंक्ति हटा दें।`
        : `The row "${bad!.name || 'with no name'}" is incomplete. Fill in the name, the value and the range printed on the report as numbers, or delete the row.`))
    setBusy(hi ? 'समझाया जा रहा है…' : 'Explaining…'); setErr(null)
    try {
      const body = { lang, city, rows: used.map(r => ({ name: r.name, unit: r.unit, value: Number(r.value), low: num(r.low), high: num(r.high) })) }
      setRes(await api('/api/report/summary', { body }))
      if (scroll) setTimeout(() => document.getElementById('report-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    } catch (e) { setErr(e) } finally { setBusy('') }
  }
  const outside = res ? res.rows.filter((r: any) => r.status !== 'within') : []
  const inside = res ? res.rows.filter((r: any) => r.status === 'within') : []
  const word = (s: string) => s === 'above' ? (hi ? 'रेंज से ऊपर' : 'Above range') : s === 'below' ? (hi ? 'रेंज से नीचे' : 'Below range') : (hi ? 'रेंज में' : 'In range')
  const spec = res?.specialty && SPECIALTIES[res.specialty]
  const share = res ? [res.headline, ...res.points, '', hi ? 'डॉक्टर से पूछें:' : 'Ask the doctor:', ...res.questions.map((q: string) => '• ' + q), '', res.disclaimer].join('\n') : ''
  const spoken = res ? [res.headline, ...res.points.slice(0, 4), res.disclaimer].join(' ') : ''
  return <div className="space-y-5">
    <PageHero icon="report" kicker={hi ? 'रिपोर्ट की तस्वीर कभी सहेजी नहीं जाती' : 'Report images are never stored'} title={<>{hi ? 'लैब रिपोर्ट समझें' : 'Understand a lab report'}</>}
      sub={<>{hi ? 'खून या पेशाब की जाँच की रिपोर्ट डालें। हर मान को रिपोर्ट पर छपी रेंज से मिलाकर सरल भाषा में बताया जाएगा। यह निदान नहीं है।' : 'Add a blood or urine test report. Each value is checked against the range printed on the report and explained in plain words. This is not a diagnosis.'}</>} />
    <div className="grid gap-5 lg:grid-cols-2 lg:gap-8 lg:items-start">
    <div className="space-y-5 min-w-0">
      <section className="card space-y-3">
        <label className="btn-primary w-full cursor-pointer"><Icon name="upload" />{hi ? 'रिपोर्ट की फ़ोटो / PDF डालें' : 'Upload report photo / PDF'}
          <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f) }} /></label>
        <p className="font-semibold text-sm">{hi ? 'या एक नमूना रिपोर्ट आज़माएँ (काल्पनिक नाम और मान)' : 'Or try a sample report (made-up names and values)'}</p>
        <div className="grid gap-2">{(samples || []).map(s => <button key={s.id} className={`btn-ghost justify-start ${sample?.id === s.id ? 'ring-2 ring-teal-700' : ''}`} onClick={() => fromText(s.text, s)}><Icon name="report" />{p(s, 'title')}</button>)}</div>
        {sample && <a className="text-sm text-teal-700 underline" href={sample.image} download>{hi ? 'OCR जाँचने के लिए इस नमूने की फ़ोटो डाउनलोड करें' : 'Download this sample as a photo to test OCR'}</a>}
        <More className="text-sm" triggerClassName="text-teal-700" label={hi ? 'या रिपोर्ट का टेक्स्ट चिपकाएँ' : 'Or paste the report text'}>
          <textarea className="field min-h-32 text-base" value={paste} onChange={e => setPaste(e.target.value)} placeholder={'Haemoglobin 11.2 g/dL 13.0 - 17.0'} />
          <button className="btn-ghost w-full mt-2" disabled={!paste.trim() || !!busy} onClick={() => fromText(paste)}>{hi ? 'टेक्स्ट पढ़ें' : 'Read the text'}</button>
        </More>
      </section>
      {note && <p className="card border-l-4 border-saffron" role="status">{note}</p>}
      {rows.length > 0 && <section className="space-y-3">
        <h2 className="text-xl font-bold text-teal-900">{hi ? '1. मान जाँचें और सुधारें' : '1. Check and correct the values'}</h2>
        <p className="text-sm text-black/65">{hi ? 'नाम, उम्र, डॉक्टर और तारीख वाली पंक्तियाँ हटा दी गई हैं।' : 'Lines with name, age, doctor and date have been removed.'}</p>
        <ul className="bg-white border border-rule rounded-xl divide-y divide-rule">{rows.map((r, i) => <li key={i} className="p-3 space-y-2">
          <div className="flex gap-2"><input aria-label={`${hi ? 'जाँच' : 'Test'} ${i + 1}`} className="field font-semibold flex-1" value={r.name} onChange={e => upd(i, 'name', e.target.value)} />
            <button className="btn-ghost px-3" aria-label={`${hi ? 'पंक्ति हटाएँ' : 'Delete row'} ${i + 1}`} onClick={() => setRows(rs => rs.filter((_, j) => j !== i))}><Icon name="trash" className="w-5 h-5" /></button></div>
          <div className="grid grid-cols-4 gap-2 text-xs text-black/60">
            {([['value', hi ? 'मान' : 'Value'], ['unit', hi ? 'इकाई' : 'Unit'], ['low', hi ? 'रेंज से' : 'Range from'], ['high', hi ? 'रेंज तक' : 'Range to']] as const).map(([k, l]) =>
              <label key={k}>{l}<input className="field num px-2 mt-0.5 text-base" inputMode={k === 'unit' ? 'text' : 'decimal'} value={r[k] ?? ''} onChange={e => upd(i, k, e.target.value)} /></label>)}
          </div></li>)}</ul>
        <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
          <Select label={hi ? 'दोबारा जाँच की दर किस शहर की' : 'City for repeat-test rates'} value={city} onChange={setCity} options={(meta?.cities || []).map((c: any): [string, string] => [c.id, p(c, 'name')])} />
          <button className="btn-ghost" onClick={() => setRows([...rows, { name: '', value: '', unit: '', low: '', high: '' }])}>+ {hi ? 'पंक्ति' : 'Row'}</button>
        </div>
        <button className="btn-accent w-full text-lg" disabled={!!busy || !rows.length} onClick={() => explain()}>{hi ? 'मेरी रिपोर्ट समझाएँ' : 'Explain my report'}</button>
      </section>}
    </div>

    <div className="space-y-4 min-w-0" id="report-result" aria-live="polite">
      {err && <ErrorBox error={err} />}
      {busy && <section className="space-y-3" aria-busy="true"><Loading label={busy} /><div className="card space-y-3"><div className="shimmer h-8 w-3/4 rounded" /><div className="shimmer h-16 rounded-lg" /><div className="shimmer h-16 rounded-lg" /></div></section>}
      {res && !busy && <div className="space-y-4 bs-rise">
        <section className="rounded-2xl bg-teal-900 text-white p-5 space-y-2">
          <p className="display text-2xl md:text-3xl font-bold leading-tight">{res.headline}</p>
          {res.engine === 'gemini' && <p className="text-white/85">{res.message}</p>}
          <p className="text-sm text-white/75">{res.disclaimer}</p>
        </section>
        {res.any_far && <div className="card border-l-4 border-alarm space-y-2" role="alert">
          <p className="font-bold text-alarm flex items-center gap-2"><Icon name="alert" />{hi ? 'कुछ मान रेंज से काफ़ी बाहर हैं' : 'Some values are far outside the range'}</p>
          <p>{hi ? 'यह रिपोर्ट जल्दी किसी डॉक्टर को दिखाएँ। बहुत तबीयत खराब लगे तो 108 पर कॉल करें।' : 'Show this report to a doctor soon. If you feel very unwell, call 108.'}</p>
          <p className="text-xs text-black/55">{hi ? 'हमारा नियम: रेंज की ऊपरी सीमा के दोगुने से ज़्यादा, या निचली सीमा के आधे से कम।' : 'Our rule: more than double the top of the range, or less than half the bottom.'}</p>
        </div>}
        {outside.map((r: any, i: number) => <article key={i} className="card space-y-1.5">
          <div className="flex justify-between gap-3 items-baseline">
            <h3 className="font-bold text-lg text-teal-900">{r.label}</h3>
            <span className="chip bg-saffron-100 text-high font-bold shrink-0">{word(r.status)}</span>
          </div>
          <p><span className="display num text-2xl font-bold">{fmt(r.value)}</span> <span className="text-black/65">{r.unit}</span> <span className="text-sm text-black/65">· {hi ? 'रिपोर्ट की रेंज' : 'report range'} {r.range_text}</span></p>
          <RangeBar value={r.value} low={r.low} high={r.high} status={r.status} />
          {r.what && <p className="text-black/75 pt-1">{r.what}</p>}
          {r.repeat_cost && <div className="text-sm bg-teal-50 rounded-lg p-2 mt-1">
            <p>{hi ? 'यह जाँच दोबारा कराने की सरकारी दर:' : 'Government rate to repeat this test:'} <span className="num font-bold">{inr(r.repeat_cost.rate)}</span> <span className="text-black/60">({r.repeat_cost.name})</span></p>
            <SourceLine source={r.repeat_cost.source} date={r.repeat_cost.date} confidence={r.repeat_cost.confidence} /></div>}
        </article>)}
        {inside.length > 0 && <More className="card" triggerClassName="font-semibold text-teal-900" label={hi ? `${inside.length} जाँचें रेंज के अंदर हैं` : `${inside.length} tests are inside the range`} defaultOpen={outside.length === 0}>
          <ul className="divide-y divide-rule">{inside.map((r: any, i: number) => <li key={i} className="py-2">
            <p className="flex justify-between gap-3"><span className="font-semibold">{r.label}</span><span><span className="num">{fmt(r.value)}</span> {r.unit} <span className="text-sm text-black/55">({r.range_text})</span></span></p>
            {r.what && <p className="text-sm text-black/65">{r.what}</p>}</li>)}</ul>
        </More>}
        {spec && <section className="card space-y-3">
          <p>{hi ? 'यह रिपोर्ट इस विभाग के डॉक्टर देख सकते हैं:' : 'A doctor in this department can read this report:'} <span className="font-bold text-teal-900">{spec[hi ? 1 : 0]}</span></p>
          <p className="text-sm text-black/65">{hi ? 'पहले उन्हीं डॉक्टर को दिखाएँ जिन्होंने जाँच लिखी थी।' : 'First show it to the doctor who ordered the test.'}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Link className="btn-primary" to={`/discover?specialty=${res.specialty}`}><Icon name="hospital" />{t('findHospital')}</Link>
            <Link className="btn-ghost" to={`/doctor-guide?specialty=${res.specialty}`}><Icon name="shield" />{hi ? 'डॉक्टर से मिलने की तैयारी' : 'Doctor visit guide'}</Link>
          </div>
        </section>}
        {res.questions.length > 0 && <section className="card space-y-3">
          <h2 className="text-lg font-bold text-teal-900">{hi ? 'डॉक्टर से पूछने के सवाल' : 'Questions to ask the doctor'}</h2>
          <ol className="list-decimal pl-5 space-y-1.5">{res.questions.map((q: string) => <li key={q}>{q}</li>)}</ol>
        </section>}
        <ShareButtons text={share} hi={hi} extra={<SpeakButton text={spoken} hi={hi} />} />
        <p className="text-xs text-black/55">{t('source')}: {res.source}</p>
      </div>}
      {!res && !busy && !err && <div className="card text-black/65">{hi ? 'रिपोर्ट डालें या एक नमूना चुनें। नतीजा यहाँ दिखेगा।' : 'Add a report or pick a sample. The result appears here.'}</div>}
    </div>
    </div>
  </div>
}
