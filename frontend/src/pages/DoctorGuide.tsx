import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { inr } from '../lib/format'
import { ErrorBox, Icon, Select, Skeleton, SourceLine, useAsync, useMeta, PageHero } from '../components/ui'
import { SPECIALTIES } from './Discover'
import { Badge } from '@/components/ui/badge'

// General guidance only: which kind of specialist, how to check a doctor is registered, the official fee benchmark.
// No individual doctor is named or recommended, because we have no verified source for that.
export default function DoctorGuide() {
  const { t, p, lang } = useI18n()
  const hi = lang === 'hi'
  const { meta } = useMeta()
  const [sp, setSp] = useSearchParams()
  const want = sp.get('specialty') || '', wantCity = sp.get('city') || ''
  const spec = SPECIALTIES[want] ? want : 'general_medicine', city = ['bhopal', 'indore', 'sehore', 'vidisha', 'raisen'].includes(wantCity) ? wantCity : 'bhopal'
  const set = (k: string, v: string) => { sp.set(k, v); setSp(sp, { replace: true }) }
  const { data: g, error, loading, retry } = useAsync<any>(() => api(`/api/doctor-guide/${spec}?city=${city}`), [spec, city])
  const bring = hi ? ['पुरानी जाँच रिपोर्ट, एक्स-रे, MRI और पर्चे', 'अभी ली जा रही सभी दवाओं की सूची (या खाली पत्ते)', 'पहचान पत्र, और आयुष्मान/बीमा कार्ड अगर है', 'समस्या कब शुरू हुई और कैसे बढ़ी, लिखकर']
    : ['Old test reports, X-rays, MRI and prescriptions', 'A list of all medicines being taken now (or the empty strips)', 'ID proof, and an Ayushman or insurance card if you have one', 'When the problem started and how it changed, written down']
  const ask = hi ? ['परामर्श शुल्क कितना है? दोबारा दिखाने का शुल्क?', 'कौन सी जाँचें ज़रूरी हैं और उनका खर्च कितना होगा?', 'क्या ये जाँचें सरकारी अस्पताल में सस्ती हो सकती हैं?', 'अगर ऑपरेशन बताया जाए: पैकेज में क्या शामिल है, क्या नहीं?']
    : ['What is the consultation fee? And for a follow-up visit?', 'Which tests are needed, and what will they cost?', 'Can these tests be done for less at a government hospital?', 'If surgery is advised: what does the package include, and what not?']
  const steps = hi ? ['डॉक्टर से उनका पंजीकरण (रजिस्ट्रेशन) नंबर और राज्य मेडिकल काउंसिल पूछें। यह अक्सर पर्चे या बोर्ड पर लिखा होता है।',
    'nmc.org.in खोलें, फिर Information Desk में Indian Medical Register चुनें।', 'नाम या पंजीकरण नंबर से खोजें। देखें कि नाम, काउंसिल और डिग्री मेल खाते हैं।']
    : ['Ask the doctor for their registration number and state medical council. It is often printed on the prescription or the name board.',
      'Open nmc.org.in, then choose Indian Medical Register under Information Desk.', 'Search by name or registration number. Check that the name, council and degree match.']
  return <div className="space-y-6">
    <PageHero icon="shield" title={<>{hi ? 'डॉक्टर से मिलने की तैयारी' : 'Doctor visit guide'}</>} sub={<>{hi ? 'किस तरह के डॉक्टर को दिखाएँ, उन्हें कैसे जाँचें, और सरकारी फ़ीस कितनी है।' : 'Which kind of doctor to see, how to check them, and what the government fee is.'}</>} />
    <div className="card grid grid-cols-2 gap-3">
      <div className="col-span-2"><Select label={t('specialty')} value={spec} onChange={v => set('specialty', v)} options={Object.entries(SPECIALTIES).map(([k, v]): [string, string] => [k, v[hi ? 1 : 0]])} /></div>
      <div className="col-span-2"><Select label={t('city')} value={city} onChange={v => set('city', v)} options={(meta?.cities || []).map((c: any): [string, string] => [c.id, p(c, 'name')])} /></div>
    </div>
    {error && <ErrorBox error={error} onRetry={retry} />}
    {loading && !g && <Skeleton rows={3} />}
    {g && <>
      <section className="rounded-2xl bg-white border border-rule overflow-hidden">
        <div className="h-1.5 bg-saffron" />
        <div className="p-4 space-y-3">
          <p className="text-sm text-black/60">{hi ? 'इन्हें दिखाएँ' : 'See a'}</p>
          <p className="display text-[1.75rem] leading-tight font-bold text-teal-900">{p(g, 'title')}</p>
          <div>
            <p className="text-sm text-black/65 mb-1.5">{hi ? 'MBBS के बाद इनमें से कोई डिग्री देखें:' : 'After MBBS, look for one of these degrees:'}</p>
            <ul className="flex flex-wrap gap-1.5">{g.degrees.map((d: string) => <li key={d}><Badge className="bg-teal-50 text-teal-900 text-sm px-3 py-1">{d}</Badge></li>)}</ul>
          </div>
          <p className="text-xs text-black/55">{t('source')}: {g.degrees_source}</p>
        </div>
      </section>

      <section className="card p-0 overflow-hidden" aria-labelledby="fee">
        <div className="px-4 pt-4"><h2 id="fee" className="text-lg font-bold text-teal-900">{hi ? 'परामर्श की सरकारी मानक फ़ीस' : 'Government benchmark for a consultation'}</h2></div>
        {g.fee ? <div className="px-4 pb-4 space-y-1">
          <p className="display num text-4xl font-bold text-teal-900">{inr(g.fee.non_nabh)}</p>
          <p className="text-sm text-black/70">{g.fee.name} <span className="text-black/55">({hi ? 'कोड' : 'code'} {g.fee.code}, {p(g.city, 'name')}, CGHS {g.fee.tier}-{hi ? 'शहर' : 'city'})</span>
            {g.fee.nabh !== g.fee.non_nabh && <> · NABH <span className="num">{inr(g.fee.nabh)}</span></>}</p>
          <SourceLine source={g.fee.source} date={g.fee.date} confidence={g.fee.confidence} />
          <p className="text-sm border-l-4 border-saffron pl-3 mt-2">{p(g, 'fee_note')}</p>
        </div> : <p className="px-4 pb-4 muted">{t('notAvailable')}</p>}
      </section>

      <section className="space-y-3" aria-labelledby="verify">
        <h2 id="verify" className="text-xl font-bold text-teal-900">{hi ? 'डॉक्टर असली है, कैसे जाँचें' : 'Check that a doctor is registered'}</h2>
        <ol className="space-y-3">{steps.map((s, i) => <li key={i} className="flex gap-3">
          <span className="display num w-8 h-8 shrink-0 rounded-full bg-teal-900 text-white grid place-items-center font-bold">{i + 1}</span><p className="pt-1">{s}</p></li>)}</ol>
        <a className="btn-ghost w-full" href="https://www.nmc.org.in/" target="_blank" rel="noreferrer">{hi ? 'NMC वेबसाइट खोलें' : 'Open the NMC website'}</a>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card space-y-2"><h2 className="font-bold text-teal-900">{hi ? 'साथ ले जाएँ' : 'What to bring'}</h2>
          <ul className="space-y-2">{bring.map(x => <li key={x} className="flex gap-2"><Icon name="check" className="w-5 h-5 text-ok shrink-0 mt-0.5" />{x}</li>)}</ul></section>
        <section className="card space-y-2"><h2 className="font-bold text-teal-900">{hi ? 'खर्च के बारे में विनम्रता से पूछें' : 'Polite questions about cost'}</h2>
          <ul className="space-y-2 list-disc pl-5">{ask.map(x => <li key={x}>{x}</li>)}</ul></section>
      </div>

      <Link className="btn-primary w-full" to={`/discover?specialty=${spec}`}><Icon name="pin" />{hi ? 'इस विभाग वाले अस्पताल देखें' : 'Find hospitals with this department'}</Link>
      <p className="text-sm text-black/60 flex gap-2"><Icon name="shield" className="w-5 h-5 shrink-0" />{hi
        ? 'हम किसी डॉक्टर का नाम नहीं सुझाते, क्योंकि हमारे पास डॉक्टरों की कोई जाँची हुई सूची नहीं है। यह निदान नहीं है।'
        : 'We do not suggest any doctor by name, because we have no verified list of doctors. This is not a diagnosis.'}</p>
    </>}
  </div>
}
