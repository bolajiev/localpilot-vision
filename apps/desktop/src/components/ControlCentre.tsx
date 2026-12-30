import { useState } from 'react'
import type { Attachment, Conversation, Message } from '@aura/schemas'
import type { AppConfig, QuickUiState, ScreenObservation } from '../../electron/shared/ipc'
import type { ModelsController } from '../hooks/useRuntime'
import type { VisionController } from '../hooks/useVision'
import { formatBytes } from '../lib/format'
import type {
  ActiveRun,
  Draft,
  RunErrorState,
  SafeActionRequest
} from '../types'
import { ApertureMark, Icon } from './Icons'
import { Reveal } from './motion'
import { SessionView, type SessionSyncInfo } from './SessionView'
import { ImagePreviewDialog } from './ImagePreviewDialog'

export interface ControlCentreProps {
  config: AppConfig
  models: ModelsController
  vision: VisionController
  quickState: QuickUiState | null
  onQuickScan: () => void
  onToggleOrb: () => void
  onLinkPhone: () => void
  phoneLink: { detail: string; action: string }
  sessionSync: SessionSyncInfo
  screenContext: ScreenObservation | null
  observingScreen: boolean
  screenError: string | null
  onObserveScreen: () => void
  onChooseWindow: () => void
  onClearScreenContext: () => void
  conversation: Conversation | null
  messages: Message[]
  attachmentMap: Record<string, Attachment>
  imageUrls: Record<string, string>
  draft: Draft
  activeRun: ActiveRun | null
  runError: RunErrorState | null
  onQuestionChange: (value: string) => void
  onRemovePending: (id: string) => void
  onAttachImage: () => void
  onPasteImage: (dataUrl: string, filename: string) => void
  onSend: () => void
  onRetry: () => void
  onCancel: () => void
  onDismissError: () => void
  onSafeAction: (request: SafeActionRequest) => void
  onShareAttachment: (attachment: Attachment) => void
  onDownloadAttachment: (attachment: Attachment) => void
  onContinueOnPhone: () => void
  sharingId: string | null
  downloadingId: string | null
  onDiscardIntake: () => void
  onPrepareVision: () => void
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
  sessionSync,
  screenContext,
  observingScreen,
  screenError,
  onObserveScreen,
  onChooseWindow,
  onClearScreenContext,
  conversation,
  messages,
  attachmentMap,
  imageUrls,
  draft,
  activeRun,
  runError,
  onQuestionChange,
  onRemovePending,
  onAttachImage,
  onPasteImage,
  onSend,
  onRetry,
  onCancel,
  onDismissError,
  onSafeAction,
  onShareAttachment,
  onDownloadAttachment,
  onContinueOnPhone,
  sharingId,
  downloadingId,
  onDiscardIntake,
  onPrepareVision
}: ControlCentreProps) {
  const [preview, setPreview] = useState<{ src: string; title: string } | null>(null)
  const hasIntake = !conversation && (draft.images.length > 0 || Boolean(screenContext))

  if (conversation) {
    return (
      <div className="lp-control">
        <SessionView
          conversation={conversation}
          messages={messages}
          attachmentMap={attachmentMap}
          imageUrls={imageUrls}
          draft={draft}
          activeRun={activeRun}
          runError={runError}
          visionStatus={vision.status}
          onPrepareVision={onPrepareVision}
          onDraftQuestionChange={onQuestionChange}
          onRemovePending={onRemovePending}
          onAttachImage={onAttachImage}
          onPasteImage={onPasteImage}
          onCaptureScreen={onChooseWindow}
          onSend={onSend}
          onRetry={onRetry}
          onCancel={onCancel}
          onDismissError={onDismissError}
          onSafeAction={onSafeAction}
          onShareAttachment={onShareAttachment}
          onDownloadAttachment={onDownloadAttachment}
          sharingId={sharingId}
          downloadingId={downloadingId}
          sync={sessionSync}
          onContinueOnPhone={onContinueOnPhone}
        />
      </div>
    )
  }

  if (hasIntake) {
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
    return (
      <div className="lp-control">
        <Reveal className="lp-intake">
          <header className="lp-intake-head">
            <p className="lp-eyebrow">New observation</p>
            <h1>Ask about this capture.</h1>
            <p>Add a question, or leave it empty for a clear explanation of what is shown.</p>
          </header>

          <div className="lp-intake-grid">
            <div className="lp-intake-evidence">
              {screenError ? (
                <div className="lp-inline-error" role="alert">
                  <Icon name="alert" size={16} />
                  <span>{screenError}</span>
                </div>
              ) : null}

              <div className={`lp-intake-preview${previews.length > 1 ? ' lp-intake-preview-multi' : ''}`}>
                {previews.map((preview) => (
                  <figure key={preview.id} className="lp-intake-figure">
                    <div className="lp-intake-print">
                      <button
                        type="button"
                        className="lp-intake-open"
                        aria-label={`Preview ${preview.name}`}
                        onClick={() => setPreview({ src: preview.dataUrl, title: preview.name })}
                      >
                        <img
                          src={preview.dataUrl}
                          alt={
                            preview.removable
                              ? `Image ready to analyze: ${preview.name}`
                              : `Observed screen context: ${preview.name}`
                          }
                          draggable={false}
                        />
                      </button>
                      <span className="lp-print-pin" aria-hidden="true" />
                    </div>
                    <figcaption>
                      <span className="lp-intake-name">{preview.name}</span>
                      <span className="lp-intake-meta">{preview.meta}</span>
                      {preview.removable ? (
                        <button
                          type="button"
                          className="lp-text-action"
                          onClick={() => onRemovePending(preview.id)}
                        >
                          Remove
                        </button>
                      ) : (
                        <button type="button" className="lp-text-action" onClick={onClearScreenContext}>
                          Clear
                        </button>
                      )}
                    </figcaption>
                  </figure>
                ))}
              </div>

              {screenContext ? (
                <p className="lp-intake-context" role="status">
                  <Icon name="scan" size={14} />
                  {screenContext.reused ? 'Unchanged · cached context reused' : 'New screen content captured'}
                  <span>
                    {screenContext.sourceName} · {screenContext.capture.width}×{screenContext.capture.height}
                  </span>
                </p>
              ) : null}

              {observingScreen ? (
                <p className="lp-inline-status" role="status">
                  <span className="spinner spinner-small" aria-hidden="true" />
                  Observing screen — comparing against the cached frame…
                </p>
              ) : null}
            </div>

            <div className="lp-intake-form">
              <div className="lp-intake-field">
                <label htmlFor="intake-question">What do you want to know?</label>
                <textarea
                  id="intake-question"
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
                  placeholder="Optional — leave empty to explain what is shown."
                  rows={4}
                  maxLength={4000}
                  disabled={observingScreen}
                />
              </div>

              <div className="lp-intake-tools">
                <button
                  type="button"
                  className="lp-quiet-btn"
                  onClick={onAttachImage}
                  disabled={draft.images.length >= 4 || observingScreen}
                >
                  <Icon name="paperclip" size={15} />
                  Attach image
                </button>
                <button
                  type="button"
                  className="lp-quiet-btn"
                  onClick={onObserveScreen}
                  disabled={observingScreen}
                >
                  <Icon name="scan" size={15} />
                  {observingScreen ? 'Observing…' : 'Observe again'}
                </button>
                <button type="button" className="lp-quiet-btn" onClick={onChooseWindow} disabled={observingScreen}>
                  <Icon name="layout" size={15} />
                  Change window
                </button>
              </div>

              <div className="lp-intake-submit">
                <button type="button" className="lp-text-action" onClick={onDiscardIntake} disabled={observingScreen}>
                  Discard
                </button>
                <button
                  type="button"
                  className="lp-scan-button lp-solid-large"
                  onClick={onSend}
                  disabled={observingScreen || Boolean(activeRun)}
                >
                  <ApertureMark size={20} ring="currentColor" sun="currentColor" arc="transparent" />
                  Analyze capture
                </button>
              </div>
            </div>
          </div>
        </Reveal>
        {preview ? (
          <ImagePreviewDialog src={preview.src} title={preview.title} onClose={() => setPreview(null)} />
        ) : null}
      </div>
    )
  }

  const status = vision.status
  const modelState = models.state
  const downloading = Boolean(modelState?.downloading)
  const modelLoading = status?.phase === 'loading'
  const modelInferring = status?.phase === 'inferring'
  const modelCacheReady = Boolean(modelState?.ready)
  const needsDownload = Boolean(modelState && !modelState.ready)
  const orbEnabled = quickState?.orbEnabled ?? true
  const shortcut = quickState?.shortcut ?? 'Ctrl+Shift+Space'

  let modelDetail: string
  if (downloading) {
    modelDetail = modelState?.progress
      ? `Downloading local model · ${Math.round(modelState.progress.percent)}% · ${formatBytes(modelState.progress.receivedBytes)} of ${formatBytes(modelState.progress.totalBytes)}`
      : 'Downloading local model…'
  } else if (modelLoading) {
    modelDetail =
      typeof status?.progress === 'number' && status.progress > 0 && status.progress < 100
        ? `${status.message} (${Math.round(status.progress)}%)`
        : status?.message || 'Loading the local model…'
  } else if (modelInferring) {
    modelDetail = `${status?.message ?? 'Analysing locally…'}`
  } else if (vision.ready) {
    modelDetail = `${config.vision.modelId} · ready on this computer · screenshots stay local`
  } else if (needsDownload) {
    modelDetail = 'Model files are not cached on this computer yet.'
  } else if (modelCacheReady) {
    modelDetail = `${config.vision.modelId} · loads on first use · runs privately on this computer`
  } else {
    modelDetail = 'Checking the local model…'
  }

  const modelError =
    models.error ||
    vision.prepareError ||
    (status?.phase === 'error' && status.errorCode ? status.message : null)

  let orbDetail: string
  if (!quickState) {
    orbDetail = 'Checking the floating quick-scan orb…'
  } else if (!quickState.orbEnabled) {
    orbDetail = 'Off · turn it on to scan from any app with one tap.'
  } else if (!quickState.shortcutRegistered) {
    orbDetail = `On · ${shortcut} is in use by another app; tap the orb or use the tray.`
  } else {
    orbDetail = `On · appears over other apps · tap the orb or press ${shortcut} anywhere.`
  }

  return (
    <div className="lp-control">
      <Reveal className="lp-home">
        <section className="lp-home-hero" aria-label="Assistant home">
          <div className="lp-home-copy">
            <p className="lp-tagline">See it. Know it. Keep it local.</p>
            <h1>What do you see?</h1>
            <p className="lp-home-lede">
              Scan your screen for an answer over any app, or bring a window or image here. Everything is
              explained privately on this computer.
            </p>
            <div className="lp-home-signals">
              <span className="lp-model-state">
                <span
                  className={`lp-dot ${
                    status?.phase === 'error'
                      ? 'lp-dot-error'
                      : downloading || modelLoading || modelInferring
                        ? 'lp-dot-pulse'
                        : vision.ready
                          ? 'lp-dot-on'
                          : ''
                  }`}
                  aria-hidden="true"
                />
                {vision.ready ? 'Ready locally' : downloading || modelLoading ? 'Preparing model' : 'Local on demand'}
              </span>
              <span className="lp-home-seal">
                <Icon name="lock" size={13} />
                Kept on this computer
              </span>
            </div>
          </div>

          <div className="lp-instrument">
            <div className="lp-instrument-head">
              <span className="lp-instrument-label">Screen scan</span>
              <span className="lp-instrument-status">
                <span className="lp-instrument-led" aria-hidden="true" />
                On-device
              </span>
            </div>
            <button
              type="button"
              className="lp-scan-stage"
              onClick={onQuickScan}
              disabled={observingScreen || Boolean(quickState?.scanInFlight)}
              aria-label="Quick scan my screen"
            >
              <span className="lp-viewfinder" aria-hidden="true">
                <span className="lp-vf-corner lp-vf-tl" />
                <span className="lp-vf-corner lp-vf-tr" />
                <span className="lp-vf-corner lp-vf-bl" />
                <span className="lp-vf-corner lp-vf-br" />
                <span className="lp-vf-grid" />
                <span className="lp-vf-ring lp-vf-ring-a" />
                <span className="lp-vf-ring lp-vf-ring-b" />
                <span className="lp-vf-iris" />
                <span className="lp-vf-reticle">
                  <i />
                  <i />
                </span>
                <span className="lp-vf-note lp-vf-note-top">Aperture open</span>
                <span className="lp-vf-note lp-vf-note-bottom">Screen → field notes</span>
              </span>
              <span className="lp-shutter-bar">
                <span className="lp-shutter-sun" aria-hidden="true" />
                <strong>Quick scan</strong>
                <span className="lp-shutter-hint">Answer pops up over your current app</span>
                <kbd>{shortcut}</kbd>
              </span>
            </button>
          </div>
        </section>

        <div className="lp-home-actions" role="group" aria-label="Bring a capture into LocalPilot Vision">
          <button type="button" className="lp-tool-btn" onClick={onObserveScreen} disabled={observingScreen}>
            <span className="lp-tool-icon" aria-hidden="true">
              <Icon name="eye" size={17} />
            </span>
            <span>{observingScreen ? 'Observing…' : 'Observe screen'}</span>
          </button>
          <button type="button" className="lp-tool-btn" onClick={onChooseWindow} disabled={observingScreen}>
            <span className="lp-tool-icon" aria-hidden="true">
              <Icon name="layout" size={17} />
            </span>
            <span>Choose window</span>
          </button>
          <button type="button" className="lp-tool-btn" onClick={onAttachImage} disabled={observingScreen}>
            <span className="lp-tool-icon" aria-hidden="true">
              <Icon name="paperclip" size={17} />
            </span>
            <span>Attach image</span>
          </button>
        </div>

        {observingScreen ? (
          <p className="lp-inline-status" role="status">
            <span className="spinner spinner-small" aria-hidden="true" />
            Observing screen — comparing against the cached frame…
          </p>
        ) : null}

        {screenError ? (
          <div className="lp-inline-error" role="alert">
            <Icon name="alert" size={16} />
            <span>{screenError}</span>
            <button type="button" className="lp-quiet-btn" onClick={onObserveScreen} disabled={observingScreen}>
              Try again
            </button>
          </div>
        ) : null}

        <div className="lp-home-rows">
          <section className="lp-row" aria-label="Screen orb">
            <div className="lp-row-head">
              <span className="lp-row-icon" aria-hidden="true">
                <span className="lp-row-orb" />
              </span>
              <strong>Screen orb</strong>
            </div>
            <div className="lp-row-copy">
              <span>{orbDetail}</span>
            </div>
            <button
              type="button"
              className="lp-row-action"
              onClick={onToggleOrb}
              disabled={!quickState}
            >
              {orbEnabled ? 'Turn off' : 'Turn on'}
            </button>
          </section>

          <section className="lp-row" aria-label="Phone link">
            <div className="lp-row-head">
              <span className="lp-row-icon" aria-hidden="true">
                <Icon name="phone" size={18} />
              </span>
              <strong>Phone link</strong>
            </div>
            <div className="lp-row-copy">
              <span>{phoneLink.detail}</span>
            </div>
            <button type="button" className="lp-row-action" onClick={onLinkPhone}>
              {phoneLink.action}
            </button>
          </section>

          <section className="lp-row" aria-label="Local model">
            <div className="lp-row-head">
              <span className="lp-row-icon" aria-hidden="true">
                <span className="lp-row-model-mark">
                  <Icon name="sparkle" size={17} />
                </span>
              </span>
              <strong>Local model</strong>
            </div>
            <div className="lp-row-copy">
              <span>{modelDetail}</span>
              {downloading && modelState?.progress ? (
                <div className="lp-progress" aria-label="Model download progress">
                  <div className="progress">
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.max(0, Math.min(100, modelState.progress.percent))}%` }}
                    />
                  </div>
                  <span>{Math.round(modelState.progress.percent)}%</span>
                </div>
              ) : null}
              {modelLoading &&
              typeof status?.progress === 'number' &&
              status.progress > 0 &&
              status.progress < 100 ? (
                <div className="lp-progress" aria-label="Model loading progress">
                  <div className="progress">
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.max(0, Math.min(100, status.progress))}%` }}
                    />
                  </div>
                  <span>{Math.round(status.progress)}%</span>
                </div>
              ) : null}
              {modelError ? (
                <span className="lp-row-error" role="alert">
                  {modelError}
                </span>
              ) : null}
            </div>
            {downloading ? (
              <button type="button" className="lp-row-action" onClick={() => void models.cancel()}>
                Cancel
              </button>
            ) : needsDownload ? (
              <button type="button" className="lp-row-action" onClick={() => void models.download()}>
                Download model
              </button>
            ) : !vision.ready && !modelLoading ? (
              <button type="button" className="lp-row-action" onClick={onPrepareVision}>
                Load now
              </button>
            ) : null}
          </section>
        </div>
      </Reveal>
    </div>
  )
}
