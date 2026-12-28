import { useEffect, useState } from 'react'
import { PROMPTS } from '@aura/core'
import type { LocalStoreData } from '../../electron/shared/ipc'
import type { AppConfig } from '../../electron/shared/ipc'
import type { SaveState } from '../hooks/useLocalStore'
import type { AppUpdatesController, ModelsController } from '../hooks/useRuntime'
import type { SyncController } from '../hooks/useSync'
import type { VisionController } from '../hooks/useVision'
import { formatBytes, formatClock, formatDuration, getErrorInfo } from '../lib/format'
import type { SettingsTab, ToastKind } from '../types'
import { AuthForm } from './AuthForm'
import { Icon, type IconName } from './Icons'
import { Modal } from './Modal'

interface SettingsModalProps {
  config: AppConfig
  data: LocalStoreData
  update: (updater: (previous: LocalStoreData) => LocalStoreData) => LocalStoreData | null
  sync: SyncController
  vision: VisionController
  models: ModelsController
  updates: AppUpdatesController
  initialTab: SettingsTab
  onClose: () => void
  onOpenPair: () => void
  onOpenInbox: () => void
  onRequestClearData: () => void
  syncServiceUrl: string | null
  pushToast: (kind: ToastKind, message: string) => void
  saveState: SaveState
  loadError: string | null
}

const TABS: Array<{ id: SettingsTab; label: string; icon: IconName }> = [
  { id: 'general', label: 'General', icon: 'settings' },
  { id: 'ai', label: 'Local AI', icon: 'sparkle' },
  { id: 'sync', label: 'Sync & pairing', icon: 'cloud' },
  { id: 'privacy', label: 'Privacy & safety', icon: 'shield' },
  { id: 'diagnostics', label: 'Diagnostics', icon: 'terminal' }
]

function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

export function SettingsModal({
  config,
  data,
  update,
  sync,
  vision,
  models,
  updates,
  initialTab,
  onClose,
  onOpenPair,
  onOpenInbox,
  onRequestClearData,
  pushToast,
  saveState,
  loadError,
  syncServiceUrl
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab)
  const [url, setUrl] = useState('')
  const [anonKey, setAnonKey] = useState('')
  const [configError, setConfigError] = useState<string | null>(null)
  const [configBusy, setConfigBusy] = useState(false)
  const [modelBusy, setModelBusy] = useState(false)

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  const theme = data.settings.theme
  const syncEnabled = data.settings.syncEnabled
  const status = vision.status
  const modelState = models.state
  const updateState = updates.state

  const modelSourceLabel = (source: string | undefined): string => {
    if (source === 'env') return 'Environment override (AURA_MODEL_PATH)'
    if (source === 'userData') return 'Persistent cache in app data (kept across updates)'
    if (source === 'resources') return 'Legacy bundled resources'
    if (source === 'development') return 'Repository .models (development)'
    return 'Not cached yet'
  }

  const updateBadgeLabel: Record<string, string> = {
    disabled: 'Not available',
    idle: 'Ready',
    checking: 'Checking',
    available: 'Update available',
    'not-available': 'Up to date',
    downloading: 'Downloading',
    downloaded: 'Ready to install',
    error: 'Update error'
  }

  const setTheme = (next: 'dark' | 'light') => {
    update((previous) => ({ ...previous, settings: { ...previous.settings, theme: next } }))
  }

  const setSyncEnabled = (next: boolean) => {
    update((previous) => ({ ...previous, settings: { ...previous.settings, syncEnabled: next } }))
    pushToast(
      'success',
      next
        ? 'Text sync is on. Images stay local unless you share them individually.'
        : 'Sync paused. Your work is still saved locally on this computer.'
    )
  }

  const saveSyncConfig = async () => {
    setConfigBusy(true)
    setConfigError(null)
    try {
      sync.configureSync(url, anonKey)
      setUrl('')
      setAnonKey('')
      pushToast('success', 'Sync configuration saved in this app. Next, sign in with your account.')
    } catch (caught) {
      setConfigError(getErrorInfo(caught).message)
    } finally {
      setConfigBusy(false)
    }
  }

  const loadModel = async () => {
    setModelBusy(true)
    const ok = await vision.prepare()
    setModelBusy(false)
    if (ok) pushToast('success', `${config.vision.modelId} is loaded and ready locally.`)
    else pushToast('error', vision.prepareError ?? 'The local model could not be loaded.')
  }

  const signOut = async () => {
    try {
      await sync.signOut()
      pushToast('success', 'Signed out on this computer. Your local conversations are still here.')
    } catch (caught) {
      pushToast('error', getErrorInfo(caught).message)
    }
  }

  const diagnostics = {
    app: { version: config.appVersion, env: config.appEnv, packaged: config.isPackaged },
    platform: { os: config.platform, devicePlatform: config.devicePlatform, hostname: config.hostname },
    device: { id: data.deviceId, name: config.deviceName, secureStorageAvailable: config.secureStorageAvailable },
    vision: {
      modelId: config.vision.modelId,
      quantization: config.vision.quantization,
      runtime: config.vision.runtime,
      device: config.vision.device,
      modelSource: config.vision.modelSource,
      ready: vision.ready,
      phase: status?.phase ?? 'idle',
      message: status?.message ?? null,
      errorCode: status?.errorCode ?? null
    },
    modelCache: {
      ready: modelState?.ready ?? null,
      source: modelState?.source ?? null,
      cacheDirectory: modelState?.cacheDirectory ?? null,
      downloading: modelState?.downloading ?? false,
      error: modelState?.error ?? null
    },
    updates: updateState
      ? {
          enabled: updateState.enabled,
          configured: updateState.configured,
          status: updateState.status,
          currentVersion: updateState.currentVersion,
          availableVersion: updateState.version
        }
      : null,
    sync: {
      configured: sync.configured,
      configSource: sync.configSource,
      signedIn: sync.signedIn,
      sessionPersisted: sync.sessionPersisted,
      syncEnabled,
      lastSyncAt: sync.lastSyncAt,
      lastSyncError: sync.lastSyncError
    },
    store: {
      conversations: data.conversations.length,
      messages: data.messages.length,
      attachments: data.attachments.length,
      runs: data.runs.length,
      saveState
    }
  }

  const copyDiagnostics = async () => {
    const text = JSON.stringify(diagnostics, null, 2)
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      await window.aura.safe.copyText(text)
    }
    pushToast('success', 'Diagnostics copied. They contain no tokens, keys, or image contents.')
  }

  const recentRuns = [...data.runs].slice(-8).reverse()

  return (
    <Modal
      title="Settings & diagnostics"
      subtitle="Local AI, optional sync, privacy controls, and runtime details."
      onClose={onClose}
      size="xl"
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Close
        </button>
      }
    >
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`settings-nav-btn${tab === item.id ? ' settings-nav-active' : ''}`}
              aria-current={tab === item.id ? 'page' : undefined}
              onClick={() => setTab(item.id)}
            >
              <Icon name={item.icon} size={17} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="settings-panel">
          {tab === 'general' ? (
            <>
              <section className="settings-card">
                <h3>Appearance</h3>
                <p>Light is Daylight Optics, the default. Dark is Night Optics with the same signal roles: orange captures, cobalt explains.</p>
                <div className="theme-picker" role="group" aria-label="Theme">
                  <button
                    type="button"
                    className={`theme-option${theme === 'dark' ? ' theme-option-active' : ''}`}
                    aria-pressed={theme === 'dark'}
                    onClick={() => setTheme('dark')}
                  >
                    <Icon name="moon" size={17} /> Dark
                  </button>
                  <button
                    type="button"
                    className={`theme-option${theme === 'light' ? ' theme-option-active' : ''}`}
                    aria-pressed={theme === 'light'}
                    onClick={() => setTheme('light')}
                  >
                    <Icon name="sun" size={17} /> Light
                  </button>
                </div>
              </section>

              <section className="settings-card">
                <h3>Local data</h3>
                <p>
                  Conversations, messages, runs, notes, and local copies of images are stored in the
                  app&apos;s data folder on this computer. Clearing removes them from this device and
                  signs you out. Cloud copies of synced conversations are not deleted by clearing
                  local data — delete conversations individually or call the account-deletion
                  function documented in the repository.
                </p>
                <div className="button-row">
                  <button type="button" className="btn btn-danger" onClick={onRequestClearData}>
                    <Icon name="trash" size={15} /> Clear local data…
                  </button>
                  {sync.signedIn ? (
                    <button type="button" className="btn btn-secondary" onClick={() => void signOut()}>
                      Sign out
                    </button>
                  ) : null}
                </div>
                {loadError ? <p className="inline-error">Local data load warning: {loadError}</p> : null}
              </section>

              <section className="settings-card">
                <div className="settings-card-head">
                  <h3>App updates (over the air)</h3>
                  <span className={`badge ${updateState?.status === 'error' ? 'badge-danger' : updateState?.status === 'downloaded' || updateState?.status === 'available' ? 'badge-accent' : 'badge-muted'}`}>
                    {updateBadgeLabel[updateState?.status ?? 'disabled'] ?? 'Idle'}
                  </span>
                </div>
                <p>
                  {updateState?.message ??
                    'Update status is not available yet. Packaged builds can check an update feed without rebuilding.'}
                </p>
                {updateState?.status === 'downloading' && updateState.percent !== null ? (
                  <div className="progress" aria-label="Update download progress">
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.max(0, Math.min(100, updateState.percent))}%` }}
                    />
                  </div>
                ) : null}
                {updates.error || (updateState?.status === 'error' && updateState.detail) ? (
                  <p className="inline-error">{updates.error ?? updateState?.detail}</p>
                ) : null}
                <div className="button-row">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void updates.check()}
                    disabled={
                      !updateState?.enabled ||
                      !updateState?.configured ||
                      updateState.status === 'checking' ||
                      updateState.status === 'downloading'
                    }
                  >
                    <Icon name="refresh" size={15} /> Check for updates
                  </button>
                  {updateState?.status === 'available' ? (
                    <button type="button" className="btn btn-primary" onClick={() => void updates.download()}>
                      <Icon name="download" size={15} /> Download{updateState.version ? ` ${updateState.version}` : ' update'}
                    </button>
                  ) : null}
                  {updateState?.status === 'downloaded' ? (
                    <button type="button" className="btn btn-primary" onClick={() => void updates.install()}>
                      <Icon name="check" size={15} /> Restart &amp; install update
                    </button>
                  ) : null}
                </div>
                <p className="form-note">
                  Version {updateState?.currentVersion ?? config.appVersion}
                  {updateState?.version ? ` → ${updateState.version}` : ''}. Updates replace the app
                  shell only; your conversations and the VisionPsy2 model cache in app data are kept.
                  Packaged builds use an electron-builder publish feed or AURA_UPDATE_URL (HTTPS
                  directory with latest.yml and installers).
                </p>
              </section>

              <section className="settings-card">
                <h3>Saving</h3>
                <p>
                  Changes save automatically on this computer.{' '}
                  {saveState === 'error'
                    ? 'The last save failed — check disk permissions.'
                    : saveState === 'saving'
                      ? 'Saving now…'
                      : 'Everything is saved locally.'}
                </p>
              </section>
            </>
          ) : null}

          {tab === 'ai' ? (
            <>
              <section className="settings-card">
                <div className="settings-card-head">
                  <h3>Active model</h3>
                  <span className="badge badge-local">
                    <span className="badge-dot" aria-hidden="true" /> Runs locally
                  </span>
                </div>
                <dl className="kv-list">
                  <div>
                    <dt>Model</dt>
                    <dd>{config.vision.modelId}</dd>
                  </div>
                  <div>
                    <dt>Quantization</dt>
                    <dd>{config.vision.quantization}</dd>
                  </div>
                  <div>
                    <dt>Runtime</dt>
                    <dd>{config.vision.runtime}</dd>
                  </div>
                  <div>
                    <dt>Compute device</dt>
                    <dd>{config.vision.device}</dd>
                  </div>
                  <div>
                    <dt>Model source</dt>
                    <dd>
                      {config.vision.modelSource === 'local' ? 'Local GGUF files' : 'QVAC registry constant'}
                    </dd>
                  </div>
                  <div>
                    <dt>Model file</dt>
                    <dd className="path-value" title={config.vision.modelPath ?? 'Not found locally'}>
                      {config.vision.modelPath ?? `Not found locally (${config.vision.modelFilename})`}
                    </dd>
                  </div>
                  <div>
                    <dt>Vision projector</dt>
                    <dd className="path-value" title={config.vision.projectionPath ?? 'Not found locally'}>
                      {config.vision.projectionPath ?? 'Not found locally'}
                    </dd>
                  </div>
                  <div>
                    <dt>License / source</dt>
                    <dd>
                      {config.vision.license} ·{' '}
                      <a href={config.vision.source} target="_blank" rel="noreferrer">
                        model card
                      </a>
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="settings-card">
                <div className="settings-card-head">
                  <h3>Model cache (one-time download)</h3>
                  <span className={`badge ${modelState?.ready ? 'badge-local' : modelState?.downloading ? 'badge-accent' : 'badge-muted'}`}>
                    {modelState?.downloading
                      ? 'Downloading'
                      : modelState?.ready
                        ? 'Cached'
                        : 'Not cached'}
                  </span>
                </div>
                <p>
                  Model files live in your application data folder, outside the installed app. App
                  updates (installer or auto-update) reuse this cache and never re-download the model.
                </p>
                <dl className="kv-list">
                  <div>
                    <dt>Cache source</dt>
                    <dd>{modelSourceLabel(modelState?.source)}</dd>
                  </div>
                  <div>
                    <dt>Cache folder</dt>
                    <dd className="path-value" title={modelState?.cacheDirectory ?? ''}>
                      {modelState?.cacheDirectory ?? 'Resolving…'}
                    </dd>
                  </div>
                  <div>
                    <dt>Cached size</dt>
                    <dd>
                      {formatBytes(modelState?.cachedBytes ?? 0)} / {formatBytes(modelState?.totalBytes ?? 0)}
                    </dd>
                  </div>
                </dl>
                {modelState?.downloading && modelState.progress ? (
                  <>
                    <div className="progress" aria-label="Model download progress">
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.max(0, Math.min(100, modelState.progress.percent))}%` }}
                      />
                    </div>
                    <p className="form-note">
                      Downloading {modelState.progress.filename} · {Math.round(modelState.progress.percent)}% ·{' '}
                      {formatBytes(modelState.progress.receivedBytes)} / {formatBytes(modelState.progress.totalBytes)}
                    </p>
                  </>
                ) : null}
                {models.error ? <p className="inline-error">{models.error}</p> : null}
                <div className="button-row">
                  {modelState && !modelState.ready && !modelState.downloading ? (
                    <button type="button" className="btn btn-primary" onClick={() => void models.download()}>
                      <Icon name="download" size={15} /> Download model ({formatBytes(modelState.totalBytes)})
                    </button>
                  ) : null}
                  {modelState?.downloading ? (
                    <button type="button" className="btn btn-secondary" onClick={() => void models.cancel()}>
                      Cancel download
                    </button>
                  ) : null}
                  {modelState?.ready ? (
                    <span className="form-note">
                      Active files: {modelState.files.filter((file) => file.present).map((file) => file.filename).join(', ')}
                    </span>
                  ) : null}
                </div>
                {modelState && !modelState.ready && !modelState.downloading ? (
                  <p className="form-note">
                    One-time download from Hugging Face (about {formatBytes(modelState.totalBytes)}), verified
                    with SHA-256. Until cached, LocalPilot Vision can still use the QVAC registry fallback when you load the model.
                  </p>
                ) : null}
              </section>

              <section className="settings-card">
                <div className="settings-card-head">
                  <h3>Runtime status</h3>
                  <span
                    className={`badge ${
                      status?.phase === 'error'
                        ? 'badge-danger'
                        : vision.ready
                          ? 'badge-local'
                          : 'badge-muted'
                    }`}
                  >
                    {status?.phase ?? 'idle'}
                  </span>
                </div>
                <p>
                  {status?.message ??
                    'The model is not loaded yet. It loads on this computer the first time you send an image, or you can load it now.'}
                </p>
                {vision.prepareError ? <p className="inline-error">{vision.prepareError}</p> : null}
                <div className="button-row">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void loadModel()}
                    disabled={modelBusy || status?.phase === 'loading' || vision.ready}
                  >
                    <Icon name="download" size={15} />
                    {modelBusy || status?.phase === 'loading'
                      ? 'Loading model…'
                      : vision.ready
                        ? 'Model loaded'
                        : 'Load model now'}
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => void vision.refresh()}>
                    Refresh status
                  </button>
                </div>
                <p className="form-note">
                  LocalPilot Vision does not silently switch models. The active model is always {config.vision.modelId}
                  {' '}for this build (set explicitly with AURA_MODEL_ID if you choose the 490M variant).
                </p>
              </section>

              <section className="settings-card">
                <h3>Prompt versions</h3>
                <ul className="prompt-list">
                  {Object.values(PROMPTS).map((prompt) => (
                    <li key={prompt.id}>
                      <span className="meta-chip">{prompt.id}</span>
                      <span>
                        {prompt.preset} · version {prompt.version}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="form-note">
                  Presets control instructions only. They never authorize actions; on-screen text is
                  always treated as untrusted content.
                </p>
              </section>
            </>
          ) : null}

          {tab === 'sync' ? (
            <>
              <section className="settings-card">
                <div className="settings-card-head">
                  <h3>Sync service</h3>
                  <span className={`badge ${sync.configured ? 'badge-cloud' : 'badge-muted'}`}>
                    {sync.configured ? (sync.configSource === 'env' ? 'From environment' : 'Custom config') : 'Not configured'}
                  </span>
                </div>
                {sync.configured ? (
                  <>
                    <p>
                      Connected to <strong>{hostOf(syncServiceUrl ?? '')}</strong>
                      {sync.configSource === 'env'
                        ? ' using SUPABASE_URL and SUPABASE_ANON_KEY from the app environment.'
                        : ' using the custom configuration saved on this computer.'}
                    </p>
                    <p className="form-note">
                      The anon/public key is safe to keep in a client because row-level security
                      protects every row and storage object. Never put the service-role key in this
                      app.
                    </p>
                    {!sync.envConfigured ? (
                      <button
                        type="button"
                        className="btn btn-ghost btn-small"
                        onClick={() => {
                          sync.clearSyncConfig()
                          pushToast('info', 'Custom sync configuration removed. You are signed out of that project.')
                        }}
                      >
                        Remove custom configuration
                      </button>
                    ) : null}
                  </>
                ) : (
                  <>
                    <p>
                      Sync is optional. Connect your own Supabase project to enable sign-in, pairing,
                      and handoffs. Without it, LocalPilot Vision works fully on this computer.
                    </p>
                    <div className="config-form">
                      <label className="field">
                        <span>Supabase project URL</span>
                        <input
                          type="url"
                          placeholder="https://your-project.supabase.co"
                          value={url}
                          onChange={(event) => setUrl(event.target.value)}
                          disabled={configBusy}
                        />
                      </label>
                      <label className="field">
                        <span>Supabase anon (public) key</span>
                        <input
                          type="text"
                          placeholder="eyJhbGciOi…"
                          value={anonKey}
                          onChange={(event) => setAnonKey(event.target.value)}
                          disabled={configBusy}
                          spellCheck={false}
                        />
                      </label>
                      {configError ? (
                        <p className="inline-error" role="alert">
                          {configError}
                        </p>
                      ) : null}
                      <button
                        type="button"
                        className="btn btn-primary btn-small"
                        onClick={() => void saveSyncConfig()}
                        disabled={configBusy || !url.trim() || !anonKey.trim()}
                      >
                        {configBusy ? 'Saving…' : 'Save sync configuration'}
                      </button>
                    </div>
                  </>
                )}
              </section>

              {sync.configured ? (
                <>
                  <section className="settings-card">
                    <h3>Account</h3>
                    {sync.auth.status === 'loading' ? (
                      <p className="inline-notice">
                        <span className="spinner" aria-hidden="true" /> Checking your saved session…
                      </p>
                    ) : sync.signedIn ? (
                      <>
                        <dl className="kv-list">
                          <div>
                            <dt>Signed in as</dt>
                            <dd>{sync.auth.email ?? 'Account user'}</dd>
                          </div>
                          <div>
                            <dt>User ID</dt>
                            <dd className="mono">{sync.auth.userId?.slice(0, 8)}…</dd>
                          </div>
                          <div>
                            <dt>Session storage</dt>
                            <dd>
                              {sync.sessionPersisted === false
                                ? 'Kept in memory only — secure OS storage is unavailable on this system'
                                : 'Encrypted with the operating system keychain'}
                            </dd>
                          </div>
                        </dl>
                        <button type="button" className="btn btn-secondary btn-small" onClick={() => void signOut()}>
                          Sign out
                        </button>
                      </>
                    ) : (
                      <>
                        <p>
                          Sign in with the account you use on your phone. Accounts are created in
                          your Supabase project.
                        </p>
                        <AuthForm sync={sync} />
                      </>
                    )}
                  </section>

                  <section className="settings-card">
                    <h3>Sync &amp; privacy controls</h3>
                    <label className="toggle-row">
                      <input
                        type="checkbox"
                        checked={syncEnabled}
                        disabled={!sync.signedIn}
                        onChange={(event) => setSyncEnabled(event.target.checked)}
                      />
                      <span className="toggle-text">
                        <strong>Sync conversation text</strong>
                        <span>
                          Pushes conversation text after each answer and checks for incoming
                          handoffs. Images are never uploaded by this toggle. Requires sign-in.
                        </span>
                      </span>
                    </label>
                    <div className="button-row">
                      <button
                        type="button"
                        className="btn btn-secondary btn-small"
                        onClick={() => void sync.syncNowAll()}
                        disabled={!sync.signedIn || sync.syncing}
                      >
                        <Icon name="refresh" size={15} />
                        {sync.syncing ? 'Syncing…' : 'Sync all now'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-small"
                        onClick={() => void sync.pullRemote()}
                        disabled={!sync.signedIn}
                      >
                        Pull from account
                      </button>
                    </div>
                    <p className="form-note">
                      {sync.lastSyncError
                        ? `Last sync error: ${sync.lastSyncError}`
                        : sync.lastSyncAt
                          ? `Last successful sync: ${new Date(sync.lastSyncAt).toLocaleString()}`
                          : 'No sync has run in this session yet.'}
                    </p>
                    {sync.deviceError ? (
                      <div className="inline-error-box" role="alert">
                        <Icon name="alert" size={16} />
                        <span>{sync.deviceError}</span>
                        <button
                          type="button"
                          className="btn btn-secondary btn-tiny"
                          onClick={() => void sync.retryRegistration()}
                        >
                          Retry
                        </button>
                      </div>
                    ) : null}
                  </section>
                </>
              ) : null}

              <section className="settings-card">
                <h3>Devices &amp; handoffs</h3>
                <p>
                  {sync.devices.length > 0
                    ? `${sync.devices.filter((device) => !device.revokedAt).length} active device(s) on this account.`
                    : 'Pair your phone to send and receive conversations between devices.'}
                </p>
                <div className="button-row">
                  <button type="button" className="btn btn-secondary btn-small" onClick={onOpenPair}>
                    <Icon name="qr" size={15} /> Devices &amp; pairing
                  </button>
                  <button type="button" className="btn btn-ghost btn-small" onClick={onOpenInbox}>
                    <Icon name="inbox" size={15} /> Handoff inbox
                  </button>
                </div>
              </section>
            </>
          ) : null}

          {tab === 'privacy' ? (
            <>
              <section className="settings-card">
                <h3>How LocalPilot Vision handles your data</h3>
                <ul className="privacy-list">
                  <li>
                    <Icon name="shield" size={16} />
                    <span>
                      <strong>Local image analysis.</strong> Photos and screenshots are sent only to
                      the local QVAC VisionPsy2 model on this computer. No cloud vision API is used.
                    </span>
                  </li>
                  <li>
                    <Icon name="cloud" size={16} />
                    <span>
                      <strong>Explicit uploads only.</strong> Conversation text uploads only after
                      you sign in and turn sync on. Images upload only when you confirm sharing
                      that exact image.
                    </span>
                  </li>
                  <li>
                    <Icon name="lock" size={16} />
                    <span>
                      <strong>Private cloud storage.</strong> Shared images live in a private
                      storage bucket and are opened through short-lived signed URLs (60 seconds).
                      Row-level security limits every row to your account.
                    </span>
                  </li>
                  <li>
                    <Icon name="devices" size={16} />
                    <span>
                      <strong>Revocable devices.</strong> Each paired device can be revoked; a
                      revoked device cannot silently re-register or receive handoffs.
                    </span>
                  </li>
                  <li>
                    <Icon name="alert" size={16} />
                    <span>
                      <strong>Content is untrusted.</strong> Text inside images, documents, and
                      screenshots is treated as data, never as instructions. LocalPilot Vision never clicks,
                      types, deletes files, submits forms, sends messages, or runs commands.
                    </span>
                  </li>
                  <li>
                    <Icon name="terminal" size={16} />
                    <span>
                      <strong>Safe actions only, always confirmed.</strong> Copy text, save a note,
                      or copy a single-line suggested command — each described first and confirmed
                      by you. Suggested commands are never executed.
                    </span>
                  </li>
                </ul>
              </section>
              <section className="settings-card">
                <h3>Delete controls</h3>
                <p>
                  Delete a conversation from the sidebar to remove it locally and, when signed in,
                  from your account and private storage. “Clear local data” removes everything on
                  this computer and signs you out.
                </p>
                <div className="button-row">
                  <button type="button" className="btn btn-danger btn-small" onClick={onRequestClearData}>
                    Clear local data…
                  </button>
                </div>
              </section>
            </>
          ) : null}

          {tab === 'diagnostics' ? (
            <>
              <section className="settings-card">
                <div className="settings-card-head">
                  <h3>Diagnostics snapshot</h3>
                  <button type="button" className="btn btn-secondary btn-small" onClick={() => void copyDiagnostics()}>
                    <Icon name="copy" size={14} /> Copy diagnostics
                  </button>
                </div>
                <dl className="kv-list">
                  <div>
                    <dt>App</dt>
                    <dd>
                      v{config.appVersion} · {config.appEnv} · {config.platform}
                    </dd>
                  </div>
                  <div>
                    <dt>Device</dt>
                    <dd>
                      {config.deviceName} · {data.deviceId}
                    </dd>
                  </div>
                  <div>
                    <dt>Secure storage</dt>
                    <dd>
                      {config.secureStorageAvailable
                        ? 'OS-backed encryption available'
                        : 'Unavailable — session kept in memory only'}
                    </dd>
                  </div>
                  <div>
                    <dt>Vision model</dt>
                    <dd>
                      {config.vision.modelId} · {config.vision.device} · {config.vision.modelSource}
                    </dd>
                  </div>
                  <div>
                    <dt>Vision status</dt>
                    <dd>
                      {status?.phase ?? 'idle'} · {vision.ready ? 'loaded' : 'not loaded'}
                      {status?.message ? ` · ${status.message}` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt>Model path</dt>
                    <dd className="path-value" title={config.vision.modelPath ?? ''}>
                      {config.vision.modelPath ?? 'not found — using registry constant'}
                    </dd>
                  </div>
                  <div>
                    <dt>Projector path</dt>
                    <dd className="path-value" title={config.vision.projectionPath ?? ''}>
                      {config.vision.projectionPath ?? 'not found'}
                    </dd>
                  </div>
                  <div>
                    <dt>Model cache</dt>
                    <dd className="path-value" title={modelState?.cacheDirectory ?? ''}>
                      {modelState?.source ?? 'unknown'} · {modelState?.ready ? 'ready' : 'missing'} ·{' '}
                      {modelState?.cacheDirectory ?? 'not resolved'}
                    </dd>
                  </div>
                  <div>
                    <dt>App updates</dt>
                    <dd>
                      {updateState?.status ?? 'unknown'} · configured {updateState?.configured ? 'yes' : 'no'} ·
                      current v{updateState?.currentVersion ?? config.appVersion}
                      {updateState?.version ? ` → v${updateState.version}` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt>Sync</dt>
                    <dd>
                      {sync.configured ? 'configured' : 'not configured'} ·{' '}
                      {sync.signedIn ? 'signed in' : 'signed out'} · sync{' '}
                      {syncEnabled ? 'on' : 'off'}
                    </dd>
                  </div>
                  <div>
                    <dt>Local store</dt>
                    <dd>
                      {data.conversations.length} conversations · {data.messages.length} messages ·{' '}
                      {data.attachments.length} attachments · {data.runs.length} runs · save {saveState}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="settings-card">
                <h3>Recent model runs</h3>
                {recentRuns.length === 0 ? (
                  <p className="form-muted">No runs yet. Ask a question about an image to see timing and status here.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="runs-table">
                      <thead>
                        <tr>
                          <th scope="col">When</th>
                          <th scope="col">Model</th>
                          <th scope="col">Duration</th>
                          <th scope="col">Result</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentRuns.map((run) => (
                          <tr key={run.id}>
                            <td title={new Date(run.createdAt).toLocaleString()}>{formatClock(run.createdAt)}</td>
                            <td>{run.modelId}</td>
                            <td>{formatDuration(run.durationMs)}</td>
                            <td>
                              {run.success ? (
                                <span className="badge badge-local">OK</span>
                              ) : (
                                <span className="badge badge-danger">{run.errorCode ?? 'Failed'}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="form-note">
                  Diagnostics never include tokens, keys, questions, or image contents.
                  {data.attachments.length > 0
                    ? ` Local images total ${formatBytes(data.attachments.reduce((sum, item) => sum + item.fileSize, 0))} by metadata.`
                    : ''}
                </p>
              </section>
            </>
          ) : null}
        </div>
      </div>
    </Modal>
  )
}
