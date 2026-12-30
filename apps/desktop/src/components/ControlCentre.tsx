import { useState } from 'react'
import type { AppConfig, QuickUiState, ScreenObservation } from '../../electron/shared/ipc'
import type { ModelsController } from '../hooks/useRuntime'
import type { VisionController } from '../hooks/useVision'
import { formatBytes } from '../lib/format'
import type { ActiveRun, Draft } from '../types'
import { Icon } from './Icons'
import { Reveal } from './motion'
import { ImagePreviewDialog } from './ImagePreviewDialog'

export interface ControlCentreProps {
  config: AppConfig
  models: ModelsController
  vision: VisionController
  quickState: QuickUiState | null
  onQuickScan: () => void
  onToggleOrb: () => void
  onLinkPhone: () => void
  phoneLink: { short: string; action: string }
  screenContext: ScreenObservation | null
  observingScreen: boolean
  screenError: string | null
  onObserveScreen: () => void
  onChooseWindow: () => void
  onClearScreenContext: () => void
  draft: Draft
  activeRun: ActiveRun | null
  onQuestionChange: (value: string) => void
  onRemovePending: (id: string) => void
  onAttachImage: () => void
  onPasteImage: (dataUrl: string, filename: string) => void
  onSend: () => void
  onPrepareVision: () => void
}

function statusTone(phase: string | null | undefined): string {
  if (phase === 'error') return 'danger'
  if (phase === 'loading') return 'loading'
  if (phase === 'ready') return 'ready'
  return 'idle'
}

export function ControlCentre({
  config,
  models,
  vision,
  quickState,
  onQuickScan,
  onToggleOrb,
  onLinkPhone,
  phoneLink,
  screenContext,
  observingScreen,
  screenError,
  onObserveScreen,
  onChooseWindow,
  draft,
  activeRun,
  onQuestionChange,
  onRemovePending,
  onAttachImage,
  onPasteImage,
  onSend,
  onPrepareVision
}: ControlCentreProps) {
  const [preview, setPreview] = useState<{ src: string; title: string } | null>(null)
  const previews: Array<{ id: string; dataUrl: string; name: string; meta: string; removable: boolean }> = []
  if (screenContext) {
    previews.push({
      id: `context-${screenContext.capture.path}`,
      dataUrl: screenContext.capture.dataUrl,
      name: screenContext.sourceName,
      meta: `${screenContext.capture.width}×${screenContext.capture.height}`,
      removable: false
    })
  }
  for (const image of draft.images) {
    previews.push({
      id: image.id,
      dataUrl: image.dataUrl,
      name: image.name,
      meta: formatBytes(image.size),
      removable: true
    })
  }

  if (previews.length > 0) {
    const primary = previews[0]!
    const isScreen = Boolean(screenContext && primary.id.startsWith('context-'))
    const retake = () => {
      if (screenContext) {
        onObserveScreen()
      } else {
        for (const image of draft.images) onRemovePending(image.id)
        onAttachImage()
      }
    }
    return (
      <div className="v2-view v2-intake">
        <Reveal className="v2-intake-grid">
          <section className="v2-intake-viewer" aria-label="Capture preview">
            <div className="v2-intake-canvas">
              <button
                type="button"
                className="v2-intake-open"
                aria-label={`Preview ${primary.name}`}
                onClick={() => setPreview({ src: primary.dataUrl, title: primary.name })}
              >
                <img
                  src={primary.dataUrl}
                  alt={isScreen ? `Observed screen context: ${primary.name}` : `Image ready to analyze: ${primary.name}`}
                  draggable={false}
                />
              </button>
            </div>
            {previews.length > 1 ? (
              <div className="v2-intake-strip" aria-label="More images">
                {previews.slice(1).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="v2-intake-thumb"
                    aria-label={`Preview ${item.name}`}
                    onClick={() => setPreview({ src: item.dataUrl, title: item.name })}
                  >
                    <img src={item.dataUrl} alt="" draggable={false} />
                  </button>
                ))}
              </div>
            ) : null}
            <div className="v2-intake-footer">
              <span className="v2-chip">{isScreen ? 'Screen capture' : previews.length > 1 ? `${previews.length} attached images` : 'Attached image'}</span>
              <div className="v2-btn-row">
                <button
                  type="button"
                  className="v2-pill-btn"
                  onClick={() => setPreview({ src: primary.dataUrl, title: primary.name })}
                >
                  Full size
                </button>
                <button type="button" className="v2-pill-btn" onClick={retake} disabled={observingScreen}>
                  <Icon name="scan" size={16} />
                  Retake
                </button>
              </div>
            </div>
            {screenError ? (
              <div className="v2-inline-error" role="alert">
                <Icon name="alert" size={16} />
                <span>{screenError}</span>
              </div>
            ) : null}
            {observingScreen ? (
              <p className="v2-inline-status" role="status">
                <span className="spinner spinner-small" aria-hidden="true" />
                Observing screen — comparing against the cached frame…
              </p>
            ) : null}
          </section>

          <section className="v2-intake-form" aria-label="Ask about this capture">
            <label className="v2-intake-label" htmlFor="intake-question">
              Ask about it
            </label>
            <textarea
              id="intake-question"
              className="v2-intake-textarea"
              value={draft.question}
              onChange={(event) => onQuestionChange(event.target.value)}
              onPaste={(event) => {
                const items = event.clipboardData?.items
                if (!items) return
                for (const item of items) {
                  if (item.kind === 'file' && item.type.startsWith('image/')) {
                    const file = item.getAsFile()
                    if (!file) continue
                    event.preventDefault()
                    const reader = new FileReader()
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        onPasteImage(reader.result, file.name || 'pasted-image.png')
                      }
                    }
                    reader.readAsDataURL(file)
                    return
                  }
                }
              }}
              placeholder="What is this?"
              maxLength={4000}
              disabled={observingScreen}
            />
            <div className="v2-suggestions" role="group" aria-label="Suggested questions">
              {['Explain this', 'Read the text', 'What is wrong?'].map((text) => (
                <button
                  key={text}
                  type="button"
                  className="v2-pill-btn v2-pill-small"
                  onClick={() => onQuestionChange(text)}
                  disabled={observingScreen}
                >
                  {text}
                </button>
              ))}
            </div>
            <div className="v2-intake-spacer" />
            <p className="v2-privacy-note">
              <Icon name="lock" size={16} />
              The image stays on this computer.
            </p>
            <button
              type="button"
              className="v2-analyze-btn"
              onClick={onSend}
              disabled={observingScreen || Boolean(activeRun)}
            >
              Analyze capture
            </button>
          </section>
        </Reveal>
        {preview ? (
          <ImagePreviewDialog src={preview.src} title={preview.title} onClose={() => setPreview(null)} />
        ) : null}
      </div>
    )
  }

  const modelState = models.state
  const downloading = Boolean(modelState?.downloading)
  const loading = vision.status?.phase === 'loading'
  const modelReady = vision.ready
  const modelPillLabel = modelReady
    ? 'Ready'
    : loading
      ? 'Preparing'
      : downloading
        ? 'Downloading'
        : 'On demand'
  const modelSub =
    modelReady
      ? config.vision.modelId
      : loading || downloading
        ? `${config.vision.modelId} · preparing`
        : config.vision.modelId

  return (
    <div className="v2-view v2-home">
      <Reveal>
        <header className="v2-home-head">
          <h1>What do you see?</h1>
          <p>Capture your screen, a window or an image, then ask.</p>
        </header>

        <section className="v2-scan-card" aria-label="Quick scan">
          <div className="v2-vf" aria-hidden="true">
            <span className="v2-vf-corner v2-vf-tl" />
            <span className="v2-vf-corner v2-vf-tr" />
            <span className="v2-vf-corner v2-vf-bl" />
            <span className="v2-vf-corner v2-vf-br" />
            <span className="v2-vf-ring" />
            <span className="v2-vf-dash" />
            <span className="v2-vf-dot" />
          </div>
          <button
            type="button"
            className="v2-scan-cta"
            onClick={onQuickScan}
            disabled={observingScreen || Boolean(quickState?.scanInFlight)}
            aria-label="Quick scan my screen"
          >
            <Icon name="scan" size={19} />
            Quick scan
          </button>
        </section>

        {observingScreen ? (
          <p className="v2-inline-status" role="status">
            <span className="spinner spinner-small" aria-hidden="true" />
            Observing screen — comparing against the cached frame…
          </p>
        ) : null}
        {screenError ? (
          <div className="v2-inline-error" role="alert">
            <Icon name="alert" size={16} />
            <span>{screenError}</span>
            <button type="button" className="v2-link-btn" onClick={onObserveScreen} disabled={observingScreen}>
              Try again
            </button>
          </div>
        ) : null}

        <div className="v2-home-grid">
          <button type="button" className="v2-action-card" onClick={onObserveScreen} disabled={observingScreen}>
            <span className="v2-action-icon" aria-hidden="true">
              <Icon name="scan" size={21} />
            </span>
            <span className="v2-action-copy">
              <strong>{observingScreen ? 'Observing…' : 'Observe screen'}</strong>
              <small>Capture the whole display</small>
            </span>
          </button>
          <button type="button" className="v2-action-card" onClick={onChooseWindow} disabled={observingScreen}>
            <span className="v2-action-icon" aria-hidden="true">
              <Icon name="layout" size={21} />
            </span>
            <span className="v2-action-copy">
              <strong>Choose window</strong>
              <small>Pick one open app</small>
            </span>
          </button>
          <button type="button" className="v2-action-card" onClick={onAttachImage} disabled={observingScreen}>
            <span className="v2-action-icon" aria-hidden="true">
              <Icon name="image" size={21} />
            </span>
            <span className="v2-action-copy">
              <strong>Attach image</strong>
              <small>PNG or JPG from this computer</small>
            </span>
          </button>
        </div>

        <div className="v2-home-grid v2-status-grid">
          <div className="v2-status-card" aria-label="Screen orb">
            <span className="v2-status-icon" aria-hidden="true">
              <Icon name="orb" size={22} />
            </span>
            <span className="v2-status-copy">
              <strong>Screen orb</strong>
              <small>Always on top</small>
            </span>
            <button
              type="button"
              className={`v2-status-pill${quickState?.orbEnabled ? ' is-live' : ''}`}
              onClick={onToggleOrb}
              disabled={!quickState}
              aria-pressed={Boolean(quickState?.orbEnabled)}
              aria-label={quickState?.orbEnabled ? 'Turn off Screen orb' : 'Turn on Screen orb'}
            >
              <span className="v2-status-dot" />
              {quickState?.orbEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="v2-status-card" aria-label="Phone link">
            <span className="v2-status-icon" aria-hidden="true">
              <Icon name="phone" size={22} />
            </span>
            <span className="v2-status-copy">
              <strong>Phone link</strong>
              <small>{phoneLink.short}</small>
            </span>
            <button type="button" className="v2-pill-btn v2-pill-small" onClick={onLinkPhone}>
              {phoneLink.action}
            </button>
          </div>

          <div className="v2-status-card" aria-label="Local model">
            <span className="v2-status-icon" aria-hidden="true">
              <Icon name="chip" size={22} />
            </span>
            <span className="v2-status-copy">
              <strong>Local model</strong>
              <small title={modelSub}>{modelSub}</small>
            </span>
            {modelReady ? (
              <span className={`v2-status-pill is-live is-${statusTone('ready')}`}>
                <span className="v2-status-dot" />
                {modelPillLabel}
              </span>
            ) : (
              <button
                type="button"
                className="v2-pill-btn v2-pill-small"
                onClick={onPrepareVision}
                disabled={loading || downloading}
              >
                {loading || downloading ? modelPillLabel : 'Load'}
              </button>
            )}
          </div>
        </div>
      </Reveal>
    </div>
  )
}
