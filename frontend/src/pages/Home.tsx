import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { upcoming } from './Planner'
import { useI18n } from '../lib/i18n'
import { Icon } from '../components/ui'

export default function Home() {
  const { t, lang } = useI18n()
  const { user } = useAuth()
  const [soon, setSoon] = useState<any[]>([])
  useEffect(() => { if (user) api('/api/plans').then(ps => setSoon(upcoming(ps, 48))).catch(() => {}) }, [user])
  return <div className="space-y-5">
    {soon.length > 0 && <Link to="/planner" className="card block bg-saffron-100 border-saffron/40" role="status">
      <p className="font-bold flex items-center gap-2"><Icon name="cal" />{lang === 'hi' ? 'रिमाइंडर' : 'Reminder'}</p>
      {soon.map(r => <p key={r.id} className="text-sm">{new Date(r.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} — {r.title}</p>)}</Link>}
    <section className="pt-2">
      <h1 className="text-[1.75rem] leading-tight font-bold text-teal-900">{t('tagline')}</h1>
      <p className="mt-2 text-black/70">{lang === 'hi'
        ? 'भोपाल, इंदौर, सीहोर, विदिशा और रायसेन के मरीज़ों के लिए। सरकारी CGHS दरों से तुलना, साफ़ स्रोत के साथ।'
        : 'For patients in Bhopal, Indore, Sehore, Vidisha and Raisen. Compared with government CGHS rates, with every source shown.'}</p>
    </section>
    <div className="grid gap-3">
      <Link to="/bill" className="rounded-2xl bg-teal-800 text-white p-5 flex items-center gap-4 min-h-24 shadow-md active:scale-[.99]">
        <span className="rounded-xl bg-white/15 p-3"><Icon name="bill" className="w-8 h-8" /></span>
        <span className="flex-1"><span className="block text-xl font-bold">{t('checkBill')}</span><span className="block text-white/80 text-sm">{t('checkBillSub')}</span></span>
        <Icon name="chev" />
      </Link>
      <Link to="/plan" className="rounded-2xl bg-white border-2 border-teal-800 text-teal-900 p-5 flex items-center gap-4 min-h-24 active:scale-[.99]">
        <span className="rounded-xl bg-teal-50 p-3"><Icon name="route" className="w-8 h-8" /></span>
        <span className="flex-1"><span className="block text-xl font-bold">{t('planTreatment')}</span><span className="block text-black/60 text-sm">{t('planTreatmentSub')}</span></span>
        <Icon name="chev" />
      </Link>
    </div>
    <Link to="/assistant" className="card flex items-center gap-4 border-saffron/40 bg-saffron-100/60">
      <span className="rounded-full bg-saffron text-white p-3"><Icon name="mic" className="w-7 h-7" /></span>
      <span className="flex-1"><span className="block font-bold text-lg">{t('askAssistant')}</span><span className="block muted">{t('askAssistantSub')}</span></span>
      <Icon name="chev" />
    </Link>
    <div className="grid grid-cols-2 gap-3">
      <Link to="/discover" className="card flex flex-col gap-2 min-h-24"><Icon name="hospital" className="w-7 h-7 text-teal-700" /><span className="font-semibold">{t('findHospital')}</span></Link>
      <Link to="/discover?emergency=1" className="card flex flex-col gap-2 min-h-24 border-red-200"><Icon name="phone" className="w-7 h-7 text-red-700" /><span className="font-semibold">{t('emergency')} · 108 / 112</span></Link>
    </div>
    <section className="card bg-teal-50 border-teal-100 text-sm space-y-1">
      <p className="font-semibold text-teal-900 flex items-center gap-2"><Icon name="shield" className="w-5 h-5" />{lang === 'hi' ? 'हम कैसे काम करते हैं' : 'How we work'}</p>
      <p>{lang === 'hi' ? 'हर खर्च के साथ स्रोत, तारीख और भरोसा दिखाया जाता है। निजी अस्पताल की रेंज हमारी मान्यता है, किसी अस्पताल का दाम नहीं। हम निदान नहीं करते।'
        : 'Every cost shows its source, date and confidence. Private ranges are our assumption, never a hospital\u2019s quoted price. We never diagnose.'}</p>
    </section>
  </div>
}
