import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { EmergencyBar, ErrorBox, Icon, Loading, Select, useMeta, PageHero } from '../components/ui'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { SpeakButton, ShareButtons, SITE } from '../components/share'

const DEMO = 'पिताजी के घुटने में कई महीनों से दर्द है'
export default function Assistant() {
  const { t, p, lang } = useI18n()
  const hi = lang === 'hi'
  const { meta } = useMeta()
  const nav = useNavigate()
  const [text, setText] = useState(''), [res, setRes] = useState<any>(null), [loading, setLoading] = useState(false), [err, setErr] = useState<any>(null)
  const [listening, setListening] = useState(false), [voiceErr, setVoiceErr] = useState('')
  const [home, setHome] = useState(''), [pick, setPick] = useState('')
  const rec = useRef<any>(null)
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
  useEffect(() => () => rec.current?.abort?.(), [])
  const last = useRef<any>(null)
  const ask = (body: any) => {
    if (body.text !== last.current?.text) setPick('')  // a treatment picked for the last question does not belong to this one
    last.current = body; setLoading(true); setErr(null); api('/api/assistant', { body: { lang, ...body } }).then(setRes).catch(setErr).finally(() => setLoading(false))
  }
  const shownLang = useRef(lang)  // the answer is written by the server in one language: ask again after a switch
  useEffect(() => { if (shownLang.current !== lang) { shownLang.current = lang; if (res && last.current) ask(last.current) } }, [lang])
  const voice = () => {
    if (!SR) return setVoiceErr(hi ? 'इस ब्राउज़र में आवाज़ से लिखना उपलब्ध नहीं है। कृपया टाइप करें।' : 'Voice input is not supported in this browser. Please type instead.')
    if (listening) return rec.current?.stop()
    const r = new SR(); rec.current = r
    r.lang = hi ? 'hi-IN' : 'en-IN'; r.interimResults = true; r.continuous = false
    r.onresult = (e: any) => setText(Array.from(e.results).map((x: any) => x[0].transcript).join(' '))
    r.onerror = (e: any) => setVoiceErr((hi ? 'आवाज़ नहीं पकड़ पाए: ' : 'Could not capture voice: ') + e.error + (hi ? '। टाइप करके भेजें।' : '. Please type instead.'))
    r.onend = () => setListening(false)
    setVoiceErr(''); setListening(true); r.start()
  }
  return <div className="space-y-6">
    <PageHero icon="chat" title={<>{t('askAssistant')}</>} sub={<>{t('askAssistantSub')}</>} />
    <form className="card p-0 overflow-hidden" onSubmit={e => { e.preventDefault(); if (text.trim()) ask({ text: text }) }}>
      <label className="sr-only" htmlFor="sym">{hi ? 'क्या परेशानी है?' : 'What is the problem?'}</label>
      <textarea id="sym" className="w-full min-h-32 px-4 pt-4 pb-2 text-lg bg-white resize-none focus:outline-2 focus:outline-teal-700 focus:-outline-offset-2 placeholder:text-black/40" maxLength={1000} value={text}
        onChange={e => setText(e.target.value)} placeholder={hi ? 'जैसे: ' + DEMO : 'For example: knee pain for many months'} />
      <div className="flex items-center gap-3 px-4 py-3 border-t border-rule bg-sand/60">
        <button type="button" onClick={voice} aria-pressed={listening} aria-label={listening ? t('listening') : t('speak')}
          className={`w-14 h-14 shrink-0 rounded-full grid place-items-center transition ${listening ? 'bg-alarm text-white animate-pulse' : 'bg-teal-900 text-white hover:bg-teal-800'}`}><Icon name="mic" /></button>
        <span className="text-sm text-black/65 flex-1">{listening ? t('listening') : (hi ? 'बोलकर बताएँ या लिखें' : 'Tap to speak, or type')}</span>
        <button className="btn-accent px-6" disabled={!text.trim() || loading}>{t('send')}</button>
      </div>
      {voiceErr && <p className="text-sm text-high px-4 pb-3">{voiceErr}</p>}
    </form>
    {!res && !loading && <div className="space-y-3">
      <button type="button" className="text-left w-full rounded-xl border border-dashed border-teal-700/40 px-4 py-3 min-h-12 hover:bg-teal-50" onClick={() => { setText(DEMO); ask({ text: DEMO }) }}>
        <span className="block text-sm text-black/60">{hi ? 'उदाहरण आज़माएँ' : 'Try an example'}</span><span className="text-teal-900 font-semibold">{DEMO}</span></button>
      <ul className="text-sm text-black/70 space-y-1.5 pl-1">
        <li className="flex gap-2"><span className="text-ok font-bold" aria-hidden>✓</span>{hi ? 'हम बताते हैं किस विभाग में दिखाएँ' : 'We tell you which department to visit'}</li>
        <li className="flex gap-2"><span className="text-alarm font-bold" aria-hidden>✕</span>{hi ? 'हम निदान नहीं करते, दवा नहीं बताते' : 'We never diagnose or suggest medicines'}</li>
        <li className="flex gap-2"><span className="text-alarm font-bold" aria-hidden>✕</span>{hi ? 'सीने में दर्द, साँस की तकलीफ़ जैसे खतरे के संकेत पर पहले 108 दिखाते हैं' : 'Danger signs like chest pain or breathlessness show 108 first'}</li>
      </ul>
    </div>}
    {loading && <Loading />}
    {err && <ErrorBox error={err} />}
    {res?.type === 'emergency' && <><EmergencyBar selfHarm={res.self_harm} /><div className="card space-y-3"><p className="font-semibold text-lg">{res.message}</p><SpeakButton text={res.message} hi={hi} className="w-full" /></div></>}
    {res?.type === 'followup' && <div className="card space-y-3">
      <p className="font-semibold text-lg text-teal-900">{res.question}</p>
      <div className="grid gap-2">{res.options.map((o: any) => <button key={o.specialty} className="btn-ghost justify-start text-left" onClick={() => ask({ text: last.current?.text ?? text, chosen_specialty: o.specialty })}>{o.label}</button>)}</div>
    </div>}
    {res?.type === 'specialty' && <section className="space-y-4">
      <div className="rounded-2xl bg-white border border-rule overflow-hidden shadow-[0_1px_0_var(--color-rule)]">
        <div className="h-1.5 bg-saffron" />
        <div className="p-4 space-y-3">
          <p className="text-sm text-black/60">{hi ? 'यहाँ दिखाएँ' : 'Visit this department'}</p>
          <p className="display text-[1.9rem] leading-tight font-bold text-teal-900">{p(res, 'specialty')}</p>
          <p className="text-lg">{res.message}</p>
          <p className="text-sm bg-sand rounded-lg px-3 py-2 flex gap-2"><Icon name="shield" /><span>{res.disclaimer}</span></p>
          <p className="text-xs text-black/55 flex flex-wrap gap-x-3">
            {res.via === 'classifier' && <span>{hi ? 'AI भरोसा' : 'AI confidence'}: <span className="num">{Math.round(res.confidence * 100)}%</span></span>}
            <span>{hi ? 'तरीका' : 'Method'}: {res.via}, {res.engine}</span>
            <Link className="underline" to="/transparency">{t('transparency')}</Link></p>
          <SpeakButton text={`${res.message} ${res.disclaimer}`} hi={hi} className="w-full" />
          <ShareButtons hi={hi} text={hi ? `BillSach सुझाव: ${res.specialty_hi} विभाग के डॉक्टर से मिलें।\n${res.disclaimer}\n${SITE}/assistant` : `BillSach suggestion: see a ${res.specialty_en} doctor.\n${res.disclaimer}\n${SITE}/assistant`} />
        </div>
      </div>
      {res.treatments.length > 0 ? <div className="card space-y-3">
        <p className="font-semibold text-teal-900">{hi ? 'अगर डॉक्टर ने इनमें से कोई इलाज बताया है, तो खर्च देखें:' : 'If the doctor has advised one of these, see the cost:'}</p>
        <RadioGroup value={pick || ''} onValueChange={setPick} aria-label={hi ? 'इलाज चुनें' : 'Choose a treatment'} className="gap-0 divide-y divide-rule border-y border-rule -mx-4 w-auto">{res.treatments.map((x: any) =>
          <label key={x.id} className={`w-full px-4 min-h-12 py-2 flex items-center gap-3 cursor-pointer ${pick === x.id ? 'bg-teal-50 font-semibold text-teal-900 shadow-[inset_4px_0_0_var(--color-saffron)]' : 'hover:bg-cream'}`}>
          <RadioGroupItem value={x.id} />{p(x, 'name')}</label>)}</RadioGroup>
        {pick && <><Select label={t('homeCity')} value={home} onChange={setHome} options={[['', hi ? 'चुनें' : 'Choose'], ...(meta?.cities || []).map((c: any): [string, string] => [c.id, p(c, 'name')])]} />
          <button className="btn-accent w-full" disabled={!home} onClick={() => nav(`/plan?treatment=${pick}&home=${home}&ward=general`)}>{hi ? 'अस्पताल और खर्च की तुलना करें' : 'Compare hospitals and cost'} <Icon name="chev" /></button></>}
      </div> : <button className="btn-primary w-full" onClick={() => nav(`/discover?specialty=${res.specialty}`)}>{t('findHospital')}</button>}
      <button className="btn-ghost w-full" onClick={() => nav(`/doctor-guide?specialty=${res.specialty}`)}><Icon name="shield" />{hi ? 'डॉक्टर से मिलने की तैयारी' : 'Doctor visit guide'}</button>
      {res.treatments.length > 0 && <button className="text-teal-700 underline min-h-10" onClick={() => nav(`/discover?specialty=${res.specialty}`)}>{hi ? 'इस विभाग वाले अस्पताल देखें' : 'See hospitals with this department'}</button>}
    </section>}
  </div>
}
