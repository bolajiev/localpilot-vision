import { BrowserWindow, screen } from 'electron'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import type {
  QuickFollowUpPayload,
  QuickOverlayState,
  QuickOverlayUpdate,
  QuickPhase,
  QuickRetryPayload,
  QuickScanPayload,
  QuickUiState,
  ScreenObservation
} from '../shared/ipc'
import { observeScreen } from './capture'
import { copyTextAction } from './safe-actions'

export const QUICK_SCAN_QUESTION = 'Explain what is on this screen and what I should know.'
export const QUICK_SHORTCUT = 'CommandOrControl+Shift+Space'

const ORB_SIZE = 64
const POPUP_WIDTH = 436
const POPUP_MIN_HEIGHT = 180
const POPUP_MAX_HEIGHT = 720
const CAPTURE_HIDE_DELAY_MS = 180
const ORB_EDGE_MARGIN = 24

interface OrbPreferences {
  enabled: boolean
  x: number | null
  y: number | null
}

interface QuickAssistantOptions {
  preloadPath: string
  prefsFile: string
  loadSurface: (win: BrowserWindow, surface: 'orb' | 'popup') => void
  getMainWindow: () => BrowserWindow | null
  isTrayAvailable: () => boolean
  isEngineBusy: () => boolean
  cancelEngine: () => void
  showMainWindow: () => void
  onState: (state: QuickUiState) => void
  onOverlay: (state: QuickOverlayState) => void
  onScanCaptured: (payload: QuickScanPayload) => void
  onFollowUp: (payload: QuickFollowUpPayload) => void
  onRetry: (payload: QuickRetryPayload) => void
  onOpenConversation: (payload: { conversationId: string | null }) => void
}

function defaultOverlay(theme: 'dark' | 'light'): QuickOverlayState {
  return {
    phase: 'idle',
    question: null,
    text: '',
    sourceName: null,
    sourceType: null,
    capturedAt: null,
    reused: false,
    difference: 0,
    error: null,
    errorCode: null,
    conversationId: null,
    requestId: null,
    modelId: null,
    durationMs: null,
    startedAt: null,
    theme
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

function boundedString(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

function isQuickPhase(value: unknown): value is QuickPhase {
  return (
    value === 'idle' ||
    value === 'capturing' ||
    value === 'loading' ||
    value === 'streaming' ||
    value === 'complete' ||
    value === 'error'
  )
}

export class QuickAssistant {
  private orbWindow: BrowserWindow | null = null
  private popupWindow: BrowserWindow | null = null
  private orbReady: Promise<void> = Promise.resolve()
  private popupReady: Promise<void> = Promise.resolve()
  private prefs: OrbPreferences = { enabled: true, x: null, y: null }
  private orbVisible = false
  private popupVisible = false
  private appReady = false
  private captureInFlight = false
  private scanToken: string | null = null
  private overlay: QuickOverlayState = defaultOverlay('dark')
  private dragTimer: NodeJS.Timeout | null = null
  private dragStartBounds: { x: number; y: number } | null = null
  private dragStartCursor: { x: number; y: number } | null = null
  private popupHeight = 340
  private restoreMainOnClose = false
  private disposed = false

  constructor(private readonly options: QuickAssistantOptions) {
    this.loadPreferences()
  }

  private loadPreferences(): void {
    try {
      if (!existsSync(this.options.prefsFile)) return
      const raw = JSON.parse(readFileSync(this.options.prefsFile, 'utf8')) as Partial<OrbPreferences>
      this.prefs = {
        enabled: raw.enabled !== false,
        x: typeof raw.x === 'number' && Number.isFinite(raw.x) ? raw.x : null,
        y: typeof raw.y === 'number' && Number.isFinite(raw.y) ? raw.y : null
      }
    } catch {
      this.prefs = { enabled: true, x: null, y: null }
    }
  }

  private savePreferences(): void {
    try {
      mkdirSync(dirname(this.options.prefsFile), { recursive: true })
      const tmp = `${this.options.prefsFile}.tmp`
      writeFileSync(tmp, JSON.stringify(this.prefs, null, 2), { mode: 0o600 })
      renameSync(tmp, this.options.prefsFile)
    } catch {
      // Remembering the orb position is best-effort; the default position still works.
    }
  }

  createWindows(): void {
    if (!this.orbWindow || this.orbWindow.isDestroyed()) {
      const orb = new BrowserWindow({
        width: ORB_SIZE,
        height: ORB_SIZE,
        show: false,
        frame: false,
        transparent: true,
        backgroundColor: '#00000000',
        resizable: false,
        movable: true,
        minimizable: false,
        maximizable: false,
        fullscreenable: false,
        skipTaskbar: true,
        hasShadow: false,
        alwaysOnTop: true,
        title: 'LocalPilot Vision orb',
        webPreferences: {
          preload: this.options.preloadPath,
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          webSecurity: true,
          backgroundThrottling: false
        }
      })
      this.secureOverlayWindow(orb)
      orb.setAlwaysOnTop(true, 'floating')
      orb.setSkipTaskbar(true)
      orb.on('closed', () => {
        if (this.orbWindow === orb) {
          this.orbWindow = null
          this.orbVisible = false
        }
      })
      orb.on('hide', () => this.endOrbDrag())
      this.orbWindow = orb
      this.orbReady = new Promise<void>((resolve) => {
        orb.webContents.once('did-finish-load', () => resolve())
      })
      this.options.loadSurface(orb, 'orb')
      orb.once('ready-to-show', () => this.refreshOrbVisibility())
    }

    if (!this.popupWindow || this.popupWindow.isDestroyed()) {
      const popup = new BrowserWindow({
        width: POPUP_WIDTH,
        height: this.popupHeight,
        show: false,
        frame: false,
        transparent: true,
        backgroundColor: '#00000000',
        resizable: false,
        movable: false,
        minimizable: false,
        maximizable: false,
        fullscreenable: false,
        skipTaskbar: true,
        hasShadow: false,
        alwaysOnTop: true,
        title: 'LocalPilot Vision quick scan',
        webPreferences: {
          preload: this.options.preloadPath,
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          webSecurity: true,
          backgroundThrottling: false
        }
      })
      this.secureOverlayWindow(popup)
      popup.setAlwaysOnTop(true, 'floating')
      popup.setSkipTaskbar(true)
      popup.on('closed', () => {
        if (this.popupWindow === popup) {
          this.popupWindow = null
          this.popupVisible = false
        }
      })
      this.popupWindow = popup
      this.popupReady = new Promise<void>((resolve) => {
        popup.webContents.once('did-finish-load', () => resolve())
      })
      this.options.loadSurface(popup, 'popup')
    }
  }

  private secureOverlayWindow(win: BrowserWindow): void {
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', (event) => {
      event.preventDefault()
    })
    win.webContents.on('will-attach-webview', (event) => {
      event.preventDefault()
    })
  }

  dispose(): void {
    this.disposed = true
    if (this.dragTimer) {
      clearInterval(this.dragTimer)
      this.dragTimer = null
    }
    if (this.popupWindow && !this.popupWindow.isDestroyed()) this.popupWindow.destroy()
    if (this.orbWindow && !this.orbWindow.isDestroyed()) this.orbWindow.destroy()
    this.popupWindow = null
    this.orbWindow = null
  }

  setShortcutInfo(registered: boolean): void {
    this.shortcutRegistered = registered
    this.emitState()
  }

  private shortcutRegistered = false

  private shortcutLabel(): string {
    return process.platform === 'darwin' ? 'Cmd+Shift+Space' : 'Ctrl+Shift+Space'
  }

  getState(): QuickUiState {
    const main = this.options.getMainWindow()
    const mainWindowVisible = Boolean(main && !main.isDestroyed() && main.isVisible() && !main.isMinimized())
    const phase: QuickPhase = this.captureInFlight ? 'capturing' : this.overlay.phase
    const scanInFlight =
      this.captureInFlight || this.overlay.phase === 'loading' || this.overlay.phase === 'streaming'
    return {
      orbEnabled: this.prefs.enabled,
      orbVisible: this.orbVisible,
      popupVisible: this.popupVisible,
      scanInFlight,
      phase,
      shortcut: this.shortcutLabel(),
      shortcutRegistered: this.shortcutRegistered,
      trayAvailable: this.options.isTrayAvailable(),
      mainWindowVisible,
      appReady: this.appReady
    }
  }

  getOverlay(): QuickOverlayState {
    return { ...this.overlay }
  }

  private emitState(): void {
    if (this.disposed) return
    this.options.onState(this.getState())
  }

  private emitOverlay(): void {
    if (this.disposed) return
    this.options.onOverlay(this.getOverlay())
  }

  setAppReady(ready: boolean): void {
    if (this.appReady === ready) return
    this.appReady = ready
    this.refreshOrbVisibility()
    this.emitState()
  }

  syncMainWindowState(): void {
    if (this.disposed) return
    this.refreshOrbVisibility()
    this.emitState()
  }

  setOrbEnabled(enabled: boolean): QuickUiState {
    this.prefs.enabled = Boolean(enabled)
    this.savePreferences()
    this.refreshOrbVisibility()
    this.emitState()
    return this.getState()
  }

  refreshOrbVisibility(): void {
    if (this.disposed) return
    const main = this.options.getMainWindow()
    const mainForeground = Boolean(
      main && !main.isDestroyed() && main.isVisible() && !main.isMinimized() && main.isFocused()
    )
    const shouldShow =
      this.appReady &&
      this.prefs.enabled &&
      !this.popupVisible &&
      !this.captureInFlight &&
      !mainForeground
    const orb = this.orbWindow
    if (!orb || orb.isDestroyed()) return
    if (shouldShow) {
      if (!this.orbVisible) {
        this.clampOrbIntoDisplay()
        orb.showInactive()
        orb.setAlwaysOnTop(true, 'floating')
        this.orbVisible = true
        this.emitState()
      }
    } else if (this.orbVisible) {
      orb.hide()
      this.orbVisible = false
      this.emitState()
    }
  }

  private primaryWorkArea(): Electron.Rectangle {
    return screen.getPrimaryDisplay().workArea
  }

  private defaultOrbPosition(): { x: number; y: number } {
    const area = this.primaryWorkArea()
    return {
      x: area.x + area.width - ORB_SIZE - ORB_EDGE_MARGIN,
      y: area.y + area.height - ORB_SIZE - ORB_EDGE_MARGIN
    }
  }

  private orbPosition(): { x: number; y: number } {
    const orb = this.orbWindow
    if (orb && !orb.isDestroyed() && this.orbVisible) {
      const bounds = orb.getBounds()
      return { x: bounds.x, y: bounds.y }
    }
    if (this.prefs.x !== null && this.prefs.y !== null) return { x: this.prefs.x, y: this.prefs.y }
    return this.defaultOrbPosition()
  }

  private clampOrbIntoDisplay(): void {
    const orb = this.orbWindow
    if (!orb || orb.isDestroyed()) return
    const saved = this.prefs.x !== null && this.prefs.y !== null ? { x: this.prefs.x, y: this.prefs.y } : null
    const initial = saved ?? this.defaultOrbPosition()
    const display = screen.getDisplayMatching({
      x: initial.x,
      y: initial.y,
      width: ORB_SIZE,
      height: ORB_SIZE
    })
    const area = display.workArea
    const x = clamp(initial.x, area.x, area.x + area.width - ORB_SIZE)
    const y = clamp(initial.y, area.y, area.y + area.height - ORB_SIZE)
    orb.setBounds({ x, y, width: ORB_SIZE, height: ORB_SIZE })
  }

  beginOrbDrag(): void {
    const orb = this.orbWindow
    if (!orb || orb.isDestroyed()) return
    this.endOrbDrag()
    const bounds = orb.getBounds()
    this.dragStartBounds = { x: bounds.x, y: bounds.y }
    const cursor = screen.getCursorScreenPoint()
    this.dragStartCursor = { x: cursor.x, y: cursor.y }
    this.dragTimer = setInterval(() => {
      if (this.disposed || !this.orbWindow || this.orbWindow.isDestroyed()) return
      if (!this.dragStartBounds || !this.dragStartCursor) return
      const point = screen.getCursorScreenPoint()
      const nextX = this.dragStartBounds.x + (point.x - this.dragStartCursor.x)
      const nextY = this.dragStartBounds.y + (point.y - this.dragStartCursor.y)
      const display = screen.getDisplayMatching({
        x: nextX,
        y: nextY,
        width: ORB_SIZE,
        height: ORB_SIZE
      })
      const area = display.workArea
      this.orbWindow.setBounds({
        x: clamp(nextX, area.x, area.x + area.width - ORB_SIZE),
        y: clamp(nextY, area.y, area.y + area.height - ORB_SIZE),
        width: ORB_SIZE,
        height: ORB_SIZE
      })
    }, 16)
  }

  endOrbDrag(): void {
    if (this.dragTimer) {
      clearInterval(this.dragTimer)
      this.dragTimer = null
    }
    if (this.dragStartBounds) {
      const orb = this.orbWindow
      if (orb && !orb.isDestroyed()) {
        const bounds = orb.getBounds()
        this.prefs.x = bounds.x
        this.prefs.y = bounds.y
        this.savePreferences()
      }
    }
    this.dragStartBounds = null
    this.dragStartCursor = null
  }

  private positionPopup(): void {
    const popup = this.popupWindow
    if (!popup || popup.isDestroyed()) return
    const anchorPos = this.orbPosition()
    const anchor = {
      x: anchorPos.x,
      y: anchorPos.y,
      width: ORB_SIZE,
      height: ORB_SIZE
    }
    const display = screen.getDisplayMatching(anchor)
    const area = display.workArea
    const height = clamp(this.popupHeight, POPUP_MIN_HEIGHT, Math.min(POPUP_MAX_HEIGHT, area.height - 16))
    const anchoredRight = anchor.x + anchor.width / 2 > area.x + area.width / 2
    const rawX = anchoredRight ? anchor.x - POPUP_WIDTH - 12 : anchor.x + anchor.width + 12
    const rawY = anchor.y + anchor.height - height
    const x = clamp(rawX, area.x + 8, area.x + area.width - POPUP_WIDTH - 8)
    const y = clamp(rawY, area.y + 8, area.y + area.height - height - 8)
    popup.setBounds({ x, y, width: POPUP_WIDTH, height })
  }

  resizePopup(height: number): void {
    if (!Number.isFinite(height)) return
    this.popupHeight = clamp(Math.ceil(height), POPUP_MIN_HEIGHT, POPUP_MAX_HEIGHT)
    if (this.popupVisible) this.positionPopup()
  }

  private async showPopup(): Promise<void> {
    await this.popupReady.catch(() => undefined)
    if (this.disposed) return
    const popup = this.popupWindow
    if (!popup || popup.isDestroyed()) return
    this.popupVisible = true
    this.positionPopup()
    popup.show()
    popup.setAlwaysOnTop(true, 'floating')
    this.refreshOrbVisibility()
    this.emitOverlay()
    this.emitState()
  }

  private hidePopupWindow(): void {
    const popup = this.popupWindow
    if (popup && !popup.isDestroyed() && popup.isVisible()) popup.hide()
    this.popupVisible = false
  }

  private showPopupError(message: string, errorCode: string | null = null): void {
    this.overlay = {
      ...defaultOverlay(this.overlay.theme),
      phase: 'error',
      error: message,
      errorCode,
      startedAt: Date.now()
    }
    this.scanToken = null
    this.captureInFlight = false
    void this.showPopup()
  }

  async triggerScan(): Promise<QuickUiState> {
    if (this.disposed) return this.getState()
    if (this.captureInFlight || this.overlay.phase === 'loading' || this.overlay.phase === 'streaming') {
      return this.getState()
    }
    if (this.options.isEngineBusy()) {
      const main = this.options.getMainWindow()
      const mainForeground = Boolean(
        main && !main.isDestroyed() && main.isVisible() && !main.isMinimized() && main.isFocused()
      )
      if (!mainForeground) {
        this.showPopupError('Still finishing the last scan. Try again in a moment.')
      }
      return this.getState()
    }
    if (!this.appReady) {
      this.showPopupError('LocalPilot Vision is still opening. Try again in a moment.')
      return this.getState()
    }

    this.captureInFlight = true
    this.hidePopupWindow()
    this.scanToken = null
    if (this.orbWindow && !this.orbWindow.isDestroyed() && this.orbVisible) {
      this.orbWindow.hide()
      this.orbVisible = false
    }
    const main = this.options.getMainWindow()
    this.restoreMainOnClose = Boolean(
      main && !main.isDestroyed() && main.isVisible() && !main.isMinimized()
    )
    if (main && !main.isDestroyed() && main.isVisible()) main.hide()
    this.emitState()

    await sleep(CAPTURE_HIDE_DELAY_MS)
    if (this.disposed) return this.getState()

    let observation: ScreenObservation
    try {
      observation = await observeScreen(undefined, { force: false })
    } catch (error) {
      const message =
        error && typeof error === 'object' && 'userMessage' in error
          ? String((error as { userMessage?: unknown }).userMessage)
          : error instanceof Error
            ? error.message
            : 'That screen could not be captured. Try again.'
      this.showPopupError(message || 'That screen could not be captured. Try again.')
      return this.getState()
    }

    this.captureInFlight = false
    const scanId = crypto.randomUUID()
    const startedAt = Date.now()
    this.scanToken = scanId
    this.overlay = {
      ...defaultOverlay(this.overlay.theme),
      phase: 'loading',
      question: QUICK_SCAN_QUESTION,
      sourceName: observation.sourceName,
      sourceType: observation.sourceType,
      capturedAt: observation.capture.capturedAt,
      reused: observation.reused,
      difference: observation.difference,
      startedAt
    }
    await this.showPopup()
    this.options.onScanCaptured({
      scanId,
      observation,
      question: QUICK_SCAN_QUESTION,
      startedAt
    })
    return this.getState()
  }

  claimScan(scanId: string): boolean {
    return this.popupVisible && Boolean(scanId) && this.scanToken === scanId
  }

  updateOverlay(patch: QuickOverlayUpdate): void {
    if (!patch || typeof patch !== 'object') return
    if (patch.theme === 'dark' || patch.theme === 'light') this.overlay.theme = patch.theme
    if (!this.popupVisible) return
    const next: QuickOverlayState = { ...this.overlay }
    if (isQuickPhase(patch.phase)) next.phase = patch.phase
    if ('question' in patch) next.question = typeof patch.question === 'string' ? patch.question.slice(0, 4000) : null
    if ('text' in patch) next.text = boundedString(patch.text, 120_000)
    if ('error' in patch) next.error = typeof patch.error === 'string' && patch.error ? patch.error.slice(0, 2000) : null
    if ('errorCode' in patch) next.errorCode = typeof patch.errorCode === 'string' ? patch.errorCode.slice(0, 80) : null
    if ('conversationId' in patch) {
      next.conversationId = typeof patch.conversationId === 'string' ? patch.conversationId.slice(0, 120) : null
    }
    if ('requestId' in patch) next.requestId = typeof patch.requestId === 'string' ? patch.requestId.slice(0, 120) : null
    if ('modelId' in patch) next.modelId = typeof patch.modelId === 'string' ? patch.modelId.slice(0, 120) : null
    if ('durationMs' in patch) {
      next.durationMs =
        typeof patch.durationMs === 'number' && Number.isFinite(patch.durationMs) && patch.durationMs >= 0
          ? Math.round(patch.durationMs)
          : null
    }
    if ('startedAt' in patch) {
      next.startedAt =
        typeof patch.startedAt === 'number' && Number.isFinite(patch.startedAt) ? patch.startedAt : null
    }
    const phaseChanged = next.phase !== this.overlay.phase
    this.overlay = next
    if (next.phase === 'complete' || next.phase === 'error' || next.phase === 'idle') this.scanToken = null
    this.emitOverlay()
    if (phaseChanged) this.emitState()
  }

  async collapse(): Promise<QuickUiState> {
    const hadPopup = this.popupVisible
    const wasRunning =
      this.popupVisible &&
      (this.overlay.phase === 'capturing' || this.overlay.phase === 'loading' || this.overlay.phase === 'streaming')
    const hadScan = this.scanToken !== null
    this.scanToken = null
    this.hidePopupWindow()
    if (wasRunning || hadScan) this.options.cancelEngine()
    if (this.popupVisible) return this.getState()
    this.overlay = defaultOverlay(this.overlay.theme)
    const shouldRestoreMain = hadPopup && this.restoreMainOnClose
    this.restoreMainOnClose = false
    if (shouldRestoreMain) {
      this.emitOverlay()
      this.options.showMainWindow()
    } else {
      this.refreshOrbVisibility()
      this.emitOverlay()
      this.emitState()
    }
    return this.getState()
  }

  retry(): void {
    if (!this.popupVisible) return
    if (this.overlay.phase === 'loading' || this.overlay.phase === 'streaming') return
    const conversationId = this.overlay.conversationId
    this.overlay = {
      ...this.overlay,
      phase: 'loading',
      text: '',
      error: null,
      errorCode: null,
      modelId: null,
      durationMs: null,
      startedAt: Date.now()
    }
    this.emitOverlay()
    this.emitState()
    this.options.onRetry({ conversationId })
  }

  ask(rawQuestion: unknown): void {
    if (!this.popupVisible) return
    if (this.overlay.phase === 'loading' || this.overlay.phase === 'streaming') return
    const question = typeof rawQuestion === 'string' ? rawQuestion.trim() : ''
    const conversationId = this.overlay.conversationId
    if (!question || question.length > 4000 || !conversationId) return
    const startedAt = Date.now()
    this.overlay = {
      ...this.overlay,
      phase: 'loading',
      text: '',
      question,
      error: null,
      errorCode: null,
      requestId: null,
      modelId: null,
      durationMs: null,
      startedAt
    }
    this.emitOverlay()
    this.emitState()
    this.options.onFollowUp({ conversationId, question })
  }

  openInApp(): void {
    const conversationId = this.overlay.conversationId
    this.restoreMainOnClose = false
    if (this.popupVisible) {
      const wasRunning = this.overlay.phase === 'loading' || this.overlay.phase === 'streaming'
      this.scanToken = null
      this.hidePopupWindow()
      if (wasRunning) this.options.cancelEngine()
      this.overlay = defaultOverlay(this.overlay.theme)
      this.emitOverlay()
    }
    this.options.showMainWindow()
    this.refreshOrbVisibility()
    this.options.onOpenConversation({ conversationId })
    this.emitState()
  }

  copy(text: unknown): void {
    const content = boundedString(text, 100_000)
    copyTextAction(content)
  }

  async setPopupHeightFromRenderer(height: unknown): Promise<void> {
    if (typeof height === 'number' && Number.isFinite(height)) this.resizePopup(height)
  }

  focusPopupIfVisible(): void {
    if (!this.popupVisible) return
    const popup = this.popupWindow
    if (popup && !popup.isDestroyed()) popup.focus()
  }

  getPopupWindow(): BrowserWindow | null {
    return this.popupWindow
  }

  getOrbWindow(): BrowserWindow | null {
    return this.orbWindow
  }

  async ensurePopupLoaded(): Promise<void> {
    await this.popupReady.catch(() => undefined)
  }

  getPopupHeight(): number {
    return this.popupHeight
  }
}
