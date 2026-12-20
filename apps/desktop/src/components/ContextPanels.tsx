import type { AppConfig, ScreenObservation } from '../../electron/shared/ipc'
import type { ModelsController } from '../hooks/useRuntime'
import type { VisionController } from '../hooks/useVision'
import { formatBytes, formatClock } from '../lib/format'
import { Icon } from './Icons'

export function ScreenContextPanel({
  context,
  observing,
  error,
  onObserve,
  onChooseWindow,
  onClear
}: {
  context: ScreenObservation | null
  observing: boolean
  error: string | null
  onObserve: () => void
  onChooseWindow: () => void
  onClear: () => void
}) {
  return (
    <section className="context-panel screen-context-panel" aria-label="Screen context">
      <header className="panel-head">
        <div>
          <span className="panel-kicker">Context</span>
          <h2>Screen awareness</h2>
        </div>
        <span className={`state-chip${context ? (context.reused ? ' state-chip-muted' : ' state-chip-live') : ''}`}>
          <span className={`status-dot ${observing ? 'status-dot-pulse' : context ? (context.reused ? 'status-dot-idle' : 'status-dot-on') : 'status-dot-idle'}`} aria-hidden="true" />
          {observing ? 'Observing' : context ? (context.reused ? 'Cached' : 'Captured') : 'Idle'}
        </span>
      </header>

      {observing ? (
        <div className="panel-progress" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <span>Observing screen — comparing against the cached frame…</span>
        </div>
      ) : null}

      {error ? (
        <div className="inline-error-box" role="alert">
          <Icon name="alert" size={16} />
          <span>{error}</span>
        </div>
      ) : null}

      {context ? (
        <>
          <figure className="screen-preview">
            <img
              src={context.capture.dataUrl}
              alt={`Observed screen context: ${context.sourceName}`}
              draggable={false}
            />
            <figcaption>
              <span className="screen-source">
                <Icon name={context.sourceType === 'screen' ? 'screen' : 'laptop'} size={14} />
                <span title={context.sourceName}>{context.sourceName}</span>
              </span>
              <span className="mono-chip">
                {context.capture.width}×{context.capture.height}
              </span>
            </figcaption>
          </figure>

          <dl className="context-facts">
            <div>
              <dt>Status</dt>
              <dd>{context.reused ? 'Unchanged · cached context reused' : 'New screen content captured'}</dd>
            </div>
            <div>
              <dt>Change</dt>
              <dd>{Math.round(context.difference * 100)}% of sampled pixels</dd>
            </div>
            <div>
              <dt>Observed</dt>
              <dd>{formatClock(context.observedAt)}</dd>
            </div>
          </dl>

          <div className="panel-actions">
            <button
              type="button"
              className="btn btn-primary btn-small"
              onClick={onObserve}
              disabled={observing}
            >
              <Icon name="scan" size={14} />
              {context.reused ? 'Check for changes' : 'Observe again'}
            </button>
            <button type="button" className="btn btn-secondary btn-small" onClick={onChooseWindow}>
              <Icon name="layout" size={14} />
              Change window
            </button>
            <button type="button" className="btn btn-ghost btn-small" onClick={onClear}>
              Clear
            </button>
          </div>
        </>
      ) : (
        <div className="panel-empty">
          <span className="panel-empty-mark" aria-hidden="true">
            <Icon name="scan" size={22} />
          </span>
          <p>
            Capture a screen or a specific window. LocalPilot Vision compares it with the cached frame
            so an unchanged screen is reused instead of re-processed.
          </p>
          <div className="panel-actions">
            <button type="button" className="btn btn-primary btn-small" onClick={onObserve} disabled={observing}>
              <Icon name="scan" size={14} />
              Observe screen
            </button>
            <button type="button" className="btn btn-secondary btn-small" onClick={onChooseWindow}>
              <Icon name="layout" size={14} />
              Choose window
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

export function RuntimePanel({
  config,
  vision,
  models
}: {
  config: AppConfig
  vision: VisionController
  models: ModelsController
}) {
  const modelState = models.state
  const loading = vision.status?.phase === 'loading'
  const inferring = vision.status?.phase === 'inferring'
  const downloading = Boolean(modelState?.downloading)
  const needsDownload = Boolean(modelState && !modelState.ready)
  const progress = modelState?.progress
  const loadingProgress = vision.status?.progress
  const error =
    vision.prepareError ||
    models.error ||
    (vision.status?.phase === 'error' && vision.status.errorCode ? vision.status.message : null)

  const label = downloading
    ? 'Downloading local model'
    : loading
      ? 'Loading local model'
      : inferring
        ? 'Analysing on this device'
        : vision.ready
          ? 'Ready for local analysis'
          : needsDownload
            ? 'Local model not cached'
            : 'Local model not loaded'

  const tone = downloading || loading || inferring
    ? 'status-dot-pulse'
    : vision.ready
      ? 'status-dot-on'
      : vision.status?.phase === 'error'
        ? 'status-dot-error'
        : 'status-dot-idle'

  return (
    <section className="context-panel runtime-panel" aria-label="Local AI runtime">
      <header className="panel-head">
        <div>
          <span className="panel-kicker">On this device</span>
          <h2>Local runtime</h2>
        </div>
        <span className="status-dot-wrap">
          <span className={`status-dot ${tone}`} aria-hidden="true" />
        </span>
      </header>

      <div className="runtime-status">
        <strong>{label}</strong>
        <span>
          {config.vision.modelId} · {config.vision.device.toUpperCase()} · private to this computer
        </span>
      </div>

      {downloading && progress ? (
        <div className="runtime-progress">
          <div className="progress" aria-label="Model download progress">
            <div
              className="progress-fill"
              style={{ width: `${Math.max(0, Math.min(100, progress.percent))}%` }}
            />
          </div>
          <span>
            {Math.round(progress.percent)}% · {formatBytes(progress.receivedBytes)} /{' '}
            {formatBytes(progress.totalBytes)}
          </span>
        </div>
      ) : null}

      {loading && typeof loadingProgress === 'number' && loadingProgress > 0 && loadingProgress < 100 ? (
        <div className="runtime-progress">
          <div className="progress" aria-label="Model loading progress">
            <div
              className="progress-fill"
              style={{ width: `${Math.max(0, Math.min(100, loadingProgress))}%` }}
            />
          </div>
          <span>Preparing model weights ({Math.round(loadingProgress)}%)</span>
        </div>
      ) : null}

      {error ? (
        <div className="inline-error-box" role="alert">
          <Icon name="alert" size={16} />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="panel-actions">
        {needsDownload ? (
          downloading ? (
            <button type="button" className="btn btn-secondary btn-small" onClick={() => void models.cancel()}>
              Cancel download
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-small" onClick={() => void models.download()}>
              <Icon name="download" size={14} />
              Download model ({formatBytes(modelState?.totalBytes ?? 0)})
            </button>
          )
        ) : !vision.ready ? (
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => void vision.prepare()}
            disabled={loading || downloading}
          >
            <Icon name={loading ? 'refresh' : 'download'} size={14} />
            {loading ? 'Loading model…' : 'Load model now'}
          </button>
        ) : (
          <span className="runtime-ready-note">
            <Icon name="shield" size={14} /> No cloud vision API · screenshots stay local
          </span>
        )}
      </div>
    </section>
  )
}
