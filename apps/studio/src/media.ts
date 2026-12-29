import desktopHome from './assets/img/desktop-home.png'
import desktopNotes from './assets/img/desktop-notes.png'
import mobileHome from './assets/img/mobile-home.png'
import mobileResult from './assets/img/mobile-result.png'
import mobileHistory from './assets/img/mobile-history.png'
import mobileOverlay from './assets/img/mobile-overlay.png'
import type { MediaKey } from './site'

export const MEDIA_OPTIONS: Array<{ value: MediaKey; label: string }> = [
  { value: 'desktop', label: 'Desktop home' },
  { value: 'mobile', label: 'Mobile home' },
  { value: 'mobileResult', label: 'Mobile observation sheet' },
  { value: 'mobileHistory', label: 'Mobile contact sheet' },
  { value: 'mobileOverlay', label: 'Mobile orb overlay' },
  { value: 'notes', label: 'Desktop field notes' },
  { value: 'none', label: 'No image' }
]

export const MEDIA_SRC: Record<Exclude<MediaKey, 'none'>, string> = {
  desktop: desktopHome,
  mobile: mobileHome,
  mobileResult,
  mobileHistory,
  mobileOverlay,
  notes: desktopNotes
}

export const MEDIA_ALT: Record<Exclude<MediaKey, 'none'>, string> = {
  desktop: 'LocalPilot Vision desktop Assistant home',
  mobile: 'LocalPilot Vision Android viewfinder home',
  mobileResult: 'LocalPilot Vision Android observation sheet',
  mobileHistory: 'LocalPilot Vision Android contact-sheet History',
  mobileOverlay: 'LocalPilot Vision Android screen orb overlay',
  notes: 'LocalPilot Vision field notes overlay over another app'
}

export function isPhoneMedia(media: MediaKey): boolean {
  return media === 'mobile' || media === 'mobileResult' || media === 'mobileHistory' || media === 'mobileOverlay'
}
