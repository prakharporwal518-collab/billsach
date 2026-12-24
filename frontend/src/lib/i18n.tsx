import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
export type Lang = 'en' | 'hi'
const S = {
  tagline: ['Know the true cost before you pay', 'भुगतान से पहले असली खर्च जानें'],
  checkBill: ['Check my bill', 'मेरा बिल जाँचें'],
  checkBillSub: ['Compare each line with government rates', 'हर लाइन को सरकारी दर से मिलाएँ'],
  planTreatment: ['Plan my treatment', 'मेरे इलाज की योजना'],
  planTreatmentSub: ['Total cost across cities, with travel and stay', 'शहरों में कुल खर्च — यात्रा और ठहरने सहित'],
  askAssistant: ['Describe the problem', 'समस्या बताएँ'],
  askAssistantSub: ['Speak or type in Hindi or English', 'हिंदी या अंग्रेज़ी में बोलें या लिखें'],
  findHospital: ['Find hospitals', 'अस्पताल खोजें'],
  emergency: ['Emergency', 'आपातकाल'],
  call108: ['Call 108 Ambulance', '108 एम्बुलेंस बुलाएँ'],
  call112: ['Call 112', '112 पर कॉल करें'],
  placeholder: ['PLACEHOLDER DATA — rates and hospitals are fictional until official data is loaded', 'नमूना डेटा — आधिकारिक डेटा लोड होने तक दरें और अस्पताल काल्पनिक हैं'],
  placeholderHosp: ['PLACEHOLDER DATA — the hospital list is fictional until the official directory is loaded. CGHS rates are official (Oct 2025).', 'नमूना डेटा — आधिकारिक सूची लोड होने तक अस्पतालों की सूची काल्पनिक है। CGHS दरें आधिकारिक हैं (अक्टूबर 2025)।'],
  indicative: ['Indicative estimate', 'सांकेतिक अनुमान'],
  source: ['Source', 'स्रोत'],
  confidence: ['Confidence', 'भरोसा'],
  treatment: ['Treatment', 'इलाज'],
  city: ['City', 'शहर'],
  homeCity: ['Where do you live?', 'आप कहाँ रहते हैं?'],
  category: ['Hospital type', 'अस्पताल का प्रकार'],
  ward: ['Ward', 'वार्ड'],
  general: ['General', 'जनरल'], semi_private: ['Semi-private', 'सेमी-प्राइवेट'], private: ['Private', 'प्राइवेट'],
  government: ['Government', 'सरकारी'], private_non_nabh: ['Private (non-NABH)', 'निजी (गैर-NABH)'], private_nabh: ['Private (NABH)', 'निजी (NABH)'], private_unstated: ['Private (NABH status not stated)', 'निजी (NABH स्थिति नहीं बताई गई)'],
  low: ['Low', 'कम'], typical: ['Typical', 'सामान्य'], high: ['High', 'अधिक'],
  loading: ['Loading…', 'लोड हो रहा है…'],
  retry: ['Try again', 'फिर से कोशिश करें'],
  nothing: ['Nothing to show yet', 'अभी दिखाने को कुछ नहीं'],
  compare: ['Compare', 'तुलना करें'],
  compare3: ['Compare up to 3', '3 तक तुलना करें'],
  medical: ['Medical', 'इलाज'], travel: ['Travel', 'यात्रा'], stay: ['Stay', 'ठहरना'], food: ['Food', 'खाना'], lost_wages: ['Lost wages', 'मज़दूरी का नुकसान'],
  total: ['Total', 'कुल'],
  assumptions: ['Assumptions (you can edit)', 'मान्यताएँ (आप बदल सकते हैं)'],
  distance: ['Distance', 'दूरी'],
  approx: ['approximate', 'अनुमानित'],
  why: ['Why this rank', 'यह क्रम क्यों'],
  weights: ['What matters to you', 'आपके लिए क्या ज़रूरी है'],
  cost: ['Cost', 'खर्च'], specialty: ['Specialty', 'विभाग'],
  savePlan: ['Save as plan', 'योजना सहेजें'],
  login: ['Login', 'लॉगिन'], logout: ['Logout', 'लॉगआउट'], register: ['Create account', 'खाता बनाएँ'],
  email: ['Email', 'ईमेल'], password: ['Password', 'पासवर्ड'],
  home: ['Home', 'होम'], navBill: ['Check bill', 'बिल जाँच'], navPlan: ['Plan', 'इलाज योजना'], plans: ['My plans', 'मेरी योजनाएँ'], transparency: ['AI transparency', 'AI पारदर्शिता'], admin: ['Admin', 'एडमिन'],
  notDiagnosis: ['This is not a diagnosis. Please consult a doctor.', 'यह निदान नहीं है। कृपया डॉक्टर से सलाह लें।'],
  aboveBench: ['above government benchmark', 'सरकारी मानक से अधिक'],
  privateNote: ['Private hospitals may legally charge more than the government benchmark. Use this to ask informed questions.', 'निजी अस्पताल कानूनी रूप से सरकारी मानक से अधिक ले सकते हैं। इसका उपयोग सही सवाल पूछने के लिए करें।'],
  next: ['Next', 'आगे'], back: ['Back', 'पीछे'],
  map: ['Map', 'नक्शा'], list: ['List', 'सूची'],
  emergencyOnly: ['24x7 emergency only', 'केवल 24x7 इमरजेंसी'],
  all: ['All', 'सभी'],
  ft_hospital: ['Hospital', 'अस्पताल'], ft_clinic: ['Clinic', 'क्लिनिक'], ft_diagnostic: ['Diagnostic centre', 'जाँच केंद्र (डायग्नोस्टिक)'],
  ft_dispensary: ['Dispensary', 'डिस्पेंसरी'], ft_chc: ['Community health centre', 'सामुदायिक स्वास्थ्य केंद्र'], ft_medical_college: ['Medical college', 'मेडिकल कॉलेज'],
  facilityType: ['Type of place', 'जगह का प्रकार'],
  notAvailable: ['Not available', 'उपलब्ध नहीं'],
  navPrices: ['Prices', 'दाम'],
  navReport: ['Lab report', 'लैब रिपोर्ट'],
  speak: ['Speak', 'बोलें'], listening: ['Listening…', 'सुन रहे हैं…'], send: ['Send', 'भेजें'],
} as const
export type Key = keyof typeof S
type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: Key) => string; p: (o: any, base: string) => string }
const I18n = createContext<Ctx>(null as any)
export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('bs_lang') as Lang) || 'hi')
  useEffect(() => { localStorage.setItem('bs_lang', lang); document.documentElement.lang = lang }, [lang])
  // Unknown keys (e.g. a data value such as 'Not available') never crash the page.
  const t = (k: Key) => { const e = (S as unknown as Record<string, readonly [string, string]>)[k] ?? (k === ('Not available' as Key) ? S.notAvailable : undefined); return e ? e[lang === 'en' ? 0 : 1] : String(k) }
  const p = (o: any, base: string) => (o ? o[`${base}_${lang}`] ?? o[`${base}_en`] ?? o[base] ?? '' : '')
  return <I18n.Provider value={{ lang, setLang, t, p }}>{children}</I18n.Provider>
}
export const useI18n = () => useContext(I18n)
