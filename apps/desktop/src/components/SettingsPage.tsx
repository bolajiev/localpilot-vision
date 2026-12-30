import { useState } from 'react'
import type { LocalStoreData } from '../../electron/shared/ipc'
import type { AppConfig } from '../../electron/shared/ipc'
import type { AppUpdatesController, ModelsController } from '../hooks/useRuntime'
import type { SyncController } from '../hooks/useSync'
import type { VisionController } from '../hooks/useVision'
import { getErrorInfo } from '../lib/format'
import type { SettingsTab, ToastKind } from '../types'
import { Icon } from './Icons'
import { Reveal } from './motion'

interface SettingsPageProps {
  config: AppConfig
  data: LocalStoreData
  update: (updater: (previous: LocalStoreData) => LocalStoreData) => LocalStoreData | null
  sync: SyncController
  vision: VisionController
  models: ModelsController
  updates: AppUpdatesController
  quickState: { orbEnabled: boolean; shortcut: string; shortcutRegistered?: boolean } | null
  handoffCount: number
  onToggleOrb: () => void
  onOpenPair: () => void
  onOpenInbox: () => void
  onClearAll: () => void
  onOpenActivity: () => void
  onOpenAdvanced: (tab: SettingsTab) => void
  pushToast: (kind: ToastKind, message: string) => void
}

export function SettingsPage({
  config,
  data,
  update,
  sync,
  vision,
  models,
  updates,
  quickState,
  handoffCount,
  onToggleOrb,
  onOpenPair,
  onOpenInbox,
  onClearAll,
  onOpenActivity,
  onOpenAdvanced,
  pushToast
}: SettingsPageProps) {
  const [modelBusy, setModelBusy] = useState(false)
  const [checkBusy, setCheckBusy] = useState(false)
  const [updateBusy, setUpdateBusy] = useState(false)

  const modelState = models.state
  const downloading = Boolean(modelState?.downloading)
  const modelCached = Boolean(modelState?.ready)
  const modelReady = vision.ready || vision.status?.phase === 'ready'
  const orbOn = quickState?.orbEnabled ?? true
  const shortcut = quickState?.shortcut ?? 'Ctrl+Shift+Space'
  const syncEnabled = data.settings.syncEnabled
  const phoneShort = sync.configured && sync.signedIn ? 'Linked on this account' : sync.configured ? 'Signed out' : 'Not paired'

  const handleModel = async () => {
    setModelBusy(true)
    try {
      if (modelCached) {
        const ok = await vision.prepare()
        pushToast(ok ? 'success' : 'error', ok ? `${config.vision.modelId} is ready locally.` : vision.prepareError ?? 'The local model could not be loaded.')
      } else {
        const ok = await models.download()
        pushToast(ok ? 'success' : 'error', ok ? `${config.vision.modelId} is cached on this computer.` : models.error ?? 'The local model could not be downloaded.')
      }
    } catch (error) {
      pushToast('error', getErrorInfo(error).message)
    } finally {
      setModelBusy(false)
    }
  }

  const toggleSync = () => {
    const next = !syncEnabled
    update((previous) => ({ ...previous, settings: { ...previous.settings, syncEnabled: next } }))
    pushToast(
      'success',
      next
        ? 'Text sync is on. Images stay local unless you share them individually.'
        : 'Sync paused. Your work is still saved locally on this computer.'
    )
  }

  const handleCheck = async () => {
    setCheckBusy(true)
    try {
      const ok = await vision.prepare()
      pushToast(ok ? 'success' : 'error', ok ? `${config.vision.modelId} responds locally.` : vision.prepareError ?? 'The local model is not available.')
    } finally {
      setCheckBusy(false)
    }
  }

  const updateStatus = updates.state?.status
  let versionDetail = config.appVersion
  if (updateStatus === 'available' && updates.state?.version) versionDetail = `${config.appVersion} · ${updates.state.version} available`
  else if (updateStatus === 'downloaded' && updates.state?.version) versionDetail = `${config.appVersion} · ready to install`
  else if (updateStatus === 'not-available') versionDetail = `${config.appVersion} · up to date`
  else if (updateStatus === 'error') versionDetail = `${config.appVersion} · update check failed`

  const handleUpdates = async () => {
    if (updateStatus === 'downloaded') {
      setUpdateBusy(true)
      try {
        await updates.install()
      } catch (error) {
        pushToast('error', getErrorInfo(error).message)
      } finally {
        setUpdateBusy(false)
      }
      return
    }
    if (updateStatus === 'available') {
      setUpdateBusy(true)
      try {
        await updates.download()
        pushToast('success', 'Update downloaded. Restart & install when ready.')
      } catch (error) {
        pushToast('error', getErrorInfo(error).message)
      } finally {
        setUpdateBusy(false)
      }
      return
    }
    setUpdateBusy(true)
    try {
      await updates.check()
      pushToast('info', 'Checked for app updates.')
    } finally {
      setUpdateBusy(false)
    }
  }

  const updateLabel =
    updateStatus === 'downloaded' ? 'Restart & install' : updateStatus === 'available' ? 'Download update' : 'Check for updates'

  return (
    <div className="v2-view v2-settings">
      <Reveal className="v2-settings-grid">
        <section className="v2-settings-card" aria-label="Local AI">
          <div className="v2-settings-card-head">
            <span className="v2-settings-icon" aria-hidden="true">
              <Icon name="chip" size={21} />
            </span>
            <h2>Local AI</h2>
          </div>
          <div className="v2-settings-row">
            <span className="v2-settings-copy">
              <strong>Model</strong>
              <small>
                {config.vision.modelId} ·{' '}
                {downloading ? 'downloading' : modelReady ? 'ready' : modelCached ? 'cached' : 'not cached'}
              </small>
            </span>
            <button
              type="button"
              className="v2-pill-btn"
              onClick={() => void handleModel()}
              disabled={modelBusy || downloading}
            >
              {modelBusy || downloading ? 'Working…' : modelCached ? 'Re-download' : 'Download'}
            </button>
          </div>
          <div className="v2-settings-row">
            <span className="v2-settings-copy">
              <strong>Quick scan shortcut</strong>
              <small>{shortcut}</small>
            </span>
            <button
              type="button"
              className="v2-pill-btn"
              onClick={() =>
                pushToast(
                  'info',
                  quickState?.shortcutRegistered === false
                    ? `${shortcut} is in use by another app; use the orb or tray instead.`
                    : `Quick scan shortcut is ${shortcut} in this build.`
                )
              }
            >
              Change
            </button>
          </div>
          <div className="v2-settings-row">
            <span className="v2-settings-copy">
              <strong>Screen orb</strong>
              <small>Floating, always on top</small>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={orbOn}
              aria-label="Screen orb"
              className={`v2-switch${orbOn ? ' is-on' : ''}`}
              onClick={onToggleOrb}
              disabled={!quickState}
            >
              <span />
            </button>
          </div>
        </section>

        <section className="v2-settings-card" aria-label="Sync">
          <div className="v2-settings-card-head">
            <span className="v2-settings-icon" aria-hidden="true">
              <Icon name="sync" size={21} />
            </span>
            <h2>Sync</h2>
          </div>
          <div className="v2-settings-row">
            <span className="v2-settings-copy">
              <strong>Phone link</strong>
              <small>{phoneShort}</small>
            </span>
            <button type="button" className="v2-pill-btn is-primary" onClick={onOpenPair}>
              {sync.configured && sync.signedIn ? 'Link phone' : 'Pair phone'}
            </button>
          </div>
          <div className="v2-settings-row">
            <span className="v2-settings-copy">
              <strong>Sync sessions</strong>
              <small>Text only</small>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={syncEnabled}
              aria-label="Sync sessions"
              className={`v2-switch${syncEnabled ? ' is-on' : ''}`}
              onClick={toggleSync}
            >
              <span />
            </button>
          </div>
          <div className="v2-settings-row">
            <span className="v2-settings-copy">
              <strong>Send images</strong>
              <small>Asks for approval every time</small>
            </span>
            <span className="v2-chip">Ask first</span>
          </div>
          <div className="v2-settings-row">
            <span className="v2-settings-copy">
              <strong>Handoff inbox</strong>
              <small>{handoffCount > 0 ? `${handoffCount} waiting from your phone` : 'From your phone'}</small>
            </span>
            <button type="button" className="v2-pill-btn" onClick={onOpenInbox}>
              Open
            </button>
          </div>
        </section>

        <section className="v2-settings-card" aria-label="Privacy">
          <div className="v2-settings-card-head">
            <span className="v2-settings-icon" aria-hidden="true">
              <Icon name="lock" size={21} />
            </span>
            <h2>Privacy</h2>
          </div>
          <div className="v2-settings-row">
            <span className="v2-settings-copy">
              <strong>Processing</strong>
              <small>On this computer only</small>
            </span>
            <span className="v2-chip v2-chip-local">
              <span className="v2-status-dot" />
              Local
            </span>
          </div>
          <div className="v2-settings-row">
            <span className="v2-settings-copy">
              <strong>Stored scans</strong>
              <small>History and photos</small>
            </span>
            <button type="button" className="v2-pill-btn is-danger-text" onClick={onClearAll}>
              Clear all
            </button>
          </div>
          <div className="v2-settings-row">
            <span className="v2-settings-copy">
              <strong>Actions</strong>
              <small>Copy and save only. Nothing is run.</small>
            </span>
            <span className="v2-chip">Safe</span>
          </div>
        </section>

        <section className="v2-settings-card" aria-label="Diagnostics">
          <div className="v2-settings-card-head">
            <span className="v2-settings-icon" aria-hidden="true">
              <Icon name="info" size={21} />
            </span>
            <h2>Diagnostics</h2>
          </div>
          <div className="v2-settings-row">
            <span className="v2-settings-copy">
              <strong>Model check</strong>
              <small>Test that the model responds</small>
            </span>
            <button
              type="button"
              className="v2-pill-btn"
              onClick={() => void handleCheck()}
              disabled={checkBusy}
            >
              {checkBusy ? 'Checking…' : 'Run check'}
            </button>
          </div>
          <div className="v2-settings-row">
            <span className="v2-settings-copy">
              <strong>Logs</strong>
              <small>Events from this computer</small>
            </span>
            <button type="button" className="v2-pill-btn" onClick={onOpenActivity}>
              Open
            </button>
          </div>
          <div className="v2-settings-row">
            <span className="v2-settings-copy">
              <strong>Version</strong>
              <small title={versionDetail}>{versionDetail}</small>
            </span>
            <button
              type="button"
              className="v2-pill-btn"
              onClick={() => void handleUpdates()}
              disabled={updateBusy || !updates.state?.enabled}
              title={updates.state?.enabled ? undefined : 'Update checks are available in packaged builds'}
            >
              {updateBusy ? 'Working…' : updateLabel}
            </button>
          </div>
        </section>
      </Reveal>
      <div className="v2-settings-foot">
        <button type="button" className="v2-link-btn" onClick={() => onOpenAdvanced('sync')}>
          Sync setup, account & advanced diagnostics…
        </button>
      </div>
    </div>
  )
}
