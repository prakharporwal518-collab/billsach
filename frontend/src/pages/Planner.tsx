import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, getToken } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { inr } from '../lib/format'
import { loadDraft, saveDraft } from '../lib/state'
import Consent from '../components/Consent'
import { Empty, ErrorBox, Icon, Indicative, Skeleton } from '../components/ui'

export function upcoming(plans: any[], hours = 72) {
  const now = Date.now()
  return plans.flatMap(p => p.reminders.map((r: any) => ({ ...r, plan: p.title }))).filter((r: any) => { const t = new Date(r.at).getTime(); return t > now - 3600e3 && t < now + hours * 3600e3 })
}
export default function Planner() {
  const { lang } = useI18n()
  const hi = lang === 'hi'
  const { user, ready } = useAuth()
  const [sp, setSp] = useSearchParams()
  const [plans, setPlans] = useState<any[] | null>(null), [open, setOpen] = useState<number | null>(null), [err, setErr] = useState<any>(null)
  const draft = loadDraft()
  const load = () => api('/api/plans').then(ps => { setPlans(ps); if (ps.length && open === null) setOpen(ps[0].id) }).catch(setErr)
  useEffect(() => { if (user) load() }, [user])
  const createFromDraft = async () => {
    try { const p = await api('/api/plans', { body: { ...draft, lang } }); saveDraft(null); sp.delete('new'); setSp(sp); setOpen(p.id); load() } catch (e) { setErr(e) }
  }
  if (!ready) return <Skeleton />
  if (!getToken() || !user) return <div className="space-y-4">
    <h1 className="text-2xl font-bold text-teal-900">{hi ? 'मेरी योजनाएँ' : 'My plans'}</h1>
    {draft && <div className="card bg-saffron-100/60"><p className="font-semibold">{draft.title}</p><p className="muted">{hi ? 'बजट' : 'Budget'}: {inr(draft.budget)}</p></div>}
    <div className="card space-y-3"><p>{hi ? 'योजना सहेजने, बजट और रिमाइंडर के लिए लॉगिन करें।' : 'Login to save your plan with a budget, checklist and reminders.'}</p>
      <Link className="btn-primary w-full" to={`/login?next=${encodeURIComponent('/planner' + (draft ? '?new=1' : ''))}`}>{hi ? 'लॉगिन / खाता बनाएँ' : 'Login / create account'}</Link></div>
  </div>
  const soon = plans ? upcoming(plans) : []
  return <div className="space-y-4">
    <h1 className="text-2xl font-bold text-teal-900">{hi ? 'मेरी योजनाएँ' : 'My plans'}</h1>
    {err && <ErrorBox error={err} />}
    {soon.length > 0 && <div className="card bg-saffron-100 border-saffron/40" role="status"><p className="font-bold flex gap-2 items-center"><Icon name="cal" />{hi ? 'आने वाले रिमाइंडर' : 'Upcoming reminders'}</p>
      {soon.map((r: any) => <p key={r.id} className="text-sm">{new Date(r.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} — {r.title} ({r.plan})</p>)}</div>}
    {draft && sp.get('new') && (!user.has_profile ? <Consent /> :
      <div className="card space-y-2 border-teal-700/40"><p className="font-semibold">{hi ? 'नई योजना सहेजें' : 'Save new plan'}: {draft.title}</p>
        <p className="muted">{draft.hospital_label}</p><p>{hi ? 'सुझाया बजट (ऊपरी अनुमान)' : 'Suggested budget (high estimate)'}: <b>{inr(draft.budget)}</b> <Indicative /></p>
        <button className="btn-accent w-full" onClick={createFromDraft}>{hi ? 'योजना सहेजें' : 'Save plan'}</button></div>)}
    {!plans && <Skeleton />}
    {plans && plans.length === 0 && !draft && <Empty>{hi ? 'अभी कोई योजना नहीं। "मेरे इलाज की योजना" से शुरू करें।' : 'No plans yet. Start from "Plan my treatment".'} <Link to="/plan" className="block mt-3 btn-primary">{hi ? 'योजना शुरू करें' : 'Start planning'}</Link></Empty>}
    {plans?.map(p => <PlanCard key={p.id} plan={p} open={open === p.id} onToggle={() => setOpen(open === p.id ? null : p.id)} onChange={(np: any) => setPlans(ps => np ? ps!.map(x => x.id === np.id ? np : x) : ps!.filter(x => x.id !== p.id))} />)}
  </div>
}

function PlanCard({ plan, open, onToggle, onChange }: any) {
  const { lang } = useI18n()
  const hi = lang === 'hi'
  const [err, setErr] = useState<any>(null)
  const [ex, setEx] = useState({ label: '', planned: '', paid: '' }), [task, setTask] = useState(''), [rem, setRem] = useState({ title: '', at: '' })
  const call = (path: string, method: string, body?: any) => api(`/api/plans/${plan.id}${path}`, { method, body }).then(onChange).catch(setErr)
  const ics = async () => {
    const r = await fetch(`/api/plans/${plan.id}/ics`, { headers: { Authorization: `Bearer ${getToken()}` } })
    const url = URL.createObjectURL(await r.blob()); const a = document.createElement('a'); a.href = url; a.download = `billsach-plan-${plan.id}.ics`; a.click(); URL.revokeObjectURL(url)
  }
  const over = plan.paid_total > plan.budget && plan.budget > 0
  const pct = (v: number) => `${Math.min(100, plan.budget ? (v / plan.budget) * 100 : 0)}%`
  return <article className="card space-y-3">
    <button className="w-full text-left flex justify-between items-center min-h-12" onClick={onToggle} aria-expanded={open}>
      <span><span className="block font-bold">{plan.title}</span><span className="muted">{plan.hospital_label}</span></span><Icon name="chev" className={`w-5 h-5 transition ${open ? 'rotate-90' : ''}`} /></button>
    <div className="space-y-1 text-sm">
      <div className="flex justify-between"><span>{hi ? 'बजट' : 'Budget'}</span><b>{inr(plan.budget)}</b></div>
      <div className="h-3 rounded bg-sand overflow-hidden relative"><div className="absolute inset-y-0 left-0 bg-teal-100" style={{ width: pct(plan.planned_total) }} /><div className={`absolute inset-y-0 left-0 ${over ? 'bg-red-600' : 'bg-teal-700'}`} style={{ width: pct(plan.paid_total) }} /></div>
      <div className="flex justify-between text-black/65"><span>{hi ? 'योजना' : 'Planned'} {inr(plan.planned_total)}</span><span>{hi ? 'चुकाया' : 'Paid'} {inr(plan.paid_total)}</span></div>
      {over && <p className="text-red-800 font-semibold">{hi ? 'भुगतान बजट से अधिक है' : 'Paid is above your budget'}</p>}
    </div>
    {err && <ErrorBox error={err} />}
    {open && <>
      <label className="block"><span className="label">{hi ? 'बजट बदलें' : 'Edit budget'}</span>
        <input className="field" type="number" inputMode="numeric" defaultValue={plan.budget} onBlur={e => call('', 'PATCH', { budget: Number(e.target.value) || 0 })} /></label>
      <section><h3 className="font-bold text-teal-900">{hi ? 'खर्च: योजना बनाम भुगतान' : 'Expenses: planned vs paid'}</h3>
        <table className="w-full text-sm"><thead><tr className="text-left text-black/55"><th>{hi ? 'मद' : 'Item'}</th><th className="text-right">{hi ? 'योजना' : 'Planned'}</th><th className="text-right">{hi ? 'चुकाया' : 'Paid'}</th><th /></tr></thead>
          <tbody>{plan.expenses.map((e: any) => <tr key={e.id} className="border-b border-black/5"><td className="py-1">{e.label}</td>
            <td className="text-right">{inr(e.planned)}</td>
            <td className="text-right"><input aria-label={`Paid for ${e.label}`} className="w-24 text-right border border-black/15 rounded-lg min-h-10 px-2" type="number" inputMode="numeric" defaultValue={e.paid} onBlur={ev => Number(ev.target.value) !== e.paid && call(`/expenses/${e.id}`, 'PATCH', { paid: Number(ev.target.value) || 0 })} /></td>
            <td className="text-right"><button aria-label="Delete" className="p-2" onClick={() => call(`/expenses/${e.id}`, 'DELETE')}><Icon name="trash" className="w-4 h-4" /></button></td></tr>)}</tbody></table>
        <form className="grid grid-cols-3 gap-2 mt-2" onSubmit={e => { e.preventDefault(); if (ex.label) { call('/expenses', 'POST', { label: ex.label, planned: Number(ex.planned) || 0, paid: Number(ex.paid) || 0 }); setEx({ label: '', planned: '', paid: '' }) } }}>
          <input className="field col-span-3" placeholder={hi ? 'नया खर्च' : 'New expense'} value={ex.label} onChange={e => setEx({ ...ex, label: e.target.value })} />
          <input className="field" type="number" placeholder={hi ? 'योजना ₹' : 'Planned ₹'} value={ex.planned} onChange={e => setEx({ ...ex, planned: e.target.value })} />
          <input className="field" type="number" placeholder={hi ? 'चुकाया ₹' : 'Paid ₹'} value={ex.paid} onChange={e => setEx({ ...ex, paid: e.target.value })} />
          <button className="btn-ghost">+</button></form></section>
      <section><h3 className="font-bold text-teal-900">{hi ? 'चेकलिस्ट' : 'Checklist'}</h3>
        <ul>{plan.tasks.map((t: any) => <li key={t.id} className="flex items-center gap-3 min-h-11"><input type="checkbox" className="w-6 h-6 accent-teal-800" checked={t.done} onChange={() => call(`/tasks/${t.id}`, 'PATCH', { done: !t.done })} aria-label={t.text} />
          <span className={`flex-1 ${t.done ? 'line-through text-black/45' : ''}`}>{t.text}</span><button aria-label="Delete" className="p-2" onClick={() => call(`/tasks/${t.id}`, 'DELETE')}><Icon name="x" className="w-4 h-4" /></button></li>)}</ul>
        <form className="flex gap-2 mt-1" onSubmit={e => { e.preventDefault(); if (task) { call('/tasks', 'POST', { text: task }); setTask('') } }}>
          <input className="field" placeholder={hi ? 'नया काम' : 'New item'} value={task} onChange={e => setTask(e.target.value)} /><button className="btn-ghost">+</button></form></section>
      <section><h3 className="font-bold text-teal-900">{hi ? 'अपॉइंटमेंट और रिमाइंडर' : 'Appointments and reminders'}</h3>
        {plan.reminders.length === 0 && <p className="muted">{hi ? 'कोई अपॉइंटमेंट नहीं' : 'No appointments yet'}</p>}
        <ul>{plan.reminders.map((r: any) => <li key={r.id} className="flex items-center gap-2 min-h-11"><Icon name="cal" className="w-5 h-5 text-teal-700" />
          <span className="flex-1">{new Date(r.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} — {r.title}</span>
          <button aria-label="Delete" className="p-2" onClick={() => call(`/reminders/${r.id}`, 'DELETE')}><Icon name="x" className="w-4 h-4" /></button></li>)}</ul>
        <form className="grid gap-2 mt-1" onSubmit={e => { e.preventDefault(); if (rem.title && rem.at) { call('/reminders', 'POST', { title: rem.title, at: rem.at }); setRem({ title: '', at: '' }) } }}>
          <input className="field" placeholder={hi ? 'जैसे: डॉक्टर से मिलना, भर्ती' : 'e.g. Doctor visit, admission'} value={rem.title} onChange={e => setRem({ ...rem, title: e.target.value })} />
          <div className="flex gap-2"><input className="field flex-1 min-w-0" type="datetime-local" value={rem.at} onChange={e => setRem({ ...rem, at: e.target.value })} aria-label="Date and time" /><button className="btn-ghost">+</button></div></form>
        {plan.reminders.length > 0 && <button className="btn-primary w-full mt-2" onClick={ics}><Icon name="cal" />{hi ? 'कैलेंडर में जोड़ें (.ics)' : 'Add to calendar (.ics)'}</button>}
      </section>
      <button className="btn-ghost w-full text-red-800" onClick={() => confirm(hi ? 'योजना मिटाएँ?' : 'Delete this plan?') && api(`/api/plans/${plan.id}`, { method: 'DELETE' }).then(() => onChange(null))}>{hi ? 'योजना मिटाएँ' : 'Delete plan'}</button>
    </>}
  </article>
}
