import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { autoUpdater } from 'electron-updater'
import type { AppUpdateStatePayload } from '../shared/ipc'

export interface UpdateManagerOptions {
  currentVersion: string
  isPackaged: boolean
  /** Optional generic update feed URL; overrides the packaged app-update.yml feed. */
  updateUrl?: string | null
  resourcesDir?: string | null
  broadcast?: (channel: string, payload: unknown) => void
}

function releaseNotesText(notes: unknown): string | null {
  if (typeof notes === 'string') return notes.slice(0, 4000)
  if (Array.isArray(notes)) {
    const joined = notes
      .map((entry) => {
        if (!entry || typeof entry !== 'object') return ''
        const item = entry as { version?: unknown; note?: unknown }
        return `${typeof item.version === 'string' ? `${item.version}: ` : ''}${typeof item.note === 'string' ? item.note : ''}`
      })
      .filter(Boolean)
      .join('\n')
    return joined ? joined.slice(0, 4000) : null
  }
  return null
}

/**
 * Desktop over-the-air updates through electron-updater.
 *
 * Only packaged builds with a configured feed can update: either the runtime
 * `AURA_UPDATE_URL` generic feed (HTTPS directory containing latest.yml and
 * installers) or the app-update.yml emitted by electron-builder's `publish`
 * config. The app shell is replaced, while the model cache in userData and the
 * local conversation store remain untouched.
 */
export class UpdateManager {
  private state: AppUpdateStatePayload
  private readonly broadcast: ((channel: string, payload: unknown) => void) | undefined

  constructor(options: UpdateManagerOptions) {
    this.broadcast = options.broadcast
    this.state = {
      enabled: false,
      configured: false,
      currentVersion: options.currentVersion,
      status: 'disabled',
      version: null,
      releaseName: null,
      releaseNotes: null,
      percent: null,
      transferred: null,
      total: null,
      message: null,
      detail: null,
      lastCheckedAt: null
    }

    if (!options.isPackaged) {
      this.state.message = 'Auto-update applies to packaged builds. Development builds run from source.'
      return
    }

    this.state.enabled = true
    const updateUrl = options.updateUrl?.trim() ?? ''
    if (updateUrl) {
      try {
        const parsed = new URL(updateUrl)
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          throw new Error('Update URL must use http(s)')
        }
        autoUpdater.setFeedURL({ provider: 'generic', url: updateUrl, channel: 'latest' })
        this.state.configured = true
      } catch (error) {
        this.state.status = 'error'
        this.state.message = 'The configured update URL is not valid.'
        this.state.detail = error instanceof Error ? error.message : String(error)
        return
      }
    } else if (options.resourcesDir && existsSync(join(options.resourcesDir, 'app-update.yml'))) {
      this.state.configured = true
    }

    if (!this.state.configured) {
      this.state.status = 'disabled'
      this.state.message =
        'No update feed is configured. Set AURA_UPDATE_URL or build with an electron-builder publish config.'
      return
    }

    this.state.status = 'idle'
    this.state.message = 'Automatic updates are configured for this build.'
    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = true
    autoUpdater.allowDowngrade = false

    autoUpdater.on('checking-for-update', () => {
      this.patch({ status: 'checking', message: 'Checking for updates…', percent: null, transferred: null, total: null })
    })
    autoUpdater.on('update-available', (info) => {
      this.patch({
        status: 'available',
        version: info.version ?? null,
        releaseName: info.releaseName ?? null,
        releaseNotes: releaseNotesText(info.releaseNotes),
        message: `LocalPilot Vision ${info.version} is available. Download it in the background, then restart to install.`,
        lastCheckedAt: new Date().toISOString()
      })
    })
    autoUpdater.on('update-not-available', () => {
      this.patch({
        status: 'not-available',
        version: null,
        releaseName: null,
        releaseNotes: null,
        message: 'LocalPilot Vision is up to date.',
        lastCheckedAt: new Date().toISOString()
      })
    })
    autoUpdater.on('download-progress', (progress) => {
      this.patch({
        status: 'downloading',
        percent: progress.percent,
        transferred: progress.transferred,
        total: progress.total,
        message: `Downloading update… ${Math.round(progress.percent)}%`
      })
    })
    autoUpdater.on('update-downloaded', (event) => {
      this.patch({
        status: 'downloaded',
        version: event.version ?? this.state.version,
        percent: 100,
        message: 'Update downloaded. Restart LocalPilot Vision to install it; conversations and the model cache are kept.',
        lastCheckedAt: new Date().toISOString()
      })
    })
    autoUpdater.on('error', (error) => {
      this.patch({
        status: 'error',
        message: 'Update failed. Check your internet connection or update server and try again.',
        detail: error instanceof Error ? error.message : String(error),
        lastCheckedAt: new Date().toISOString()
      })
    })
  }

  getState(): AppUpdateStatePayload {
    return { ...this.state }
  }

  private patch(partial: Partial<AppUpdateStatePayload>): void {
    this.state = { ...this.state, ...partial }
    this.broadcast?.('updates:state', this.getState())
  }

  async check(): Promise<AppUpdateStatePayload> {
    if (!this.state.enabled || !this.state.configured) return this.getState()
    if (this.state.status === 'checking' || this.state.status === 'downloading') return this.getState()
    this.patch({ status: 'checking', message: 'Checking for updates…', detail: null })
    try {
      await autoUpdater.checkForUpdates()
    } catch (error) {
      this.patch({
        status: 'error',
        message: 'Could not check for updates. Check your internet connection or update server and try again.',
        detail: error instanceof Error ? error.message : String(error),
        lastCheckedAt: new Date().toISOString()
      })
    }
    return this.getState()
  }

  async download(): Promise<AppUpdateStatePayload> {
    if (!this.state.enabled || !this.state.configured) return this.getState()
    if (this.state.status === 'downloaded' || this.state.status === 'downloading') return this.getState()
    if (this.state.status !== 'available') {
      await this.check()
    }
    if (this.state.status !== 'available') return this.getState()
    this.patch({ status: 'downloading', percent: 0, message: 'Starting update download…' })
    try {
      await autoUpdater.downloadUpdate()
    } catch (error) {
      this.patch({
        status: 'error',
        message: 'Could not download the update. Check your connection and try again.',
        detail: error instanceof Error ? error.message : String(error)
      })
    }
    return this.getState()
  }

  install(): void {
    if (!this.state.enabled || this.state.status !== 'downloaded') return
    // Closes the window, installs the downloaded build and relaunches it.
    setImmediate(() => {
      autoUpdater.quitAndInstall(false, true)
    })
  }

  /** Optional silent check shortly after launch (packaged + configured only). */
  scheduleAutoCheck(delayMs = 4000): void {
    if (!this.state.enabled || !this.state.configured) return
    if (process.env.AURA_AUTO_UPDATE_CHECK === '0') return
    const timer = setTimeout(() => {
      void this.check()
    }, delayMs)
    timer.unref?.()
  }
}
