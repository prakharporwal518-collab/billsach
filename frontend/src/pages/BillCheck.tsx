import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { inr } from '../lib/format'
import { BenchmarkBar, CountUp, ErrorBox, Icon, Loading, NumInput, Select, SourceLine, useMeta , PageHero } from '../components/ui'
import { More } from '@/components/ui/more'
import { SpeakButton, ShareButtons, SITE } from '../components/share'
import { WhyMatch } from '../components/why-match'
import { Badge } from '@/components/ui/badge'

type Row = { description: string; qty: number; unit_price: number; amount: number; check?: boolean }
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
  const resRef = useRef<HTMLDivElement>(null)
  useEffect(() => { api('/api/bill/samples').then(setSamples).catch(() => {}) }, [])
  const loadSample = (b: any) => { setSample(b); setRows(b.rows); setCtx({ city: b.city, category: b.category, ward: b.ward }); setStated(String(b.stated_total)); setRes(null); setRaw('') }
  const upload = async (f: File) => {
    setErr(null); setRes(null); setSample(null); setRows([]); setRaw(''); setStated('')  // nothing from the last bill may mix with this one
    if (f.size > 5 * 1024 * 1024) return setErr(new Error(hi ? 'फ़ाइल 5 MB से बड़ी है' : 'File is larger than 5 MB'))
    const fd = new FormData(); fd.append('file', f)
    setBusy(hi ? 'बिल पढ़ रहे हैं (OCR)… पहली बार में एक मिनट तक लग सकता है।' : 'Reading your bill (OCR)… The first time can take up to a minute.')
    try { const r = await api('/api/bill/extract', { form: fd }); setRows(r.rows.length ? r.rows : [{ description: '', qty: 1, unit_price: 0, amount: 0 }]); setRaw(r.raw_text) }
    catch (e) { setErr(e) } finally { setBusy('') }
  }
  const check = async (scroll = true) => {
    setErr(null); setBusy(hi ? 'सरकारी दरों से मिला रहे हैं…' : 'Matching with government rates…')
    try {
      const r = await api('/api/bill/check', { body: { rows: rows.filter(r => r.description.trim()), ...ctx, stated_total: Number(stated) > 0 ? Number(stated) : null, lang } })
      setRes(r); if (scroll) setTimeout(() => resRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
    } catch (e) { setErr(e) } finally { setBusy('') }
  }
  // An old result must not sit next to changed numbers; and the questions are written by the server in one language.
  useEffect(() => { setRes(null) }, [rows, ctx, stated])
  const shownLang = useRef(lang)
  useEffect(() => { if (shownLang.current !== lang) { shownLang.current = lang; if (res) check(false) } }, [lang])
  const upd = (i: number, k: keyof Row, v: string | number) => setRows(rs => rs.map((r, j) => j !== i ? r : { ...r, check: false, [k]: k === 'description' ? v : Number(v) || 0 }))
  const qText = res?.questions?.join('\n') || ''
  // Shareable report: only line items and rates (no patient or hospital names), wording rules kept, link back.
  const cityName = (meta?.cities || []).find((c: any) => c.id === ctx.city)
  const flagged = res ? res.rows.filter((o: any) => o.color === 'yellow' || o.color === 'red' || o.flags.length) : []
  const lineText = (o: any) => `• ${o.description}: ${inr(o.amount)}` + (o.ratio != null ? (hi ? `, सरकारी दर का ${o.ratio} गुना (CGHS ${inr(o.benchmark)})` : `, ${o.ratio}× the government rate (CGHS ${inr(o.benchmark)})`) : '')
    + (o.flags.length ? ` [${o.flags.map((f: string) => L(FLAG[f])).join(', ')}]` : '')
  const report = !res ? '' : (hi ? [
    'BillSach बिल जाँच (सांकेतिक अनुमान)', cityName ? `शहर: ${p(cityName, 'name')}` : '',
    `${res.rows.length} पंक्तियाँ जाँचीं: ${res.summary.green} मानक के करीब, ${res.summary.yellow} सरकारी मानक से अधिक, ${res.summary.red} काफ़ी अधिक, ${res.summary.no_benchmark} का कोई मानक नहीं।`,
    res.summary.amount_above_benchmark > 0 ? `पीली/लाल पंक्तियों में सरकारी दर से कुल अंतर: ${inr(res.summary.amount_above_benchmark)}` : '',
    res.total_mismatch ? `जोड़ में अंतर: बिल का कुल ${inr(res.stated_total)}, पंक्तियों का जोड़ ${inr(res.computed_total)}` : '',
    flagged.length ? '\nपूछने लायक पंक्तियाँ:\n' + flagged.map(lineText).join('\n') : '',
    res.questions.length ? '\nअस्पताल से पूछने के विनम्र सवाल BillSach में देखें।' : '',
    '\nनिजी अस्पताल कानूनी रूप से सरकारी दर से अधिक ले सकते हैं। यह अंतिम कीमत नहीं है।', `अपना बिल जाँचें: ${SITE}/bill`]
  : [
    'BillSach bill check (indicative estimate)', cityName ? `City: ${p(cityName, 'name')}` : '',
    `${res.rows.length} lines checked: ${res.summary.green} close to benchmark, ${res.summary.yellow} above government benchmark, ${res.summary.red} well above, ${res.summary.no_benchmark} with no benchmark.`,
    res.summary.amount_above_benchmark > 0 ? `Above the government rate on yellow and red lines: ${inr(res.summary.amount_above_benchmark)}` : '',
    res.total_mismatch ? `Total mismatch: bill says ${inr(res.stated_total)}, lines add to ${inr(res.computed_total)}` : '',
    flagged.length ? '\nLines worth asking about:\n' + flagged.map(lineText).join('\n') : '',
    res.questions.length ? '\nPolite questions to ask the hospital are in BillSach.' : '',
    '\nPrivate hospitals may legally charge more than the government rate. This is not a final price.', `Check your bill: ${SITE}/bill`]).filter(Boolean).join('\n')
  // What "Listen" reads: the short summary, then only the lines above the benchmark (the full list is too long to hear).
  const aboveLines = res ? res.rows.filter((o: any) => o.color === 'yellow' || o.color === 'red') : []
  const billedAbove = aboveLines.reduce((a: number, o: any) => a + o.unit_price * o.qty, 0)
  const govAbove = aboveLines.reduce((a: number, o: any) => a + o.benchmark * o.qty, 0)
  const above = flagged.filter((o: any) => o.ratio != null && (o.color === 'yellow' || o.color === 'red'))
  const otherAsk = flagged.length - above.length
  const spoken = !res ? '' : (hi
    ? `आपके बिल में ${res.rows.length} पंक्तियाँ हैं। ${res.summary.green} सरकारी मानक के करीब हैं, ${res.summary.yellow} मानक से अधिक हैं, और ${res.summary.red} काफ़ी अधिक हैं। ` + (res.summary.amount_above_benchmark > 0 ? `इन पंक्तियों में सरकारी दर से कुल ${inr(res.summary.amount_above_benchmark)} का अंतर है। ` : '') + (above.length ? 'सरकारी दर से अधिक पंक्तियाँ: ' + above.map((o: any) => `${o.description}, ${o.ratio}×`).join('। ') + '। ' : '') + (otherAsk > 0 ? `${otherAsk} और पंक्तियों के बारे में पूछना ठीक रहेगा, जैसे पैकेज में शामिल या अस्पष्ट शुल्क। ` : '') + 'निजी अस्पताल कानूनी रूप से अधिक ले सकते हैं। यह अंतिम कीमत नहीं है।'
    : `Your bill has ${res.rows.length} lines. ${res.summary.green} are close to the government benchmark, ${res.summary.yellow} are above it, and ${res.summary.red} are well above it. ` + (res.summary.amount_above_benchmark > 0 ? `Together these lines are ${inr(res.summary.amount_above_benchmark)} above the government rate. ` : '') + (above.length ? 'Lines above the government rate: ' + above.map((o: any) => `${o.description}, ${o.ratio}×`).join('. ') + '. ' : '') + (otherAsk > 0 ? `${otherAsk} more lines are worth asking about, such as charges that may be in the package or are vague. ` : '') + 'Private hospitals may legally charge more. This is not a final price.')
  const COLS = { qty: hi ? 'मात्रा' : 'Qty', unit_price: hi ? 'दर ₹' : 'Rate ₹', amount: hi ? 'राशि ₹' : 'Amount ₹' }
  return <div className="space-y-5">
    <PageHero icon="bill" kicker={hi ? 'बिल की तस्वीर कभी सहेजी नहीं जाती' : 'Bill images are never stored'} title={<>{t('checkBill')}</>} sub={<>{hi ? 'अस्पताल का कोटेशन या बिल डालें। हर लाइन को सरकारी CGHS दर से मिलाया जाएगा। बिल की तस्वीर सहेजी नहीं जाती।' : 'Add a hospital quote or bill. Each line is compared with the government CGHS rate. Your bill image is never stored.'}</>} />
    <div className="grid gap-5 lg:grid-cols-2 lg:gap-8 lg:items-start">
    <div className="space-y-5 min-w-0">
    <section className="card space-y-3">
      <label className="btn-primary w-full cursor-pointer"><Icon name="upload" />{hi ? 'बिल की फ़ोटो / PDF डालें' : 'Upload bill photo / PDF'}
        <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f) }} /></label>
      <p className="font-semibold text-sm">{hi ? 'या एक नमूना बिल आज़माएँ' : 'Or try a sample bill'}</p>
      <div className="grid gap-2">{samples.map(b => <button key={b.id} className={`btn-ghost justify-start ${sample?.id === b.id ? 'ring-2 ring-teal-700' : ''}`} onClick={() => loadSample(b)}><Icon name="bill" />{p(b, 'title')}</button>)}</div>
      <a className="text-sm text-teal-700 underline" href="/samples/sample_bill_knee.png" download>{hi ? 'OCR जाँचने के लिए नमूना बिल की फ़ोटो डाउनलोड करें' : 'Download a sample bill photo to test OCR'}</a>
    </section>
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
        <ul className="divide-y divide-rule">{rows.map((r, i) => <li key={i} className={`px-3 py-3 space-y-2 ${r.check ? 'bg-saffron-100/70 border-l-4 border-saffron' : ''}`}>
          {r.check && <p className="text-sm font-semibold text-high">{hi ? 'यह पंक्ति ठीक से नहीं पढ़ी गई होगी। नाम और मात्रा बिल से मिलाकर देखें।' : 'This line may not have been read correctly. Check the name and quantity against your bill.'}</p>}
          <input aria-label={`${hi ? 'विवरण' : 'Description'} ${i + 1}`} className="field font-semibold" value={r.description} onChange={e => upd(i, 'description', e.target.value)} placeholder={hi ? 'विवरण' : 'Description'} />
          <div className="grid grid-cols-[4rem_1fr_1fr_3rem] gap-2">
            {(['qty', 'unit_price', 'amount'] as const).map(k => <NumInput key={k} aria-label={`${COLS[k]} ${i + 1}`} className="field num px-2" max={k === 'qty' ? 10000 : 1e8} value={r[k]} onChange={n => upd(i, k, n)} />)}
            <button className="btn-ghost px-0" aria-label={`${hi ? 'पंक्ति हटाएँ' : 'Delete row'} ${i + 1}`} onClick={() => setRows(rs => rs.filter((_, j) => j !== i))}><Icon name="trash" className="w-5 h-5" /></button>
          </div></li>)}</ul></div>
      <div className="flex gap-2">
        <button className="btn-ghost flex-1" onClick={() => setRows([...rows, { description: '', qty: 1, unit_price: 0, amount: 0 }])}>+ {hi ? 'पंक्ति जोड़ें' : 'Add row'}</button>
        <label className="flex-1"><span className="sr-only">{hi ? 'बिल का कुल ₹' : 'Bill total ₹'}</span><input className="field" type="number" inputMode="decimal" min={0} step="any" placeholder={hi ? 'बिल का कुल ₹' : 'Bill total ₹'} value={stated} onChange={e => setStated(e.target.value)} /></label>
      </div>
      <button className="btn-accent w-full text-lg" disabled={!!busy || !rows.some(r => r.description.trim())} onClick={() => check()}>{hi ? 'सरकारी दर से जाँचें' : 'Check against government rates'}</button>
    </section>}
    </div>
    <div className="space-y-5 min-w-0">
    {busy && <section className="space-y-3" aria-busy="true">
      <Loading label={busy} />
      <div className="card space-y-3" aria-hidden>
        <div className="grid grid-cols-4 gap-3">{[0, 1, 2, 3].map(i => <div key={i} className="shimmer h-14 rounded-lg" />)}</div>
        <div className="shimmer h-5 w-2/3 rounded" />
        {[0, 1, 2].map(i => <div key={i} className="space-y-2 pt-2"><div className="shimmer h-4 w-1/2 rounded" /><div className="shimmer h-3.5 rounded" /></div>)}
      </div>
    </section>}
    {err && <ErrorBox error={err} />}
    {!res && !busy && <section className="hidden lg:block card bg-sand/60 space-y-4" aria-labelledby="how">
      <h2 id="how" className="text-xl font-bold text-teal-900">{hi ? 'जाँच कैसे होती है' : 'How the check works'}</h2>
      <ol className="space-y-4">{(hi ? [['बिल डालें', 'फ़ोटो, PDF या नमूना बिल। हम पंक्तियाँ पढ़ते हैं; आप उन्हें सुधार सकते हैं।'], ['सरकारी दर से मिलान', 'हर पंक्ति को आपके शहर की CGHS दर से मिलाया जाता है, स्रोत और पेज के साथ।'], ['विनम्र सवाल', 'सरकारी दर से ऊपर वाली पंक्तियों के लिए अस्पताल से पूछने के सवाल मिलते हैं।']]
        : [['Add the bill', 'A photo, a PDF or a sample bill. We read the rows; you can correct them.'], ['Match the government rate', 'Each row is matched to the CGHS rate for your city, with source and page.'], ['Polite questions', 'For rows above the government benchmark, you get questions to ask the hospital.']]).map(([a, b], i) =>
        <li key={a} className="flex gap-4"><span className="w-10 h-10 rounded-full bg-white text-teal-900 font-bold grid place-items-center shrink-0 num">{i + 1}</span><span><b className="block text-teal-900">{a}</b><span className="text-black/70">{b}</span></span></li>)}</ol>
    </section>}
    {res && <section ref={resRef} className="space-y-3 bs-rise">
      <h2 className="text-xl font-bold text-teal-900">{hi ? '2. नतीजा' : '2. Result'}</h2>
      <div className="card space-y-4">
        {/* The headline finding comes first and big: how far the yellow and red lines sit above the government rate. */}
        {res.summary.amount_above_benchmark > 0 ? <div className="space-y-3">
          <p className="font-semibold text-teal-900">{hi ? `${aboveLines.length} पंक्तियाँ सरकारी दर से ऊपर, कुल` : `${aboveLines.length} ${aboveLines.length === 1 ? 'line is' : 'lines are'} above the government rate by`}</p>
          <p className="display num text-[2.75rem] leading-none font-bold text-high"><CountUp value={res.summary.amount_above_benchmark} format={inr} ms={700} /></p>
          <div className="space-y-2 pt-1" role="img" aria-label={hi ? `इन पंक्तियों का बिल ${inr(billedAbove)}, सरकारी दर ${inr(govAbove)}` : `Billed ${inr(billedAbove)} on these lines, government rate ${inr(govAbove)}`}>
            {([[hi ? 'बिल में' : 'Billed', billedAbove, 'bg-high'], [hi ? 'सरकारी दर' : 'Government rate', govAbove, 'bg-teal-800']] as const).map(([l, v, c], k) =>
              <div key={l} className="grid grid-cols-[6.5rem_1fr] items-center gap-3 text-sm">
                <span className="text-black/70">{l}</span>
                <span className="flex items-center gap-2 min-w-0"><span className={`h-3.5 rounded-[3px] ${c} bs-grow bs-fast ${k ? 'bs-delay' : ''}`} style={{ width: `${Math.max(4, (v / billedAbove) * 72)}%` }} /><b className="num whitespace-nowrap">{inr(v)}</b></span>
              </div>)}
          </div>
          <p className="text-sm text-black/65">{hi ? 'निजी अस्पताल कानूनी रूप से अधिक ले सकते हैं। इसे विनम्र सवाल पूछने के लिए इस्तेमाल करें।' : 'Private hospitals may legally charge more. Use this to ask polite questions.'}</p>
        </div> : <div className="space-y-1">
          <p className="display text-2xl font-bold text-ok">{hi ? 'कोई पंक्ति सरकारी मानक से काफ़ी ऊपर नहीं' : 'No line is well above the government benchmark'}</p>
          <p className="text-sm text-black/65">{hi ? 'फिर भी नीचे बिना मानक वाली पंक्तियाँ देखें।' : 'Still, look at the lines with no benchmark below.'}</p>
        </div>}
        <div className="grid grid-cols-4 text-center divide-x divide-rule border-t border-rule pt-3">
          {([['green', res.summary.green, 'text-ok'], ['yellow', res.summary.yellow, 'text-high'], ['red', res.summary.red, 'text-alarm'], ['grey', res.summary.no_benchmark, 'text-black/55']] as const).map(([k, n, c]) =>
            <div key={k} className="px-1"><div className={`num text-2xl font-bold ${c}`}><CountUp value={n} ms={450} /></div><div className="text-[0.72rem] leading-tight text-black/65">{L(LABEL[k]).split('(')[0]}</div></div>)}
        </div>
        {res.total_mismatch && <p className="rounded-lg bg-alarm/5 border border-alarm/25 px-3 py-2 text-sm"><b className="text-alarm">{hi ? 'जोड़ में अंतर' : 'Total mismatch'}:</b> {hi ? 'बिल का कुल' : 'bill says'} <span className="num">{inr(res.stated_total)}</span>, {hi ? 'पंक्तियों का जोड़' : 'lines add to'} <span className="num">{inr(res.computed_total)}</span></p>}
        <More className="text-sm" triggerClassName="text-teal-800 font-semibold" label={hi ? 'रंगों का मतलब' : 'What the colours mean'}><p className="text-black/70 pb-1">{p(res, 'note')}</p></More>
        <div className="border-t border-rule pt-3 space-y-2">
          <ShareButtons text={report} hi={hi} extra={<SpeakButton text={spoken} hi={hi} className="px-2" />} />
          <p className="text-xs text-black/55">{hi ? 'रिपोर्ट में केवल बिल की पंक्तियाँ और दरें होती हैं, कोई नाम नहीं।' : 'The report has only bill lines and rates, no names.'}</p>
        </div>
      </div>
      <ul className="bg-white border border-rule rounded-xl divide-y divide-rule">{res.rows.map((o: any) => <li key={o.index} className="p-4 space-y-1">
        <div className="flex justify-between items-baseline gap-3"><p className="font-semibold leading-snug">{o.description}</p><p className="num font-bold text-lg whitespace-nowrap">{inr(o.amount)}</p></div>
        {o.ratio != null && <BenchmarkBar ratio={o.ratio} color={o.color} animate fast />}
        <p className="text-sm"><span className={`font-semibold ${({ green: 'text-ok', yellow: 'text-high', red: 'text-alarm' } as any)[o.color] || 'text-black/65'}`}>{L(LABEL[o.color])}</span>{o.ratio != null && <span className="num font-bold"> {o.ratio}×</span>}</p>
        {o.benchmark != null && <p className="text-sm text-black/70">{hi ? 'दर' : 'Rate'} <span className="num">{inr(o.unit_price)}</span>, {hi ? 'सरकारी दर' : 'government rate'} <span className="num">{inr(o.benchmark)}</span>{o.match?.is_package && ctx.ward !== 'semi_private' ? (hi ? ' (वार्ड नियम सहित)' : ' (ward rule applied)') : ''}</p>}
        {o.package_component && <p className="text-sm text-black/60">{hi ? 'CGHS में इसकी अलग दर नहीं है; यह आमतौर पर पैकेज दर में शामिल होता है।' : 'CGHS has no separate rate for this; it is usually part of the package rate.'}</p>}
        {o.flags.length > 0 && <div className="flex flex-wrap gap-1.5 pt-1">{o.flags.map((f: string) => <Badge key={f} className="bg-saffron-100 text-teal-950 text-[0.8rem]">{L(FLAG[f])}</Badge>)}</div>}
        <WhyMatch why={o.why} match={o.match} hi={hi} />
      </li>)}</ul>
      {res.questions.length > 0 && <div className="card space-y-2">
        <h3 className="font-bold text-teal-900">{hi ? 'अस्पताल से पूछने के लिए विनम्र सवाल' : 'Polite questions to ask the hospital'}</h3>
        <p className="text-sm">{res.questions[0]}</p>
        <ol className="list-decimal pl-5 space-y-1 text-sm">{res.questions.slice(1, -1).map((q: string, i: number) => <li key={i}>{q}</li>)}</ol>
        <p className="text-sm">{res.questions[res.questions.length - 1]}</p>
        <ShareButtons text={qText} hi={hi} extra={<SpeakButton text={qText} hi={hi} className="px-2" />} />
      </div>}
      <p className="text-xs text-black/55">{t('privateNote')}</p>
      <Link to="/planner" className="btn-ghost w-full">{hi ? 'खर्च अपनी योजना में दर्ज करें' : 'Record these expenses in my plan'}</Link>
    </section>}
    </div>
    </div>
  </div>
}
