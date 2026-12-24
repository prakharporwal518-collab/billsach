import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { Volume2, Square, Share2, Copy, Check } from 'lucide-react'
import { toast } from 'sonner'

export const SITE = 'https://billsach-xv9k.onrender.com'

// ---------- Read aloud (browser text-to-speech, nothing leaves the phone) ----------
const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

// Make text easier to hear: "1.96×" -> "1.96 गुना", "₹1,85,000" -> "1,85,000 रुपये", drop symbols TTS reads badly.
export function forSpeech(text: string, hi: boolean) {
  return text
    .replace(/(\d+(?:\.\d+)?)\s*[x×]/g, hi ? '$1 गुना' : '$1 times')
    .replace(/₹\s?([\d,]+(?:\.\d+)?)/g, hi ? '$1 रुपये' : '$1 rupees')
    .replace(/[•·|*_#]/g, ' ')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+\n/g, '\n')
}

function pickVoice(lang: string) {
  const vs = window.speechSynthesis.getVoices()
  return vs.find(v => v.lang === lang) || vs.find(v => v.lang.replace('_', '-').startsWith(lang.slice(0, 2))) || null
}

export function SpeakButton({ text, hi, className = '' }: { text: string; hi: boolean; className?: string }) {
  const [on, setOn] = useState(false)
  useEffect(() => () => { if (canSpeak()) window.speechSynthesis.cancel() }, [])
  useEffect(() => { if (on && canSpeak()) { window.speechSynthesis.cancel(); setOn(false) } }, [text, hi])  // stop if the content changes
  if (!canSpeak()) return null
  const toggle = () => {
    const s = window.speechSynthesis
    if (on) { s.cancel(); setOn(false); return }
    s.cancel()
    const lang = hi ? 'hi-IN' : 'en-IN'
    // Speak sentence by sentence: long utterances get cut off on some Android phones.
    const parts = forSpeech(text, hi).split(/(?<=[.।?!\n])\s+/).map(x => x.trim()).filter(Boolean)
    if (!parts.length) return
    const voice = pickVoice(lang)
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p)
      u.lang = lang; if (voice) u.voice = voice; u.rate = 0.92
      u.onerror = (e) => {
        setOn(false)
        if (i === 0 && e.error !== 'interrupted' && e.error !== 'canceled')
          toast.message(hi ? 'इस फ़ोन पर आवाज़ नहीं चल सकी' : 'Could not play voice on this device',
            { description: hi ? 'फ़ोन की Settings में Text-to-speech की हिंदी भाषा इंस्टॉल करें।' : 'Check text-to-speech in your phone settings.' })
      }
      if (i === parts.length - 1) u.onend = () => setOn(false)
      s.speak(u)
    })
    setOn(true)
  }
  return <button type="button" className={`btn-ghost ${className}`} onClick={toggle} aria-pressed={on}>
    {on ? <Square className="w-5 h-5" aria-hidden /> : <Volume2 className="w-5 h-5" aria-hidden />}
    {on ? (hi ? 'रोकें' : 'Stop') : (hi ? 'सुनें' : 'Listen')}</button>
}

// ---------- Share (WhatsApp first: it is how families in Tier 2/3 cities talk) ----------
export function ShareButtons({ text, hi, className = '', extra }: { text: string; hi: boolean; className?: string; extra?: ReactNode }) {
  const [copied, setCopied] = useState(false)
  const wa = `https://wa.me/?text=${encodeURIComponent(text)}`
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000) }
    catch { toast.error(hi ? 'कॉपी नहीं हो सका' : 'Could not copy') }
  }
  const native = typeof navigator !== 'undefined' && 'share' in navigator
  const cols = 1 + (extra ? 1 : 0) + (native ? 1 : 0)
  // WhatsApp is the one main action; listen, copy and the phone's share menu sit in one smaller row under it.
  return <div className={`grid gap-2 ${className}`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
    <a className="btn-primary min-h-13 text-lg" style={{ gridColumn: '1 / -1' }} href={wa} target="_blank" rel="noreferrer"><WhatsAppMark />{hi ? 'WhatsApp पर भेजें' : 'Send on WhatsApp'}</a>
    {extra}
    <button type="button" className="btn-ghost px-2" onClick={copy}>{copied ? <Check className="w-5 h-5" aria-hidden /> : <Copy className="w-5 h-5" aria-hidden />}{copied ? (hi ? 'कॉपी हुआ' : 'Copied') : (hi ? 'कॉपी' : 'Copy')}</button>
    {native && <button type="button" className="btn-ghost px-2" onClick={() => navigator.share({ text }).catch(() => {})}><Share2 className="w-5 h-5" aria-hidden />{hi ? 'और' : 'More'}</button>}
  </div>
}

// Simple speech-bubble mark (not the WhatsApp logo, which we may not use without permission).
function WhatsAppMark() {
  return <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 20l1.4-4.2A8 8 0 1 1 8.2 18.6z" /><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5" /></svg>
}
