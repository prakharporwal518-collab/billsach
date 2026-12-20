import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import Consent from '../components/Consent'
import { ErrorBox, Skeleton } from '../components/ui'

export default function Account() {
  const { t, lang } = useI18n()
  const hi = lang === 'hi'
  const { user, ready, logout, refresh } = useAuth()
  const nav = useNavigate()
  const [err, setErr] = useState<any>(null), [msg, setMsg] = useState('')
  if (!ready) return <Skeleton />
  if (!user) return <Navigate to="/login" />
  const exportData = async () => {
    const d = await api('/api/auth/export'); const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = 'billsach-my-data.json'; a.click(); URL.revokeObjectURL(url)
  }
  const withdraw = async () => { if (!confirm(hi ? 'सहमति वापस लें? आपकी सभी योजनाएँ मिट जाएँगी।' : 'Withdraw consent? All your plans will be deleted.')) return
    try { await api('/api/auth/profile', { method: 'DELETE' }); await refresh(); setMsg(hi ? 'स्वास्थ्य प्रोफ़ाइल और योजनाएँ मिटा दी गईं।' : 'Health profile and plans deleted.') } catch (e) { setErr(e) } }
  const del = async () => { if (!confirm(hi ? 'खाता और सारा डेटा हमेशा के लिए मिटाएँ?' : 'Permanently delete your account and all data?')) return
    try { await api('/api/auth/me', { method: 'DELETE' }); logout(); nav('/') } catch (e) { setErr(e) } }
  return <div className="space-y-4">
    <h1 className="text-2xl font-bold text-teal-900">{hi ? 'मेरा खाता' : 'My account'}</h1>
    <div className="card"><p>{user.email}</p><p className="muted">{user.role}</p></div>
    {msg && <p className="card bg-teal-50">{msg}</p>}
    {err && <ErrorBox error={err} />}
    {!user.has_profile ? <Consent /> : <div className="card text-sm">{hi ? 'सहमति दी गई: ' : 'Consent given: '}{(user as any).profile?.consent_at?.slice(0, 10)} ({(user as any).profile?.consent_version})</div>}
    <div className="grid gap-2">
      <button className="btn-ghost" onClick={exportData}>{hi ? 'मेरा डेटा डाउनलोड करें' : 'Download my data'}</button>
      {user.has_profile && <button className="btn-ghost" onClick={withdraw}>{hi ? 'सहमति वापस लें (प्रोफ़ाइल और योजनाएँ मिटाएँ)' : 'Withdraw consent (delete profile and plans)'}</button>}
      {user.role !== 'admin' && <button className="btn bg-red-700 text-white" onClick={del}>{hi ? 'मेरा डेटा और खाता मिटाएँ' : 'Delete my data and account'}</button>}
      <button className="btn-ghost" onClick={() => { logout(); nav('/') }}>{t('logout')}</button>
    </div>
  </div>
}
