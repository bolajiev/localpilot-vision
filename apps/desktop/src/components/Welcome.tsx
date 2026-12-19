import { CAPABILITIES, CAPABILITY_ORDER } from '@aura/core'
import type { CapabilityPreset } from '@aura/schemas'
import type { VisionStatusPayload } from '../../electron/shared/ipc'
import type { ModelsController } from '../hooks/useRuntime'
import { formatBytes } from '../lib/format'
import { Icon, type IconName } from './Icons'

interface WelcomeProps {
  visionStatus: VisionStatusPayload | null
  visionReady: boolean
  preparing: boolean
  prepareError: string | null
  onPrepare: () => void
  models: ModelsController
  onStart: (preset: CapabilityPreset) => void
  onOpenSync: () => void
  syncConfigured: boolean
  signedIn: boolean
  modelId: string
}

const PRESET_ICONS: Record<CapabilityPreset, IconName> = {
  understand: 'eye',
  read: 'note',
  work: 'screen'
}

export function Welcome({
  visionStatus,
  visionReady,
  preparing,
  prepareError,
  onPrepare,
  models,
  onStart,
  onOpenSync,
  syncConfigured,
  signedIn,
  modelId
}: WelcomeProps) {
  const loading = preparing || visionStatus?.phase === 'loading'
  const modelState = models.state
  const needsDownload = Boolean(modelState && !modelState.ready)
  const downloading = Boolean(modelState?.downloading)
  const progress = modelState?.progress

  return (
    <div className="welcome">
      <div className="welcome-inner">
        <div className="welcome-hero">
          <span className="eyebrow">Local-first visual assistant</span>
          <h1>See it. Understand it. Continue on any device.</h1>
          <p className="welcome-lede">
            Ask about a photo, a document, or your screen. AURA runs VisionPsy2 on this computer, shows
            what is visible versus what is inferred, and keeps your work going on your phone when you
            choose to hand it off.
          </p>
        </div>

        <div className="welcome-section-head">
          <h2>Start a conversation</h2>
          <span>Pick a preset. You can switch at any time.</span>
        </div>

        <div className="preset-grid">
          {CAPABILITY_ORDER.map((preset) => {
            const capability = CAPABILITIES[preset]
            return (
              <button
                key={preset}
                type="button"
                className="preset-card"
                onClick={() => onStart(preset)}
              >
                <span className="preset-card-icon" aria-hidden="true">
                  <Icon name={PRESET_ICONS[preset]} size={22} />
                </span>
                <span className="preset-card-label">{capability.label}</span>
                <span className="preset-card-tagline">{capability.tagline}</span>
                <span className="preset-card-desc">{capability.description}</span>
                <span className="preset-card-example">“{capability.exampleQuestions[0]}”</span>
                <span className="preset-card-cta">
                  Start with {capability.label}
                  <Icon name="arrowRight" size={16} />
                </span>
              </button>
            )
          })}
        </div>

        <div className="setup-grid">
          <section className="setup-card" aria-label="Local model setup">
            <div className="setup-card-head">
              <span className="setup-icon setup-icon-local" aria-hidden="true">
                <Icon name="shield" size={18} />
              </span>
              <h3>Private by default</h3>
            </div>
            <p>
              Analysis runs on this machine with QVAC and {modelId}. Images are not sent to a cloud
              vision API. Model files are downloaded once into your app data folder and reused after
              app updates — they are never bundled into every update.
            </p>
            <div className="setup-status">
              <span
                className={`status-dot ${
                  downloading || needsDownload
                    ? 'status-dot-idle'
                    : visionReady
                      ? 'status-dot-on'
                      : visionStatus?.phase === 'error'
                        ? 'status-dot-error'
                        : 'status-dot-idle'
                }`}
                aria-hidden="true"
              />
              <span>
                {downloading
                  ? `${modelId} downloading${progress ? ` · ${Math.round(progress.percent)}%` : ''} (${progress ? `${formatBytes(progress.receivedBytes)} / ${formatBytes(progress.totalBytes)}` : formatBytes(modelState?.totalBytes ?? 0)})`
                  : loading
                    ? visionStatus?.message || 'Loading the local model…'
                    : visionReady
                      ? `${modelId} is loaded and ready`
                      : needsDownload
                        ? `${modelId} is not cached yet · one-time download ${formatBytes(modelState?.totalBytes ?? 0)}`
                        : visionStatus?.phase === 'error' && visionStatus.errorCode
                          ? visionStatus.message
                          : `${modelId} is not loaded yet`}
              </span>
            </div>
            {progress ? (
              <div className="progress" aria-label="Model download progress">
                <div className="progress-fill" style={{ width: `${Math.max(0, Math.min(100, progress.percent))}%` }} />
              </div>
            ) : null}
            {prepareError ? <p className="inline-error">{prepareError}</p> : null}
            {models.error ? <p className="inline-error">{models.error}</p> : null}
            {needsDownload ? (
              downloading ? (
                <button type="button" className="btn btn-secondary btn-small" onClick={() => void models.cancel()}>
                  Cancel download
                </button>
              ) : (
                <button type="button" className="btn btn-primary btn-small" onClick={() => void models.download()}>
                  Download model ({formatBytes(modelState?.totalBytes ?? 0)})
                </button>
              )
            ) : (
              <button
                type="button"
                className="btn btn-secondary btn-small"
                onClick={onPrepare}
                disabled={loading || visionReady || downloading}
              >
                {loading ? 'Loading model…' : visionReady ? 'Model ready' : 'Load model now'}
              </button>
            )}
          </section>

          <section className="setup-card" aria-label="Cross-device handoff">
            <div className="setup-card-head">
              <span className="setup-icon setup-icon-cloud" aria-hidden="true">
                <Icon name="devices" size={18} />
              </span>
              <h3>Continue on your phone</h3>
            </div>
            <p>
              Sync is optional. Sign in on both devices to carry conversation text and follow-up
              context from one screen to the other. Images stay on the device that captured them
              unless you share one explicitly.
            </p>
            <div className="setup-status">
              <span
                className={`status-dot ${signedIn ? 'status-dot-cloud' : 'status-dot-idle'}`}
                aria-hidden="true"
              />
              <span>
                {signedIn
                  ? 'Signed in — pair a phone to send handoffs'
                  : syncConfigured
                    ? 'Sync is configured and signed out'
                    : 'Sync is not configured in this build'}
              </span>
            </div>
            <button type="button" className="btn btn-secondary btn-small" onClick={onOpenSync}>
              {signedIn ? 'Pair a device' : 'Sync & pairing'}
            </button>
          </section>
        </div>

        <p className="welcome-footnote">
          <Icon name="lock" size={14} /> Nothing is uploaded until you sign in and choose to sync or
          share. AURA never clicks, types, deletes, or runs commands on its own.
        </p>
      </div>
    </div>
  )
}
