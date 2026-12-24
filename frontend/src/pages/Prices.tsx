import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { inr } from '../lib/format'
import { ErrorBox, Icon, Indicative, Select, Skeleton, SourceLine, useMeta, PageHero } from '../components/ui'
import { Badge } from '@/components/ui/badge'

// Single consultations, tests and scans: the CGHS rate itself, then a private range from our assumed multipliers.
const QUICK: [string, string][] = [['Consultation OPD', 'डॉक्टर की फ़ीस'], ['MRI knee', 'एमआरआई घुटने'], ['CBC', 'सीबीसी'], ['Ultrasound abdomen', 'अल्ट्रासाउंड पेट'],
  ['CT head', 'सीटी स्कैन सिर'], ['HbA1c', 'HbA1c'], ['Lipid profile', 'कोलेस्ट्रॉल'], ['Thyroid TSH', 'थायराइड'], ['X ray chest', 'एक्स रे छाती'], ['ECG', 'ईसीजी']]
const KIND: Record<string, [string, string]> = { consultation: ['Consultation', 'परामर्श'], test: ['Lab test', 'लैब जाँच'], scan: ['Scan / X-ray', 'स्कैन / एक्स-रे'], procedure: ['Procedure', 'प्रक्रिया'] }

// Two different kinds of certainty, so two different labels. The government price itself is official: what can be wrong is
// whether the words typed mean this row. The private price is our own estimate, and always low confidence.
const LEVEL: Record<string, [string, string]> = { high: ['high', 'पक्का'], medium: ['medium', 'मध्यम'], low: ['low', 'कम'] }
const TAG = 'whitespace-normal text-left leading-snug rounded-lg px-2 py-1 mt-1.5'

export default function Prices() {
  const { t, p, lang } = useI18n()
  const hi = lang === 'hi'
  const { meta } = useMeta()
  const [sp, setSp] = useSearchParams()
  const [q, setQ] = useState(sp.get('q') || ''), [city, setCity] = useState(sp.get('city') || 'bhopal'), [cat, setCat] = useState('private_non_nabh')
  const [res, setRes] = useState<any>(null), [err, setErr] = useState<any>(null), [busy, setBusy] = useState(false)
  const last = useRef(0)
  const run = async (query = q) => {
    if (!query.trim()) return
    const me = ++last.current
    setQ(query); setBusy(true); setErr(null)
    sp.set('q', query); setSp(sp, { replace: true })
    try { const r = await api(`/api/prices?${new URLSearchParams({ q: query, city, category: cat })}`); if (me === last.current) setRes(r) }
    catch (e) { if (me === last.current) setErr(e) } finally { if (me === last.current) setBusy(false) }
  }
  useEffect(() => { if (q) run(q) }, [city, cat]) // eslint-disable-line react-hooks/exhaustive-deps
  const cityName = p((meta?.cities || []).find((c: any) => c.id === city) || {}, 'name')
  return <div className="space-y-5">
    <PageHero icon="search" kicker={hi ? '3,996 सरकारी CGHS दरें' : '3,996 government CGHS rates'} title={<>{hi ? 'जाँच और फ़ीस के दाम' : 'Test and visit prices'}</>}
      sub={<>{hi ? 'डॉक्टर की फ़ीस, खून की जाँच, एक्स-रे, MRI या कोई प्रक्रिया खोजें। सरकारी दर और निजी अस्पताल का अनुमान देखें।' : 'Search a consultation, blood test, X-ray, MRI or procedure. See the government rate and an estimate for a private hospital.'}</>} />
    <div className="grid gap-5 lg:grid-cols-[minmax(0,26rem)_1fr] lg:gap-8 lg:items-start">
    <section className="card space-y-3">
      <form onSubmit={e => { e.preventDefault(); run() }} className="flex gap-2">
        <label className="flex-1"><span className="sr-only">{hi ? 'जाँच या सेवा का नाम' : 'Name of the test or service'}</span>
          <input className="field text-lg" value={q} maxLength={120} onChange={e => setQ(e.target.value)} placeholder={hi ? 'जैसे: एमआरआई घुटने, CBC' : 'e.g. MRI knee, CBC'} /></label>
        <button className="btn-primary px-4" disabled={busy || !q.trim()} aria-label={hi ? 'खोजें' : 'Search'}><Icon name="search" /><span className="hidden min-[400px]:inline">{hi ? 'खोजें' : 'Search'}</span></button>
      </form>
      <ul className="flex flex-wrap gap-2" aria-label={hi ? 'आम खोजें' : 'Common searches'}>{QUICK.map(([en, h]) =>
        <li key={en}><button className="chip bg-teal-50 text-teal-900 border border-teal-100 min-h-10 px-3" onClick={() => run(hi ? h : en)}>{hi ? h : en}</button></li>)}</ul>
      <div className="grid grid-cols-2 gap-2">
        <Select label={t('city')} value={city} onChange={setCity} options={(meta?.cities || []).map((c: any): [string, string] => [c.id, p(c, 'name')])} />
        <Select label={t('category')} value={cat} onChange={setCat} options={(['private_non_nabh', 'private_nabh', 'private_unstated'] as const).map(c => [c, t(c)])} />
      </div>
    </section>

    <div className="space-y-3 min-w-0" aria-live="polite">
      {err && <ErrorBox error={err} onRetry={() => run()} />}
      {busy && <Skeleton rows={2} />}
      {!busy && res && <>
        {res.read_as && <p className="text-sm text-black/65">{hi ? 'इस तरह पढ़ा गया:' : 'Read as:'} <span className="font-semibold">{res.read_as}</span></p>}
        {res.results.length === 0 && <div className="card border-l-4 border-saffron space-y-2">
          <p className="font-bold">{t('notAvailable')}</p>
          <p>{hi ? 'CGHS सूची में इससे मिलता नाम नहीं मिला। दूसरा नाम आज़माएँ।' : 'No close name in the CGHS list. Try another name.'}</p>
          {res.closest?.length > 0 && <p className="text-sm text-black/65">{hi ? 'सबसे पास के नाम (शायद सही नहीं):' : 'Nearest names (may not be right):'} {res.closest.map((c: any) => <button key={c.code} className="underline text-teal-700 mr-3 min-h-10" onClick={() => run(c.name)}>{c.name}</button>)}</p>}
        </div>}
        {res.results.map((r: any, i: number) => <article key={r.code} className={`card space-y-3 ${i === 0 ? 'bs-rise' : ''}`}>
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-bold text-lg text-teal-900 leading-snug">{r.name}</h2>
            <Badge className="bg-sand text-ink shrink-0">{KIND[r.kind][hi ? 1 : 0]}</Badge>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-teal-50 p-3">
              <p className="text-sm text-black/65">{hi ? 'सरकारी दर (CGHS)' : 'Government rate (CGHS)'}</p>
              <p className="display num text-3xl font-bold text-teal-900">{inr(r.government.non_nabh)}</p>
              {r.government.nabh !== r.government.non_nabh && <p className="text-sm">NABH: <span className="num">{inr(r.government.nabh)}</span></p>}
              <p className="text-sm font-semibold mt-1.5">{/placeholder/i.test(r.government.source) ? t('placeholder') : hi ? 'आधिकारिक दर' : 'Official rate'}</p>
              <Badge className={`bg-teal-100 text-teal-900 ${TAG}`}>{hi ? 'नाम का मिलान' : 'Name match'}: {(LEVEL[r.government.confidence] || LEVEL.low)[hi ? 1 : 0]}</Badge>
            </div>
            <div className="rounded-xl bg-saffron-100/60 p-3">
              <p className="text-sm text-black/65">{p(r.estimate, 'category')}</p>
              <p className="display num text-2xl font-bold">{inr(r.estimate.low)} – {inr(r.estimate.high)}</p>
              <p className="text-sm">{hi ? 'आम तौर पर' : 'Typical'} <span className="num font-semibold">{inr(r.estimate.typical)}</span></p>
              <p className="text-sm font-semibold mt-1.5">{hi ? 'हमारा अनुमान' : 'Our estimate'}</p>
              <Badge className={`bg-white text-ink border-saffron/40 ${TAG}`}>{hi ? 'भरोसा: कम' : 'Low confidence'}</Badge>
              <p className="text-sm text-black/70 mt-1.5">{hi ? 'यह दाम किसी अस्पताल ने नहीं बताया है।' : 'No hospital gave us this price.'}</p>
            </div>
          </div>
          <div className="text-sm space-y-1">
            <SourceLine source={r.government.source} date={r.government.date} />
            <div className="text-black/65 pt-1"><p className="flex flex-wrap items-center gap-2"><Indicative />{hi ? 'निजी अनुमान: CGHS दर × हमारा अनुमानित गुणक।' : 'Private estimate: CGHS rate × our assumed multiplier.'}</p>
              <SourceLine source={r.estimate.source} date={r.estimate.date} /></div>
          </div>
        </article>)}
        {res.results.length > 0 && <p className="text-sm border-l-4 border-saffron pl-3">{hi ? `${cityName} की CGHS दर। निजी अस्पताल कानूनी रूप से इससे ज़्यादा ले सकते हैं। अस्पताल से उनकी दर पहले पूछ लें।` : `CGHS rate for ${cityName}. Private hospitals may legally charge more. Ask the hospital for its rate first.`}</p>}
        {res.results.length > 0 && <p className="text-sm text-black/65">{hi ? '"नाम का मिलान" बताता है कि आपके लिखे शब्द सूची के इस नाम से कितने मिलते हैं। नाम एक बार ज़रूर देख लें।' : '"Name match" shows how closely your words fit this name in the list. Please check the name.'}</p>}
        {res.results.length > 0 && <Link to="/discover" className="btn-ghost w-full"><Icon name="hospital" />{hi ? 'पास के अस्पताल देखें' : 'See hospitals near you'}</Link>}
      </>}
      {!busy && !res && !err && <div className="card text-black/65">{hi ? 'ऊपर कोई नाम लिखें या एक आम खोज चुनें।' : 'Type a name above or pick a common search.'}</div>}
    </div>
    </div>
  </div>
}
