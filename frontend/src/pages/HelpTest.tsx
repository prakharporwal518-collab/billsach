import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { EmergencyBar, ErrorBox, Icon, Select, useAsync, PageHero } from '../components/ui'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Checkbox } from '@/components/ui/checkbox'

// Same 13 departments the classifier can suggest. The person picks the one they ACTUALLY visited: that is the test label.
const DEPTS: [string, string, string][] = [
  ['general_medicine', 'General medicine (fever, stomach, BP, sugar)', 'सामान्य चिकित्सा (बुखार, पेट, बीपी, शुगर)'],
  ['orthopaedics', 'Bones and joints (orthopaedics)', 'हड्डी और जोड़ (ऑर्थोपेडिक्स)'],
  ['cardiology', 'Heart (cardiology)', 'हृदय (कार्डियोलॉजी)'],
  ['ophthalmology', 'Eyes', 'आँखें'],
  ['ent', 'Ear, nose, throat (ENT)', 'नाक-कान-गला (ENT)'],
  ['obgyn', 'Pregnancy and women\'s health (gynaecology)', 'गर्भावस्था और महिला रोग (स्त्री रोग)'],
  ['paediatrics', 'Children (paediatrics)', 'बच्चों के डॉक्टर (शिशु रोग)'],
  ['general_surgery', 'General surgery (hernia, appendix, gall stone)', 'सामान्य सर्जरी (हर्निया, अपेंडिक्स, पित्त की पथरी)'],
  ['urology', 'Urine and kidney stone (urology)', 'पेशाब और पथरी (यूरोलॉजी)'],
  ['nephrology', 'Kidney disease, dialysis (nephrology)', 'किडनी रोग, डायलिसिस (नेफ्रोलॉजी)'],
  ['neurology', 'Brain and nerves (neurology)', 'दिमाग और नसें (न्यूरोलॉजी)'],
  ['dermatology', 'Skin and hair', 'त्वचा और बाल'],
  ['psychiatry', 'Mental health', 'मानसिक स्वास्थ्य'],
]

export default function HelpTest() {
  const { lang } = useI18n()
  const hi = lang === 'hi'
  const [text, setText] = useState('')
  const [dept, setDept] = useState('')
  const [wlang, setWlang] = useState<'hi' | 'en' | 'hinglish'>(hi ? 'hi' : 'en')
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<any>(null)
  const [res, setRes] = useState<any>(null)
  const count = useAsync<any>(() => api('/api/research/count'), [res])
  const ready = text.trim().length >= 8 && dept && ok && !busy

  const send = async (e: React.FormEvent) => {
    e.preventDefault(); if (!ready) return
    setBusy(true); setErr(null)
    try { setRes(await api('/api/research/sample', { body: { text, specialty: dept, lang: wlang, consent: ok } })); window.scrollTo({ top: 0 }) }
    catch (x) { setErr(x) } finally { setBusy(false) }
  }
  const again = () => { setRes(null); setText(''); setDept(''); setOk(false) }
  const name = (id: string) => { const d = DEPTS.find(x => x[0] === id); return d ? (hi ? d[2] : d[1]) : id }

  return <div className="space-y-6 max-w-2xl">
    <PageHero icon="check" title={<>{hi ? 'BillSach को परखने में मदद करें' : 'Help us test BillSach'}</>}
      sub={<>{hi ? 'एक असली बीमारी अपने शब्दों में लिखें और बताएँ कि आप किस विभाग के डॉक्टर के पास गए। इससे हम अपने AI की असली सटीकता नाप सकते हैं।' : 'Describe a real health problem in your own words and tell us which department you actually visited. This lets us measure how accurate our AI really is.'}</>}>
      {count.data && <p className="text-sm text-black/70"><span className="num font-bold text-teal-900">{count.data.total}</span> {hi ? 'लोगों ने अब तक मदद की' : 'answers so far'}</p>}
    </PageHero>

    {!res && <form onSubmit={send} className="card space-y-5">
      <div><label htmlFor="ht" className="label">{hi ? '1. आपको या परिवार में किसी को क्या परेशानी थी? जैसे आप डॉक्टर को बताते, वैसे लिखें।' : '1. What problem did you or a family member have? Write it the way you would tell a doctor.'}</label>
        <textarea id="ht" className="field min-h-28" maxLength={300} value={text} onChange={e => setText(e.target.value)}
          placeholder={hi ? 'जैसे: दो हफ़्ते से सीढ़ी चढ़ने पर घुटने में बहुत दर्द' : 'e.g. Pain in my knee for two weeks when I climb stairs'} />
        <p className="text-xs text-black/55 mt-1">{hi ? 'नाम, फ़ोन नंबर या ID न लिखें।' : 'Do not write any name, phone number or ID.'} <span className="num">{text.length}/300</span></p></div>

      <div><span className="label" id="wl">{hi ? 'किस भाषा में लिखा?' : 'Which language did you write in?'}</span>
        <ToggleGroup type="single" variant="outline" aria-labelledby="wl" value={wlang} onValueChange={v => v && setWlang(v as any)}>
          <ToggleGroupItem value="hi">हिंदी</ToggleGroupItem><ToggleGroupItem value="en">English</ToggleGroupItem><ToggleGroupItem value="hinglish">Hinglish</ToggleGroupItem>
        </ToggleGroup></div>

      <Select label={hi ? '2. आख़िर में किस विभाग के डॉक्टर ने इलाज किया?' : '2. Which department finally treated it?'} value={dept} onChange={setDept}
        options={[['', hi ? 'चुनें' : 'Choose'], ...DEPTS.map(([id, en, h]): [string, string] => [id, hi ? h : en])]} />
      <p className="text-xs text-black/55 -mt-3">{hi ? 'पक्का नहीं पता? तो यह जवाब न भेजें: गलत जवाब से हमारा टेस्ट गलत होगा।' : 'Not sure? Please skip this one: a wrong answer makes our test wrong.'}</p>

      <label className="flex gap-3 items-start min-h-12"><Checkbox className="mt-0.5" checked={ok} onCheckedChange={c => setOk(c === true)} />
        <span>{hi ? 'मैं सहमत हूँ कि यह गुमनाम वाक्य केवल BillSach की सटीकता जाँचने में इस्तेमाल हो। कोई खाता, नाम या फ़ोन सहेजा नहीं जाता।' : 'I agree this anonymous sentence is used only to test BillSach\'s accuracy. No account, name or phone is saved.'}</span></label>

      {err && <ErrorBox error={err} />}
      <button className="btn-accent w-full" disabled={!ready}>{busy ? (hi ? 'भेज रहे हैं…' : 'Sending…') : (hi ? 'जवाब भेजें' : 'Send answer')}</button>
    </form>}

    {res && <div className="space-y-4" aria-live="polite">
      {res.emergency && <EmergencyBar selfHarm={res.self_harm} />}
      <div className="card space-y-3">
        <p className="flex items-center gap-2 font-bold text-teal-900 text-lg"><Icon name="check" />{hi ? 'धन्यवाद! आपका जवाब सहेज लिया गया।' : 'Thank you! Your answer is saved.'}</p>
        <p>{hi ? 'आपने बताया:' : 'You said:'} <b>{name(dept)}</b></p>
        <p>{hi ? 'हमारे AI का अनुमान:' : 'Our AI guessed:'} <b>{hi ? res.model_guess_hi : res.model_guess_en}</b>{' '}
          <span className={res.match ? 'text-ok font-semibold' : 'text-high font-semibold'}>{res.match ? (hi ? '(सही)' : '(right)') : (hi ? '(गलत: यही हमें सुधारना है)' : '(wrong: this is what we need to fix)')}</span></p>
        {!res.model_sure && <p className="text-sm text-black/70">{hi ? 'AI पक्का नहीं था, इसलिए ऐप में यह आपसे एक सवाल पूछता।' : 'The AI was not sure, so in the app it would have asked you a question first.'}</p>}
        <div className="flex flex-wrap gap-3 pt-1"><button className="btn-accent" onClick={again}>{hi ? 'एक और जवाब दें' : 'Add another answer'}</button>
          <Link to="/transparency" className="btn-ghost">{hi ? 'सटीकता देखें' : 'See accuracy'}</Link></div>
      </div>
    </div>}

    <p className="text-sm text-black/60">{hi ? 'ये वाक्य AI को सिखाने में नहीं, केवल परखने में इस्तेमाल होते हैं, ताकि हम जो सटीकता बताएँ वह ईमानदार हो। यह निदान नहीं है।' : 'These sentences are used only to test the AI, never to train it, so the accuracy we report stays honest. This is not a diagnosis.'}</p>
  </div>
}
