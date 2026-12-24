import { BrowserRouter, Route, Routes } from 'react-router-dom'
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
    <Route path="*" element={<div className="card">Page not found</div>} />
  </Route></Routes></BrowserRouter>
}
