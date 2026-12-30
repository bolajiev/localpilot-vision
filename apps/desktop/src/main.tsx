import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque/opsz.css'
import '@fontsource-variable/instrument-sans/index.css'
import '@aura/ui-tokens/theme.css'
import './styles.css'
import './shell.css'
import './home.css'
import './design-v2.css'
import { App } from './App'
import { OrbSurface } from './components/OrbSurface'
import { QuickPopup } from './components/QuickPopup'

const params = new URLSearchParams(window.location.search)
const surfaceParam = params.get('surface')
const surface = surfaceParam === 'orb' || surfaceParam === 'popup' ? surfaceParam : 'main'
document.documentElement.dataset.surface = surface
// LocalPilot Vision Home dark instrument design is the single product theme.
document.documentElement.dataset.theme = 'dark'

const container = document.getElementById('root')
if (!container) {
  throw new Error('LocalPilot Vision root element was not found')
}

createRoot(container).render(
  <React.StrictMode>
    {surface === 'orb' ? <OrbSurface /> : surface === 'popup' ? <QuickPopup /> : <App />}
  </React.StrictMode>
)
