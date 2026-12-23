import { More } from '@/components/ui/more'
import { SourceLine } from './ui'

// Explains, in plain words, why a bill line was matched to a CGHS row (or why it was not). No AI: these are the
// matcher's own score parts. Shown on every line of Bill Check.
type Why = {
  kind: 'matched' | 'below_threshold' | 'package_component' | 'vague' | 'empty'
  score?: number; min_score?: number; read_as?: { from: string; to: string }[]; shared_words?: string[]
  parts?: Record<string, number>; extra_words_list?: string[]; variant_words_list?: string[]
  alternatives?: { code: string; name: string; score: number }[]; closest?: { code: string; name: string }; close_call?: boolean
}
const PART: Record<string, [string, string, string, string]> = {  // en label, hi label, en help, hi help
  text_similarity: ['Same letters and word parts', 'एक जैसे अक्षर और शब्दांश', 'how much of the text overlaps', 'लिखावट कितनी मिलती है'],
  spelling_similarity: ['Same words, any order', 'एक जैसे शब्द, किसी भी क्रम में', 'allows spelling and order differences', 'वर्तनी और क्रम के अंतर को मानता है'],
  extra_words: ['Words only in the CGHS name', 'केवल CGHS नाम के शब्द', 'the CGHS row may be a bigger test or package', 'CGHS पंक्ति बड़ी जाँच या पैकेज हो सकती है'],
  variant_words: ['Different version words', 'दूसरे प्रकार वाले शब्द', 'e.g. "with contrast", "bilateral", "quantitative"', 'जैसे "with contrast", "bilateral"'],
  type_bonus: ['Same kind of service', 'एक ही तरह की सेवा', 'lab test, scan or physiotherapy on both sides', 'दोनों तरफ़ लैब जाँच, स्कैन या फ़िज़ियोथेरेपी'],
}
const conf = (s: number, hi: boolean) => s >= 85 ? (hi ? 'पक्का मिलान' : 'strong match') : s >= 72 ? (hi ? 'ठीक-ठाक मिलान' : 'fair match') : (hi ? 'कमज़ोर मिलान, ध्यान से देखें' : 'weak match, check it')

export function WhyMatch({ why, match, hi }: { why?: Why; match?: any; hi: boolean }) {
  if (!why || why.kind === 'empty') return null
  const label = why.kind === 'matched' ? (hi ? 'यह मिलान क्यों?' : 'Why this match?') : (hi ? 'मानक क्यों नहीं मिला?' : 'Why no benchmark?')
  return <More className="text-sm pt-1 group" triggerClassName="text-teal-800 font-semibold" label={label}>
    <div className="mt-2 space-y-3 rounded-lg bg-sand/60 p-3">
      {why.kind === 'vague' && <p>{hi ? 'इस पंक्ति में नहीं लिखा कि शुल्क किस चीज़ का है, इसलिए इसकी तुलना नहीं हो सकती। अस्पताल से पूरा ब्योरा माँगें।' : 'This line does not say what the charge is for, so it cannot be compared. Ask the hospital for the details.'}</p>}
      {why.kind === 'package_component' && <p>{hi ? 'कमरा, नर्सिंग, OT, सर्जन, दवाइयों जैसी चीज़ों की CGHS में अलग दर नहीं होती: ये पैकेज दर में शामिल रहती हैं। इसलिए हम इन्हें किसी पंक्ति से नहीं मिलाते, ताकि गलत तुलना न हो।' : 'CGHS has no separate rate for room, nursing, OT, surgeon or medicines: they are part of package rates. So we do not match these lines, to avoid a wrong comparison.'}</p>}
      {why.kind === 'below_threshold' && <p>{hi ? 'कोई CGHS पंक्ति काफ़ी करीब नहीं थी।' : 'No CGHS row was close enough.'}{why.closest && <> {hi ? 'सबसे करीब' : 'The closest was'} “{why.closest.name}” ({hi ? 'स्कोर' : 'score'} <span className="num">{why.score}</span>; {hi ? 'ज़रूरी' : 'we need'} <span className="num">{why.min_score}</span>).</>} {hi ? 'हम अंदाज़ा नहीं लगाते, इसलिए इस पंक्ति का कोई मानक नहीं दिखाया।' : 'We do not guess, so this line shows no benchmark.'}</p>}

      {why.kind === 'matched' && match && <p>{hi ? 'CGHS सूची की इस पंक्ति से मिलाया:' : 'Matched to this CGHS row:'} <b>“{match.cghs_name}”</b></p>}
      {!!why.read_as?.length && <p>{why.read_as.map((r, i) => <span key={i}>{i > 0 && ', '}{hi ? <>“{r.from}” को “{r.to}” पढ़ा</> : <>read “{r.from}” as “{r.to}”</>}</span>)}</p>}
      {!!why.shared_words?.length && why.kind !== 'vague' && why.kind !== 'package_component' && <div>
        <p className="text-black/70 mb-1">{hi ? 'दोनों में एक जैसे शब्द:' : 'Words in both:'}</p>
        <p className="flex flex-wrap gap-1.5">{why.shared_words.map(w => <span key={w} className="rounded-md bg-white border border-rule px-2 py-0.5">{w}</span>)}</p></div>}

      {why.parts && (why.kind === 'matched' || why.kind === 'below_threshold') && <div className="space-y-2">
        <div>
          <div className="flex justify-between gap-3"><span className="font-semibold">{hi ? 'मिलान स्कोर' : 'Match score'}</span>
            <span className="num"><b>{why.score}</b> <span className="text-black/60">/ 100 · {hi ? 'ज़रूरी' : 'needs'} {why.min_score}+</span></span></div>
          <div className="relative h-2.5 rounded-full bg-white border border-rule mt-1" role="img" aria-label={`${why.score} of 100, needs ${why.min_score}`}>
            <div className={`h-full rounded-full ${why.kind === 'matched' ? 'bg-teal-800' : 'bg-black/30'}`} style={{ width: `${Math.max(0, Math.min(100, why.score || 0))}%` }} />
            <span className="absolute -top-1 -bottom-1 w-0.5 bg-saffron" style={{ left: `${why.min_score}%` }} aria-hidden /></div>
          {why.kind === 'matched' && <p className="text-xs text-black/60 mt-1">{conf(why.score || 0, hi)}</p>}
        </div>
        <dl className="divide-y divide-rule/70">{Object.entries(why.parts).filter(([, v]) => v !== 0).map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-1.5">
          <dt><span>{PART[k]?.[hi ? 1 : 0] ?? k}</span>
            {k === 'extra_words' && !!why.extra_words_list?.length && <span className="block text-xs text-black/55">{why.extra_words_list.join(', ')}</span>}
            {k === 'variant_words' && !!why.variant_words_list?.length && <span className="block text-xs text-black/55">{why.variant_words_list.join(', ')}</span>}
            {k !== 'extra_words' && k !== 'variant_words' && <span className="block text-xs text-black/55">{PART[k]?.[hi ? 3 : 2]}</span>}</dt>
          <dd className={`num font-semibold ${v > 0 ? 'text-ok' : 'text-high'}`}>{v > 0 ? '+' : '−'}{Math.abs(v)}</dd></div>)}</dl>
      </div>}

      {why.kind === 'matched' && why.close_call && <p className="rounded-md border border-high/40 bg-saffron-100 px-2.5 py-2 text-high font-semibold">{hi ? 'करीबी मामला: एक और CGHS पंक्ति का स्कोर लगभग बराबर था। सवाल पूछने से पहले CGHS नाम देख लें।' : 'Close call: another CGHS row scored almost the same. Check the CGHS name before you ask.'}</p>}
      {!!why.alternatives?.length && (why.kind === 'matched' || why.kind === 'below_threshold') && <div>
        <p className="text-black/70 mb-1">{hi ? 'दूसरी करीबी पंक्तियाँ:' : 'Other close rows:'}</p>
        <ul className="space-y-1">{why.alternatives.map(a => <li key={a.code} className="flex justify-between gap-3"><span className="min-w-0">“{a.name.length > 70 ? a.name.slice(0, 70) + '…' : a.name}”</span><span className="num text-black/60 shrink-0">{a.score}</span></li>)}</ul></div>}

      {match && <SourceLine source={match.source} date={match.date} confidence={match.confidence} />}
      <p className="text-xs text-black/55">{hi ? 'यह स्कोर तय नियमों से बनता है, AI से नहीं। गलत लगे तो ऊपर पंक्ति का नाम सुधारें।' : 'This score comes from fixed rules, not AI. If it looks wrong, edit the line name above and check again.'}</p>
    </div>
  </More>
}
