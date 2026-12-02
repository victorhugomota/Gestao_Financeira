import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './lib/instalacao'
import { configuracaoIncompleta } from './firebase'
import App from './App'
import ConfigFaltando from './pages/ConfigFaltando'

createRoot(document.getElementById('root')).render(
  <StrictMode>{configuracaoIncompleta ? <ConfigFaltando /> : <App />}</StrictMode>
)
