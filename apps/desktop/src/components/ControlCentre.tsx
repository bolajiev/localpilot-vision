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
import { Icon } from './Icons'
import { Reveal } from './motion'
import { SessionView, type SessionSyncInfo } from './SessionView'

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
  onSaveEdit: (message: Message, content: string) => void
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
  onSaveEdit,
  onSafeAction,
  onShareAttachment,
  onDownloadAttachment,
  onContinueOnPhone,
  sharingId,
  downloadingId,
  onDiscardIntake,
  onPrepareVision
}: ControlCentreProps) {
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
          onSaveEdit={onSaveEdit}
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
            <span className="lp-kicker">New capture</span>
            <h1>Ask about this capture.</h1>
            <p>Add a question, or leave it empty for a clear explanation of what is shown.</p>
          </header>

          {screenError ? (
            <div className="lp-inline-error" role="alert">
              <Icon name="alert" size={16} />
              <span>{screenError}</span>
            </div>
          ) : null}

          <div className={`lp-intake-preview${previews.length > 1 ? ' lp-intake-preview-multi' : ''}`}>
            {previews.map((preview) => (
              <figure key={preview.id} className="lp-intake-figure">
                <img
                  src={preview.dataUrl}
                  alt={
                    preview.removable
                      ? `Image ready to analyze: ${preview.name}`
                      : `Observed screen context: ${preview.name}`
                  }
                  draggable={false}
                />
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
              rows={2}
              maxLength={4000}
              disabled={observingScreen}
            />
          </div>

          <div className="lp-intake-actions">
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
                className="lp-solid-btn lp-solid-large"
                onClick={onSend}
                disabled={observingScreen || Boolean(activeRun)}
              >
                <Icon name="aura" size={16} />
                Analyze capture
              </button>
            </div>
          </div>
        </Reveal>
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
        <div className="lp-home-hero">
          <div className="lp-home-topline">
            <span className="lp-kicker">LocalPilot Vision</span>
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
          </div>
          <h1>What do you see?</h1>
          <p className="lp-home-lede">
            Scan your screen for an answer over any app, or bring a window or image here. Everything is
            explained privately on this computer.
          </p>
        </div>

        <div className="lp-scan-stage">
          <button
            type="button"
            className="lp-scan-circle"
            onClick={onQuickScan}
            disabled={observingScreen || Boolean(quickState?.scanInFlight)}
            aria-label="Quick scan my screen"
          >
            <Icon name="scan" size={34} />
          </button>
          <div className="lp-scan-copy">
            <strong>Quick scan</strong>
            <span>
              Answer pops up over your current app · <kbd>{shortcut}</kbd>
            </span>
          </div>
        </div>

        <div className="lp-home-actions" role="group" aria-label="Bring a capture into LocalPilot Vision">
          <button type="button" className="lp-quiet-btn" onClick={onObserveScreen} disabled={observingScreen}>
            <Icon name="eye" size={16} />
            {observingScreen ? 'Observing…' : 'Observe screen'}
          </button>
          <button type="button" className="lp-quiet-btn" onClick={onChooseWindow} disabled={observingScreen}>
            <Icon name="layout" size={16} />
            Choose window
          </button>
          <button type="button" className="lp-quiet-btn" onClick={onAttachImage} disabled={observingScreen}>
            <Icon name="paperclip" size={16} />
            Attach image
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
            <span className="lp-row-icon" aria-hidden="true">
              <Icon name="scan" size={20} />
            </span>
            <div className="lp-row-copy">
              <strong>Screen orb</strong>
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

          <div className="lp-hairline" />

          <section className="lp-row" aria-label="Phone link">
            <span className="lp-row-icon" aria-hidden="true">
              <Icon name="phone" size={20} />
            </span>
            <div className="lp-row-copy">
              <strong>Phone link</strong>
              <span>{phoneLink.detail}</span>
            </div>
            <button type="button" className="lp-row-action" onClick={onLinkPhone}>
              {phoneLink.action}
            </button>
          </section>

          <div className="lp-hairline" />

          <section className="lp-row" aria-label="Local model">
            <span className="lp-row-icon" aria-hidden="true">
              <Icon name="sparkle" size={20} />
            </span>
            <div className="lp-row-copy">
              <strong>Local model</strong>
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
