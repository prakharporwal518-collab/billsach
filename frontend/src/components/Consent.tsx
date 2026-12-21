import { useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { ErrorBox, Select, useMeta } from './ui'
import { Checkbox } from '@/components/ui/checkbox'

export default function Consent({ onDone }: { onDone?: () => void }) {
  const { lang, p } = useI18n()
  const hi = lang === 'hi'
  const { refresh } = useAuth()
  const { meta } = useMeta()
  const [ok, setOk] = useState(false), [city, setCity] = useState(''), [age, setAge] = useState(''), [err, setErr] = useState<any>(null)
  const save = async () => { try { await api('/api/auth/profile', { method: 'PUT', body: { consent: ok, home_city: city, age_band: age } }); await refresh(); onDone?.() } catch (e) { setErr(e) } }
  return <div className="card space-y-3 border-teal-700/30">
    <h2 className="text-lg font-bold text-teal-900">{hi ? 'आपकी सहमति' : 'Your consent'}</h2>
    <ul className="list-disc pl-5 text-sm space-y-1">
      {(hi ? ['हम आपकी योजना (इलाज का नाम, शहर, बजट, खर्च, अपॉइंटमेंट) केवल आपको दिखाने के लिए सहेजेंगे।', 'बिल की तस्वीरें कभी सहेजी नहीं जातीं।', 'आपका डेटा किसी को बेचा या साझा नहीं किया जाता।', 'आप कभी भी "मेरा डेटा मिटाएँ" से सब कुछ हमेशा के लिए मिटा सकते हैं।']
        : ['We save your plan (treatment name, city, budget, expenses, appointments) only to show it to you.', 'Bill images are never stored.', 'Your data is never sold or shared.', 'You can permanently delete everything at any time with "Delete my data".']).map((x, i) => <li key={i}>{x}</li>)}
    </ul>
    <div className="grid grid-cols-2 gap-3">
      <Select label={hi ? 'आपका शहर (वैकल्पिक)' : 'Home city (optional)'} value={city} onChange={setCity} options={[['', '—'], ...(meta?.cities || []).map((c: any): [string, string] => [c.id, p(c, 'name')])]} />
      <Select label={hi ? 'मरीज़ की आयु (वैकल्पिक)' : 'Patient age (optional)'} value={age} onChange={setAge} options={[['', '—'], ['0-17', '0-17'], ['18-40', '18-40'], ['41-60', '41-60'], ['60+', '60+']]} />
    </div>
    <label className="flex gap-3 items-start min-h-12"><Checkbox className="mt-0.5" checked={ok} onCheckedChange={c => setOk(c === true)} />
      <span>{hi ? 'मैं सहमत हूँ कि BillSach ऊपर बताए अनुसार मेरी स्वास्थ्य योजना सहेजे।' : 'I agree that BillSach may save my health plan as described above.'}</span></label>
    {err && <ErrorBox error={err} />}
    <button className="btn-primary w-full" disabled={!ok} onClick={save}>{hi ? 'सहमति दें और आगे बढ़ें' : 'Give consent and continue'}</button>
  </div>
}
