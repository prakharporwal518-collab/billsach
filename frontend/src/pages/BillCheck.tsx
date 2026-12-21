import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { inr } from '../lib/format'
import { BenchmarkBar, ErrorBox, Icon, Loading, Select, SourceLine, useMeta } from '../components/ui'
import { More } from '@/components/ui/more'
import { Badge } from '@/components/ui/badge'

type Row = { description: string; qty: number; unit_price: number; amount: number }
const FLAG: Record<string, [string, string]> = {
  duplicate: ['Appears twice', 'दो बार लिखा है'], vague: ['Vague item — ask for details', 'अस्पष्ट — ब्योरा माँगें'],
  arithmetic: ['Qty × rate ≠ amount', 'मात्रा × दर ≠ राशि'], possibly_in_package: ['Possibly included in package', 'शायद पैकेज में शामिल'],
}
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
  const COLS = { qty: hi ? 'मात्रा' : 'Qty', unit_price: hi ? 'दर ₹' : 'Rate ₹', amount: hi ? 'राशि ₹' : 'Amount ₹' }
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
      {raw && <More className="text-xs" triggerClassName="text-teal-700" label={hi ? 'OCR से पढ़ा गया टेक्स्ट' : 'Text read by OCR'}><pre className="whitespace-pre-wrap bg-white p-2 rounded">{raw}</pre></More>}
      <div className="grid grid-cols-3 gap-2">
        <Select label={t('city')} value={ctx.city} onChange={v => setCtx({ ...ctx, city: v })} options={(meta?.cities || []).map((c: any): [string, string] => [c.id, p(c, 'name')])} />
        <Select label={t('category')} value={ctx.category} onChange={v => setCtx({ ...ctx, category: v })} options={(['private_non_nabh', 'private_nabh', 'private_unstated', 'government'] as const).map(c => [c, t(c)])} />
        <Select label={t('ward')} value={ctx.ward} onChange={v => setCtx({ ...ctx, ward: v })} options={(['general', 'semi_private', 'private'] as const).map(w => [w, t(w)])} />
      </div>
      <div className="bg-white border border-rule rounded-xl">
        <div className="grid grid-cols-[4rem_1fr_1fr_3rem] gap-2 px-3 pt-3 pb-1 text-xs font-semibold text-black/60 border-b border-rule">
          <span>{COLS.qty}</span><span>{COLS.unit_price}</span><span>{COLS.amount}</span><span className="sr-only">{hi ? 'हटाएँ' : 'Delete'}</span></div>
        <ul className="divide-y divide-rule">{rows.map((r, i) => <li key={i} className="px-3 py-3 space-y-2">
          <input aria-label={`${hi ? 'विवरण' : 'Description'} ${i + 1}`} className="field font-semibold" value={r.description} onChange={e => upd(i, 'description', e.target.value)} placeholder={hi ? 'विवरण' : 'Description'} />
          <div className="grid grid-cols-[4rem_1fr_1fr_3rem] gap-2">
            {(['qty', 'unit_price', 'amount'] as const).map(k => <input key={k} aria-label={`${COLS[k]} ${i + 1}`} className="field num px-2" type="number" inputMode="decimal" min={0} value={r[k]} onChange={e => upd(i, k, e.target.value)} />)}
            <button className="btn-ghost px-0" aria-label={`${hi ? 'पंक्ति हटाएँ' : 'Delete row'} ${i + 1}`} onClick={() => setRows(rs => rs.filter((_, j) => j !== i))}><Icon name="trash" className="w-5 h-5" /></button>
          </div></li>)}</ul></div>
      <div className="flex gap-2">
        <button className="btn-ghost flex-1" onClick={() => setRows([...rows, { description: '', qty: 1, unit_price: 0, amount: 0 }])}>+ {hi ? 'पंक्ति जोड़ें' : 'Add row'}</button>
        <label className="flex-1"><span className="sr-only">Stated total</span><input className="field" type="number" inputMode="decimal" placeholder={hi ? 'बिल का कुल ₹' : 'Bill total ₹'} value={stated} onChange={e => setStated(e.target.value)} /></label>
      </div>
      <button className="btn-accent w-full text-lg" disabled={!!busy || !rows.some(r => r.description.trim())} onClick={check}>{hi ? 'सरकारी दर से जाँचें' : 'Check against government rates'}</button>
    </section>}
    {!rows.length && !busy && <div className="card text-center muted py-6">{hi ? 'बिल डालें या नमूना बिल चुनें।' : 'Upload a bill or pick a sample to begin.'}</div>}
    {res && <section ref={resRef} className="space-y-3">
      <h2 className="text-xl font-bold text-teal-900">{hi ? '2. नतीजा' : '2. Result'}</h2>
      <div className="card space-y-3">
        <div className="grid grid-cols-4 text-center divide-x divide-rule">
          {([['green', res.summary.green, 'text-ok'], ['yellow', res.summary.yellow, 'text-high'], ['red', res.summary.red, 'text-alarm'], ['grey', res.summary.no_benchmark, 'text-black/55']] as const).map(([k, n, c]) =>
            <div key={k} className="px-1"><div className={`num text-3xl font-bold ${c}`}>{n}</div><div className="text-[0.72rem] leading-tight text-black/65">{L(LABEL[k]).split('(')[0]}</div></div>)}
        </div>
        {res.summary.amount_above_benchmark > 0 && <p className="border-t border-rule pt-3">{hi ? 'पीली/लाल पंक्तियों में सरकारी दर से कुल अंतर' : 'Above the government rate on yellow and red lines'}: <b className="num text-lg">{inr(res.summary.amount_above_benchmark)}</b></p>}
        {res.total_mismatch && <p className="font-semibold text-alarm">{hi ? 'जोड़ में अंतर' : 'Total mismatch'}: {hi ? 'बिल का कुल' : 'bill says'} <span className="num">{inr(res.stated_total)}</span>, {hi ? 'पंक्तियों का जोड़' : 'lines add to'} <span className="num">{inr(res.computed_total)}</span></p>}
        <p className="text-sm text-black/65">{p(res, 'note')}</p>
      </div>
      <ul className="bg-white border border-rule rounded-xl divide-y divide-rule">{res.rows.map((o: any) => <li key={o.index} className="p-4 space-y-1">
        <div className="flex justify-between items-baseline gap-3"><p className="font-semibold leading-snug">{o.description}</p><p className="num font-bold text-lg whitespace-nowrap">{inr(o.amount)}</p></div>
        {o.ratio != null && <BenchmarkBar ratio={o.ratio} color={o.color} />}
        <p className="text-sm"><span className={`font-semibold ${({ green: 'text-ok', yellow: 'text-high', red: 'text-alarm' } as any)[o.color] || 'text-black/65'}`}>{L(LABEL[o.color])}</span>{o.ratio != null && <span className="num font-bold"> {o.ratio}×</span>}</p>
        {o.benchmark != null && <p className="text-sm text-black/70">{hi ? 'दर' : 'Rate'} <span className="num">{inr(o.unit_price)}</span>, {hi ? 'सरकारी दर' : 'government rate'} <span className="num">{inr(o.benchmark)}</span>{o.match?.is_package && ctx.ward !== 'semi_private' ? (hi ? ' (वार्ड नियम सहित)' : ' (ward rule applied)') : ''}</p>}
        {o.package_component && <p className="text-sm text-black/60">{hi ? 'CGHS में इसकी अलग दर नहीं है; यह आमतौर पर पैकेज दर में शामिल होता है।' : 'CGHS has no separate rate for this; it is usually part of the package rate.'}</p>}
        {o.flags.length > 0 && <div className="flex flex-wrap gap-1.5 pt-1">{o.flags.map((f: string) => <Badge key={f} className="bg-saffron-100 text-teal-950 text-[0.8rem]">{L(FLAG[f])}</Badge>)}</div>}
        {o.match && <More className="text-sm pt-1 group" triggerClassName="text-teal-800 font-semibold" label={hi ? 'स्रोत और मिलान' : 'Source and match'}>
          <p className="text-black/65 mt-1">CGHS: “{o.match.cghs_name}”, {hi ? 'मिलान' : 'match'} {o.match_score}%</p>
          <SourceLine source={o.match.source} date={o.match.date} confidence={o.match.confidence} /></More>}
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
