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
  const [capturingId, setCapturingId] = useState<string | null>(null)

  const loadSources = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await window.aura.capture.listSources()
      setSources(list)
    } catch (caught) {
      setSources([])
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

  return (
    <Modal
      title="Observe screen or window"
      subtitle="Choose the screen or window LocalPilot Vision should observe. Nothing is sent to the model until you ask."
      onClose={onClose}
      size="lg"
      footer={
        <>
          <p className="modal-footer-note">
            <Icon name="shield" size={14} /> The captured frame stays local and is cached for change detection.
          </p>
          <button type="button" className="btn btn-ghost" onClick={() => void loadSources()} disabled={loading}>
            <Icon name="refresh" size={15} />
            Refresh sources
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      {error ? (
        <div className="inline-error-box" role="alert">
          <Icon name="alert" size={17} />
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-tiny" onClick={() => void loadSources()}>
            Try again
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="capture-grid" aria-busy="true">
          {[0, 1, 2].map((index) => (
            <div key={index} className="capture-card capture-skeleton" />
          ))}
          <p className="capture-loading">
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
        <div className="capture-grid">
          {sources.map((source) => (
            <button
              key={source.id}
              type="button"
              className="capture-card"
              onClick={() => void handleCapture(source.id)}
              disabled={Boolean(capturingId)}
              aria-label={`Capture ${source.type === 'screen' ? 'screen' : 'window'} ${source.name}`}
            >
              <span className="capture-thumb">
                <img src={source.thumbnailDataUrl} alt="" draggable={false} />
              </span>
              <span className="capture-meta">
                <Icon name={source.type === 'screen' ? 'screen' : 'laptop'} size={15} />
                <span className="capture-name" title={source.name}>
                  {source.name}
                </span>
                <span className="capture-kind">{source.type === 'screen' ? 'Screen' : 'Window'}</span>
              </span>
              {capturingId === source.id ? (
                <span className="capture-overlay">
                  <span className="spinner" aria-hidden="true" /> Capturing…
                </span>
              ) : null}
            </button>
          ))}
        </div>
      )}
    </Modal>
  )
}
