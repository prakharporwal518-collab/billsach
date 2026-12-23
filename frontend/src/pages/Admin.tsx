import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { ErrorBox, Skeleton, useMeta, PageHero } from '../components/ui'
import { ConfirmButton } from '@/components/ui/confirm'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'

const FIELDS = ['name', 'city', 'district', 'lat', 'lon', 'category', 'facility_type', 'specialties', 'services', 'emergency_24x7', 'nabh', 'phone', 'address', 'source'] as const
export default function Admin() {
  const { user, ready } = useAuth()
  const { reload: reloadMeta } = useMeta()
  const [fresh, setFresh] = useState<any>(null), [hs, setHs] = useState<any[]>([]), [ass, setAss] = useState(''), [edit, setEdit] = useState<any>(null), [llm, setLlm] = useState<any>(null)
  const [err, setErr] = useState<any>(null), [q, setQ] = useState(''), [testing, setTesting] = useState(false)
  const load = () => Promise.all([api('/api/admin/freshness'), api('/api/admin/hospitals'), api('/api/admin/assumptions')])
    .then(([f, h, a]) => { setFresh(f); setHs(h); setAss(JSON.stringify(a.value, null, 2)) }).catch(setErr)
  useEffect(() => { if (user?.role === 'admin') load() }, [user])
  if (!ready) return <Skeleton />
  if (!user) return <Navigate to="/admin/login" />
  if (user.role !== 'admin') return <ErrorBox error="Admin only" />
  const ok = (m: string) => { toast.success(m); setErr(null); load(); reloadMeta() }
  const saveAss = async () => { try { await api('/api/admin/assumptions', { method: 'PUT', body: JSON.parse(ass) }); ok('Assumptions saved') } catch (e: any) { setErr(e instanceof SyntaxError ? 'Invalid JSON: ' + e.message : e) } }
  const saveH = async () => {
    try { const { id, ...b } = edit; await api(`/api/admin/hospitals/${encodeURIComponent(id)}`, { method: 'PUT', body: { ...b, lat: Number(b.lat), lon: Number(b.lon) } }); setEdit(null); ok('Hospital saved') } catch (e) { setErr(e) }
  }
  const when = (x?: string) => x ? new Date(x).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
  const shown = q ? hs.filter(h => (h.name + ' ' + h.city + ' ' + h.category).toLowerCase().includes(q.toLowerCase())) : hs
  const testLlm = async () => { setTesting(true); try { setLlm(await api('/api/admin/llm-test', { body: {} })) } catch (e) { setErr(e) } finally { setTesting(false) } }
  const L = fresh?.llm
  const dot = (c: string) => <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${c}`} aria-hidden />
  return <div className="space-y-6">
    <PageHero icon="shield" title={<>Admin</>} sub={<>Data status, Gemini, assumptions and the hospital list. Enter only verified information.</>} />
    {err && <ErrorBox error={err} />}
    {!fresh ? <Skeleton /> : <div className="grid gap-6 md:grid-cols-2 md:items-start">
      <section className="space-y-3" aria-labelledby="status">
        <h2 id="status" className="text-xl font-bold text-teal-900">Data status</h2>
        <ul className="card p-0 divide-y divide-rule">{fresh.sources.map((s: any) => <li key={s.name} className="px-4 py-3">
          <div className="flex justify-between gap-3 items-baseline"><b>{s.name}</b>
            {s.is_placeholder ? <Badge className="bg-saffron text-teal-950">PLACEHOLDER</Badge> : <Badge className="bg-teal-100 text-ok">Official</Badge>}</div>
          <p className="text-sm text-black/70">{s.description}</p>
          <p className="text-xs text-black/55 flex flex-wrap gap-x-3"><span className="num">{s.rows} rows</span><span>Loaded {when(s.loaded_at)}</span></p></li>)}
          <li className="px-4 py-3 text-sm grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <span className="text-black/60">Assumptions</span><span>v<span className="num">{fresh.assumptions.version}</span>, updated {when(fresh.assumptions.updated_at)} by {fresh.assumptions.updated_by}</span>
            <span className="text-black/60">Last hospital edit</span><span>{when(fresh.hospital_last_edit)}</span>
            <span className="text-black/60">Users</span><span className="num">{fresh.counts.users}</span></li>
        </ul>
        <ConfirmButton className="btn-ghost w-full" danger={false} cancelLabel="Cancel" confirmLabel="Reload data files"
          title="Re-import data files?" body="Hospitals and rates are read again from data/processed. Manual hospital edits will be replaced."
          onConfirm={() => api('/api/admin/reload', { method: 'POST' }).then(() => ok('Data reloaded')).catch(setErr)}>Reload data files</ConfirmButton>
      </section>
      <section className="card space-y-3" aria-labelledby="gemini">
        <div className="flex items-center gap-2">{dot(!L.enabled ? 'bg-black/30' : L.last_error ? 'bg-high' : 'bg-ok')}<h2 id="gemini" className="text-lg font-bold text-teal-900">Gemini</h2></div>
        {L.enabled ? <dl className="text-sm grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="text-black/60">Key</dt><dd>Set</dd>
          <dt className="text-black/60">Model</dt><dd>{L.model}{L.fallback_model && <span className="text-black/60">, fallback {L.fallback_model}</span>}</dd>
          <dt className="text-black/60">Last call</dt><dd>{L.last_engine ?? 'None yet'}</dd>
          {L.last_error && <><dt className="text-black/60">Last error</dt><dd className="text-alarm break-words">{L.last_error}</dd></>}
        </dl> : <p className="text-sm">No key set. The app uses its own templates and works fully.</p>}
        {L.enabled && <button className="btn-primary w-full" disabled={testing} onClick={testLlm}>{testing ? 'Testing…' : 'Test Gemini'}</button>}
        {llm && <p className={`text-sm rounded-lg px-3 py-2 ${llm.engine === 'gemini' ? 'bg-teal-50 text-teal-900' : 'bg-alarm/5 text-alarm'}`}>
          {llm.engine === 'gemini' ? <><b>Gemini ({llm.model_used}) answered:</b> {llm.text}</> : <><b>Gemini failed:</b> {llm.last_error || llm.engine}</>}</p>}
      </section>
    </div>}
    <section className="space-y-3" aria-labelledby="ass">
      <div><h2 id="ass" className="text-xl font-bold text-teal-900">Assumptions</h2><p className="muted">Change values only; the keys are fixed. Private ranges use these multipliers.</p></div>
      <textarea className="field font-mono text-xs min-h-80 py-3 leading-relaxed" value={ass} onChange={e => setAss(e.target.value)} spellCheck={false} aria-label="Assumptions JSON" />
      <button className="btn-primary w-full" onClick={saveAss}>Save assumptions</button>
    </section>
    <section className="space-y-3" aria-labelledby="hosp">
      <div className="flex justify-between items-end gap-3"><h2 id="hosp" className="text-xl font-bold text-teal-900">Hospitals <span className="num text-black/55 font-normal">{hs.length}</span></h2>
        <button className="btn-ghost px-4" onClick={() => setEdit({ id: 'new-' + Date.now(), name: '', city: 'bhopal', district: 'Bhopal', lat: 23.26, lon: 77.41, category: 'Not available', specialties: '', emergency_24x7: 'Not available', nabh: 'Not available', phone: 'Not available', address: 'Not available', facility_type: 'Not available', services: 'Not available', source: '' })}>Add hospital</button></div>
      {edit && <div className="card space-y-3 border-2 border-teal-900">
        <p className="font-bold text-teal-900">{edit.name || 'New hospital'}</p>
        <p className="text-sm border-l-4 border-saffron pl-3">Enter only verified information and name the source. Unknown = "Not available".</p>
        <div className="grid grid-cols-2 gap-3">{FIELDS.map(f => <label key={f} className={`block ${['name', 'specialties', 'services', 'address', 'source'].includes(f) ? 'col-span-2' : ''}`}><span className="label">{f}</span>
          {f === 'category' ? <select className="field" value={edit[f]} onChange={e => setEdit({ ...edit, [f]: e.target.value })}>{['government', 'private_unstated', 'private_non_nabh', 'private_nabh', 'Not available'].map(c => <option key={c}>{c}</option>)}</select>
            : f === 'facility_type' ? <select className="field" value={edit[f]} onChange={e => setEdit({ ...edit, [f]: e.target.value })}>{['hospital', 'clinic', 'diagnostic', 'dispensary', 'chc', 'medical_college', 'Not available'].map(c => <option key={c}>{c}</option>)}</select>
            : f === 'emergency_24x7' ? <select className="field" value={edit[f]} onChange={e => setEdit({ ...edit, [f]: e.target.value })}>{['yes', 'no', 'Not available'].map(c => <option key={c}>{c}</option>)}</select>
              : f === 'city' ? <select className="field" value={edit[f]} onChange={e => setEdit({ ...edit, [f]: e.target.value })}>{['bhopal', 'indore', 'sehore', 'vidisha', 'raisen'].map(c => <option key={c}>{c}</option>)}</select>
                : <input className="field" value={edit[f]} onChange={e => setEdit({ ...edit, [f]: e.target.value })} />}</label>)}</div>
        <div className="flex gap-2"><button className="btn-primary flex-1" onClick={saveH}>Save hospital</button><button className="btn-ghost flex-1" onClick={() => setEdit(null)}>Cancel</button></div>
      </div>}
      <input className="field" type="search" placeholder="Search by name, city or category" aria-label="Search hospitals" value={q} onChange={e => setQ(e.target.value)} />
      {q && <p className="muted num">{shown.length} of {hs.length}</p>}
      <ul className="card p-0 divide-y divide-rule">{shown.map(h => <li key={h.id} className="flex justify-between gap-2 items-center pl-4 pr-2 py-2 text-sm">
        <span className="min-w-0"><b className="block leading-snug">{h.name}</b><span className="text-black/60 flex flex-wrap gap-x-3"><span>{h.category}</span><span>{h.city}</span><span>Updated <span className="num">{h.updated_at?.slice(0, 10)}</span></span></span></span>
        <span className="flex shrink-0"><button className="min-h-11 px-3 font-semibold text-teal-800 underline" onClick={() => { setEdit(h); document.getElementById('hosp')?.scrollIntoView() }}>Edit</button>
          <ConfirmButton className="min-h-11 px-3 font-semibold text-alarm underline" label={'Delete ' + h.name} cancelLabel="Cancel" confirmLabel="Delete hospital"
            title={'Delete ' + h.name + '?'} body="It disappears from search, ranking and maps until the data files are reloaded."
            onConfirm={() => api(`/api/admin/hospitals/${h.id}`, { method: 'DELETE' }).then(() => ok('Hospital deleted')).catch(setErr)}>Delete</ConfirmButton></span></li>)}</ul>
    </section>
    <ResearchAdmin />
  </div>
}

// Real people's test sentences from /help-test. Export as ml/handwritten_test.csv, then run: python ml/eval_real.py
function ResearchAdmin() {
  const [d, setD] = useState<any>(null), [err, setErr] = useState<any>(null)
  const load = () => api('/api/admin/research').then(setD).catch(setErr)
  useEffect(() => { load() }, [])
  const download = async () => {
    try {
      const csv = await api<string>('/api/admin/research.csv')
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
      const a = document.createElement('a'); a.href = url; a.download = 'handwritten_test.csv'; a.click(); URL.revokeObjectURL(url)
    } catch (e) { setErr(e) }
  }
  return <section className="space-y-3" aria-labelledby="research">
    <div className="flex justify-between items-end gap-3 flex-wrap">
      <div><h2 id="research" className="text-xl font-bold text-teal-900">Real-world test answers {d && <span className="num text-black/55 font-normal">{d.total}</span>}</h2>
        <p className="muted">From the public <a className="underline" href="/help-test">/help-test</a> page. Delete anything that looks wrong, then download and run <code>python ml/eval_real.py</code>.</p></div>
      <button className="btn-ghost" onClick={download} disabled={!d?.total}>Download CSV</button>
    </div>
    {err && <ErrorBox error={err} />}
    {d && d.total > 0 && <p className="text-sm text-black/70 num">AI agreed with people on {d.model_agrees} of {d.total} ({Math.round(100 * d.model_agrees / d.total)}%, before any cleaning) · Hindi {d.by_lang.hi} · English {d.by_lang.en} · Hinglish {d.by_lang.hinglish}</p>}
    {d && <ul className="card p-0 divide-y divide-rule">{d.rows.slice(0, 30).map((r: any) => <li key={r.id} className="px-4 py-3 flex gap-3 justify-between items-start">
      <div className="min-w-0"><p className="break-words">{r.text}</p>
        <p className="text-xs text-black/55">{r.lang} · said <b>{r.specialty}</b> · AI <b className={r.model_guess === r.specialty ? 'text-ok' : 'text-high'}>{r.model_guess}</b></p></div>
      <ConfirmButton className="min-h-11 px-3 font-semibold text-alarm underline shrink-0" label="Delete this answer" cancelLabel="Cancel" confirmLabel="Delete answer"
        title="Delete this answer?" body="It is removed from the test set for good." onConfirm={() => api(`/api/admin/research/${r.id}`, { method: 'DELETE' }).then(() => { toast.success('Answer deleted'); load() }).catch(setErr)}>Delete</ConfirmButton>
    </li>)}{d.total === 0 && <li className="px-4 py-3 muted">No answers yet. Share the /help-test link with friends and family.</li>}</ul>}
  </section>
}
