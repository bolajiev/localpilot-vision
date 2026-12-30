import { useEffect, useState } from 'react'
import { ApertureMark, Icon, type IconName } from '../components/Icons'

const ACTIONS: Array<{ id: 'whole' | 'window' | 'area' | 'image'; label: string; icon: IconName; hint: string }> = [
  { id: 'whole', label: 'Screen', icon: 'screen', hint: 'Capture the whole display' },
  { id: 'window', label: 'Window', icon: 'layout', hint: 'Pick one open window' },
  { id: 'area', label: 'Area', icon: 'crop', hint: 'Drag to crop an area' },
  { id: 'image', label: 'Image', icon: 'image', hint: 'Choose an image file' }
]

export function CaptureBar() {
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        void window.aura.helper.cancelCapture()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const run = async (id: 'whole' | 'window' | 'area' | 'image') => {
    if (busy) return
    setBusy(id)
    try {
      if (id === 'whole') await window.aura.helper.captureWhole()
      else if (id === 'window') await window.aura.helper.showWindowPicker()
      else if (id === 'area') await window.aura.helper.startArea()
      else await window.aura.helper.pickImage()
    } catch {
      // The helper will have shown its error panel; stay ready for the next trigger.
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="capture-bar" role="toolbar" aria-label="Capture">
      <span className="capture-bar-mark" aria-hidden="true">
        <ApertureMark size={22} />
      </span>
      <div className="capture-bar-actions">
        {ACTIONS.map((action) => (
          <button
            key={action.id}
            type="button"
            className={`capture-action${busy === action.id ? ' is-busy' : ''}`}
            onClick={() => void run(action.id)}
            disabled={Boolean(busy)}
            title={action.hint}
            aria-label={action.hint}
          >
            <Icon name={action.icon} size={16} />
            <span>{action.label}</span>
          </button>
        ))}
      </div>
      <span className="capture-bar-sep" aria-hidden="true" />
      <button
        type="button"
        className="capture-close"
        onClick={() => void window.aura.helper.cancelCapture()}
        aria-label="Cancel capture"
        title="Cancel (Esc)"
      >
        <Icon name="close" size={15} />
      </button>
    </div>
  )
}
