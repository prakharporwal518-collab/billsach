import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { ErrorBox, Skeleton, useAsync, useMeta } from '../components/ui'

const Row = ({ name, m }: { name: string; m: any }) => <tr className="border-b border-black/5"><td className="py-1.5">{name}</td><td className="text-right">{m.accuracy}</td><td className="text-right">{m.macro_f1}</td></tr>
function Block({ title, d, note }: { title: string; d: any; note?: string }) {
  if (typeof d === 'string') return <div className="card"><p className="font-semibold">{title}</p><p className="muted">{d}</p></div>
  return <div className="card"><p className="font-semibold">{title} <span className="muted">(n = {d.n})</span></p>{note && <p className="muted">{note}</p>}
    <table className="w-full text-sm mt-2"><thead><tr className="text-left text-black/60"><th>Method</th><th className="text-right">Accuracy</th><th className="text-right">Macro F1</th></tr></thead>
      <tbody><Row name="Hybrid (used in app)" m={d.hybrid_used_in_app} /><Row name="TF-IDF + logistic regression" m={d.model} /><Row name="Keyword baseline" m={d.keyword_baseline} /></tbody></table></div>
}
export default function Transparency() {
  const { lang } = useI18n()
  const hi = lang === 'hi'
  const { meta } = useMeta()
  const { data, error, loading, retry } = useAsync<any>(() => api('/api/assistant/metrics'), [])
  return <div className="space-y-4">
    <h1 className="text-2xl font-bold text-teal-900">{hi ? 'AI पारदर्शिता' : 'AI transparency'}</h1>
    <div className="card space-y-2 text-sm">
      <p><b>{hi ? 'AI क्या करता है' : 'What the AI does'}:</b> {hi ? 'लक्षणों के आधार पर 13 में से एक विभाग सुझाता है। निदान नहीं, दवा नहीं।' : 'Suggests one of 13 departments from symptoms. No diagnosis, no medicines.'}</p>
      <p><b>{hi ? 'क्रम' : 'Order'}:</b> {hi ? '1) तय आपातकालीन नियम (AI से पहले) → 2) वर्गीकरण → 3) भरोसा कम हो तो सवाल → 4) अस्पताल' : '1) hard-coded emergency rules (before any AI) → 2) classifier → 3) follow-up question if unsure → 4) hospitals'}</p>
      <p><b>{hi ? 'खर्च' : 'Costs'}:</b> {hi ? 'सभी खर्च तय फ़ॉर्मूलों से निकलते हैं, AI से नहीं। LLM (यदि चालू) केवल हमारे तथ्यों को आसान भाषा में कहता है; नया अंक जोड़ने पर उसका जवाब रद्द होता है।' : 'All costs come from fixed, tested formulas — never from AI. The LLM (if enabled) only rephrases our facts; any reply adding a new number is rejected.'}</p>
      <p><b>Bill Check:</b> {hi ? 'OCR (Tesseract eng+hin) → आप पंक्तियाँ सुधारें → TF-IDF + RapidFuzz से CGHS सूची से मिलान। कमज़ोर मिलान = "कोई मानक नहीं मिला"।' : 'OCR (Tesseract eng+hin) → you correct rows → TF-IDF + RapidFuzz match to the CGHS list. Weak match = "No benchmark found".'}</p>
      <p><b>{hi ? 'निजता' : 'Privacy'}:</b> {hi ? 'बिल की तस्वीर सहेजी नहीं जाती। LLM को भेजने से पहले नाम, फ़ोन, ID छिपाए जाते हैं।' : 'Bill images are never stored. Names, phones and IDs are masked before any LLM call.'}</p>
    </div>
    <h2 className="text-xl font-bold text-teal-900">{hi ? 'वर्गीकरण के ईमानदार आँकड़े' : 'Honest classifier metrics'}</h2>
    {error && <ErrorBox error={error} onRetry={retry} />}
    {loading && <Skeleton />}
    {data && <>
      <p className="text-sm bg-saffron-100 rounded-xl p-3">{data.caveat}</p>
      <Block title={hi ? 'सिंथेटिक टेस्ट (टेम्पलेट समूह से अलग)' : 'Synthetic test (held-out templates)'} d={data.synthetic_test} note={data.split} />
      <Block title={hi ? 'नए वाक्यांश टेस्ट (कठिन)' : 'Unseen phrases test (harder)'} d={data.unseen_phrases_test} note={data.unseen_phrases_note} />
      <Block title={hi ? 'हाथ से लिखा टेस्ट सेट' : 'Handwritten test set'} d={data.handwritten_test} />
      {data.bill_match && <div className="card text-sm space-y-1">
        <p className="font-semibold">{hi ? 'बिल लाइन → CGHS मिलान (असली CGHS नाम)' : 'Bill line → CGHS matching (real CGHS names)'}</p>
        {([['dev_set_used_for_tuning', hi ? 'ट्यूनिंग सेट' : 'Tuning set'], ['held_out_test_written_after_tuning', hi ? 'अलग रखा टेस्ट सेट' : 'Held-out test set']] as const).map(([k, l]) => {
          const d = data.bill_match[k]; return <p key={k}>{l} (n = {d.n}): <b>{Math.round(d.accuracy * 100)}%</b> {hi ? 'सही' : 'correct'} · {d.wrong_match} {hi ? 'गलत मिलान' : 'wrong match'} · {d.missed} {hi ? '"कोई मानक नहीं" (सुरक्षित)' : '"no benchmark" (safe)'} · {d.false_match} {hi ? 'झूठा मिलान' : 'false match'}</p>
        })}
        <p className="muted">{data.bill_match.note}</p></div>}
      <p className="muted">{hi ? 'निष्कर्ष: अकेला TF-IDF मॉडल नए शब्दों पर कमज़ोर है; इसलिए ऐप हाइब्रिड इस्तेमाल करता है और भरोसा कम होने पर सवाल पूछता है।' : 'Takeaway: TF-IDF alone generalises poorly to new wording, so the app uses the hybrid and asks a follow-up question when unsure.'}</p>
    </>}
    <h2 className="text-xl font-bold text-teal-900">{hi ? 'डेटा स्रोत' : 'Data sources'}</h2>
    {meta?.sources.map((s: any) => <div key={s.name} className="card text-sm"><b>{s.name}</b>: {s.description} · {s.rows} rows · {s.is_placeholder ? 'PLACEHOLDER' : 'official'} · loaded {s.loaded_at.slice(0, 10)}</div>)}
  </div>
}
