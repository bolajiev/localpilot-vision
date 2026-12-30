import { useCallback, useEffect, useState } from 'react'
import type { ScreenObservation, ScreenSource } from '../../electron/shared/ipc'
import { getErrorInfo } from '../lib/format'
import { Icon } from './Icons'
import { Modal } from './Modal'

interface CaptureModalProps {
  onClose: () => void
  onCaptured: (observation: ScreenObservation) => void
}

export function CaptureModal({ onClose, onCaptured }: CaptureModalProps) {
  const [sources, setSources] = useState<ScreenSource[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [capturingId, setCapturingId] = useState<string | null>(null)

  const loadSources = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await window.aura.capture.listSources()
      setSources(list)
      setSelectedId((current) => (current && list.some((item) => item.id === current) ? current : list[0]?.id ?? null))
    } catch (caught) {
      setSources([])
      setSelectedId(null)
      setError(getErrorInfo(caught).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadSources()
  }, [loadSources])

  const handleCapture = async (sourceId: string) => {
    setCapturingId(sourceId)
    setError(null)
    try {
      const observation = await window.aura.capture.observe(sourceId, { force: true })
      onCaptured(observation)
      onClose()
    } catch (caught) {
      setError(getErrorInfo(caught).message)
    } finally {
      setCapturingId(null)
    }
  }

  const selected = sources.find((source) => source.id === selectedId) ?? null
  const busy = Boolean(capturingId)

  return (
    <Modal
      title="Choose a window"
      onClose={() => {
        if (!busy) onClose()
      }}
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-secondary v2-dialog-btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary v2-dialog-btn"
            onClick={() => selected && void handleCapture(selected.id)}
            disabled={!selected || busy || loading}
          >
            {busy ? 'Capturing…' : 'Capture'}
          </button>
        </>
      }
    >
      {error ? (
        <div className="v2-inline-error" role="alert">
          <Icon name="alert" size={17} />
          <span>{error}</span>
          <button type="button" className="v2-pill-btn" onClick={() => void loadSources()}>
            Try again
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="v2-capture-grid" aria-busy="true">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="v2-capture-card v2-capture-skeleton" />
          ))}
          <p className="v2-capture-loading">
            <span className="spinner" aria-hidden="true" /> Looking for screens and windows…
          </p>
        </div>
      ) : sources.length === 0 && !error ? (
        <div className="empty-panel">
          <Icon name="screen" size={26} />
          <h3>No screens or windows found</h3>
          <p>
            Screen capture may need permission from your operating system, or no other windows are
            open. You can also attach an image file instead.
          </p>
        </div>
      ) : (
        <div className="v2-capture-grid" role="radiogroup" aria-label="Screens and windows">
          {sources.map((source) => {
            const active = source.id === selectedId
            return (
              <button
                key={source.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={`Select ${source.type === 'screen' ? 'screen' : 'window'} ${source.name}`}
                className={`v2-capture-card${active ? ' is-selected' : ''}`}
                onClick={() => setSelectedId(source.id)}
                disabled={busy}
              >
                <span className="v2-capture-icon" aria-hidden="true">
                  <Icon name={source.type === 'screen' ? 'screen' : 'layout'} size={26} />
                </span>
                <span className="v2-capture-name" title={source.name}>
                  {source.name}
                </span>
                <span className="v2-capture-kind">{source.type === 'screen' ? 'Whole screen' : 'Window'}</span>
              </button>
            )
          })}
        </div>
      )}
    </Modal>
  )
}
