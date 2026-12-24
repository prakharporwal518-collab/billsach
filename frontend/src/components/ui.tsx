import { createContext, useContext, useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { api } from '../lib/api'
import { useI18n, type Key } from '../lib/i18n'
import { inr } from '../lib/format'
import { Skeleton as SkeletonBlock } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'

const paths: Record<string, string> = {
  bill: 'M7 3h10a1 1 0 0 1 1 1v17l-3-2-3 2-3-2-3 2V4a1 1 0 0 1 1-1zm2 5h6M9 12h6M9 16h4',
  route: 'M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm12-10a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 15V9a4 4 0 0 1 4-4h2m-4 14h6a4 4 0 0 0 4-4V9',
  mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zm-7 9a7 7 0 0 0 14 0M12 19v3',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  pin: 'M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12zm0-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  chat: 'M4 5h16v11H8l-4 4V5z',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zm0-6v-5m0-3h.01',
  alert: 'M12 3l10 18H2L12 3zm0 7v4m0 3h.01',
  check: 'M5 12l5 5L20 7',
  x: 'M6 6l12 12M18 6L6 18',
  upload: 'M12 16V4m-5 5l5-5 5 5M4 20h16',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0',
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4m8-4v4',
  chev: 'M9 6l6 6-6 6',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z',
  hospital: 'M4 21V5h16v16M9 21v-4h6v4M12 8v5m-2.5-2.5h5',
  home: 'M3 11l9-8 9 8M5 10v10h14V10',
  trash: 'M4 7h16M9 7V4h6v3m-8 0l1 13h8l1-13',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm5-2l5 5',
  report: 'M8 4h8v3H8zM6 5H5v16h14V5h-1M8 15l2-3 2 2 2-4 2 3',
}
export function Icon({ name, className = 'w-6 h-6' }: { name: keyof typeof paths | string; className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}

export function Loading({ label }: { label?: string }) {
  const { t } = useI18n()
  return <div className="flex items-center gap-3 p-6 text-teal-800" role="status"><span className="w-5 h-5 border-[3px] border-teal-700 border-t-transparent rounded-full animate-spin" />{label || t('loading')}</div>
}
/** Counts up to a number once, in about half a second. Screen readers get the final value straight away. */
export function CountUp({ value, format = (n: number) => String(n), ms = 500 }: { value: number; format?: (n: number) => string; ms?: number }) {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [n, setN] = useState(reduce ? value : 0)
  useEffect(() => {
    if (reduce) { setN(value); return }
    let raf = 0; const t0 = performance.now()
    const step = (t: number) => { const k = Math.min(1, (t - t0) / ms); setN(Math.round(value * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(step) }
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf)
  }, [value, ms, reduce])
  return <><span aria-hidden>{format(n)}</span><span className="sr-only">{format(value)}</span></>
}
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return <div className="space-y-3" aria-hidden>{Array.from({ length: rows }).map((_, i) => <SkeletonBlock key={i} className="h-20" />)}</div>
}
export function ErrorBox({ error, onRetry }: { error: any; onRetry?: () => void }) {
  const { t } = useI18n()
  return <Alert variant="destructive">
    <Icon name="alert" /><AlertDescription className="text-ink"><p>{String(error?.message || error)}</p>
      {onRetry && <button className="btn-ghost mt-2" onClick={onRetry}>{t('retry')}</button>}</AlertDescription></Alert>
}
export function Empty({ children }: { children?: ReactNode }) {
  const { t } = useI18n()
  return <div className="card text-center muted py-8">{children || t('nothing')}</div>
}
const confColor: Record<string, string> = { high: 'bg-teal-100 text-teal-900', medium: 'bg-saffron-100 text-amber-900', low: 'bg-sand text-black/70' }
export function Confidence({ level }: { level: string }) {
  const { t } = useI18n()
  return <Badge className={confColor[level] || confColor.low}>{t('confidence')}: {level}</Badge>
}
export function SourceLine({ source, date, confidence }: { source?: string; date?: string; confidence?: string }) {
  const { t } = useI18n()
  return <div className="text-xs text-black/55 mt-1 flex flex-wrap gap-x-2 gap-y-1 items-center">
    <span>{t('source')}: {source || t('notAvailable')}</span>{date && <span>· {date}</span>}{confidence && <Confidence level={confidence} />}</div>
}
export function Indicative() {
  const { t } = useI18n()
  return <Badge variant="saffron">{t('indicative')}</Badge>
}
export const SEG: Record<string, string> = { medical: '#0f4c4a', travel: '#e8890c', stay: '#5a9e98', food: '#c7b48a', lost_wages: '#8c5a3c' }
export function StackedBar({ parts, max }: { parts: Record<string, number>; max: number }) {
  const { t } = useI18n()
  const total = Object.values(parts).reduce((a, b) => a + (b || 0), 0)
  return <div>
    <div className="flex h-7 rounded-lg overflow-hidden bg-sand" style={{ width: `${Math.max(8, (total / max) * 100)}%` }} role="img"
      aria-label={Object.entries(parts).map(([k, v]) => `${t(k as Key)} ${inr(v)}`).join(', ')}>
      {Object.entries(parts).map(([k, v]) => v > 0 && <div key={k} style={{ width: `${(v / total) * 100}%`, background: SEG[k] }} title={`${t(k as Key)}: ${inr(v)}`} />)}
    </div>
  </div>
}
export function Legend() {
  const { t } = useI18n()
  return <div className="flex flex-wrap gap-3 text-sm">{Object.entries(SEG).map(([k, c]) =>
    <span key={k} className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm" style={{ background: c }} />{t(k as Key)}</span>)}</div>
}
export function EmergencyBar({ selfHarm }: { selfHarm?: boolean }) {
  const { t } = useI18n()
  return <div className="rounded-2xl bg-red-700 text-white p-4 space-y-3" role="alert">
    <p className="font-bold text-lg">{t('emergency')}</p>
    <div className="grid grid-cols-2 gap-2">
      <a href="tel:108" className="btn bg-white text-red-800"><Icon name="phone" />{t('call108')}</a>
      <a href="tel:112" className="btn bg-white text-red-800"><Icon name="phone" />{t('call112')}</a>
    </div>
    {selfHarm && <a href="tel:14416" className="btn bg-white text-red-800 w-full"><Icon name="phone" />Tele-MANAS 14416</a>}
  </div>
}

type Meta = { placeholder: boolean; cities: any[]; treatments: any[]; assumptions: any; sources: any[]; assumptions_updated_at: string }
const MetaCtx = createContext<{ meta: Meta | null; reload: () => void }>({ meta: null, reload: () => {} })
export function MetaProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<Meta | null>(null)
  const reload = () => api<Meta>('/api/meta').then(setMeta).catch(() => setTimeout(reload, 3000))
  useEffect(() => { reload() }, [])
  return <MetaCtx.Provider value={{ meta, reload }}>{children}</MetaCtx.Provider>
}
export const useMeta = () => useContext(MetaCtx)

export function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return <label className="block"><span className="label">{label}</span>
    <select className="field" value={value} onChange={e => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
}
/** A number box you can clear and retype in. The parent always gets a number inside min and max. */
export function NumInput({ value, onChange, min = 0, max = 1e8, whole = false, ...rest }: { value: number; onChange: (n: number) => void; min?: number; max?: number; whole?: boolean }
  & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'min' | 'max'>) {
  const [s, setS] = useState(String(value))
  const sent = useRef(value)
  useEffect(() => { if (value !== sent.current) { sent.current = value; setS(String(value)) } }, [value])
  const type = (raw: string) => {
    const n = Number(raw) || 0, v = Math.max(min, Math.min(max, whole ? Math.trunc(n) : n))
    setS(raw === '' || n === v ? raw : String(v)); sent.current = v; onChange(v)
  }
  return <input {...rest} type="number" inputMode={whole ? 'numeric' : 'decimal'} step={whole ? 1 : 'any'} min={min} max={max} value={s} onChange={e => type(e.target.value)} onBlur={() => setS(String(sent.current))} />
}
export function useAsync<T>(fn: () => Promise<T>, deps: any[]) {
  const [state, setState] = useState<{ data?: T; error?: any; loading: boolean }>({ loading: true })
  const last = useRef(0)  // filters can change faster than the server answers: only the newest request may set the page
  const run = () => {
    const me = ++last.current
    setState(s => ({ ...s, loading: true, error: undefined }))
    fn().then(data => { if (me === last.current) setState({ data, loading: false }) }).catch(error => { if (me === last.current) setState({ error, loading: false }) })
  }
  useEffect(run, deps)
  return { ...state, retry: run }
}

/** The government rate is a fixed tick; the billed amount runs past it. Scale 0–3x so every row reads the same way.
 *  Faint marks at 1.5x and 2.5x are the green/yellow/red thresholds. */
const BAR: Record<string, string> = { green: 'var(--color-ok)', yellow: 'var(--color-high)', red: 'var(--color-alarm)', grey: '#9b9384' }
export function BenchmarkBar({ ratio, color, animate = false, fast = false, t1 = 1.5, t2 = 2.5 }: { ratio: number; color: string; animate?: boolean; fast?: boolean; t1?: number; t2?: number }) {
  const { lang } = useI18n()
  const max = 3, pct = (x: number) => `${(Math.min(x, max) / max) * 100}%`
  const over = ratio > max
  return <div className="pt-1 pb-5 relative" role="img"
    aria-label={lang === 'hi' ? `सरकारी दर का ${ratio} गुना` : `${ratio} times the government rate`}>
    <div className="relative h-3.5 rounded-[3px] bg-sand overflow-hidden">
      <div className={`absolute inset-y-0 left-0 bg-teal-700 ${animate ? 'bs-grow' : ''} ${fast ? 'bs-fast' : ''}`} style={{ width: pct(Math.min(ratio, 1)) }} />
      {ratio > 1 && <div className={`absolute inset-y-0 ${animate ? 'bs-grow bs-delay' : ''} ${fast ? 'bs-fast' : ''}`} style={{ left: pct(1), width: `calc(${pct(ratio)} - ${pct(1)})`, background: BAR[color] || BAR.grey }} />}
      {[t1, t2].map(x => <div key={x} className="absolute inset-y-0 w-px bg-white/80" style={{ left: pct(x) }} />)}
    </div>
    <div className="absolute top-0 h-[1.4rem] w-0.5 bg-teal-950" style={{ left: `calc(${pct(1)} - 1px)` }} />
    <span className="absolute text-[0.7rem] leading-none text-teal-900 font-semibold -translate-x-1/2 mt-1.5" style={{ left: pct(1) }}>{lang === 'hi' ? 'सरकारी दर' : 'Govt rate'}</span>
    {over && <span className="absolute right-0 text-[0.7rem] leading-none font-semibold mt-1.5" style={{ color: BAR[color] }}>{lang === 'hi' ? '3 गुना से ज़्यादा' : 'beyond 3x'}</span>}
  </div>
}

/** Page header in the Home style: soft-circle icon, an optional context pill, a large headline and a plain subtitle. */
export function PageHero({ icon, kicker, title, sub, tone = 'teal', children }: { icon: string; kicker?: ReactNode; title: ReactNode; sub?: ReactNode; tone?: 'teal' | 'alarm'; children?: ReactNode }) {
  return <header className="space-y-3 lg:pt-4">
    {kicker && <span className="inline-flex items-center gap-2 rounded-full bg-teal-50 border border-teal-100 text-teal-900 text-sm font-semibold px-3 py-1.5"><Icon name="shield" className="w-4 h-4 text-saffron" />{kicker}</span>}
    <div className="flex items-center gap-4">
      <span className={`w-12 h-12 md:w-14 md:h-14 rounded-full grid place-items-center shrink-0 ${tone === 'alarm' ? 'bg-alarm/10 text-alarm' : 'bg-teal-50 text-teal-800'}`}><Icon name={icon} className="w-6 h-6 md:w-7 md:h-7" /></span>
      <h1 className={`text-[2.2rem] md:text-[2.75rem] leading-[1.05] text-balance min-w-0 ${tone === 'alarm' ? 'text-alarm' : 'text-teal-900'}`}>{title}</h1>
    </div>
    {sub && <div className="text-lg text-black/70 max-w-[60ch]">{sub}</div>}
    {children}
  </header>
}
