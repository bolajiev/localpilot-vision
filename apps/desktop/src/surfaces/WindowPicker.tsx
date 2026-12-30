import { useEffect, useState } from 'react'
import type { ScreenSource } from '../../electron/shared/ipc'
import { Icon } from '../components/Icons'

export function WindowPicker() {
  const [sources, setSources] = useState<ScreenSource[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = () => {
    setLoading(true)
    setError(null)
    window.aura.helper
      .listTargets()
      .then((list) => {
        setSources(list)
        setLoading(false)
      })
      .catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : 'Could not list open windows.')
        setLoading(false)
      })
  }

  useEffect(() => {
    load()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        void window.aura.helper.cancelCapture()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const choose = async (id: string) => {
    if (busyId) return
    setBusyId(id)
    try {
      await window.aura.helper.captureTarget(id)
    } catch {
      setBusyId(null)
    }
  }

  return (
    <div className="picker" role="dialog" aria-label="Choose a window">
      <header className="picker-head">
        <div>
          <strong>Choose a window</strong>
          <span>Click a window to capture it</span>
        </div>
        <button
          type="button"
          className="helper-icon-btn"
          onClick={() => void window.aura.helper.cancelCapture()}
          aria-label="Cancel"
          title="Cancel (Esc)"
        >
          <Icon name="close" size={15} />
        </button>
      </header>
      <div className="picker-body">
        {loading ? (
          <p className="picker-state">
            <span className="spinner spinner-small" aria-hidden="true" /> Looking for open windows…
          </p>
        ) : error ? (
          <div className="picker-state picker-error" role="alert">
            <span>{error}</span>
            <button type="button" className="helper-btn" onClick={load}>
              Try again
            </button>
          </div>
        ) : sources.length === 0 ? (
          <div className="picker-state">
            <span>No windows found. Try Whole screen or Area instead.</span>
            <button type="button" className="helper-btn" onClick={() => void window.aura.helper.cancelCapture()}>
              Close
            </button>
          </div>
        ) : (
          <div className="picker-grid">
            {sources.map((source) => (
              <button
                key={source.id}
                type="button"
                className={`picker-card${busyId === source.id ? ' is-busy' : ''}`}
                onClick={() => void choose(source.id)}
                disabled={Boolean(busyId)}
                aria-label={`Capture window ${source.name}`}
              >
                <span className="picker-thumb">
                  {source.thumbnailDataUrl ? (
                    <img src={source.thumbnailDataUrl} alt="" draggable={false} />
                  ) : (
                    <Icon name="layout" size={24} />
                  )}
                </span>
                <span className="picker-name" title={source.name}>
                  {source.name}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
