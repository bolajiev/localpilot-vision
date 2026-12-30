import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { HelperPanelState, HelperTurn } from '../../electron/shared/ipc'
import { ApertureMark, Icon } from '../components/Icons'

const EMPTY_PANEL: HelperPanelState = {
  phase: 'idle',
  capture: null,
  conversationId: null,
  question: null,
  text: '',
  turns: [],
  error: null,
  errorCode: null,
  startedAt: null,
  modelId: null,
  durationMs: null,
  modelReady: false,
  modelPhase: 'idle',
  modelDevice: '',
  theme: 'dark'
}

const CHIPS = ['Explain this', 'Read the text', 'What’s wrong?']

function modelLabel(panel: HelperPanelState): string {
  if (panel.modelReady) return panel.modelDevice.endsWith('-cpu') ? 'Ready · CPU' : 'Ready'
  if (panel.modelPhase === 'loading') return 'Warming up…'
  if (panel.modelPhase === 'error') return 'Model error'
  return 'Preparing…'
}

export function AnswerPanel() {
  const [panel, setPanel] = useState<HelperPanelState>(EMPTY_PANEL)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [copied, setCopied] = useState(false)
  const [saved, setSaved] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const threadRef = useRef<HTMLDivElement>(null)
  const lastPhaseRef = useRef<string>('idle')
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    let active = true
    window.aura.helper
      .getPanel()
      .then((next) => {
        if (active) setPanel(next)
      })
      .catch(() => undefined)
    const off = window.aura.helper.onPanel((next) => {
      if (active) setPanel(next)
    })
    return () => {
      active = false
      off()
      if (copyTimer.current) clearTimeout(copyTimer.current)
      if (saveTimer.current) clearTimeout(saveTimer.current)
    }
  }, [])

  useEffect(() => {
    const phase = panel.phase
    const previous = lastPhaseRef.current
    lastPhaseRef.current = phase
    if (phase === 'waiting') {
      setDraft('')
      setSending(false)
      setCopied(false)
      setSaved(false)
      setActionError(null)
      requestAnimationFrame(() => inputRef.current?.focus())
    } else if (phase === 'complete' || phase === 'error') {
      setSending(false)
    }
    if (previous !== phase) {
      setCopied(false)
      setSaved(false)
      setActionError(null)
    }
  }, [panel.phase, panel.conversationId])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        void window.aura.helper.closePanel()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    const node = threadRef.current
    if (!node) return
    node.scrollTop = node.scrollHeight
  }, [panel.turns, panel.phase])

  const reportHeight = useCallback(() => {
    const node = rootRef.current
    if (!node) return
    const height = Math.ceil(node.scrollHeight)
    if (height > 0) void window.aura.helper.resizePanel(height).catch(() => undefined)
  }, [])

  useLayoutEffect(() => {
    reportHeight()
  }, [panel, draft, sending, copied, saved, actionError, reportHeight])

  useEffect(() => {
    const node = rootRef.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(reportHeight)
    observer.observe(node)
    return () => observer.disconnect()
  }, [reportHeight])

  useEffect(() => {
    const node = inputRef.current
    if (!node) return
    node.style.height = 'auto'
    node.style.height = `${Math.min(96, Math.max(42, node.scrollHeight))}px`
  }, [draft, panel.phase])

  const submit = async (text: string) => {
    const question = text.trim()
    if (!question || sending || panel.phase === 'loading' || panel.phase === 'streaming') return
    setSending(true)
    setActionError(null)
    try {
      await window.aura.helper.ask(question)
      setDraft('')
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : 'Could not send the question.')
      setSending(false)
    }
  }

  const retry = async () => {
    setActionError(null)
    try {
      await window.aura.helper.retry()
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : 'Could not retry.')
    }
  }

  const copyLast = async () => {
    const last = panel.turns[panel.turns.length - 1]
    const text = last?.answer ?? panel.text
    if (!text) return
    setActionError(null)
    try {
      await window.aura.helper.copy(text)
      setCopied(true)
      if (copyTimer.current) clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(false), 1600)
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : 'Could not copy.')
    }
  }

  const saveLastNote = async () => {
    const last = panel.turns[panel.turns.length - 1]
    const text = last?.answer ?? panel.text
    if (!text) return
    setActionError(null)
    try {
      await window.aura.helper.saveNote(text, 'LocalPilot Vision answer')
      setSaved(true)
      if (saveTimer.current) clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => setSaved(false), 1600)
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : 'Could not save the note.')
    }
  }

  const close = () => {
    void window.aura.helper.closePanel()
  }

  const busy = panel.phase === 'loading' || panel.phase === 'streaming'
  const lastTurn = panel.turns[panel.turns.length - 1]
  const lastComplete = Boolean(lastTurn && lastTurn.phase === 'complete' && lastTurn.answer)
  const waiting = panel.phase === 'waiting' && panel.turns.length === 0

  const statusLabel = (turn: HelperTurn, index: number) => {
    if (turn.phase === 'complete') return null
    if (turn.phase === 'error') return null
    if (turn.phase === 'streaming') return 'Writing…'
    if (turn.answer) return 'Writing…'
    return panel.modelReady
      ? index === 0 && !turn.question
        ? 'Reading image…'
        : 'Reading image…'
      : panel.modelPhase === 'loading'
        ? 'Preparing local model…'
        : 'Loading local model…'
  }

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void submit(waiting ? draft : draft)
    }
  }

  return (
    <div className={`helper-panel phase-${panel.phase}`} ref={rootRef}>
      <header className="helper-panel-head">
        <div className="helper-panel-drag">
          <span className="helper-panel-mark" aria-hidden="true">
            <ApertureMark size={22} />
          </span>
          <strong>LocalPilot</strong>
          <span
            className={`helper-model-pill${panel.modelReady ? ' is-ready' : panel.modelPhase === 'error' ? ' is-error' : ' is-warming'}`}
            title={panel.modelDevice ? `Backend: ${panel.modelDevice}` : undefined}
          >
            <span className="helper-model-dot" />
            {modelLabel(panel)}
          </span>
        </div>
        <button type="button" className="helper-icon-btn helper-no-drag" onClick={close} aria-label="Close panel" title="Close (Esc)">
          <Icon name="close" size={15} />
        </button>
      </header>

      <div className="helper-panel-body">
        {waiting ? (
          <div className="helper-ask-view">
            {panel.capture ? (
              <div className="helper-capture-preview">
                <img src={panel.capture.dataUrl} alt={`Captured ${panel.capture.sourceName}`} draggable={false} />
                <span className="helper-capture-meta">
                  {panel.capture.sourceName}
                  {panel.capture.width > 0 ? ` · ${panel.capture.width}×${panel.capture.height}` : ''}
                </span>
              </div>
            ) : null}
            <label className="helper-sr-only" htmlFor="helper-first-question">
              Ask about this capture
            </label>
            <textarea
              id="helper-first-question"
              ref={inputRef}
              className="helper-input"
              placeholder="Ask about this…"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onInputKeyDown}
              rows={2}
              maxLength={4000}
              disabled={sending}
            />
            <div className="helper-chips" role="group" aria-label="Suggested questions">
              {CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className="helper-chip"
                  onClick={() => void submit(chip)}
                  disabled={sending || busy}
                >
                  {chip}
                </button>
              ))}
            </div>
            <div className="helper-ask-foot">
              <span className="helper-hint">Enter to ask · Esc to close</span>
              <button
                type="button"
                className="helper-btn is-primary"
                onClick={() => void submit(draft)}
                disabled={!draft.trim() || sending || busy}
              >
                {sending ? 'Asking…' : 'Ask'}
              </button>
            </div>
          </div>
        ) : null}

        {!waiting && panel.capture ? (
          <div className="helper-proof-row">
            <span className="helper-proof-thumb">
              {panel.capture.dataUrl ? <img src={panel.capture.dataUrl} alt="" draggable={false} /> : <Icon name="image" size={16} />}
            </span>
            <span className="helper-proof-copy">
              <strong>{panel.capture.sourceName}</strong>
              <small>
                {panel.capture.width > 0 ? `${panel.capture.width}×${panel.capture.height}` : 'Capture'}
                {panel.turns.length > 1 ? ` · ${panel.turns.length} turns` : ''}
              </small>
            </span>
            {busy ? (
              <button type="button" className="helper-stop-btn" onClick={() => void window.aura.helper.stop()} aria-label="Stop answering">
                <Icon name="stop" size={12} />
                Stop
              </button>
            ) : null}
          </div>
        ) : null}

        {panel.turns.length > 0 ? (
          <div className="helper-thread" ref={threadRef}>
            {panel.turns.map((turn, index) => {
              const isLast = index === panel.turns.length - 1
              const status = statusLabel(turn, index)
              return (
                <article key={`${index}-${turn.question}`} className={`helper-turn is-${turn.phase}`}>
                  <div className="helper-question-bubble">{turn.question}</div>
                  <div className="helper-answer-block">
                    {status ? (
                      <div className="helper-status-row" role="status">
                        <span className="spinner spinner-small" aria-hidden="true" />
                        <span>{status}</span>
                      </div>
                    ) : null}
                    {turn.phase === 'error' ? (
                      <div className="helper-error-box" role="alert">
                        <span>{turn.error ?? 'Could not finish.'}</span>
                        {isLast && panel.conversationId ? (
                          <button type="button" className="helper-btn" onClick={() => void retry()}>
                            <Icon name="refresh" size={13} />
                            Try again
                          </button>
                        ) : null}
                      </div>
                    ) : (
                      <div className="helper-answer-text">{turn.answer}</div>
                    )}
                    {isLast && lastComplete ? (
                      <div className="helper-answer-actions">
                        <button type="button" className="helper-action-btn" onClick={() => void copyLast()}>
                          <Icon name="copy" size={14} />
                          {copied ? 'Copied' : 'Copy'}
                        </button>
                        <button type="button" className="helper-action-btn" onClick={() => void saveLastNote()}>
                          <Icon name="bookmark" size={14} />
                          {saved ? 'Saved' : 'Save note'}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </article>
              )
            })}
          </div>
        ) : null}

        {!waiting && panel.phase === 'error' && panel.turns.length === 0 ? (
          <div className="helper-error-box" role="alert">
            <span>{panel.error ?? 'Could not finish.'}</span>
          </div>
        ) : null}

        {actionError ? (
          <p className="helper-action-error" role="alert">
            {actionError}
          </p>
        ) : null}

        {!waiting && panel.conversationId ? (
          <form
            className="helper-composer"
            onSubmit={(event) => {
              event.preventDefault()
              void submit(draft)
            }}
          >
            <label className="helper-sr-only" htmlFor="helper-followup">
              Ask a follow-up
            </label>
            <textarea
              id="helper-followup"
              ref={inputRef}
              className="helper-input helper-followup-input"
              placeholder="Ask a follow-up…"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onInputKeyDown}
              rows={1}
              maxLength={4000}
              disabled={sending}
            />
            <button
              type="submit"
              className="helper-send-btn"
              disabled={!draft.trim() || sending || busy}
              aria-label="Send follow-up"
              title="Send (Enter)"
            >
              {busy ? <span className="spinner spinner-small" aria-hidden="true" /> : <Icon name="arrowUp" size={16} />}
            </button>
          </form>
        ) : null}
      </div>
    </div>
  )
}
