import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import LimiteError from './components/LimiteError.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LimiteError><App /></LimiteError>
  </StrictMode>,
)

// Sin señal la app abre con la versión guardada en el teléfono (solo en la publicada)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* sin service worker: abre solo con señal */ });
  });
}
