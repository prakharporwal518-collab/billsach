import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { EmergencyBar, Empty, ErrorBox, Select, Skeleton, useAsync, useMeta } from '../components/ui'
import HospitalMap from '../components/HospitalMap'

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
  return <div className="space-y-4">
    {emergency && <EmergencyBar />}
    <h1 className="text-2xl font-bold text-teal-900">{emergency ? (hi ? '24x7 इमरजेंसी वाले अस्पताल' : 'Hospitals with 24x7 emergency') : t('findHospital')}</h1>
    <div className="card grid grid-cols-2 gap-3">
      <Select label={t('city')} value={city} onChange={setCity} options={[['', t('all')], ...(meta?.cities || []).map((c: any): [string, string] => [c.id, p(c, 'name')])]} />
      <Select label={t('category')} value={cat} onChange={setCat} options={[['', t('all')], ...(['government', 'private_unstated', 'private_non_nabh', 'private_nabh'] as const).map((c): [string, string] => [c, t(c)])]} />
      <div className="col-span-2"><Select label={t('specialty')} value={spec} onChange={setSpec} options={[['', t('all')], ...Object.entries(SPECIALTIES).map(([k, v]): [string, string] => [k, v[hi ? 1 : 0]])]} /></div>
      <label className="col-span-2 flex items-center gap-3 min-h-12"><input type="checkbox" className="w-6 h-6 accent-red-700" checked={emergency}
        onChange={e => { e.target.checked ? sp.set('emergency', '1') : sp.delete('emergency'); setSp(sp, { replace: true }) }} />{t('emergencyOnly')}</label>
    </div>
    {error && <ErrorBox error={error} onRetry={retry} />}
    {loading && <Skeleton />}
    {data && data.length === 0 && <Empty>{hi ? 'इन फ़िल्टर के साथ कोई अस्पताल नहीं मिला।' : 'No hospitals match these filters.'}</Empty>}
    {data && data.length > 0 && <>
      <HospitalMap hospitals={data} />
      <p className="muted">{data.length} {hi ? 'अस्पताल' : 'hospitals'} · {t('source')}: {data[0].source}</p>
      <ul className="space-y-3">{data.map(h => <li key={h.id} className="card">
        <p className="font-bold">{h.name}</p>
        <p className="muted">{t(h.category as any)} · {h.district}</p>
        <p className="text-sm mt-1">{hi ? 'इमरजेंसी 24x7' : '24x7 emergency'}: <b>{h.emergency_24x7 === 'yes' ? (hi ? 'हाँ' : 'Yes') : h.emergency_24x7 === 'no' ? (hi ? 'नहीं' : 'No') : t('notAvailable')}</b> · NABH: {h.nabh} · {hi ? 'फ़ोन' : 'Phone'}: {h.phone}</p>
        <p className="text-sm text-black/60">{h.specialties.split(';').filter(Boolean).map((s: string) => SPECIALTIES[s]?.[hi ? 1 : 0] || s).join(', ') || t('notAvailable')}</p>
        <div className="flex gap-2 mt-2"><a className="btn-ghost flex-1" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/directions?to=${h.lat},${h.lon}`}>{hi ? 'रास्ता' : 'Directions'}</a>
          {h.phone !== 'Not available' && <a className="btn-ghost flex-1" href={`tel:${h.phone}`}>{hi ? 'कॉल' : 'Call'}</a>}</div>
      </li>)}</ul></>}
  </div>
}
