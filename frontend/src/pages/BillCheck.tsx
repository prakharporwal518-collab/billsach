import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { inr } from '../lib/format'
import { ErrorBox, Icon, Loading, Select, SourceLine, useMeta } from '../components/ui'

type Row = { description: string; qty: number; unit_price: number; amount: number }
const FLAG: Record<string, [string, string]> = {
  duplicate: ['Appears twice', 'दो बार लिखा है'], vague: ['Vague item — ask for details', 'अस्पष्ट — ब्योरा माँगें'],
  arithmetic: ['Qty × rate ≠ amount', 'मात्रा × दर ≠ राशि'], possibly_in_package: ['Possibly included in package', 'शायद पैकेज में शामिल'],
}
const COL: Record<string, string> = { green: 'border-l-teal-600 bg-teal-50/50', yellow: 'border-l-amber-500 bg-amber-50', red: 'border-l-red-600 bg-red-50', grey: 'border-l-black/20' }
const LABEL: Record<string, [string, string]> = {
  green: ['Close to benchmark (up to 1.5x)', 'मानक के करीब (1.5 गुना तक)'], yellow: ['Above government benchmark (1.5–2.5x)', 'सरकारी मानक से अधिक (1.5–2.5 गुना)'],
  red: ['Well above government benchmark (over 2.5x)', 'सरकारी मानक से काफ़ी अधिक (2.5 गुना से ज़्यादा)'], grey: ['No benchmark found', 'कोई मानक नहीं मिला'],
}
export default function BillCheck() {
  const { t, p, lang } = useI18n()
  const hi = lang === 'hi', L = (x: [string, string]) => x[hi ? 1 : 0]
  const { meta } = useMeta()
  const [samples, setSamples] = useState<any[]>([])
  const [rows, setRows] = useState<Row[]>([]), [ctx, setCtx] = useState({ city: 'bhopal', category: 'private_non_nabh', ward: 'semi_private' })
  const [stated, setStated] = useState<string>(''), [sample, setSample] = useState<any>(null)
  const [busy, setBusy] = useState(''), [err, setErr] = useState<any>(null), [res, setRes] = useState<any>(null), [raw, setRaw] = useState('')
  const [copied, setCopied] = useState(false)
  const resRef = useRef<HTMLDivElement>(null)
  useEffect(() => { api('/api/bill/samples').then(setSamples).catch(() => {}) }, [])
  const loadSample = (b: any) => { setSample(b); setRows(b.rows); setCtx({ city: b.city, category: b.category, ward: b.ward }); setStated(String(b.stated_total)); setRes(null); setRaw('') }
  const upload = async (f: File) => {
    setErr(null); setRes(null); setSample(null)
    if (f.size > 5 * 1024 * 1024) return setErr(new Error(hi ? 'फ़ाइल 5 MB से बड़ी है' : 'File is larger than 5 MB'))
    const fd = new FormData(); fd.append('file', f)
    setBusy(hi ? 'बिल पढ़ रहे हैं (OCR)…' : 'Reading your bill (OCR)…')
    try { const r = await api('/api/bill/extract', { form: fd }); setRows(r.rows.length ? r.rows : [{ description: '', qty: 1, unit_price: 0, amount: 0 }]); setRaw(r.raw_text) }
    catch (e) { setErr(e) } finally { setBusy('') }
  }
  const check = async () => {
    setErr(null); setBusy(hi ? 'सरकारी दरों से मिला रहे हैं…' : 'Matching with government rates…')
    try {
      const r = await api('/api/bill/check', { body: { rows: rows.filter(r => r.description.trim()), ...ctx, stated_total: stated ? Number(stated) : null, lang } })
      setRes(r); setTimeout(() => resRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
    } catch (e) { setErr(e) } finally { setBusy('') }
  }
  const upd = (i: number, k: keyof Row, v: string) => setRows(rs => rs.map((r, j) => j !== i ? r : { ...r, [k]: k === 'description' ? v : Number(v) || 0 }))
  const qText = res?.questions?.join('\n') || ''
  return <div className="space-y-5">
    <h1 className="text-2xl font-bold text-teal-900">{t('checkBill')}</h1>
    <p className="muted">{hi ? 'अस्पताल का कोटेशन या बिल डालें। हर लाइन को सरकारी CGHS दर से मिलाया जाएगा। बिल की तस्वीर सहेजी नहीं जाती।' : 'Add a hospital quote or bill. Each line is compared with the government CGHS rate. Your bill image is never stored.'}</p>
    <section className="card space-y-3">
      <label className="btn-primary w-full cursor-pointer"><Icon name="upload" />{hi ? 'बिल की फ़ोटो / PDF डालें' : 'Upload bill photo / PDF'}
        <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={e => e.target.files?.[0] && upload(e.target.files[0])} /></label>
      <p className="font-semibold text-sm">{hi ? 'या एक नमूना बिल आज़माएँ' : 'Or try a sample bill'}</p>
      <div className="grid gap-2">{samples.map(b => <button key={b.id} className={`btn-ghost justify-start ${sample?.id === b.id ? 'ring-2 ring-teal-700' : ''}`} onClick={() => loadSample(b)}><Icon name="bill" />{p(b, 'title')}</button>)}</div>
      <a className="text-sm text-teal-700 underline" href="/samples/sample_bill_knee.png" download>{hi ? 'OCR जाँचने के लिए नमूना बिल की फ़ोटो डाउनलोड करें' : 'Download a sample bill photo to test OCR'}</a>
    </section>
    {busy && <Loading label={busy} />}
    {err && <ErrorBox error={err} />}
    {rows.length > 0 && <section className="space-y-3">
      <h2 className="text-xl font-bold text-teal-900">{hi ? '1. पंक्तियाँ जाँचें और सुधारें' : '1. Check and correct the rows'}</h2>
      {sample && <p className="text-xs bg-sand rounded-lg p-2">{sample.note} {sample.hospital} · {sample.patient}</p>}
      {raw && <details className="text-xs"><summary className="cursor-pointer text-teal-700">{hi ? 'OCR से पढ़ा गया टेक्स्ट' : 'Text read by OCR'}</summary><pre className="whitespace-pre-wrap bg-white p-2 rounded">{raw}</pre></details>}
      <div className="grid grid-cols-3 gap-2">
        <Select label={t('city')} value={ctx.city} onChange={v => setCtx({ ...ctx, city: v })} options={(meta?.cities || []).map((c: any): [string, string] => [c.id, p(c, 'name')])} />
        <Select label={t('category')} value={ctx.category} onChange={v => setCtx({ ...ctx, category: v })} options={(['private_non_nabh', 'private_nabh', 'government'] as const).map(c => [c, t(c)])} />
        <Select label={t('ward')} value={ctx.ward} onChange={v => setCtx({ ...ctx, ward: v })} options={(['general', 'semi_private', 'private'] as const).map(w => [w, t(w)])} />
      </div>
      <ul className="space-y-2">{rows.map((r, i) => <li key={i} className="card p-3 space-y-2">
        <div className="flex gap-2"><input aria-label="Description" className="field flex-1" value={r.description} onChange={e => upd(i, 'description', e.target.value)} placeholder={hi ? 'विवरण' : 'Description'} />
          <button className="btn-ghost px-3" aria-label="Delete row" onClick={() => setRows(rs => rs.filter((_, j) => j !== i))}><Icon name="trash" className="w-5 h-5" /></button></div>
        <div className="grid grid-cols-3 gap-2 text-sm">
          {(['qty', 'unit_price', 'amount'] as const).map(k => <label key={k}><span className="text-xs text-black/60">{{ qty: hi ? 'मात्रा' : 'Qty', unit_price: hi ? 'दर ₹' : 'Rate ₹', amount: hi ? 'राशि ₹' : 'Amount ₹' }[k]}</span>
            <input className="field" type="number" inputMode="decimal" min={0} value={r[k]} onChange={e => upd(i, k, e.target.value)} /></label>)}
        </div></li>)}</ul>
      <div className="flex gap-2">
        <button className="btn-ghost flex-1" onClick={() => setRows([...rows, { description: '', qty: 1, unit_price: 0, amount: 0 }])}>+ {hi ? 'पंक्ति जोड़ें' : 'Add row'}</button>
        <label className="flex-1"><span className="sr-only">Stated total</span><input className="field" type="number" inputMode="decimal" placeholder={hi ? 'बिल का कुल ₹' : 'Bill total ₹'} value={stated} onChange={e => setStated(e.target.value)} /></label>
      </div>
      <button className="btn-accent w-full text-lg" disabled={!!busy || !rows.some(r => r.description.trim())} onClick={check}>{hi ? 'सरकारी दर से जाँचें' : 'Check against government rates'}</button>
    </section>}
    {!rows.length && !busy && <div className="card text-center muted py-6">{hi ? 'बिल डालें या नमूना बिल चुनें।' : 'Upload a bill or pick a sample to begin.'}</div>}
    {res && <section ref={resRef} className="space-y-3">
      <h2 className="text-xl font-bold text-teal-900">{hi ? '2. नतीजा' : '2. Result'}</h2>
      <div className="grid grid-cols-4 gap-2 text-center">
        {([['green', res.summary.green, 'bg-teal-100'], ['yellow', res.summary.yellow, 'bg-amber-100'], ['red', res.summary.red, 'bg-red-100'], ['grey', res.summary.no_benchmark, 'bg-sand']] as const).map(([k, n, c]) =>
          <div key={k} className={`rounded-xl p-2 ${c}`}><div className="text-2xl font-bold">{n}</div><div className="text-[11px] leading-tight">{L(LABEL[k]).split('(')[0]}</div></div>)}
      </div>
      <div className="card bg-teal-50 border-teal-100 text-sm"><p>{p(res, 'note')}</p>
        {res.summary.amount_above_benchmark > 0 && <p className="mt-1">{hi ? 'पीली/लाल पंक्तियों में सरकारी मानक से कुल अंतर' : 'Total difference from the government benchmark on yellow/red lines'}: <b>{inr(res.summary.amount_above_benchmark)}</b></p>}
        {res.total_mismatch && <p className="mt-1 font-semibold text-red-800">{hi ? 'जोड़ में अंतर' : 'Total mismatch'}: {hi ? 'बिल का कुल' : 'bill says'} {inr(res.stated_total)}, {hi ? 'पंक्तियों का जोड़' : 'lines add to'} {inr(res.computed_total)}</p>}
      </div>
      <ul className="space-y-2">{res.rows.map((o: any) => <li key={o.index} className={`card border-l-[6px] ${COL[o.color]}`}>
        <div className="flex justify-between gap-2"><b>{o.description}</b><b className="whitespace-nowrap">{inr(o.amount)}</b></div>
        <p className="text-sm">{L(LABEL[o.color])}{o.ratio != null && <> · <b>{o.ratio}x</b></>}</p>
        {o.benchmark != null && <p className="text-sm text-black/70">{hi ? 'दर' : 'Rate'} {inr(o.unit_price)} · {hi ? 'सरकारी मानक' : 'Govt benchmark'} {inr(o.benchmark)}{o.match?.is_package && ctx.ward !== 'semi_private' ? (hi ? ' (वार्ड नियम सहित)' : ' (ward rule applied)') : ''}</p>}
        {o.match && <p className="text-xs text-black/55">CGHS: “{o.match.cghs_name}” · match {o.match_score}%</p>}
        {o.package_component && <p className="text-xs text-black/55">{hi ? 'CGHS में इसकी अलग दर नहीं है; यह आमतौर पर पैकेज दर में शामिल होता है।' : 'CGHS has no separate rate for this; it is usually part of the package rate.'}</p>}
        {o.match && <SourceLine source={o.match.source} date={o.match.date} confidence={o.match.confidence} />}
        {o.flags.length > 0 && <div className="flex flex-wrap gap-1 mt-1">{o.flags.map((f: string) => <span key={f} className="chip bg-saffron-100 text-amber-900">{L(FLAG[f])}</span>)}</div>}
      </li>)}</ul>
      {res.questions.length > 0 && <div className="card space-y-2">
        <h3 className="font-bold text-teal-900">{hi ? 'अस्पताल से पूछने के लिए विनम्र सवाल' : 'Polite questions to ask the hospital'}</h3>
        <p className="text-sm">{res.questions[0]}</p>
        <ol className="list-decimal pl-5 space-y-1 text-sm">{res.questions.slice(1, -1).map((q: string, i: number) => <li key={i}>{q}</li>)}</ol>
        <p className="text-sm">{res.questions[res.questions.length - 1]}</p>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-primary" onClick={() => { navigator.clipboard?.writeText(qText); setCopied(true); setTimeout(() => setCopied(false), 2000) }}>{copied ? (hi ? 'कॉपी हो गया' : 'Copied') : (hi ? 'कॉपी करें' : 'Copy')}</button>
          <a className="btn-ghost" href={`https://wa.me/?text=${encodeURIComponent(qText)}`} target="_blank" rel="noreferrer">WhatsApp</a>
        </div>
      </div>}
      <p className="text-xs text-black/55">{t('privateNote')}</p>
      <Link to="/planner" className="btn-ghost w-full">{hi ? 'खर्च अपनी योजना में दर्ज करें' : 'Record these expenses in my plan'}</Link>
    </section>}
  </div>
}
