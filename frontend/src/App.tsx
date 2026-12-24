import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { useI18n } from './lib/i18n'
import Layout from './components/Layout'
import Home from './pages/Home'
import Plan from './pages/Plan'
import Compare from './pages/Compare'
import Discover from './pages/Discover'
import Assistant from './pages/Assistant'
import BillCheck from './pages/BillCheck'
import Prices from './pages/Prices'
import Report from './pages/Report'
import Planner from './pages/Planner'
import Login from './pages/Login'
import DoctorGuide from './pages/DoctorGuide'
import Admin from './pages/Admin'
import Transparency from './pages/Transparency'
import Account from './pages/Account'
import HelpTest from './pages/HelpTest'

function NotFound() {
  const { lang } = useI18n()
  const hi = lang === 'hi'
  return <div className="card text-center py-8 space-y-4">
    <h1 className="text-2xl font-bold text-teal-900">{hi ? 'यह पेज नहीं मिला' : 'Page not found'}</h1>
    <p className="text-black/70">{hi ? 'लिंक पुराना या गलत हो सकता है।' : 'The link may be old or mistyped.'}</p>
    <Link to="/" className="btn-primary">{hi ? 'होम पर जाएँ' : 'Go to Home'}</Link></div>
}

export default function App() {
  return <BrowserRouter><Routes><Route element={<Layout />}>
    <Route index element={<Home />} />
    <Route path="plan" element={<Plan />} />
    <Route path="compare" element={<Compare />} />
    <Route path="discover" element={<Discover />} />
    <Route path="doctor-guide" element={<DoctorGuide />} />
    <Route path="assistant" element={<Assistant />} />
    <Route path="bill" element={<BillCheck />} />
    <Route path="prices" element={<Prices />} />
    <Route path="report" element={<Report />} />
    <Route path="planner" element={<Planner />} />
    <Route path="login" element={<Login />} />
    <Route path="admin/login" element={<Login admin />} />
    <Route path="admin" element={<Admin />} />
    <Route path="account" element={<Account />} />
    <Route path="transparency" element={<Transparency />} />
    <Route path="help-test" element={<HelpTest />} />
    <Route path="*" element={<NotFound />} />
  </Route></Routes></BrowserRouter>
}
