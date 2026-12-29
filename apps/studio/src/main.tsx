import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import './mobile.css'

const container = document.getElementById('root')
if (!container) throw new Error('LocalPilot Vision App UI Studio root was not found')

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>
)
