import { useI18n } from '../lib/i18n'
import { range } from '../lib/format'
import { Indicative, SourceLine } from './ui'

export default function EstimateLines({ est }: { est: any }) {
  const { t, p, lang } = useI18n()
  if (!est) return null
  if (!est.available) return <p className="muted">{t('notAvailable')}: {est.message}</p>
  return <div className="space-y-3">
    <div className="flex gap-2 items-center flex-wrap"><Indicative /><span className="text-xs text-black/60">{p(est, 'disclaimer')}</span></div>
    {est.lines.map((l: any) => <div key={l.key} className="border-b border-black/5 pb-2">
      <div className="flex justify-between gap-3"><span className="font-medium">{p(l, 'label')}</span><b className="whitespace-nowrap">{range(l.low, l.high)}</b></div>
      {l.key === 'package' && <p className="text-sm text-black/65">{t('typical')}: <b>{range(l.typical, l.typical)}</b></p>}
      {l.cghs_name && <p className="text-xs text-black/55">CGHS: “{l.cghs_name}” (match {l.match_score}%)</p>}
      <p className="text-xs text-black/55">{l.basis}</p>
      <SourceLine source={l.source} date={l.date} confidence={l.confidence} />
    </div>)}
    {est.extras.length > 0 && <div>
      <p className="font-semibold text-teal-900">{lang === 'hi' ? 'संभावित अतिरिक्त खर्च (कुल में नहीं जोड़े गए)' : 'Possible extras (not added to total)'}</p>
      {est.extras.map((e: any, i: number) => <div key={i} className="border-b border-black/5 py-2">
        <div className="flex justify-between gap-3"><span>{p(e, 'label')}</span><b className="whitespace-nowrap">{range(e.low, e.high)}</b></div>
        <SourceLine source={e.source} date={e.date} confidence={e.confidence} />
      </div>)}
    </div>}
    <p className="text-xs text-black/55">{p(est.total, 'note')}</p>
  </div>
}
