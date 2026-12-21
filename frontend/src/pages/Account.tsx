import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import Consent from '../components/Consent'
import { ErrorBox, Icon, Skeleton } from '../components/ui'
import { ConfirmButton } from '@/components/ui/confirm'
import { toast } from 'sonner'

export default function Account() {
  const { t, lang } = useI18n()
  const hi = lang === 'hi'
  const { user, ready, logout, refresh } = useAuth()
  const nav = useNavigate()
  const [err, setErr] = useState<any>(null)
  if (!ready) return <Skeleton />
  if (!user) return <Navigate to="/login" />
  const exportData = async () => {
    const d = await api('/api/auth/export'); const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = 'billsach-my-data.json'; a.click(); URL.revokeObjectURL(url)
  }
  const withdraw = async () => {
    try { await api('/api/auth/profile', { method: 'DELETE' }); await refresh(); toast.success(hi ? 'स्वास्थ्य प्रोफ़ाइल और योजनाएँ मिटा दी गईं' : 'Health profile and plans deleted') } catch (e) { setErr(e) } }
  const del = async () => {
    try { await api('/api/auth/me', { method: 'DELETE' }); logout(); toast.success(hi ? 'आपका खाता और डेटा मिटा दिया गया' : 'Your account and data are deleted'); nav('/') } catch (e) { setErr(e) } }
  const cancel = hi ? 'रहने दें' : 'Keep it'
  const prof = (user as any).profile
  const Row = ({ title, body, children }: any) => <li className="px-4 py-4 space-y-2"><p className="font-semibold">{title}</p><p className="text-sm text-black/65">{body}</p>{children}</li>
  return <div className="space-y-6">
    <header>
      <h1 className="text-[2rem] leading-tight font-bold text-teal-900">{hi ? 'मेरा खाता' : 'My account'}</h1>
      <p className="text-black/65 mt-1">{hi ? 'आपका डेटा आपका है। देखें, डाउनलोड करें या मिटाएँ।' : 'Your data is yours. See it, download it or delete it.'}</p>
    </header>
    <div className="card flex items-center gap-4">
      <span className="w-12 h-12 rounded-full bg-teal-900 text-white grid place-items-center display font-bold text-xl shrink-0" aria-hidden>{user.email[0]?.toUpperCase()}</span>
      <div className="min-w-0"><p className="font-semibold break-all">{user.email}</p>
        <p className="text-sm text-black/60">{user.role === 'admin' ? 'Admin' : hi ? 'मरीज़/परिवार खाता' : 'Patient or family account'}</p></div>
    </div>
    {err && <ErrorBox error={err} />}
    {!user.has_profile ? <Consent /> : <div className="rounded-xl border border-rule bg-sand/60 px-4 py-3 flex gap-3 items-start">
      <Icon name="shield" className="w-5 h-5 text-ok shrink-0 mt-0.5" />
      <p className="text-sm">{hi ? 'आपने स्वास्थ्य योजना सहेजने की सहमति दी है' : 'You agreed to let BillSach save your health plans'}: <span className="num font-semibold whitespace-nowrap">{prof?.consent_at?.slice(0, 10)}</span> <span className="text-black/55">({prof?.consent_version})</span></p></div>}
    <section className="space-y-3" aria-labelledby="yourdata">
      <h2 id="yourdata" className="text-xl font-bold text-teal-900">{hi ? 'आपका डेटा' : 'Your data'}</h2>
      <ul className="card p-0 divide-y divide-rule">
        <Row title={hi ? 'डेटा डाउनलोड करें' : 'Download my data'} body={hi ? 'आपकी सारी जानकारी एक फ़ाइल (JSON) में।' : 'Everything we hold about you, in one file (JSON).'}>
          <button className="btn-ghost w-full" onClick={exportData}>{hi ? 'मेरा डेटा डाउनलोड करें' : 'Download my data'}</button></Row>
        {user.has_profile && <Row title={hi ? 'सहमति वापस लें' : 'Withdraw consent'} body={hi ? 'स्वास्थ्य प्रोफ़ाइल और सभी योजनाएँ मिट जाएँगी। खाता बना रहेगा।' : 'Deletes your health profile and all plans. Your login stays.'}>
          <ConfirmButton className="btn-ghost w-full" onConfirm={withdraw} cancelLabel={cancel}
            title={hi ? 'सहमति वापस लें?' : 'Withdraw consent?'} body={hi ? 'आपकी स्वास्थ्य प्रोफ़ाइल और सभी योजनाएँ मिट जाएँगी। लॉगिन बना रहेगा।' : 'Your health profile and all plans will be deleted. Your login stays.'}
            confirmLabel={hi ? 'हाँ, सहमति वापस लें' : 'Yes, withdraw consent'}>{hi ? 'सहमति वापस लें' : 'Withdraw consent'}</ConfirmButton></Row>}
      </ul>
    </section>
    {user.role !== 'admin' && <section className="rounded-xl border-2 border-alarm/50 p-4 space-y-2" aria-labelledby="del">
      <h2 id="del" className="font-bold text-alarm">{hi ? 'खाता हमेशा के लिए मिटाएँ' : 'Delete account permanently'}</h2>
      <p className="text-sm text-black/70">{hi ? 'आपका खाता, प्रोफ़ाइल, योजनाएँ, खर्च और रिमाइंडर हमारे डेटाबेस से तुरंत मिट जाते हैं। यह वापस नहीं होता।' : 'Your account, profile, plans, expenses and reminders are removed from our database at once. This cannot be undone.'}</p>
      <ConfirmButton className="btn bg-alarm text-white w-full" onConfirm={del} cancelLabel={cancel}
        title={hi ? 'खाता हमेशा के लिए मिटाएँ?' : 'Delete your account for good?'} body={hi ? 'खाता, प्रोफ़ाइल, योजनाएँ, खर्च और रिमाइंडर तुरंत मिट जाएँगे। यह वापस नहीं होता।' : 'Your account, profile, plans, expenses and reminders will be removed at once. This cannot be undone.'}
        confirmLabel={hi ? 'हाँ, हमेशा के लिए मिटाएँ' : 'Yes, delete for good'}><Icon name="trash" className="w-5 h-5" />{hi ? 'मेरा डेटा और खाता मिटाएँ' : 'Delete my data and account'}</ConfirmButton>
    </section>}
    <button className="btn-ghost w-full" onClick={() => { logout(); nav('/') }}>{t('logout')}</button>
  </div>
}
