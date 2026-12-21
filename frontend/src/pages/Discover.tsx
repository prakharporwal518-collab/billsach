import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { EmergencyBar, Empty, ErrorBox, Icon, Select, Skeleton, useAsync, useMeta } from '../components/ui'
import HospitalMap, { CAT_COLOR } from '../components/HospitalMap'

export const SPECIALTIES: Record<string, [string, string]> = {
  general_medicine: ['General Medicine', 'सामान्य चिकित्सा'], orthopaedics: ['Orthopaedics (bones & joints)', 'हड्डी रोग (ऑर्थोपेडिक्स)'],
  cardiology: ['Cardiology (heart)', 'हृदय रोग'], ophthalmology: ['Ophthalmology (eyes)', 'नेत्र रोग'], ent: ['ENT (ear, nose, throat)', 'नाक-कान-गला'],
  obgyn: ['Obstetrics & Gynaecology', 'स्त्री एवं प्रसूति रोग'], paediatrics: ['Paediatrics (children)', 'शिशु रोग'], general_surgery: ['General Surgery', 'सामान्य सर्जरी'],
  urology: ['Urology', 'मूत्र रोग'], nephrology: ['Nephrology (kidney)', 'किडनी रोग'], neurology: ['Neurology (brain & nerves)', 'तंत्रिका रोग'],
  dermatology: ['Dermatology (skin)', 'त्वचा रोग'], psychiatry: ['Psychiatry (mental health)', 'मानसिक स्वास्थ्य'],
}
export default function Discover() {
  const { t, p, lang } = useI18n()
  const hi = lang === 'hi'
  const { meta } = useMeta()
  const [sp, setSp] = useSearchParams()
  const emergency = sp.get('emergency') === '1'
  const [city, setCity] = useState(''), [spec, setSpec] = useState(sp.get('specialty') || ''), [cat, setCat] = useState('')
  const q = new URLSearchParams({ ...(city && { city }), ...(spec && { specialty: spec }), ...(cat && { category: cat }), ...(emergency && { emergency: 'true' }) })
  const { data, error, loading, retry } = useAsync<any[]>(() => api('/api/hospitals?' + q), [q.toString()])
  // Emergency filter found nothing: the directory rarely states 24x7 emergency. Show the other matches instead of an empty page.
  const q2 = new URLSearchParams(q); q2.delete('emergency')
  const noEmergencyInfo = emergency && data?.length === 0
  const fb = useAsync<any[]>(() => noEmergencyInfo ? api('/api/hospitals?' + q2) : Promise.resolve(null as any), [q2.toString(), noEmergencyInfo])
  const [here, setHere] = useState<[number, number] | null>(null), [geoErr, setGeoErr] = useState('')
  const locate = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition(
    pos => { setHere([pos.coords.latitude, pos.coords.longitude]); setGeoErr('') },
    () => setGeoErr(hi ? 'लोकेशन नहीं मिली। शहर चुनें।' : 'Could not get your location. Choose a city instead.'), { timeout: 10000 })
    : setGeoErr(hi ? 'यह ब्राउज़र लोकेशन नहीं देता।' : 'This browser cannot share location.')
  const km = (h: any) => { if (!here) return null; const r = Math.PI / 180, a = Math.sin((h.lat - here[0]) * r / 2) ** 2 + Math.cos(here[0] * r) * Math.cos(h.lat * r) * Math.sin((h.lon - here[1]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(a)) }
  const sorted = (xs: any[]) => here ? [...xs].sort((a, b) => km(a)! - km(b)!) : xs
  const clear = () => { setCity(''); setSpec(''); setCat('') }
  const yn = (v: string) => v === 'yes' ? (hi ? 'हाँ' : 'Yes') : v === 'no' ? (hi ? 'नहीं' : 'No') : t('notAvailable')
  const list = (xs: any[]) => <>
    <div className="flex items-end justify-between gap-3">
      <p><span className="display num text-3xl font-bold text-teal-900">{xs.length}</span> <span className="text-black/65">{hi ? 'अस्पताल' : xs.length === 1 ? 'hospital' : 'hospitals'}</span></p>
      <button className="btn-ghost min-h-11 px-4" onClick={locate}><Icon name="pin" />{here ? (hi ? 'दूरी अपडेट करें' : 'Update distance') : (hi ? 'मेरे सबसे पास' : 'Nearest to me')}</button>
    </div>
    {geoErr && <p className="text-sm text-alarm">{geoErr}</p>}
    <HospitalMap hospitals={xs} />
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-black/70">{Object.entries(CAT_COLOR).map(([k, c]) =>
      <span key={k} className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full" style={{ background: c }} />{t(k as any)}</span>)}
      <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-[#8a8a8a]" />{hi ? 'प्रकार नहीं बताया गया' : 'Type not stated'}</span></div>
    <ul className="card p-0 divide-y divide-rule overflow-hidden">{sorted(xs).map(h => {
      const specs = h.specialties.split(';').filter(Boolean)
      return <li key={h.id} className="px-4 py-4 space-y-2">
        <div className="flex gap-3">
          <span className="w-3 h-3 rounded-full mt-2 shrink-0" style={{ background: CAT_COLOR[h.category] || '#8a8a8a' }} aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-lg leading-snug">{h.name}</p>
            <p className="muted flex flex-wrap gap-x-3"><span>{t(h.category as any)}</span><span>{h.district}</span>
              {here && <span className="num">{hi ? 'लगभग' : 'about'} {km(h)!.toFixed(1)} km {hi ? '(सीधी दूरी)' : '(straight line)'}</span>}</p>
          </div>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-sm pl-6">
          <dt className="text-black/60">{hi ? 'इमरजेंसी 24x7' : '24x7 emergency'}</dt><dd className={h.emergency_24x7 === 'yes' ? 'text-ok font-semibold' : ''}>{yn(h.emergency_24x7)}</dd>
          <dt className="text-black/60">NABH</dt><dd>{t(h.nabh)}</dd>
          <dt className="text-black/60">{hi ? 'फ़ोन' : 'Phone'}</dt><dd className="num">{t(h.phone)}</dd>
        </dl>
        <div className="pl-6 flex flex-wrap gap-1.5">{specs.length ? specs.map((x: string) =>
          <span key={x} className={`chip font-medium ${x === spec ? 'bg-teal-900 text-white' : 'bg-teal-50 text-teal-900'}`}>{SPECIALTIES[x]?.[hi ? 1 : 0] || x}</span>)
          : <span className="text-sm text-black/55">{hi ? 'विभाग' : 'Departments'}: {t('notAvailable')}</span>}</div>
        <div className="pl-6 flex gap-2">
          <a className="btn-ghost min-h-11 px-4 flex-1" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/directions?to=${h.lat},${h.lon}`}><Icon name="pin" />{hi ? 'रास्ता' : 'Directions'}</a>
          {h.phone !== 'Not available' && <a className="btn-ghost min-h-11 px-4 flex-1" href={`tel:${h.phone}`}><Icon name="phone" />{hi ? 'कॉल' : 'Call'}</a>}
        </div>
      </li>
    })}</ul>
    <p className="text-xs text-black/55">{t('source')}: {xs[0].source}</p></>
  const emptyHelp = <Empty><p>{hi ? 'इन फ़िल्टर के साथ कोई अस्पताल नहीं मिला।' : 'No hospitals match these filters.'}</p>
    {cat && <p className="text-sm mt-2">{hi ? 'सरकारी सूची में ज़्यादातर अस्पतालों का प्रकार (सरकारी/निजी) नहीं लिखा है, इसलिए "सभी" चुनें।' : 'Most hospitals in the government directory do not state their type (government or private), so try "All".'}</p>}
    <button className="btn-ghost mt-3" onClick={clear}>{hi ? 'फ़िल्टर हटाएँ' : 'Clear filters'}</button></Empty>
  return <div className="space-y-5">
    {emergency && <EmergencyBar />}
    <header>
      <h1 className="text-[2rem] leading-tight font-bold text-teal-900">{emergency ? (hi ? '24x7 इमरजेंसी वाले अस्पताल' : 'Hospitals with 24x7 emergency') : t('findHospital')}</h1>
      <p className="text-black/65 mt-1">{hi ? 'सरकारी राष्ट्रीय अस्पताल निर्देशिका से असली अस्पताल। जो जानकारी नहीं है, वह "उपलब्ध नहीं" लिखी है।' : 'Real hospitals from the government\u2019s National Hospital Directory. Anything it does not state shows as "Not available".'}</p>
    </header>
    <div className="space-y-3">
      <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1" role="group" aria-label={t('city')}>{[['', t('all')] as [string, string], ...(meta?.cities || []).map((c: any): [string, string] => [c.id, p(c, 'name')])].map(([id, name]) =>
        <button key={id || 'all'} onClick={() => setCity(id)} aria-pressed={city === id}
          className={`shrink-0 rounded-full px-4 min-h-11 font-semibold border ${city === id ? 'bg-teal-900 text-white border-teal-900' : 'bg-white text-teal-900 border-rule'}`}>{name}</button>)}</div>
      <div className="card grid grid-cols-2 gap-3">
        <div className="col-span-2"><Select label={t('specialty')} value={spec} onChange={setSpec} options={[['', t('all')], ...Object.entries(SPECIALTIES).map(([k, v]): [string, string] => [k, v[hi ? 1 : 0]])]} /></div>
        <div className="col-span-2"><Select label={t('category')} value={cat} onChange={setCat} options={[['', t('all')], ...(['government', 'private_unstated', 'private_non_nabh', 'private_nabh'] as const).map((c): [string, string] => [c, t(c)])]} /></div>
        <label className={`col-span-2 flex items-center gap-3 min-h-12 rounded-[10px] px-3 border ${emergency ? 'border-alarm bg-alarm/5 text-alarm font-semibold' : 'border-rule'}`}><input type="checkbox" className="w-6 h-6 accent-alarm" checked={emergency}
          onChange={e => { e.target.checked ? sp.set('emergency', '1') : sp.delete('emergency'); setSp(sp, { replace: true }) }} />{t('emergencyOnly')}</label>
      </div>
    </div>
    {error && <ErrorBox error={error} onRetry={retry} />}
    {loading && <Skeleton />}
    {data && data.length > 0 && list(data)}
    {data && data.length === 0 && !emergency && emptyHelp}
    {noEmergencyInfo && <>
      <div className="card border-2 border-alarm space-y-2" role="alert">
        <p className="font-bold">{hi ? 'सरकारी अस्पताल सूची में यहाँ किसी अस्पताल के लिए 24x7 इमरजेंसी की जानकारी नहीं है।' : 'The government hospital directory does not state 24x7 emergency for any hospital here.'}</p>
        <p>{hi ? 'गंभीर हालत में तुरंत 108 पर कॉल करें — एम्बुलेंस आपको सबसे पास की इमरजेंसी में ले जाएगी। या जाने से पहले अस्पताल को फ़ोन करके पूछ लें।' : 'In a serious emergency, call 108 now: the ambulance will take you to the nearest emergency department. Otherwise, phone the hospital before going.'}</p>
        <a className="btn bg-alarm text-white w-full" href="tel:108">{hi ? '108 पर कॉल करें' : 'Call 108'}</a>
        <p className="text-sm">{hi ? 'नीचे इन फ़िल्टर से मेल खाने वाले अस्पताल हैं (इमरजेंसी की जानकारी उपलब्ध नहीं):' : 'Hospitals matching your other filters (emergency status not stated):'}</p>
      </div>
      {fb.loading && <Skeleton />}
      {fb.data && fb.data.length > 0 && list(fb.data)}
      {fb.data && fb.data.length === 0 && emptyHelp}</>}
  </div>
}
