import desktopHome from '../../../design/daylights-optics/marketing/desktop/01-assistant-home.png'
import desktopNotes from '../../../design/daylights-optics/marketing/desktop/08-field-notes.png'
import mobileHome from '../../../design/daylights-optics/marketing/renders/mobile-home.png'
import mobileResult from '../../../design/daylights-optics/marketing/renders/mobile-result.png'
import mobileHistory from '../../../design/daylights-optics/marketing/renders/mobile-history.png'
import mobileOverlay from '../../../design/daylights-optics/marketing/renders/mobile-overlay.png'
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
