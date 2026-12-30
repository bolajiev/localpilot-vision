import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque/opsz.css'
import '@fontsource-variable/instrument-sans/index.css'
import '@aura/ui-tokens/theme.css'
import './styles.css'
import './shell.css'
import './home.css'
import './design-v2.css'
import './helper.css'
import { SetupApp } from './SetupApp'
import { OrbSurface } from './components/OrbSurface'
import { QuickPopup } from './components/QuickPopup'
import { CaptureBar } from './surfaces/CaptureBar'
import { WindowPicker } from './surfaces/WindowPicker'
import { SnipOverlay } from './surfaces/SnipOverlay'
import { AnswerPanel } from './surfaces/AnswerPanel'

const params = new URLSearchParams(window.location.search)
const surfaceParam = params.get('surface')
const surface =
  surfaceParam === 'orb' ||
  surfaceParam === 'popup' ||
  surfaceParam === 'capture-bar' ||
  surfaceParam === 'window-picker' ||
  surfaceParam === 'snip' ||
  surfaceParam === 'panel'
    ? surfaceParam
    : 'setup'
document.documentElement.dataset.surface = surface
// LocalPilot Vision Home dark instrument design is the single product theme.
document.documentElement.dataset.theme = 'dark'

const container = document.getElementById('root')
if (!container) {
  throw new Error('LocalPilot Vision root element was not found')
}

createRoot(container).render(
  <React.StrictMode>
    {surface === 'orb' ? (
      <OrbSurface />
    ) : surface === 'popup' ? (
      <QuickPopup />
    ) : surface === 'capture-bar' ? (
      <CaptureBar />
    ) : surface === 'window-picker' ? (
      <WindowPicker />
    ) : surface === 'snip' ? (
      <SnipOverlay />
    ) : surface === 'panel' ? (
      <AnswerPanel />
    ) : (
      <SetupApp />
    )}
  </React.StrictMode>
)
