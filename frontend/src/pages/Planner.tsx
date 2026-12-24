import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, getToken } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { inr } from '../lib/format'
import { loadDraft, saveDraft } from '../lib/state'
import Consent from '../components/Consent'
import { ErrorBox, Icon, Indicative, Skeleton, PageHero } from '../components/ui'
import { ConfirmButton } from '@/components/ui/confirm'
import { toast } from 'sonner'
import { Checkbox } from '@/components/ui/checkbox'

export function upcoming(plans: any[], hours = 72) {
  const now = Date.now()
  return plans.flatMap(p => p.reminders.map((r: any) => ({ ...r, plan: p.title }))).filter((r: any) => { const t = new Date(r.at).getTime(); return t > now - 3600e3 && t < now + hours * 3600e3 })
}
function DateTile({ at }: { at: string }) {
  const d = new Date(at)
  return <span className="w-14 shrink-0 rounded-lg border border-rule bg-white overflow-hidden text-center leading-none" aria-hidden>
    <span className="block bg-teal-900 text-white text-[11px] font-semibold py-1">{d.toLocaleString('en-IN', { month: 'short' })}</span>
    <span className="block display num text-2xl font-bold text-teal-900 pt-1">{d.getDate()}</span>
    <span className="block num text-[11px] text-black/60 pb-1">{d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span></span>
}
const when = (at: string) => new Date(at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
export default function Planner() {
  const { lang } = useI18n()
  const hi = lang === 'hi'
  const { user, ready } = useAuth()
  const [sp, setSp] = useSearchParams()
  const [plans, setPlans] = useState<any[] | null>(null), [open, setOpen] = useState<number | null>(null), [err, setErr] = useState<any>(null), [saving, setSaving] = useState(false)
  const draft = loadDraft()
  const load = () => api('/api/plans').then(ps => { setPlans(ps); if (ps.length && open === null) setOpen(ps[0].id) }).catch(setErr)
  useEffect(() => { if (user) load() }, [user])
  const createFromDraft = async () => {
    setSaving(true); setErr(null)
    try { const p = await api('/api/plans', { body: { ...draft, lang } }); saveDraft(null); sp.delete('new'); setSp(sp); setOpen(p.id); load(); toast.success(hi ? 'योजना सहेजी गई' : 'Plan saved', { description: p.title }) } catch (e) { setErr(e) } finally { setSaving(false) }
  }
  if (!ready) return <Skeleton />
  const head = <PageHero icon="cal" title={<>{hi ? 'मेरी योजनाएँ' : 'My plans'}</>} sub={<>{hi ? 'बजट, खर्च, चेकलिस्ट और अपॉइंटमेंट एक जगह।' : 'Budget, expenses, checklist and appointments in one place.'}</>} />
  if (!getToken() || !user) return <div className="space-y-5">
    {head}
    {draft && <div className="card p-0 overflow-hidden"><div className="h-1.5 bg-saffron" /><div className="p-4">
      <p className="text-sm text-black/60">{hi ? 'सहेजने के लिए तैयार' : 'Ready to save'}</p><p className="font-bold text-lg">{draft.title}</p>
      <p className="muted">{hi ? 'बजट' : 'Budget'}: <span className="num font-semibold text-ink">{inr(draft.budget)}</span></p></div></div>}
    <div className="card space-y-3"><p>{hi ? 'योजना सहेजने, बजट और रिमाइंडर के लिए लॉगिन करें।' : 'Login to save your plan with a budget, checklist and reminders.'}</p>
      <Link className="btn-primary w-full" to={`/login?next=${encodeURIComponent('/planner' + (draft ? '?new=1' : ''))}`}>{hi ? 'लॉगिन / खाता बनाएँ' : 'Login / create account'}</Link></div>
  </div>
  const soon = plans ? upcoming(plans) : []
  return <div className="space-y-5">
    {head}
    {err && <ErrorBox error={err} />}
    {soon.length > 0 && <section className="rounded-xl border-2 border-saffron bg-saffron-100/60 p-4 space-y-3" role="status">
      <p className="font-bold text-teal-900 flex gap-2 items-center"><Icon name="cal" />{hi ? 'आने वाले रिमाइंडर' : 'Upcoming reminders'}</p>
      <ul className="space-y-2">{soon.map((r: any) => <li key={r.id} className="flex items-center gap-3"><DateTile at={r.at} />
        <span><span className="block font-semibold">{r.title}</span><span className="text-sm text-black/60">{r.plan}</span></span></li>)}</ul></section>}
    {draft && (!user.has_profile ? <Consent /> :
      <div className="card p-0 overflow-hidden"><div className="h-1.5 bg-saffron" /><div className="p-4 space-y-2">
        <p className="text-sm text-black/60">{hi ? 'नई योजना सहेजें' : 'Save new plan'}</p><p className="font-bold text-lg">{draft.title}</p>
        <p className="muted">{draft.hospital_label}</p>
        <p className="flex flex-wrap items-center gap-2">{hi ? 'सुझाया बजट (ऊपरी अनुमान)' : 'Suggested budget (high estimate)'}: <b className="num">{inr(draft.budget)}</b> <Indicative /></p>
        <button className="btn-accent w-full" disabled={saving} onClick={createFromDraft}>{hi ? 'योजना सहेजें' : 'Save plan'}</button>
        <button className="btn-ghost w-full" onClick={() => { saveDraft(null); sp.delete('new'); setSp(sp, { replace: true }) }}>{hi ? 'अभी नहीं' : 'Not now'}</button></div></div>)}
    {!plans && <Skeleton />}
    {plans && plans.length === 0 && !draft && <div className="card text-center py-8 space-y-3"><p className="text-black/70">{hi ? 'अभी कोई योजना नहीं। "मेरे इलाज की योजना" से खर्च देखकर योजना सहेजें।' : 'No plans yet. Check costs in "Plan my treatment", then save one here.'}</p>
      <Link to="/plan" className="btn-primary">{hi ? 'योजना शुरू करें' : 'Start planning'}</Link></div>}
    {plans?.map(p => <PlanCard key={p.id} plan={p} open={open === p.id} onToggle={() => setOpen(open === p.id ? null : p.id)} onChange={(np: any) => setPlans(ps => np ? ps!.map(x => x.id === np.id ? np : x) : ps!.filter(x => x.id !== p.id))} />)}
  </div>
}

function PlanCard({ plan, open, onToggle, onChange }: any) {
  const { lang } = useI18n()
  const hi = lang === 'hi'
  const [err, setErr] = useState<any>(null)
  const [ex, setEx] = useState({ label: '', planned: '', paid: '' }), [task, setTask] = useState(''), [rem, setRem] = useState({ title: '', at: '' })
  const call = (path: string, method: string, body?: any) => api(`/api/plans/${plan.id}${path}`, { method, body }).then(np => { setErr(null); onChange(np); return true }).catch(e => { setErr(e); return false })
  const ics = async () => {
    const r = await fetch(`/api/plans/${plan.id}/ics`, { headers: { Authorization: `Bearer ${getToken()}` } })
    if (!r.ok) return setErr(new Error(hi ? 'कैलेंडर फ़ाइल नहीं बन सकी। फिर कोशिश करें।' : 'Could not make the calendar file. Please try again.'))
    const url = URL.createObjectURL(await r.blob()); const a = document.createElement('a'); a.href = url; a.download = `billsach-plan-${plan.id}.ics`; a.click(); URL.revokeObjectURL(url)
  }
  const over = plan.paid_total > plan.budget && plan.budget > 0
  const pct = (v: number) => `${Math.min(100, plan.budget ? (v / plan.budget) * 100 : 0)}%`
  const left = plan.budget - plan.paid_total
  const H = ({ children }: any) => <h3 className="font-bold text-teal-900 px-4 pt-4 pb-2">{children}</h3>
  const del = (path: string, label: string) => <button aria-label={`${hi ? 'मिटाएँ' : 'Delete'} ${label}`} className="w-11 h-11 grid place-items-center text-black/50 hover:text-alarm shrink-0" onClick={() => call(path, 'DELETE')}><Icon name="x" className="w-4 h-4" /></button>
  const done = plan.tasks.filter((x: any) => x.done).length
  return <article className="card p-0 overflow-hidden">
    <button className="w-full text-left flex justify-between items-center gap-3 px-4 pt-4 pb-2 min-h-12" onClick={onToggle} aria-expanded={open}>
      <span className="min-w-0"><span className="block font-bold text-lg leading-snug">{plan.title}</span><span className="muted">{plan.hospital_label}</span></span>
      <Icon name="chev" className={`w-5 h-5 shrink-0 text-teal-700 transition ${open ? 'rotate-90' : ''}`} /></button>
    <div className="px-4 pb-4 space-y-2">
      <div className="flex justify-between items-end gap-3">
        <p><span className="block text-sm text-black/60">{hi ? 'चुकाया' : 'Paid so far'}</span><span className={`display num text-3xl font-bold ${over ? 'text-alarm' : 'text-teal-900'}`}>{inr(plan.paid_total)}</span></p>
        <p className="text-right text-sm text-black/65">{hi ? 'बजट' : 'Budget'} <span className="num font-semibold text-ink">{inr(plan.budget)}</span><br />
          {plan.budget > 0 && (over ? <span className="text-alarm font-semibold">{hi ? 'बजट से ' : ''}<span className="num">{inr(-left)}</span>{hi ? ' ज़्यादा' : ' over budget'}</span>
            : <span><span className="num font-semibold text-ok">{inr(left)}</span> {hi ? 'बाकी' : 'left'}</span>)}</p>
      </div>
      <div className="h-4 rounded-full bg-sand overflow-hidden relative" role="img" aria-label={`${hi ? 'योजना' : 'Planned'} ${inr(plan.planned_total)}, ${hi ? 'चुकाया' : 'Paid'} ${inr(plan.paid_total)}, ${hi ? 'बजट' : 'Budget'} ${inr(plan.budget)}`}>
        <div className="absolute inset-y-0 left-0 bg-teal-100" style={{ width: pct(plan.planned_total) }} />
        <div className={`absolute inset-y-0 left-0 rounded-full ${over ? 'bg-alarm' : 'bg-teal-800'}`} style={{ width: pct(plan.paid_total) }} /></div>
      <p className="text-sm text-black/65 flex flex-wrap gap-x-4">
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-teal-800" />{hi ? 'चुकाया' : 'Paid'}</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-teal-100" />{hi ? 'योजना' : 'Planned'} <span className="num">{inr(plan.planned_total)}</span></span>
        {plan.tasks.length > 0 && <span className="num">{hi ? 'काम पूरे' : 'Tasks done'} {done}/{plan.tasks.length}</span>}</p>
    </div>
    {err && <div className="px-4 pb-3"><ErrorBox error={err} /></div>}
    {open && <div className="border-t border-rule divide-y divide-rule">
      <div className="px-4 py-4"><label className="block"><span className="label">{hi ? 'बजट बदलें' : 'Edit budget'}</span>
        <input className="field num" type="number" inputMode="numeric" min={0} max={1e9} defaultValue={plan.budget} onBlur={e => { const v = Math.max(0, Number(e.target.value) || 0); if (v !== plan.budget) call('', 'PATCH', { budget: v }) }} /></label></div>
      <section><H>{hi ? 'खर्च: योजना बनाम भुगतान' : 'Expenses: planned vs paid'}</H>
        <div className="grid grid-cols-[1fr_5.5rem_6rem_2.75rem] items-center text-xs text-black/55 px-4 pb-1"><span>{hi ? 'मद' : 'Item'}</span><span className="text-right">{hi ? 'योजना' : 'Planned'}</span><span className="text-right pr-1">{hi ? 'चुकाया' : 'Paid'}</span><span /></div>
        <ul className="divide-y divide-rule border-y border-rule">{plan.expenses.map((e: any) => <li key={e.id} className="grid grid-cols-[1fr_5.5rem_6rem_2.75rem] items-center gap-1 pl-4 min-h-12 text-sm">
          <span className="min-w-0">{e.label}</span><span className="num text-right text-black/70">{inr(e.planned)}</span>
          <input aria-label={`${hi ? 'चुकाया' : 'Paid for'} ${e.label}`} className="num w-full text-right border border-rule rounded-lg min-h-10 px-2 bg-white" type="number" inputMode="numeric" min={0} max={1e9} defaultValue={e.paid} onBlur={ev => { const v = Math.max(0, Number(ev.target.value) || 0); if (v !== e.paid) call(`/expenses/${e.id}`, 'PATCH', { paid: v }) }} />
          {del(`/expenses/${e.id}`, e.label)}</li>)}</ul>
        <form className="grid grid-cols-[1fr_1fr_3rem] gap-2 p-4" onSubmit={e => { e.preventDefault(); if (ex.label.trim()) call('/expenses', 'POST', { label: ex.label.trim(), planned: Math.max(0, Number(ex.planned) || 0), paid: Math.max(0, Number(ex.paid) || 0) }).then(ok => { if (ok) setEx({ label: '', planned: '', paid: '' }) }) }}>
          <input className="field col-span-3" placeholder={hi ? 'नया खर्च, जैसे दवाइयाँ' : 'New expense, e.g. medicines'} aria-label={hi ? 'नया खर्च' : 'New expense'} value={ex.label} onChange={e => setEx({ ...ex, label: e.target.value })} />
          <input className="field num" type="number" inputMode="numeric" placeholder={hi ? 'योजना ₹' : 'Planned ₹'} value={ex.planned} onChange={e => setEx({ ...ex, planned: e.target.value })} />
          <input className="field num" type="number" inputMode="numeric" placeholder={hi ? 'चुकाया ₹' : 'Paid ₹'} value={ex.paid} onChange={e => setEx({ ...ex, paid: e.target.value })} />
          <button className="btn-ghost px-0" aria-label={hi ? 'खर्च जोड़ें' : 'Add expense'}>+</button></form></section>
      <section><H>{hi ? 'चेकलिस्ट' : 'Checklist'}</H>
        <ul className="divide-y divide-rule border-y border-rule">{plan.tasks.map((x: any) => <li key={x.id} className="flex items-center gap-3 pl-4 min-h-12">
          <Checkbox checked={x.done} onCheckedChange={() => call(`/tasks/${x.id}`, 'PATCH', { done: !x.done })} aria-label={x.text} />
          <span className={`flex-1 py-2 ${x.done ? 'line-through text-black/45' : ''}`}>{x.text}</span>{del(`/tasks/${x.id}`, x.text)}</li>)}</ul>
        <form className="flex gap-2 p-4" onSubmit={e => { e.preventDefault(); if (task.trim()) call('/tasks', 'POST', { text: task.trim() }).then(ok => { if (ok) setTask('') }) }}>
          <input className="field" placeholder={hi ? 'नया काम' : 'New item'} aria-label={hi ? 'नया काम' : 'New item'} value={task} onChange={e => setTask(e.target.value)} /><button className="btn-ghost px-4" aria-label={hi ? 'काम जोड़ें' : 'Add item'}>+</button></form></section>
      <section><H>{hi ? 'अपॉइंटमेंट और रिमाइंडर' : 'Appointments and reminders'}</H>
        {plan.reminders.length === 0 && <p className="muted px-4 pb-2">{hi ? 'कोई अपॉइंटमेंट नहीं' : 'No appointments yet'}</p>}
        <ul className="divide-y divide-rule border-y border-rule empty:hidden">{plan.reminders.map((r: any) => <li key={r.id} className="flex items-center gap-3 pl-4 py-2">
          <DateTile at={r.at} /><span className="flex-1"><span className="block font-semibold">{r.title}</span><span className="text-sm text-black/60 num">{when(r.at)}</span></span>{del(`/reminders/${r.id}`, r.title)}</li>)}</ul>
        <form className="grid gap-2 p-4" onSubmit={e => { e.preventDefault(); if (rem.title.trim() && rem.at) call('/reminders', 'POST', { title: rem.title.trim(), at: rem.at }).then(ok => { if (ok) setRem({ title: '', at: '' }) })
          else setErr(new Error(hi ? 'अपॉइंटमेंट का नाम और तारीख-समय दोनों भरें।' : 'Fill in both the appointment name and the date and time.')) }}>
          <input className="field" placeholder={hi ? 'जैसे: डॉक्टर से मिलना, भर्ती' : 'e.g. Doctor visit, admission'} aria-label={hi ? 'अपॉइंटमेंट' : 'Appointment'} value={rem.title} onChange={e => setRem({ ...rem, title: e.target.value })} />
          <div className="flex gap-2"><input className="field flex-1 min-w-0" type="datetime-local" value={rem.at} onChange={e => setRem({ ...rem, at: e.target.value })} aria-label={hi ? 'तारीख और समय' : 'Date and time'} /><button className="btn-ghost px-4" aria-label={hi ? 'अपॉइंटमेंट जोड़ें' : 'Add appointment'}>+</button></div></form>
        {plan.reminders.length > 0 && <div className="px-4 pb-4"><button className="btn-primary w-full" onClick={ics}><Icon name="cal" />{hi ? 'कैलेंडर में जोड़ें (.ics)' : 'Add to calendar (.ics)'}</button></div>}
      </section>
      <div className="p-4"><ConfirmButton className="btn-ghost w-full text-alarm border-alarm/40" cancelLabel={hi ? 'रहने दें' : 'Keep it'}
        title={hi ? 'यह योजना मिटाएँ?' : 'Delete this plan?'} body={hi ? `"${plan.title}" का बजट, खर्च, चेकलिस्ट और रिमाइंडर मिट जाएँगे।` : `The budget, expenses, checklist and reminders of "${plan.title}" will be deleted.`}
        confirmLabel={hi ? 'हाँ, योजना मिटाएँ' : 'Yes, delete plan'}
        onConfirm={() => api(`/api/plans/${plan.id}`, { method: 'DELETE' }).then(() => { toast.success(hi ? 'योजना मिटा दी गई' : 'Plan deleted'); onChange(null) }).catch(setErr)}><Icon name="trash" className="w-4 h-4" />{hi ? 'योजना मिटाएँ' : 'Delete plan'}</ConfirmButton></div>
    </div>}
  </article>
}
