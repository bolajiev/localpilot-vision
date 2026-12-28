import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent
} from 'react'
import type {
  QuickContextPayload,
  QuickOverlayState,
  QuickOverlayTurn,
  VisionStatusPayload
} from '../../electron/shared/ipc'
import { formatDuration, getErrorInfo } from '../lib/format'
import { ApertureMark, Icon } from './Icons'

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
  theme: 'light',
  turns: []
}

function sourceKindLabel(overlay: QuickOverlayState): string | null {
  if (!overlay.sourceName) return null
  if (overlay.reused) return `${overlay.sourceName} · cached frame reused`
  return overlay.sourceName
}

/**
 * Small floating screen chat. It shows the answer/stream over the user's app
 * without taking keyboard focus on appearance; clicking the panel allows
 * follow-ups and the header drags the window while remembering its position.
 */
export function QuickPopup() {
  const [overlay, setOverlay] = useState<QuickOverlayState>(EMPTY_OVERLAY)
  const [thumbnail, setThumbnail] = useState<string | null>(null)
  const [visionStatus, setVisionStatus] = useState<VisionStatusPayload | null>(null)
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [dragging, setDragging] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const threadRef = useRef<HTMLDivElement>(null)
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const dragPointerRef = useRef<number | null>(null)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const resizeFrame = useRef<number | null>(null)
  const stickToBottom = useRef(true)
  const lastTurnCount = useRef(0)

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
    window.aura.quick
      .getContext()
      .then((context: QuickContextPayload) => {
        if (active) setThumbnail(context.thumbnail)
      })
      .catch(() => undefined)
    const offContext = window.aura.quick.onContext((context: QuickContextPayload) => {
      if (active) setThumbnail(context.thumbnail)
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
      offContext()
      offVision()
      if (copyTimer.current) clearTimeout(copyTimer.current)
      if (resizeFrame.current !== null) cancelAnimationFrame(resizeFrame.current)
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = overlay.theme
  }, [overlay.theme])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent | globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        void window.aura.quick.collapse()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const busy = overlay.phase === 'loading' || overlay.phase === 'streaming'

  useEffect(() => {
    if (overlay.phase === 'loading' || overlay.phase === 'streaming') {
      setCopied(false)
      setCopyError(null)
      setActionError(null)
    }
  }, [overlay.phase])

  useEffect(() => {
    const node = threadRef.current
    const previousCount = lastTurnCount.current
    const count = overlay.turns.length
    lastTurnCount.current = count
    if (!node) return
    if (count === 1 && previousCount !== 1) {
      stickToBottom.current = true
      node.scrollTop = 0
      return
    }
    if (count > previousCount) stickToBottom.current = true
    if (stickToBottom.current) node.scrollTop = node.scrollHeight
  }, [overlay.turns, overlay.phase])

  useEffect(() => {
    const node = composerRef.current
    if (!node) return
    node.style.height = 'auto'
    node.style.height = `${Math.min(92, Math.max(38, node.scrollHeight))}px`
  }, [draft, busy])

  const reportHeight = useCallback(() => {
    const node = rootRef.current
    if (!node) return
    const height = Math.min(720, Math.max(180, Math.ceil(node.scrollHeight)))
    void window.aura.quick.resizePopup(height).catch(() => undefined)
  }, [])

  useLayoutEffect(() => {
    reportHeight()
  }, [overlay, thumbnail, draft, copied, copyError, actionError, reportHeight])

  useEffect(() => {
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
  }, [reportHeight])

  const collapse = () => {
    void window.aura.quick.collapse()
  }

  const copyLast = async () => {
    const last = overlay.turns[overlay.turns.length - 1]
    const text = overlay.text || last?.answer || ''
    if (!text) return
    setCopyError(null)
    try {
      await window.aura.quick.copy(text)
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

  const rescan = async () => {
    if (busy) return
    setActionError(null)
    try {
      await window.aura.quick.scan()
    } catch (error) {
      setActionError(getErrorInfo(error).message)
    }
  }

  const sendFollowUp = async () => {
    const question = draft.trim()
    if (!question || busy || !overlay.conversationId) return
    setActionError(null)
    try {
      await window.aura.quick.ask(question)
      setDraft('')
      requestAnimationFrame(() => composerRef.current?.focus())
    } catch (error) {
      setActionError(getErrorInfo(error).message)
    }
  }

  const submitFollowUp = (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    void sendFollowUp()
  }

  const onComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      if (!busy) void sendFollowUp()
    }
  }

  const beginDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragPointerRef.current = event.pointerId
    setDragging(true)
    void window.aura.quick.beginPopupDrag()
  }

  const endDrag = (event?: ReactPointerEvent<HTMLDivElement>) => {
    if (dragPointerRef.current === null) return
    dragPointerRef.current = null
    setDragging(false)
    if (event && event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    void window.aura.quick.endPopupDrag()
  }

  const modelLoading = visionStatus?.phase === 'loading'
  const loadingMessage =
    modelLoading && visionStatus?.message ? visionStatus.message : 'Understanding image…'
  const progress = modelLoading ? visionStatus?.progress : undefined
  const showComposer = Boolean(overlay.conversationId) && overlay.turns.length > 0
  const showStandaloneError = overlay.turns.length === 0 && overlay.phase === 'error'
  const showStandaloneLoading = overlay.turns.length === 0 && !showStandaloneError
  const sourceLabel = showStandaloneError ? null : sourceKindLabel(overlay)

  const renderTurn = (turn: QuickOverlayTurn, index: number) => {
    const isLast = index === overlay.turns.length - 1
    const turnTitleId = `quick-turn-${index}`
    return (
      <article
        key={`${index}-${turn.question}`}
        className={`quick-turn quick-turn-${turn.phase}`}
        aria-label={turn.phase === 'complete' ? 'Screen answer' : undefined}
      >
        {turn.question ? (
          <div className="quick-turn-question">
            <span className="quick-turn-speaker">You asked</span>
            <p>{turn.question}</p>
          </div>
        ) : null}

        {turn.phase === 'loading' ? (
          <div className="quick-turn-loading" role="status" aria-live="polite" id={turnTitleId}>
            <span className="quick-iris" aria-hidden="true" />
            <div className="quick-loading-copy">
              <h2>Reading this screen</h2>
              <p className="quick-state-line">
                <span className="spinner spinner-small" aria-hidden="true" />
                {isLast ? loadingMessage : 'Understanding image…'}
              </p>
              {isLast && modelLoading && typeof progress === 'number' && progress > 0 && progress < 100 ? (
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
            </div>
          </div>
        ) : null}

        {turn.phase === 'streaming' || turn.phase === 'complete' ? (
          <div className={`quick-answer${turn.phase === 'streaming' ? ' is-streaming' : ''}`}>
            <p className="quick-answer-text">{turn.answer}</p>
            {turn.phase === 'streaming' ? (
              <>
                <span className="quick-caret" aria-hidden="true" />
                <p className="quick-turn-status" role="status">
                  <span className="spinner spinner-small" aria-hidden="true" /> Writing locally
                </p>
              </>
            ) : null}
          </div>
        ) : null}

        {turn.phase === 'error' ? (
          <div className="quick-turn-error" role="alert">
            <h2>Could not finish</h2>
            <p>{turn.error ?? overlay.error ?? 'The screen scan did not finish. Try again.'}</p>
            {isLast && actionError ? <p className="quick-inline-error">{actionError}</p> : null}
            {isLast ? (
              <div className="quick-turn-actions" role="group" aria-label="Error actions">
                <button type="button" className="quick-action-btn" onClick={() => void retry()}>
                  <Icon name="refresh" size={15} />
                  Try again
                </button>
                {overlay.conversationId ? (
                  <button type="button" className="quick-action-btn" onClick={() => void openInApp()}>
                    <Icon name="external" size={15} />
                    Open in app
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </article>
    )
  }

  return (
    <div className="popup-surface" ref={rootRef}>
      <section className="quick-popup-card" role="dialog" aria-label="Screen chat">
        <header className="quick-popup-head">
          <div
            className={`quick-drag-handle${dragging ? ' is-dragging' : ''}`}
            title="Drag to move"
            onPointerDown={beginDrag}
            onPointerUp={(event) => endDrag(event)}
            onPointerCancel={(event) => endDrag(event)}
            onLostPointerCapture={() => endDrag()}
          >
            <span className={`quick-popup-mark${thumbnail ? ' has-thumb' : ''}`} aria-hidden="true">
              {thumbnail ? (
                <>
                  <img src={thumbnail} alt="" draggable={false} />
                  <span className="quick-proof-pin" />
                </>
              ) : (
                <ApertureMark size={28} />
              )}
            </span>
            <div className="quick-popup-title">
              <span className="quick-popup-kicker">Field notes</span>
              <span className="quick-popup-source" title={sourceLabel ?? undefined}>
                {sourceLabel ?? (showStandaloneError ? 'Capture unavailable' : 'Current screen')}
              </span>
            </div>
          </div>
          <div className="quick-popup-controls">
            <button
              type="button"
              className="quick-popup-control"
              aria-label="Scan screen again"
              title={busy ? 'Wait for this answer to finish' : 'Scan again'}
              onClick={() => void rescan()}
              disabled={busy}
            >
              <Icon name="scan" size={15} />
            </button>
            <button
              type="button"
              className="quick-popup-control"
              aria-label="Close screen chat (Esc)"
              title="Close (Esc)"
              onClick={collapse}
            >
              <Icon name="close" size={15} />
            </button>
          </div>
        </header>

        <div className="quick-popup-body">
          {overlay.turns.length > 0 ? (
            <div
              className="quick-thread"
              ref={threadRef}
              aria-live="polite"
              onScroll={() => {
                const node = threadRef.current
                if (!node) return
                stickToBottom.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80
              }}
            >
              {overlay.turns.map(renderTurn)}
            </div>
          ) : null}

          {showStandaloneLoading ? (
            <div className="quick-thread quick-thread-standalone">
              <div className="quick-turn-loading" role="status" aria-live="polite">
                <span className="quick-iris" aria-hidden="true" />
                <div className="quick-loading-copy">
                  <h2>Reading this screen</h2>
                  <p className="quick-state-line">
                    <span className="spinner spinner-small" aria-hidden="true" />
                    Capturing a fresh frame…
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {showStandaloneError ? (
            <div className="quick-thread quick-thread-standalone">
              <div className="quick-turn-error" role="alert">
                <h2>Could not finish</h2>
                <p>{overlay.error ?? 'The screen scan did not finish. Try again.'}</p>
                {actionError ? <p className="quick-inline-error">{actionError}</p> : null}
                <div className="quick-turn-actions" role="group" aria-label="Error actions">
                  <button type="button" className="quick-action-btn" onClick={() => void retry()}>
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
            </div>
          ) : null}

          {copyError ? (
            <p className="quick-inline-error quick-chat-error" role="alert">
              {copyError}
            </p>
          ) : null}
          {actionError && overlay.phase !== 'error' ? (
            <p className="quick-inline-error quick-chat-error" role="alert">
              {actionError}
            </p>
          ) : null}

          {overlay.phase === 'complete' && overlay.turns.length > 0 ? (
            <footer className="quick-popup-foot">
              <span className="quick-popup-meta">
                On this computer
                {overlay.modelId ? ` · ${overlay.modelId}` : ''}
                {typeof overlay.durationMs === 'number' ? ` · ${formatDuration(overlay.durationMs)}` : ''}
              </span>
              <div className="quick-popup-foot-actions">
                <button type="button" className="quick-text-btn" onClick={() => void copyLast()}>
                  <Icon name="copy" size={14} />
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button type="button" className="quick-text-btn" onClick={() => void openInApp()}>
                  <Icon name="external" size={14} />
                  Open in app
                </button>
              </div>
            </footer>
          ) : null}

          {showComposer ? (
            <form className="quick-composer" onSubmit={submitFollowUp}>
              <label htmlFor="quick-composer-input" className="sr-only">
                Ask a follow-up about this screen
              </label>
              <textarea
                id="quick-composer-input"
                ref={composerRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={onComposerKeyDown}
                placeholder={busy ? 'Draft your next question…' : 'Ask a follow-up…'}
                rows={1}
                maxLength={4000}
              />
              {busy ? (
                <button
                  type="button"
                  className="quick-stop-btn"
                  onClick={collapse}
                  title="Stop and close (Esc)"
                  aria-label="Stop and close screen chat"
                >
                  <Icon name="stop" size={14} />
                  Stop
                </button>
              ) : (
                <button
                  type="submit"
                  className="quick-send-btn"
                  disabled={!draft.trim()}
                  aria-label="Send follow-up"
                >
                  <Icon name="send" size={14} />
                  Send
                </button>
              )}
            </form>
          ) : null}
        </div>
      </section>
    </div>
  )
}
