import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppConfig, QuickUiState } from '../electron/shared/ipc'
import { ConfirmDialog } from './components/ConfirmDialog'
import { HandoffInboxModal } from './components/HandoffInboxModal'
import { ApertureMark, Icon } from './components/Icons'
import { PairDeviceModal } from './components/PairDeviceModal'
import { SettingsModal } from './components/SettingsModal'
import { Toasts } from './components/Toasts'
import { useLocalStore } from './hooks/useLocalStore'
import { useAppUpdates, useModelManager } from './hooks/useRuntime'
import { useSync } from './hooks/useSync'
import { useVision } from './hooks/useVision'
import { formatBytes, getErrorInfo } from './lib/format'
import type { SettingsTab, ToastItem, ToastKind } from './types'

function progressPercent(progress: { percent: number } | null | undefined): number | null {
  if (!progress || typeof progress.percent !== 'number') return null
  return Math.max(0, Math.min(100, progress.percent))
}

export function SetupApp() {
  const { data, dataRef, update, saveState, loadError } = useLocalStore()
  const vision = useVision()
  const models = useModelManager()
  const updates = useAppUpdates()
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [configError, setConfigError] = useState<string | null>(null)
  const [quickState, setQuickState] = useState<QuickUiState | null>(null)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const toastTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const [showPair, setShowPair] = useState(false)
  const [showInbox, setShowInbox] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [advancedTab, setAdvancedTab] = useState<SettingsTab>('sync')
  const [showClear, setShowClear] = useState(false)
  const [modelBusy, setModelBusy] = useState(false)
  const [finishing, setFinishing] = useState(false)

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimers.current.get(id)
    if (timer) clearTimeout(timer)
    toastTimers.current.delete(id)
    setToasts((previous) => previous.filter((toast) => toast.id !== id))
  }, [])

  const pushToast = useCallback(
    (kind: ToastKind, message: string) => {
      const id = crypto.randomUUID()
      setToasts((previous) => [...previous.slice(-3), { id, kind, message }])
      const timer = setTimeout(() => dismissToast(id), kind === 'error' || kind === 'warning' ? 6000 : 4000)
      toastTimers.current.set(id, timer)
    },
    [dismissToast]
  )

  useEffect(() => {
    document.title = 'LocalPilot Vision — Setup & Settings'
  }, [])

  useEffect(() => {
    const timers = toastTimers.current
    return () => {
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    }
  }, [])

  const sync = useSync({ config, data, update, dataRef, pushToast })

  useEffect(() => {
    let active = true
    window.aura
      .getConfig()
      .then((loaded) => {
        if (active) setConfig(loaded)
      })
      .catch((error: unknown) => {
        if (active) setConfigError(getErrorInfo(error).message)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    window.aura.quick
      .getState()
      .then((state) => {
        if (active) setQuickState(state)
      })
      .catch(() => undefined)
    const off = window.aura.quick.onState((state) => {
      if (active) setQuickState(state)
    })
    return () => {
      active = false
      off()
    }
  }, [])

  const onboarded = Boolean(data?.settings.onboarded)
  const modelState = models.state
  const downloading = Boolean(modelState?.downloading)
  const cached = Boolean(modelState?.ready)
  const modelLoading = vision.status?.phase === 'loading'
  const modelError = models.error || vision.prepareError || (vision.status?.phase === 'error' && vision.status.errorCode ? vision.status.message : null)
  const downloadProgress = progressPercent(modelState?.progress)
  const handoffCount = sync.handoffs.filter(
    (handoff) => handoff.status === 'pending' || handoff.status === 'available'
  ).length
  const orbEnabled = quickState?.orbEnabled ?? false

  const handleModel = async () => {
    if (modelBusy || downloading) return
    setModelBusy(true)
    try {
      if (!cached) {
        const ok = await models.download()
        pushToast(
          ok ? 'success' : 'error',
          ok ? 'Model files are cached locally. It is warming up now.' : models.error ?? 'The model could not be downloaded.'
        )
      } else {
        const ok = await vision.prepare()
        pushToast(
          ok ? 'success' : 'error',
          ok ? 'Model check passed. It is ready for instant captures.' : vision.prepareError ?? 'The model could not be loaded.'
        )
      }
    } catch (error) {
      pushToast('error', getErrorInfo(error).message)
    } finally {
      setModelBusy(false)
    }
  }

  const toggleOrb = async () => {
    try {
      const next = await window.aura.quick.setOrbEnabled(!orbEnabled)
      setQuickState(next)
      pushToast('success', next.orbEnabled ? 'Floating orb is on. Drag it anywhere.' : 'Floating orb is off. Use the tray or hotkey.')
    } catch (error) {
      pushToast('error', getErrorInfo(error).message)
    }
  }

  const finish = async () => {
    if (finishing) return
    setFinishing(true)
    try {
      await window.aura.setup.finish()
    } catch (error) {
      pushToast('error', getErrorInfo(error).message)
      setFinishing(false)
    }
  }

  const checkUpdates = async () => {
    try {
      await updates.check()
      pushToast('info', 'Checked for app updates.')
    } catch (error) {
      pushToast('error', getErrorInfo(error).message)
    }
  }

  const clearAll = async () => {
    try {
      await window.aura.clearLocalData()
      setShowClear(false)
      window.location.reload()
    } catch (error) {
      pushToast('error', getErrorInfo(error).message)
    }
  }

  if (configError && !config) {
    return (
      <div className="setup-shell setup-centered">
        <div className="setup-card setup-error-card" role="alert">
          <Icon name="alert" size={24} />
          <h1>LocalPilot Vision could not start</h1>
          <p>{configError}</p>
        </div>
      </div>
    )
  }

  if (!data || !config) {
    return (
      <div className="setup-shell setup-centered">
        <div className="setup-loading" role="status">
          <ApertureMark size={46} />
          <span className="spinner" aria-hidden="true" />
          Opening setup…
        </div>
      </div>
    )
  }

  const modelPhaseText = vision.ready
    ? `Ready · ${vision.status?.device ?? 'local'}`
    : modelLoading
      ? 'Warming up the local model…'
      : cached
        ? 'Cached · ready to load'
        : 'Not downloaded yet'
  const modelDetail = modelState?.modelId ?? config.vision.modelId

  return (
    <div className="setup-shell">
      <header className="setup-head">
        <div className="setup-brand">
          <ApertureMark size={30} />
          <div>
            <strong>LocalPilot Vision</strong>
            <span>Setup &amp; settings</span>
          </div>
        </div>
        <span className="setup-pill">
          <Icon name="lock" size={13} />
          Runs on this computer
        </span>
      </header>

      <main className="setup-main">
        <div className="setup-intro">
          <h1>{onboarded ? 'Ready when you need it.' : 'Set up LocalPilot Vision'}</h1>
          <p>
            Runs quietly from your tray. Press <kbd>Ctrl+Shift+Space</kbd> over any app to open the tiny capture bar.
          </p>
        </div>

        <section className="setup-card setup-model-card" aria-label="Local AI">
          <div className="setup-card-head">
            <span className="setup-card-icon" aria-hidden="true">
              <Icon name="chip" size={21} />
            </span>
            <div>
              <h2>Local AI</h2>
              <p>One model, kept warm in the background so captures never wait to load it.</p>
            </div>
            <span className={`setup-status${vision.ready ? ' is-ready' : modelError ? ' is-error' : ''}`}>
              <span className="setup-status-dot" />
              {vision.ready ? 'Ready' : downloading ? 'Downloading' : modelLoading ? 'Loading' : cached ? 'Cached' : 'Not set up'}
            </span>
          </div>

          <div className="setup-model-body">
            <div className="setup-model-copy">
              <strong>{modelDetail}</strong>
              <span>{modelPhaseText}</span>
              {vision.status?.message ? <small>{vision.status.message}</small> : null}
              {downloading && downloadProgress !== null ? (
                <div className="setup-progress" aria-label="Model download progress">
                  <div className="setup-progress-track">
                    <div className="setup-progress-fill" style={{ width: `${downloadProgress}%` }} />
                  </div>
                  <span>{Math.round(downloadProgress)}%</span>
                </div>
              ) : null}
              {modelError ? (
                <small className="setup-inline-error" role="alert">
                  {modelError}
                </small>
              ) : null}
              {cached ? (
                <small className="setup-muted">
                  {formatBytes(modelState?.cachedBytes ?? 0)} cached in app data · reused across updates
                </small>
              ) : (
                <small className="setup-muted">
                  Downloads once ({formatBytes(modelState?.totalBytes ?? 0)}) and stays local.
                </small>
              )}
            </div>
            <div className="setup-model-actions">
              {downloading ? (
                <>
                  <button type="button" className="setup-btn" onClick={() => void models.cancel()}>
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="setup-btn is-primary"
                  onClick={() => void handleModel()}
                  disabled={modelBusy || modelLoading}
                >
                  {modelBusy || modelLoading ? 'Working…' : cached ? (vision.ready ? 'Run model check' : 'Load & check') : 'Download model'}
                </button>
              )}
            </div>
          </div>
        </section>

        <div className="setup-grid">
          <section className="setup-card" aria-label="How it works">
            <div className="setup-card-title">
              <span className="setup-card-icon" aria-hidden="true">
                <Icon name="scan" size={20} />
              </span>
              <h2>Capture from anywhere</h2>
            </div>
            <ul className="setup-list">
              <li>
                <span className="setup-list-icon">
                  <Icon name="command" size={16} />
                </span>
                <span>
                  <strong>Hotkey</strong>
                  <small>Press Ctrl+Shift+Space in any app, or click the tray icon.</small>
                </span>
                <kbd>Ctrl+Shift+Space</kbd>
              </li>
              <li>
                <span className="setup-list-icon">
                  <Icon name="crop" size={16} />
                </span>
                <span>
                  <strong>Capture bar</strong>
                  <small>Whole screen, window, cropped area or an image file. It waits for your question.</small>
                </span>
              </li>
              <li>
                <span className="setup-list-icon">
                  <Icon name="orb" size={16} />
                </span>
                <span>
                  <strong>Floating orb</strong>
                  <small>Optional. Off by default; turn it on to keep a small capture button over your apps.</small>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={orbEnabled}
                  aria-label="Floating orb"
                  className={`setup-switch${orbEnabled ? ' is-on' : ''}`}
                  onClick={() => void toggleOrb()}
                  disabled={!quickState}
                >
                  <span />
                </button>
              </li>
            </ul>
          </section>

          <section className="setup-card" aria-label="Phone link">
            <div className="setup-card-title">
              <span className="setup-card-icon" aria-hidden="true">
                <Icon name="phone" size={20} />
              </span>
              <h2>Phone link <small>optional</small></h2>
            </div>
            <p className="setup-card-copy">
              Pair your phone to send sessions to this computer. Text and handoffs stay optional; images are only shared when you approve.
            </p>
            <div className="setup-link-status">
              <span>
                <strong>{sync.configured && sync.signedIn ? 'Linked on this account' : sync.configured ? 'Signed out' : 'Not paired'}</strong>
                <small>{sync.configured ? 'Desktop link is configured' : 'Local-only mode works without an account'}</small>
              </span>
              {handoffCount > 0 ? <span className="setup-count">{handoffCount} waiting</span> : null}
            </div>
            <div className="setup-actions-row">
              <button type="button" className="setup-btn is-primary" onClick={() => setShowPair(true)}>
                {sync.configured && sync.signedIn ? 'Pair phone' : 'Set up pairing'}
              </button>
              <button type="button" className="setup-btn" onClick={() => setShowInbox(true)}>
                Handoff inbox
              </button>
            </div>
            <button
              type="button"
              className="setup-link-btn"
              onClick={() => {
                setAdvancedTab('sync')
                setShowAdvanced(true)
              }}
            >
              Sync setup, account &amp; advanced settings…
            </button>
          </section>
        </div>

        <footer className="setup-foot">
          <span>
            LocalPilot Vision {config.appVersion} · {saveState === 'saving' ? 'Saving…' : 'Saved locally'} · data never leaves this PC unless you share it
          </span>
          <div className="setup-foot-actions">
            <button type="button" className="setup-link-btn" onClick={() => void checkUpdates()}>
              Check for updates
            </button>
            <button type="button" className="setup-link-btn is-danger" onClick={() => setShowClear(true)}>
              Clear scans &amp; photos
            </button>
            <button type="button" className="setup-btn is-primary" onClick={() => void finish()} disabled={finishing}>
              {finishing ? 'Closing…' : onboarded ? 'Close setup' : 'Finish setup'}
            </button>
          </div>
        </footer>
      </main>

      <Toasts toasts={toasts} onDismiss={dismissToast} />

      {showPair ? (
        <PairDeviceModal
          sync={sync}
          config={config}
          currentDeviceId={data.deviceId}
          onClose={() => setShowPair(false)}
          onOpenSettings={() => {
            setShowPair(false)
            setAdvancedTab('sync')
            setShowAdvanced(true)
          }}
        />
      ) : null}

      {showInbox ? (
        <HandoffInboxModal
          sync={sync}
          onClose={() => setShowInbox(false)}
          onOpenConversation={() => {
            setShowInbox(false)
            pushToast('success', 'Handoff saved. Open it from the tray recent scans.')
          }}
          onOpenSyncSettings={() => {
            setShowInbox(false)
            setAdvancedTab('sync')
            setShowAdvanced(true)
          }}
        />
      ) : null}

      {showAdvanced ? (
        <SettingsModal
          config={config}
          data={data}
          update={update}
          sync={sync}
          vision={vision}
          models={models}
          updates={updates}
          initialTab={advancedTab}
          onClose={() => setShowAdvanced(false)}
          onOpenPair={() => {
            setShowAdvanced(false)
            setShowPair(true)
          }}
          onOpenInbox={() => {
            setShowAdvanced(false)
            setShowInbox(true)
          }}
          onRequestClearData={() => setShowClear(true)}
          pushToast={pushToast}
          saveState={saveState}
          loadError={loadError}
          syncServiceUrl={sync.serviceUrl}
        />
      ) : null}

      {showClear ? (
        <ConfirmDialog
          title="Clear all scans?"
          confirmLabel="Clear all"
          tone="danger"
          onCancel={() => setShowClear(false)}
          onConfirm={clearAll}
        >
          <p>This removes every session and photo stored on this computer. You cannot undo it.</p>
        </ConfirmDialog>
      ) : null}
    </div>
  )
}
