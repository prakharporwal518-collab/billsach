import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { ErrorBox, Skeleton, useAsync, useMeta, PageHero } from '../components/ui'
import { Badge } from '@/components/ui/badge'

const pc = (x: number) => Math.round(x * 100)
// One test set: accuracy of the three methods on a shared 0-100% scale. The app's method is drawn in teal, the others in grey.
function Block({ title, d, note, hi }: { title: string; d: any; note?: string; hi: boolean }) {
  if (typeof d === 'string') return <div className="px-4 py-4"><p className="font-semibold">{title}</p><p className="muted">{hi ? 'अभी खाली है। ' : ''}{d}</p></div>
  const rows: [string, any, boolean][] = [[hi ? 'हाइब्रिड (ऐप में यही)' : 'Hybrid (used in app)', d.hybrid_used_in_app, true],
    ['TF-IDF + logistic regression', d.model, false], [hi ? 'कीवर्ड बेसलाइन' : 'Keyword baseline', d.keyword_baseline, false]]
  return <div className="px-4 py-4 space-y-3">
    <div><p className="font-semibold">{title} <span className="muted num">(n = {d.n})</span></p>{note && <p className="text-xs text-black/55">{note}</p>}</div>
    {rows.map(([name, m, main]) => <div key={name}>
      <div className="flex justify-between text-sm gap-3"><span className={main ? 'font-semibold text-teal-900' : 'text-black/70'}>{name}</span>
        <span className="num whitespace-nowrap"><b>{pc(m.accuracy)}%</b> <span className="text-black/55">F1 {m.macro_f1.toFixed(2)}</span></span></div>
      <div className="h-2.5 rounded-full bg-sand mt-1 overflow-hidden" role="img" aria-label={`${name}: ${pc(m.accuracy)}%`}>
        <div className={`h-full rounded-full ${main ? 'bg-teal-800' : 'bg-black/30'}`} style={{ width: `${pc(m.accuracy)}%` }} /></div>
    </div>)}
  </div>
}
const OUT: [string, string, string, string][] = [['correct', '#33704f', 'Correct', 'सही'], ['missed', '#c7b48a', '"No benchmark" (safe)', '"कोई मानक नहीं" (सुरक्षित)'],
  ['wrong_match', '#a65d04', 'Wrong match', 'गलत मिलान'], ['false_match', '#b3261e', 'False match', 'झूठा मिलान']]

export default function Transparency() {
  const { lang } = useI18n()
  const hi = lang === 'hi'
  const { meta } = useMeta()
  const { data, error, loading, retry } = useAsync<any>(() => api('/api/assistant/metrics'), [])
  const steps: [string, string][] = hi ? [
    ['तय आपातकालीन नियम', 'सीने में दर्द, साँस, बेहोशी, आत्महत्या जैसे शब्द हिंदी, अंग्रेज़ी और हिंग्लिश में पहले जाँचे जाते हैं। मिलने पर तुरंत 108/112 (और Tele-MANAS 14416) दिखता है। यहाँ कोई AI नहीं।'],
    ['विभाग का अनुमान', 'वर्गीकरण मॉडल 13 में से एक विभाग चुनता है। निदान नहीं, दवा नहीं।'],
    ['भरोसा कम हो तो सवाल', 'मॉडल पक्का न हो तो अंदाज़ा लगाने के बजाय आपसे एक सवाल पूछता है।'],
    ['अस्पताल और खर्च', 'खर्च तय, जाँचे गए फ़ॉर्मूलों से निकलते हैं। AI कोई दाम नहीं बनाता।']]
    : [['Hard-coded emergency rules', 'Words like chest pain, breathlessness, fainting or self-harm are checked first, in Hindi, English and Hinglish. A match shows 108/112 (and Tele-MANAS 14416) at once. No AI runs here.'],
    ['Department suggestion', 'A classifier picks one of 13 departments. No diagnosis, no medicines.'],
    ['A question when unsure', 'When the model is not confident, it asks you one question instead of guessing.'],
    ['Hospitals and cost', 'Costs come from fixed, tested formulas. The AI never creates a price.']]
  const facts: [string, string][] = hi ? [
    ['LLM (Gemini)', 'चालू हो तो केवल हमारे तथ्यों को आसान भाषा में कहता है। नया अंक जोड़ने वाला जवाब रद्द होता है। बिना key के पूरा ऐप चलता है।'],
    ['Bill Check', 'OCR (Tesseract eng+hin), फिर आप पंक्तियाँ सुधारें, फिर TF-IDF + RapidFuzz से CGHS सूची से मिलान। कमज़ोर मिलान पर "कोई मानक नहीं मिला"। हर पंक्ति पर "यह मिलान क्यों?" में स्कोर का पूरा हिसाब दिखता है।'],
    ['निजता', 'बिल की तस्वीर सहेजी नहीं जाती। LLM को भेजने से पहले नाम, फ़ोन, ID छिपाए जाते हैं।']]
    : [['LLM (Gemini)', 'When enabled, it only rephrases facts from our API. Any reply that adds a new number is rejected. The whole app works without a key.'],
    ['Bill Check', 'OCR (Tesseract eng+hin), then you correct the rows, then TF-IDF + RapidFuzz matching to the CGHS list. A weak match shows "No benchmark found". Every line has a "Why this match?" panel with the full score breakdown.'],
    ['Privacy', 'Bill images are never stored. Names, phones and IDs are masked before any LLM call.']]
  return <div className="space-y-6">
    <PageHero icon="info" title={<>{hi ? 'AI पारदर्शिता' : 'AI transparency'}</>} sub={<>{hi ? 'आपकी बात किस क्रम में जाँची जाती है, और हमारा मॉडल कितना सही है।' : 'The order in which we handle what you type, and how accurate our model really is.'}</>} />

    <section aria-labelledby="order">
      <h2 id="order" className="text-xl font-bold text-teal-900 mb-3">{hi ? 'हर सवाल का क्रम' : 'What happens to every question'}</h2>
      <ol className="relative">{steps.map(([h, b], i) => <li key={i} className="relative flex gap-4 pb-5 last:pb-0">
        {i < steps.length - 1 && <span className="absolute left-[19px] top-10 bottom-0 w-0.5 bg-rule" aria-hidden />}
        <span className={`display num w-10 h-10 shrink-0 rounded-full grid place-items-center font-bold text-lg ${i === 0 ? 'bg-alarm text-white' : 'bg-teal-900 text-white'}`}>{i + 1}</span>
        <div className="pt-1.5"><p className="font-bold">{h}</p><p className="text-black/70">{b}</p></div>
      </li>)}</ol>
    </section>

    <dl className="card p-0 divide-y divide-rule">{facts.map(([k, v]) => <div key={k} className="px-4 py-3"><dt className="font-semibold text-teal-900">{k}</dt><dd className="text-black/70">{v}</dd></div>)}</dl>

    <section className="space-y-3" aria-labelledby="metrics">
      <h2 id="metrics" className="text-xl font-bold text-teal-900">{hi ? 'वर्गीकरण के ईमानदार आँकड़े' : 'Honest classifier metrics'}</h2>
      {error && <ErrorBox error={error} onRetry={retry} />}
      {loading && <Skeleton />}
      {data && <>
        <p className="border-l-4 border-saffron pl-3 text-sm">{data.caveat}</p>
        <div className="card p-0 divide-y divide-rule">
          <Block hi={hi} title={hi ? 'नए वाक्यांश टेस्ट (कठिन, असली जैसा)' : 'Unseen phrases test (harder, closer to real use)'} d={data.unseen_phrases_test} note={data.unseen_phrases_note} />
          <Block hi={hi} title={hi ? 'सिंथेटिक टेस्ट (टेम्पलेट समूह से अलग)' : 'Synthetic test (held-out templates)'} d={data.synthetic_test} note={data.split} />
        </div>
        <p className="text-sm text-black/70">{hi ? 'निष्कर्ष: अकेला TF-IDF मॉडल नए शब्दों पर कमज़ोर है; इसलिए ऐप हाइब्रिड इस्तेमाल करता है और भरोसा कम होने पर सवाल पूछता है।' : 'Takeaway: TF-IDF alone does poorly on new wording, so the app uses the hybrid and asks a question when unsure.'}</p>
        <RealTest hi={hi} d={data.real_test} />
      </>}
    </section>

    {data?.bill_match && <section className="space-y-3" aria-labelledby="billmatch">
      <h2 id="billmatch" className="text-xl font-bold text-teal-900">{hi ? 'बिल लाइन से CGHS मिलान' : 'Bill line to CGHS matching'}</h2>
      <div className="card p-0 divide-y divide-rule">{([['real_bill_lines', hi ? 'असली बिलों की पंक्तियाँ' : 'Lines from real bills'], ['held_out_test_written_after_tuning', hi ? 'अलग रखा टेस्ट सेट' : 'Held-out test set'], ['dev_set_used_for_tuning', hi ? 'ट्यूनिंग सेट (आशावादी)' : 'Tuning set (optimistic)']] as const).filter(([k]) => data.bill_match[k]).map(([k, l]) => {
        const d = data.bill_match[k]
        return <div key={k} className="px-4 py-4 space-y-2">
          <div className="flex justify-between gap-3"><p className="font-semibold">{l} <span className="muted num">(n = {d.n})</span></p><b className="num">{pc(d.accuracy)}% {hi ? 'सही' : 'correct'}</b></div>
          <div className="flex h-3 rounded-full overflow-hidden bg-sand" role="img" aria-label={OUT.map(([key, , en, hn]) => `${hi ? hn : en} ${d[key]}`).join(', ')}>
            {OUT.map(([key, c]) => d[key] > 0 && <div key={key} style={{ width: `${(d[key] / d.n) * 100}%`, background: c }} />)}</div>
          <p className="text-sm flex flex-wrap gap-x-4 gap-y-1">{OUT.map(([key, c, en, hn]) => <span key={key} className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: c }} />{hi ? hn : en} <span className="num font-semibold">{d[key]}</span></span>)}</p>
        </div>
      })}</div>
      {data.ocr && <p className="card text-sm"><b>{hi ? 'असली बिल पढ़ना (OCR):' : 'Reading real bills (OCR):'}</b> <span className="num">{data.ocr.bills}</span> {hi ? 'बिल,' : 'bills,'} <span className="num">{data.ocr.lines}</span> {hi ? 'पंक्तियाँ।' : 'lines.'} {hi ? 'पंक्तियाँ पढ़ीं' : 'Lines read'} <b className="num">{pc(data.ocr.line_recall)}%</b>, {hi ? 'रकम सही' : 'amounts right'} <b className="num">{pc(data.ocr.amount_accuracy)}%</b>. {hi ? 'जाँच से पहले आप हर पंक्ति सुधार सकते हैं।' : 'You can correct every row before the check runs.'}</p>}
      <p className="text-xs text-black/55">{data.bill_match.note}</p>
    </section>}

    <section className="space-y-3" aria-labelledby="sources">
      <h2 id="sources" className="text-xl font-bold text-teal-900">{hi ? 'डेटा स्रोत' : 'Data sources'}</h2>
      <ul className="card p-0 divide-y divide-rule">{meta?.sources.map((s: any) => <li key={s.name} className="px-4 py-3">
        <div className="flex justify-between gap-3 items-baseline"><b>{s.name}</b>
          {s.is_placeholder ? <Badge className="bg-saffron text-teal-950">PLACEHOLDER</Badge> : <Badge className="bg-teal-100 text-ok">{hi ? 'आधिकारिक' : 'Official'}</Badge>}</div>
        <p className="text-sm text-black/70">{s.description}</p>
        <p className="text-xs text-black/55 flex flex-wrap gap-x-3"><span className="num">{s.rows} {hi ? 'पंक्तियाँ' : 'rows'}</span><span>{hi ? 'लोड' : 'Loaded'} <span className="num">{s.loaded_at.slice(0, 10)}</span></span></p>
      </li>)}</ul>
    </section>
  </div>
}

// Accuracy on sentences written by real people, with 95% error bars. Empty until people answer at /help-test.
function RealTest({ d, hi }: { d: any; hi: boolean }) {
  const cta = <Link to="/help-test" className="btn-ghost">{hi ? 'परखने में मदद करें' : 'Help us test'}</Link>
  if (!d) return <div className="card space-y-2"><p className="font-semibold">{hi ? 'असली लोगों के वाक्य' : "Real people's sentences"}</p>
    <p className="text-black/70">{hi ? 'ऊपर के आँकड़े बनाए गए वाक्यों पर हैं। असली सटीकता के लिए हम लोगों से उनके अपने शब्दों में बीमारी और असल में गए विभाग पूछ रहे हैं।' : 'The numbers above use generated sentences. To measure real accuracy we ask people to describe a real problem in their own words, and which department they actually visited.'}</p>{cta}</div>
  const r = (x: any) => <span className="num"><b>{pc(x.accuracy)}%</b> <span className="text-black/55">({x.correct}/{x.n}; {hi ? '95% दायरा' : '95% range'} {pc(x.ci95[0])}–{pc(x.ci95[1])}%)</span></span>
  return <div className="card space-y-3">
    <div className="flex justify-between gap-3 items-baseline flex-wrap"><p className="font-semibold">{hi ? 'असली लोगों के वाक्य' : "Real people's sentences"} <span className="muted num">(n = {d.n})</span></p>{cta}</div>
    {d.warning && <p className="text-sm text-high">{hi ? `अभी केवल ${d.n} वाक्य हैं: पक्के नतीजे के लिए कम।` : d.warning}</p>}
    <dl className="grid gap-2 text-sm">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:gap-3"><dt className="font-semibold text-teal-900">{hi ? 'हाइब्रिड (ऐप में यही)' : 'Hybrid (used in app)'}</dt><dd>{r(d.hybrid_used_in_app)}</dd></div>
      <div className="flex flex-col sm:flex-row sm:justify-between sm:gap-3"><dt>{hi ? 'सही विभाग पहले 3 में' : 'Right department in top 3'}</dt><dd>{r(d.top3_contains_right_department)}</dd></div>
      <div className="flex flex-col sm:flex-row sm:justify-between sm:gap-3"><dt>{hi ? 'जब ऐप सीधे जवाब देता है' : 'When the app answers directly'}</dt><dd>{r(d.accuracy_when_app_answers_directly)}</dd></div>
      <div className="flex flex-col sm:flex-row sm:justify-between sm:gap-3"><dt>{hi ? 'ऐप पहले सवाल पूछता है' : 'App asks a question first'}</dt><dd className="num"><b>{pc(d.app_asks_followup_rate)}%</b></dd></div>
      <div className="flex flex-col sm:flex-row sm:justify-between sm:gap-3"><dt className="text-black/70">{hi ? 'कीवर्ड बेसलाइन' : 'Keyword baseline'}</dt><dd>{r(d.keyword_baseline)}</dd></div>
    </dl>
    <p className="text-xs text-black/55">{hi ? 'लेबल = वह विभाग जहाँ व्यक्ति सच में गया। ये वाक्य कभी ट्रेनिंग में नहीं गए।' : d.note}</p>
  </div>
}
