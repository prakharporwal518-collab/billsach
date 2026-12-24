import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { EmergencyBar, Empty, ErrorBox, Icon, Select, Skeleton, useAsync, useMeta, PageHero } from '../components/ui'
import HospitalMap, { CAT_COLOR } from '../components/HospitalMap'
import { More } from '@/components/ui/more'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'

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
  const [ftype, setFtype] = useState(''), [service, setService] = useState(''), [svc, setSvc] = useState(''), [radius, setRadius] = useState('')
  const [here, setHere] = useState<[number, number] | null>(null), [geoErr, setGeoErr] = useState('')
  useEffect(() => { const h = setTimeout(() => setSvc(service.trim()), 350); return () => clearTimeout(h) }, [service])
  // Distance is measured from you (after "Nearest to me") or else from the chosen city's centre.
  const cityC = meta?.cities.find((c: any) => c.id === city)
  const point: [number, number] | null = here || (cityC ? [cityC.lat, cityC.lon] : null)
  const fromLabel = here ? (hi ? 'आपसे' : 'from you') : cityC ? (hi ? `${p(cityC, 'name')} केंद्र से` : `from ${p(cityC, 'name')} centre`) : ''
  const q = new URLSearchParams({ ...(city && { city }), ...(spec && { specialty: spec }), ...(cat && { category: cat }), ...(emergency && { emergency: 'true' }),
    ...(ftype && { facility_type: ftype }), ...(svc && { service: svc }),
    ...(point && { near_lat: String(point[0]), near_lon: String(point[1]) }), ...(point && radius && { within_km: radius }) })
  const { data, error, loading, retry } = useAsync<any[]>(() => api('/api/hospitals?' + q), [q.toString()])
  // Emergency filter found nothing: the directory rarely states 24x7 emergency. Show the other matches instead of an empty page.
  const q2 = new URLSearchParams(q); q2.delete('emergency')
  const noEmergencyInfo = emergency && data?.length === 0
  const fb = useAsync<any[]>(() => noEmergencyInfo ? api('/api/hospitals?' + q2) : Promise.resolve(null as any), [q2.toString(), noEmergencyInfo])
  const locate = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition(
    pos => { setHere([pos.coords.latitude, pos.coords.longitude]); setGeoErr('') },
    () => setGeoErr(hi ? 'लोकेशन नहीं मिली। शहर चुनें।' : 'Could not get your location. Choose a city instead.'), { timeout: 10000 })
    : setGeoErr(hi ? 'यह ब्राउज़र लोकेशन नहीं देता।' : 'This browser cannot share location.')
  const clear = () => { setCity(''); setSpec(''); setCat(''); setFtype(''); setService(''); setSvc(''); setRadius('') }
  const yn = (v: string) => v === 'yes' ? (hi ? 'हाँ' : 'Yes') : v === 'no' ? (hi ? 'नहीं' : 'No') : t('notAvailable')
  const list = (xs: any[]) => <>
    <div className="flex items-end justify-between gap-3">
      <p><span className="display num text-3xl font-bold text-teal-900">{xs.length}</span> <span className="text-black/65">{ftype && ftype !== 'hospital' ? `${t(('ft_' + ftype) as any)}${hi ? '' : xs.length === 1 ? '' : 's'}`.replace(/centres?$|clinics?$|dispensarys$|colleges?$/, m => m === 'dispensarys' ? 'dispensaries' : m) : hi ? 'अस्पताल' : xs.length === 1 ? 'hospital' : 'hospitals'}</span></p>
    </div>
    <HospitalMap hospitals={xs} />
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-black/70">{Object.entries(CAT_COLOR).map(([k, c]) =>
      <span key={k} className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full" style={{ background: c }} />{t(k as any)}</span>)}
      <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-[#8a8a8a]" />{hi ? 'प्रकार नहीं बताया गया' : 'Type not stated'}</span></div>
    <ul className="card p-0 divide-y divide-rule overflow-hidden">{xs.map(h => {
      const specs = h.specialties.split(';').filter(Boolean)
      return <li key={h.id} className="px-4 py-4 space-y-2">
        <div className="flex gap-3">
          <span className="w-3 h-3 rounded-full mt-2 shrink-0" style={{ background: CAT_COLOR[h.category] || '#8a8a8a' }} aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-lg leading-snug">{h.name}</p>
            <p className="muted flex flex-wrap gap-x-3"><span>{t(h.category as any)}</span><span>{h.district}</span>
              {h.facility_type !== 'Not available' && <span>{t(('ft_' + h.facility_type) as any)}{h.facility_basis === 'name' && <span className="text-black/50">{hi ? ' (नाम से)' : ' (from name)'}</span>}</span>}
              {h.distance_km != null && <span className="num">{h.distance_km} km {fromLabel} {hi ? '(सीधी दूरी)' : '(straight line)'}</span>}
              {h.location_precision === 'city' && <span>{hi ? 'सही जगह निर्देशिका में नहीं, सिर्फ़ शहर' : 'Exact location not in directory, city only'}</span>}</p>
          </div>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-sm pl-6">
          <dt className="text-black/60">{hi ? 'इमरजेंसी 24x7' : '24x7 emergency'}</dt><dd className={h.emergency_24x7 === 'yes' ? 'text-ok font-semibold' : ''}>{yn(h.emergency_24x7)}</dd>
          <dt className="text-black/60">NABH</dt><dd>{t(h.nabh)}</dd>
          <dt className="text-black/60">{hi ? 'फ़ोन' : 'Phone'}</dt><dd className="num">{t(h.phone)}</dd>
        </dl>
        <div className="pl-6 flex flex-wrap gap-1.5">{specs.length ? specs.map((x: string) =>
          <Badge key={x} className={`font-medium ${x === spec ? 'bg-teal-900 text-white' : 'bg-teal-50 text-teal-900'}`}>{SPECIALTIES[x]?.[hi ? 1 : 0] || x}</Badge>)
          : <span className="text-sm text-black/55">{hi ? 'विभाग' : 'Departments'}: {t('notAvailable')}</span>}</div>
        {h.services !== 'Not available' && <More className="pl-6" triggerClassName="text-sm text-teal-700 underline" label={hi ? 'सुविधाएँ और सेवाएँ (निर्देशिका से)' : 'Facilities and services (from the directory)'}>
          <p className="text-sm text-black/70 pb-1">{h.services}</p></More>}
        <div className="pl-6 flex gap-2">
          <a className="btn-ghost min-h-11 px-4 flex-1" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/directions?to=${h.lat},${h.lon}`}><Icon name="pin" />{hi ? 'रास्ता' : 'Directions'}</a>
          {h.phone !== 'Not available' && <a className="btn-ghost min-h-11 px-4 flex-1" href={`tel:${h.phone}`}><Icon name="phone" />{hi ? 'कॉल' : 'Call'}</a>}
        </div>
      </li>
    })}</ul>
    <p className="text-xs text-black/55">{t('source')}: {xs[0].source}</p></>
  const emptyHelp = <Empty><p>{hi ? 'इन फ़िल्टर के साथ कोई अस्पताल नहीं मिला।' : 'No hospitals match these filters.'}</p>
    {radius && <p className="text-sm mt-2">{hi ? 'ज़्यादा दूरी चुनकर देखें। जिन अस्पतालों का सिर्फ़ शहर पता है, वे दूरी से नहीं छँटते।' : 'Try a larger distance. Hospitals whose directory entry gives only the city cannot be filtered by distance.'}</p>}
    {(ftype || svc) && <p className="text-sm mt-2">{hi ? 'निर्देशिका में ज़्यादातर जगहों का प्रकार और सेवाएँ नहीं लिखी हैं।' : 'Most places in the directory do not state their type or services.'}</p>}
    {cat && <p className="text-sm mt-2">{hi ? 'सरकारी सूची में ज़्यादातर अस्पतालों का प्रकार (सरकारी/निजी) नहीं लिखा है, इसलिए "सभी" चुनें।' : 'Most hospitals in the government directory do not state their type (government or private), so try "All".'}</p>}
    <button className="btn-ghost mt-3" onClick={clear}>{hi ? 'फ़िल्टर हटाएँ' : 'Clear filters'}</button></Empty>
  return <div className="space-y-5">
    {emergency && <EmergencyBar />}
    <PageHero icon="hospital" tone={emergency ? 'alarm' : 'teal'} title={<>{emergency ? (hi ? '24x7 इमरजेंसी वाले अस्पताल' : 'Hospitals with 24x7 emergency') : t('findHospital')}</>} sub={<>{hi ? 'सरकारी राष्ट्रीय अस्पताल निर्देशिका से असली अस्पताल। जो जानकारी नहीं है, वह "उपलब्ध नहीं" लिखी है।' : 'Real hospitals from the government\u2019s National Hospital Directory. Anything it does not state shows as "Not available".'}</>} />
    <div className="grid gap-5 lg:grid-cols-[23rem_1fr] lg:gap-8 lg:items-start">
    <aside className="space-y-3 min-w-0 lg:sticky lg:top-24">
      <ToggleGroup type="single" variant="outline" className="w-auto overflow-x-auto -mx-4 px-4 pb-1 lg:flex-wrap lg:overflow-visible lg:mx-0 lg:px-0" aria-label={t('city')} value={city || 'all'} onValueChange={v => v && setCity(v === 'all' ? '' : v)}>{[['all', t('all')] as [string, string], ...(meta?.cities || []).map((c: any): [string, string] => [c.id, p(c, 'name')])].map(([id, name]) =>
        <ToggleGroupItem key={id} value={id}>{name}</ToggleGroupItem>)}</ToggleGroup>
      <div role="group" aria-label={hi ? 'दूरी' : 'Distance'} className="space-y-1">
        <button className="btn-ghost min-h-11 px-4 w-full mb-2" onClick={locate}><Icon name="pin" />{here ? (hi ? 'मेरी जगह अपडेट करें' : 'Update my location') : (hi ? 'मेरे सबसे पास' : 'Nearest to me')}</button>
        {geoErr && <p className="text-sm text-alarm">{geoErr}</p>}
        <ToggleGroup type="single" variant="accent" className="flex-wrap" aria-label={hi ? 'दूरी' : 'Distance'} value={radius || 'any'} onValueChange={v => v && setRadius(v === 'any' ? '' : v)}>{[['any', hi ? 'कोई भी दूरी' : 'Any distance'], ['5', '5 km'], ['10', '10 km'], ['25', '25 km']].map(([v, l]) =>
          <ToggleGroupItem key={v} value={v} disabled={v !== 'any' && !point} className="num rounded-[10px] px-3">{v !== 'any' ? (hi ? `${l} के अंदर` : `Within ${l}`) : l}</ToggleGroupItem>)}</ToggleGroup>
        <p className="text-sm text-black/60">{point ? (hi ? `दूरी ${fromLabel}, सीधी रेखा में (सड़क से ज़्यादा होगी)।${radius ? ' जिनका सिर्फ़ शहर पता है, वे शामिल नहीं।' : ''}` : `Distance ${fromLabel}, in a straight line (by road it is longer).${radius ? ' Hospitals located only to their city are left out.' : ''}`)
          : (hi ? 'दूरी से छाँटने के लिए शहर चुनें या "मेरे सबसे पास" दबाएँ' : 'To filter by distance, choose a city or tap "Nearest to me"')}</p>
      </div>
      <div className="card grid grid-cols-2 gap-3">
        <div className="col-span-2"><Select label={t('specialty')} value={spec} onChange={setSpec} options={[['', t('all')], ...Object.entries(SPECIALTIES).map(([k, v]): [string, string] => [k, v[hi ? 1 : 0]])]} /></div>
        <div className="col-span-2"><Select label={t('facilityType')} value={ftype} onChange={setFtype} options={[['', t('all')], ...(['hospital', 'clinic', 'diagnostic', 'dispensary', 'chc', 'medical_college'] as const).map((c): [string, string] => [c, t(('ft_' + c) as any)])]} /></div>
        <label className="col-span-2 block"><span className="label">{hi ? 'सेवा खोजें' : 'Search a service'}</span>
          <input className="field" type="search" maxLength={60} value={service} onChange={e => setService(e.target.value)} placeholder={hi ? 'जैसे ICU, MRI, डायलिसिस, ब्लड बैंक' : 'e.g. ICU, MRI, dialysis, blood bank'} />
          {svc && <span className="block text-sm text-black/60 mt-1">{hi ? 'केवल वे जगहें जिनकी सेवाएँ निर्देशिका में लिखी हैं' : 'Only places whose services are listed in the directory'}</span>}</label>
        <div className="col-span-2"><Select label={t('category')} value={cat} onChange={setCat} options={[['', t('all')], ...(['government', 'private_unstated', 'private_non_nabh', 'private_nabh'] as const).map((c): [string, string] => [c, t(c)])]} /></div>
        <label className={`col-span-2 flex items-center gap-3 min-h-12 rounded-[10px] px-3 border ${emergency ? 'border-alarm bg-alarm/5 text-alarm font-semibold' : 'border-rule'}`}><Checkbox className="data-checked:border-alarm data-checked:bg-alarm" checked={emergency}
          onCheckedChange={c => { c === true ? sp.set('emergency', '1') : sp.delete('emergency'); setSp(sp, { replace: true }) }} />{t('emergencyOnly')}</label>
      </div>
    </aside>
    <div className="space-y-5 min-w-0">
    {spec && <Link to={`/doctor-guide?specialty=${spec}${city ? '&city=' + city : ''}`} className="flex items-center gap-3 rounded-xl border border-rule bg-white px-4 min-h-14 py-2 hover:bg-teal-50">
      <Icon name="shield" className="w-5 h-5 text-teal-700 shrink-0" /><span className="flex-1"><b className="text-teal-900">{hi ? 'डॉक्टर से मिलने की तैयारी' : 'Doctor visit guide'}</b>
        <span className="block text-sm text-black/60">{hi ? 'किस डिग्री वाले डॉक्टर, सरकारी फ़ीस, क्या ले जाएँ' : 'Which degrees to look for, government fee, what to bring'}</span></span><Icon name="chev" className="w-5 h-5 text-teal-700" /></Link>}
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
    </div>
  </div>
}
