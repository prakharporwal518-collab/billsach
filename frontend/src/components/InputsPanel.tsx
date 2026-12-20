import { useI18n } from '../lib/i18n'
import type { Inputs } from '../lib/state'

export default function InputsPanel({ value, onChange }: { value: Inputs; onChange: (v: Inputs) => void }) {
  const { lang, t } = useI18n()
  const hi = lang === 'hi'
  const set = (k: keyof Inputs, v: any) => onChange({ ...value, [k]: v })
  const num = (k: keyof Inputs, label: string, max = 100000) => <label className="block"><span className="label">{label}</span>
    <input className="field" type="number" inputMode="numeric" min={0} max={max} value={value[k] as number} onChange={e => set(k, Math.max(0, Math.min(max, Number(e.target.value) || 0)))} /></label>
  return <details className="card">
    <summary className="font-semibold text-teal-900 cursor-pointer min-h-10 flex items-center">{t('assumptions')}</summary>
    <p className="muted mt-1">{hi ? 'ये हमारी मान्यताएँ हैं, अपने हिसाब से बदलें।' : 'These are our assumptions. Change them to match your situation.'}</p>
    <div className="grid grid-cols-2 gap-3 mt-3">
      <label className="block"><span className="label">{hi ? 'यात्रा का साधन' : 'Travel by'}</span>
        <select className="field" value={value.mode} onChange={e => set('mode', e.target.value)}>
          <option value="bus">{hi ? 'बस' : 'Bus'}</option><option value="train">{hi ? 'ट्रेन' : 'Train'}</option><option value="taxi">{hi ? 'टैक्सी' : 'Taxi'}</option></select></label>
      <label className="block"><span className="label">{hi ? 'ठहरना' : 'Stay type'}</span>
        <select className="field" value={value.stay_type} onChange={e => set('stay_type', e.target.value)}>
          <option value="dharamshala">{hi ? 'धर्मशाला' : 'Dharamshala'}</option><option value="hotel">{hi ? 'बजट होटल' : 'Budget hotel'}</option></select></label>
      {num('attendants', hi ? 'साथ जाने वाले' : 'Attendants', 5)}
      {num('trips', hi ? 'आने-जाने की यात्राएँ' : 'Round trips', 20)}
      {num('extra_days', hi ? 'भर्ती से पहले/बाद के दिन' : 'Extra days in city', 60)}
      {num('food_per_day', hi ? 'खाना ₹/व्यक्ति/दिन' : 'Food ₹/person/day', 5000)}
      {num('wage_per_day', hi ? 'दैनिक कमाई ₹' : 'Daily wage ₹', 20000)}
      {num('earners', hi ? 'काम छोड़ने वाले' : 'Earners missing work', 5)}
    </div>
  </details>
}
