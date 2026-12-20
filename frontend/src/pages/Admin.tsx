import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { ErrorBox, Skeleton, useMeta } from '../components/ui'

const FIELDS = ['name', 'city', 'district', 'lat', 'lon', 'category', 'specialties', 'emergency_24x7', 'nabh', 'phone', 'address', 'source'] as const
export default function Admin() {
  const { user, ready } = useAuth()
  const { reload: reloadMeta } = useMeta()
  const [fresh, setFresh] = useState<any>(null), [hs, setHs] = useState<any[]>([]), [ass, setAss] = useState(''), [edit, setEdit] = useState<any>(null), [llm, setLlm] = useState<any>(null)
  const [err, setErr] = useState<any>(null), [msg, setMsg] = useState('')
  const load = () => Promise.all([api('/api/admin/freshness'), api('/api/admin/hospitals'), api('/api/admin/assumptions')])
    .then(([f, h, a]) => { setFresh(f); setHs(h); setAss(JSON.stringify(a.value, null, 2)) }).catch(setErr)
  useEffect(() => { if (user?.role === 'admin') load() }, [user])
  if (!ready) return <Skeleton />
  if (!user) return <Navigate to="/admin/login" />
  if (user.role !== 'admin') return <ErrorBox error="Admin only" />
  const ok = (m: string) => { setMsg(m); setErr(null); setTimeout(() => setMsg(''), 3000); load(); reloadMeta() }
  const saveAss = async () => { try { await api('/api/admin/assumptions', { method: 'PUT', body: JSON.parse(ass) }); ok('Assumptions saved') } catch (e: any) { setErr(e instanceof SyntaxError ? 'Invalid JSON: ' + e.message : e) } }
  const saveH = async () => {
    try { const { id, ...b } = edit; await api(`/api/admin/hospitals/${encodeURIComponent(id)}`, { method: 'PUT', body: { ...b, lat: Number(b.lat), lon: Number(b.lon) } }); setEdit(null); ok('Hospital saved') } catch (e) { setErr(e) }
  }
  return <div className="space-y-5">
    <h1 className="text-2xl font-bold text-teal-900">Admin</h1>
    {msg && <p className="card bg-teal-50" role="status">{msg}</p>}
    {err && <ErrorBox error={err} />}
    {!fresh ? <Skeleton /> : <section className="card space-y-2 text-sm">
      <h2 className="font-bold text-lg text-teal-900">Data freshness</h2>
      {fresh.sources.map((s: any) => <p key={s.name}><b>{s.name}</b>: {s.rows} rows · loaded {new Date(s.loaded_at).toLocaleString('en-IN')} · {s.is_placeholder ? <span className="chip bg-saffron text-white">PLACEHOLDER</span> : <span className="chip bg-teal-100">official</span>}<br /><span className="text-black/60">{s.description}</span></p>)}
      <p>Assumptions v{fresh.assumptions.version} · updated {new Date(fresh.assumptions.updated_at).toLocaleString('en-IN')} by {fresh.assumptions.updated_by}</p>
      <p><b>Gemini</b>: {fresh.llm.enabled ? <>key set · model {fresh.llm.model} · last call: {fresh.llm.last_engine ?? 'none yet'}{fresh.llm.last_error && <span className="text-red-700"> · {fresh.llm.last_error}</span>}</> : 'no key set — app uses templates (works fully)'}
        {fresh.llm.enabled && <button className="btn-ghost ml-2" onClick={async () => { const r = await api('/api/admin/llm-test', { body: {} }); setLlm(r) }}>Test Gemini</button>}
        {llm && <span className={llm.engine === 'gemini' ? 'block text-teal-900' : 'block text-red-700'}>{llm.engine === 'gemini' ? `Gemini (${llm.model_used}) answered: ` + llm.text : 'Gemini failed: ' + (llm.last_error || llm.engine)}</span>}</p>
      <p>Last hospital edit: {fresh.hospital_last_edit ? new Date(fresh.hospital_last_edit).toLocaleString('en-IN') : '—'} · Users: {fresh.counts.users}</p>
      <button className="btn-ghost" onClick={() => confirm('Re-import data files? Manual hospital edits will be replaced.') && api('/api/admin/reload', { method: 'POST' }).then(() => ok('Data reloaded')).catch(setErr)}>Reload data files</button>
    </section>}
    <section className="card space-y-2">
      <h2 className="font-bold text-lg text-teal-900">Assumptions (values only; keys are fixed)</h2>
      <textarea className="field font-mono text-xs min-h-80 py-2" value={ass} onChange={e => setAss(e.target.value)} spellCheck={false} aria-label="Assumptions JSON" />
      <button className="btn-primary" onClick={saveAss}>Save assumptions</button>
    </section>
    <section className="space-y-2">
      <div className="flex justify-between items-center"><h2 className="font-bold text-lg text-teal-900">Hospitals ({hs.length})</h2>
        <button className="btn-ghost" onClick={() => setEdit({ id: 'new-' + Date.now(), name: '', city: 'bhopal', district: 'Bhopal', lat: 23.26, lon: 77.41, category: 'Not available', specialties: '', emergency_24x7: 'Not available', nabh: 'Not available', phone: 'Not available', address: 'Not available', source: '' })}>+ Add</button></div>
      {edit && <div className="card space-y-2 ring-2 ring-teal-700">
        <p className="text-xs text-black/60">Enter only verified information and name the source. Unknown = "Not available".</p>
        {FIELDS.map(f => <label key={f} className="block"><span className="label">{f}</span>
          {f === 'category' ? <select className="field" value={edit[f]} onChange={e => setEdit({ ...edit, [f]: e.target.value })}>{['government', 'private_unstated', 'private_non_nabh', 'private_nabh', 'Not available'].map(c => <option key={c}>{c}</option>)}</select>
            : f === 'emergency_24x7' ? <select className="field" value={edit[f]} onChange={e => setEdit({ ...edit, [f]: e.target.value })}>{['yes', 'no', 'Not available'].map(c => <option key={c}>{c}</option>)}</select>
              : f === 'city' ? <select className="field" value={edit[f]} onChange={e => setEdit({ ...edit, [f]: e.target.value })}>{['bhopal', 'indore', 'sehore', 'vidisha', 'raisen'].map(c => <option key={c}>{c}</option>)}</select>
                : <input className="field" value={edit[f]} onChange={e => setEdit({ ...edit, [f]: e.target.value })} />}</label>)}
        <div className="flex gap-2"><button className="btn-primary flex-1" onClick={saveH}>Save</button><button className="btn-ghost flex-1" onClick={() => setEdit(null)}>Cancel</button></div>
      </div>}
      <ul className="space-y-2">{hs.map(h => <li key={h.id} className="card flex justify-between gap-2 items-center text-sm">
        <span><b>{h.name}</b><br /><span className="text-black/60">{h.category} · {h.city} · updated {h.updated_at?.slice(0, 10)}</span></span>
        <span className="flex gap-1"><button className="btn-ghost px-3" onClick={() => setEdit(h)}>Edit</button>
          <button className="btn-ghost px-3 text-red-800" onClick={() => confirm('Delete ' + h.name + '?') && api(`/api/admin/hospitals/${h.id}`, { method: 'DELETE' }).then(() => ok('Deleted')).catch(setErr)}>Del</button></span></li>)}</ul>
    </section>
  </div>
}
