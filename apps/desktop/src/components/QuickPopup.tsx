import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import type { QuickOverlayState, VisionStatusPayload } from '../../electron/shared/ipc'
import { formatDuration, getErrorInfo } from '../lib/format'
import { Icon } from './Icons'

const EMPTY_OVERLAY: QuickOverlayState = {
  phase: 'loading',
  question: null,
  text: '',
  sourceName: null,
  sourceType: null,
  capturedAt: null,
  reused: false,
  difference: 0,
  error: null,
  errorCode: null,
  conversationId: null,
  requestId: null,
  modelId: null,
  durationMs: null,
  startedAt: null,
  theme: 'dark'
}

function sourceKindLabel(overlay: QuickOverlayState): string | null {
  if (!overlay.sourceName) return null
  if (overlay.reused) return `${overlay.sourceName} · unchanged screen reused`
  return overlay.sourceName
}

export function QuickPopup() {
  const [overlay, setOverlay] = useState<QuickOverlayState>(EMPTY_OVERLAY)
  const [visionStatus, setVisionStatus] = useState<VisionStatusPayload | null>(null)
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState<string | null>(null)
  const [followUpOpen, setFollowUpOpen] = useState(false)
  const [followUp, setFollowUp] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const followUpRef = useRef<HTMLTextAreaElement>(null)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const resizeFrame = useRef<number | null>(null)

  useEffect(() => {
    document.title = 'LocalPilot Vision quick scan'
    let active = true
    window.aura.quick
      .getOverlay()
      .then((next) => {
        if (active) setOverlay(next)
      })
      .catch(() => undefined)
    const offOverlay = window.aura.quick.onOverlay((next) => {
      if (active) setOverlay(next)
    })
    window.aura.vision
      .getStatus()
      .then((result) => {
        if (active) setVisionStatus(result.status)
      })
      .catch(() => undefined)
    const offVision = window.aura.vision.onStatus((next) => {
      if (active) setVisionStatus(next)
    })
    return () => {
      active = false
      offOverlay()
      offVision()
      if (copyTimer.current) clearTimeout(copyTimer.current)
      if (resizeFrame.current !== null) cancelAnimationFrame(resizeFrame.current)
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = overlay.theme
  }, [overlay.theme])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        void window.aura.quick.collapse()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (overlay.phase === 'loading' || overlay.phase === 'streaming') {
      setCopied(false)
      setCopyError(null)
      setActionError(null)
    }
  }, [overlay.phase])

  useEffect(() => {
    if (followUpOpen) followUpRef.current?.focus()
  }, [followUpOpen])

  const reportHeight = useCallback(() => {
    const node = rootRef.current
    if (!node) return
    const height = Math.min(720, Math.max(180, Math.ceil(node.scrollHeight)))
    void window.aura.quick.resizePopup(height).catch(() => undefined)
  }, [])

  useLayoutEffect(() => {
    reportHeight()
    const node = rootRef.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      if (resizeFrame.current !== null) cancelAnimationFrame(resizeFrame.current)
      resizeFrame.current = requestAnimationFrame(() => {
        resizeFrame.current = null
        reportHeight()
      })
    })
    observer.observe(node)
    return () => {
      observer.disconnect()
      if (resizeFrame.current !== null) cancelAnimationFrame(resizeFrame.current)
    }
  }, [overlay.phase, overlay.text, followUpOpen, copied, copyError, actionError, reportHeight])

  const collapse = () => {
    void window.aura.quick.collapse()
  }

  const copy = async () => {
    setCopyError(null)
    try {
      await window.aura.quick.copy(overlay.text)
      setCopied(true)
      if (copyTimer.current) clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(false), 1600)
    } catch (error) {
      setCopyError(getErrorInfo(error).message)
    }
  }

  const openInApp = async () => {
    setActionError(null)
    try {
      await window.aura.quick.openInApp()
    } catch (error) {
      setActionError(getErrorInfo(error).message)
    }
  }

  const retry = async () => {
    setActionError(null)
    try {
      if (overlay.conversationId) await window.aura.quick.retry()
      else await window.aura.quick.scan()
    } catch (error) {
      setActionError(getErrorInfo(error).message)
    }
  }

  const submitFollowUp = async (event: FormEvent) => {
    event.preventDefault()
    const question = followUp.trim()
    if (!question) return
    setActionError(null)
    try {
      await window.aura.quick.ask(question)
      setFollowUp('')
      setFollowUpOpen(false)
    } catch (error) {
      setActionError(getErrorInfo(error).message)
    }
  }

  const busy = overlay.phase === 'loading' || overlay.phase === 'streaming'
  const modelLoading = visionStatus?.phase === 'loading'
  const loadingMessage =
    modelLoading && visionStatus?.message ? visionStatus.message : 'Understanding image…'
  const progress = modelLoading ? visionStatus?.progress : undefined
  const sourceLabel = sourceKindLabel(overlay)

  return (
    <div className="popup-surface" ref={rootRef}>
      <section className="quick-popup-card" role="dialog" aria-label="Screen scan result">
        <header className="quick-popup-head">
          <span className="quick-popup-mark" aria-hidden="true">
            <Icon name="scan" size={16} />
          </span>
          <div className="quick-popup-title">
            <span className="quick-popup-kicker">Screen result</span>
            {sourceLabel ? (
              <span className="quick-popup-source" title={sourceLabel}>
                {sourceLabel}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            className="quick-popup-close"
            aria-label={busy ? 'Stop and close screen result (Esc)' : 'Close screen result (Esc)'}
            title={busy ? 'Stop and close (Esc)' : 'Close (Esc)'}
            onClick={collapse}
          >
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="quick-popup-body">
          {overlay.phase === 'capturing' || overlay.phase === 'idle' ? (
            <div className="quick-state-loading" role="status" aria-live="polite">
              <h2>Reading this screen</h2>
              <p>
                <span className="spinner spinner-small" aria-hidden="true" />
                Capturing a fresh frame…
              </p>
            </div>
          ) : null}

          {overlay.phase === 'loading' ? (
            <div className="quick-state-loading" role="status" aria-live="polite">
              <h2>Reading this screen</h2>
              {overlay.question ? <p className="quick-question">{overlay.question}</p> : null}
              <p className="quick-state-line">
                <span className="spinner spinner-small" aria-hidden="true" />
                {loadingMessage}
              </p>
              {modelLoading && typeof progress === 'number' && progress > 0 && progress < 100 ? (
                <div className="quick-progress" aria-label="Local model loading progress">
                  <div className="progress">
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
                    />
                  </div>
                  <span>{Math.round(progress)}%</span>
                </div>
              ) : null}
              <div className="quick-actions quiet">
                <button type="button" className="quick-text-btn" onClick={collapse}>
                  Stop
                </button>
              </div>
            </div>
          ) : null}

          {overlay.phase === 'streaming' ? (
            <div className="quick-state-streaming">
              {overlay.question ? <p className="quick-question">{overlay.question}</p> : null}
              <div className="quick-answer" role="status" aria-live="polite">
                <p className="quick-answer-text">{overlay.text}</p>
                <span className="quick-caret" aria-hidden="true" />
              </div>
              <div className="quick-actions quiet">
                <span className="quick-stream-note">
                  <span className="spinner spinner-small" aria-hidden="true" /> Writing the answer locally
                </span>
                <button type="button" className="quick-text-btn" onClick={collapse}>
                  Stop
                </button>
              </div>
            </div>
          ) : null}

          {overlay.phase === 'complete' ? (
            <div className="quick-state-complete">
              {overlay.question ? <p className="quick-question">{overlay.question}</p> : null}
              <div className="quick-answer" aria-live="polite">
                <p className="quick-answer-text">{overlay.text}</p>
              </div>
              {copyError ? (
                <p className="quick-inline-error" role="alert">
                  {copyError}
                </p>
              ) : null}
              {!followUpOpen ? (
                <div className="quick-actions" role="group" aria-label="Result actions">
                  <button type="button" className="quick-action-btn" onClick={() => void copy()}>
                    <Icon name="copy" size={15} />
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    className="quick-action-btn"
                    onClick={() => {
                      setActionError(null)
                      setFollowUpOpen(true)
                    }}
                  >
                    <Icon name="sparkle" size={15} />
                    Ask follow-up
                  </button>
                  <button type="button" className="quick-action-btn" onClick={() => void openInApp()}>
                    <Icon name="external" size={15} />
                    Open in app
                  </button>
                </div>
              ) : null}
              {followUpOpen ? (
                <form className="quick-followup" onSubmit={(event) => void submitFollowUp(event)}>
                  <label htmlFor="quick-followup-input" className="sr-only">
                    Ask a follow-up about this screen
                  </label>
                  <textarea
                    id="quick-followup-input"
                    ref={followUpRef}
                    value={followUp}
                    onChange={(event) => setFollowUp(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                        event.preventDefault()
                        if (followUp.trim()) void submitFollowUp(event)
                      }
                      if (event.key === 'Escape') {
                        event.stopPropagation()
                        setFollowUpOpen(false)
                      }
                    }}
                    placeholder="Ask a follow-up about this screen…"
                    rows={2}
                    maxLength={4000}
                  />
                  <div className="quick-followup-actions">
                    <button
                      type="button"
                      className="quick-text-btn"
                      onClick={() => {
                        setFollowUpOpen(false)
                        setFollowUp('')
                      }}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="quick-send-btn" disabled={!followUp.trim()}>
                      <Icon name="send" size={14} />
                      Send
                    </button>
                  </div>
                </form>
              ) : null}
              {actionError ? (
                <p className="quick-inline-error" role="alert">
                  {actionError}
                </p>
              ) : null}
              <footer className="quick-popup-foot">
                <span>On this computer</span>
                {overlay.modelId ? <span>{overlay.modelId}</span> : null}
                {typeof overlay.durationMs === 'number' ? <span>{formatDuration(overlay.durationMs)}</span> : null}
              </footer>
            </div>
          ) : null}

          {overlay.phase === 'error' ? (
            <div className="quick-state-error" role="alert">
              <h2>Could not finish</h2>
              <p>{overlay.error ?? 'The screen scan did not finish. Try again.'}</p>
              {actionError ? <p className="quick-inline-error">{actionError}</p> : null}
              <div className="quick-actions" role="group" aria-label="Error actions">
                <button type="button" className="quick-action-btn quick-action-primary" onClick={() => void retry()}>
                  <Icon name="refresh" size={15} />
                  Try again
                </button>
                {overlay.conversationId ? (
                  <button type="button" className="quick-action-btn" onClick={() => void openInApp()}>
                    <Icon name="external" size={15} />
                    Open in app
                  </button>
                ) : null}
                <button type="button" className="quick-text-btn" onClick={collapse}>
                  Close
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  )
}
