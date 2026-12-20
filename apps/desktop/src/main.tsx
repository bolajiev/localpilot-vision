import React from 'react'
import { createRoot } from 'react-dom/client'
import '@aura/ui-tokens/theme.css'
import './styles.css'
import { App } from './App'

const container = document.getElementById('root')
if (!container) {
  throw new Error('LocalPilot Vision root element was not found')
}

createRoot(container).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
