import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { EmergencyBar, ErrorBox, Icon, Loading, Select, useMeta } from '../components/ui'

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
  const ask = (body: any) => { setLoading(true); setErr(null); api('/api/assistant', { body: { lang, ...body } }).then(setRes).catch(setErr).finally(() => setLoading(false)) }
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
  return <div className="space-y-4">
    <h1 className="text-2xl font-bold text-teal-900">{t('askAssistant')}</h1>
    <p className="muted">{hi ? 'लक्षण बताइए — हम सही विभाग सुझाएँगे। हम निदान नहीं करते और दवा नहीं बताते।' : 'Describe the symptoms — we suggest the right department. We never diagnose or suggest medicines.'}</p>
    <form className="card space-y-3" onSubmit={e => { e.preventDefault(); if (text.trim()) ask({ text }) }}>
      <label className="label" htmlFor="sym">{hi ? 'क्या परेशानी है?' : 'What is the problem?'}</label>
      <textarea id="sym" className="field min-h-28 py-2" maxLength={1000} value={text} onChange={e => setText(e.target.value)} placeholder={DEMO} />
      <div className="flex gap-2">
        <button type="button" onClick={voice} className={`btn ${listening ? 'bg-red-600 text-white' : 'btn-ghost'} flex-1`} aria-pressed={listening}>
          <Icon name="mic" />{listening ? t('listening') : t('speak')}</button>
        <button className="btn-primary flex-1" disabled={!text.trim() || loading}>{t('send')}</button>
      </div>
      {voiceErr && <p className="text-sm text-amber-800">{voiceErr}</p>}
      <button type="button" className="text-sm text-teal-700 underline" onClick={() => { setText(DEMO); ask({ text: DEMO }) }}>{hi ? 'उदाहरण आज़माएँ' : 'Try an example'}: “{DEMO}”</button>
    </form>
    {loading && <Loading />}
    {err && <ErrorBox error={err} />}
    {res?.type === 'emergency' && <><EmergencyBar selfHarm={res.self_harm} /><p className="card font-semibold">{res.message}</p></>}
    {res?.type === 'followup' && <div className="card space-y-3">
      <p className="font-semibold">{res.question}</p>
      <div className="grid grid-cols-2 gap-2">{res.options.map((o: any) => <button key={o.specialty} className="btn-ghost text-sm" onClick={() => ask({ text, chosen_specialty: o.specialty })}>{o.label}</button>)}</div>
    </div>}
    {res?.type === 'specialty' && <div className="card space-y-3">
      <p className="text-sm text-black/60">{hi ? 'सुझाया गया विभाग' : 'Suggested department'}</p>
      <p className="text-xl font-bold text-teal-900">{p(res, 'specialty')}</p>
      <p>{res.message}</p>
      <p className="text-xs text-black/55">{res.via === 'classifier' ? `${hi ? 'AI भरोसा' : 'AI confidence'}: ${Math.round(res.confidence * 100)}% · ` : ''}{hi ? 'तरीका' : 'Method'}: {res.via}, {res.engine} · <a className="underline" href="/transparency">{t('transparency')}</a></p>
      <p className="text-sm bg-sand rounded-lg p-2">{res.disclaimer}</p>
      {res.treatments.length > 0 ? <>
        <p className="font-semibold">{hi ? 'अगर डॉक्टर ने इनमें से कोई इलाज बताया है, तो खर्च देखें:' : 'If the doctor has advised one of these, see the cost:'}</p>
        <div className="grid gap-2">{res.treatments.map((x: any) => <button key={x.id} onClick={() => setPick(x.id)}
          className={`btn-ghost justify-start ${pick === x.id ? 'ring-2 ring-teal-700 bg-teal-50' : ''}`}>{p(x, 'name')}</button>)}</div>
        {pick && <><Select label={t('homeCity')} value={home} onChange={setHome} options={[['', '—'], ...(meta?.cities || []).map((c: any): [string, string] => [c.id, p(c, 'name')])]} />
          <button className="btn-accent w-full" disabled={!home} onClick={() => nav(`/plan?treatment=${pick}&home=${home}&ward=general`)}>{hi ? 'अस्पताल और खर्च की तुलना करें' : 'Compare hospitals and cost'} <Icon name="chev" /></button></>}
      </> : <button className="btn-primary w-full" onClick={() => nav(`/discover?specialty=${res.specialty}`)}>{t('findHospital')}</button>}
    </div>}
  </div>
}
