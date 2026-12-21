import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/anek-latin/standard.css'
import '@fontsource-variable/anek-devanagari/standard.css'
import './index.css'
import App from './App'
import { I18nProvider } from './lib/i18n'
import { MetaProvider } from './components/ui'
import { AuthProvider } from './lib/auth'

createRoot(document.getElementById('root')!).render(<StrictMode><I18nProvider><AuthProvider><MetaProvider><App /></MetaProvider></AuthProvider></I18nProvider></StrictMode>)
