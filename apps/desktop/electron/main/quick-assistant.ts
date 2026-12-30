import { BrowserWindow, screen } from 'electron'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import type {
  QuickContextPayload,
  QuickFollowUpPayload,
  QuickOverlayState,
  QuickOverlayTurn,
  QuickOverlayUpdate,
  QuickPhase,
  QuickRetryPayload,
  QuickScanPayload,
  QuickUiState,
  ScreenObservation
} from '../shared/ipc'
import { DEFAULT_QUICK_SCAN_QUESTION } from '../shared/ipc'
import { observeScreen } from './capture'
import {
  applyQuickOverlayUpdate,
  cloneQuickOverlay,
  createQuickOverlay,
  loadingQuickTurn
} from './quick-overlay'
import { copyTextAction } from './safe-actions'

export const QUICK_SCAN_QUESTION = DEFAULT_QUICK_SCAN_QUESTION
export const QUICK_SHORTCUT = 'CommandOrControl+Shift+Space'

const ORB_SIZE = 64
const POPUP_WIDTH = 436
const POPUP_MIN_HEIGHT = 180
const POPUP_MAX_HEIGHT = 720
const CAPTURE_HIDE_DELAY_MS = 180
const SCAN_HANDOFF_DELAY_MS = 40
const ORB_EDGE_MARGIN = 24

interface QuickPreferences {
  enabled: boolean
  x: number | null
  y: number | null
  popupX: number | null
  popupY: number | null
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
  onContext: (payload: QuickContextPayload) => void
  onScanCaptured: (payload: QuickScanPayload) => void
  onFollowUp: (payload: QuickFollowUpPayload) => void
  onRetry: (payload: QuickRetryPayload) => void
  onOpenConversation: (payload: { conversationId: string | null }) => void
  /** When set, capture is delegated to the main-process helper instead of the legacy popup scan. */
  delegateCapture?: () => void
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

function nullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

interface DragState {
  target: 'orb' | 'popup'
  startBounds: { x: number; y: number }
  startCursor: { x: number; y: number }
  width: number
  height: number
}

export class QuickAssistant {
  private orbWindow: BrowserWindow | null = null
  private popupWindow: BrowserWindow | null = null
  private orbReady: Promise<void> = Promise.resolve()
  private popupReady: Promise<void> = Promise.resolve()
  private prefs: QuickPreferences = { enabled: false, x: null, y: null, popupX: null, popupY: null }
  private orbVisible = false
  private popupVisible = false
  private appReady = false
  private captureInFlight = false
  private captureCancelled = false
  private scanToken: string | null = null
  private scanHandoffTimer: NodeJS.Timeout | null = null
  private overlay: QuickOverlayState = createQuickOverlay('dark')
  private contextThumbnail: string | null = null
  private dragTimer: NodeJS.Timeout | null = null
  private dragState: DragState | null = null
  private popupHeight = 340
  private restoreMainOnClose = false
  private disposed = false

  constructor(private readonly options: QuickAssistantOptions) {
    this.loadPreferences()
  }

  private loadPreferences(): void {
    try {
      if (!existsSync(this.options.prefsFile)) return
      const raw = JSON.parse(readFileSync(this.options.prefsFile, 'utf8')) as Partial<QuickPreferences>
      this.prefs = {
        enabled: raw.enabled !== false,
        x: nullableNumber(raw.x),
        y: nullableNumber(raw.y),
        popupX: nullableNumber(raw.popupX),
        popupY: nullableNumber(raw.popupY)
      }
    } catch {
      this.prefs = { enabled: false, x: null, y: null, popupX: null, popupY: null }
    }
  }

  private savePreferences(): void {
    try {
      mkdirSync(dirname(this.options.prefsFile), { recursive: true })
      const tmp = `${this.options.prefsFile}.tmp`
      writeFileSync(tmp, JSON.stringify(this.prefs, null, 2), { mode: 0o600 })
      renameSync(tmp, this.options.prefsFile)
    } catch {
      // Remembering orb/chat positions is best-effort; defaults still work.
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
        acceptFirstMouse: true,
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

    if (!this.options.delegateCapture && (!this.popupWindow || this.popupWindow.isDestroyed())) {
      const popup = new BrowserWindow({
        width: POPUP_WIDTH,
        height: this.popupHeight,
        show: false,
        frame: false,
        transparent: true,
        backgroundColor: '#00000000',
        resizable: false,
        movable: true,
        acceptFirstMouse: true,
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
      popup.on('hide', () => this.endPopupDrag())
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
    this.endDrag()
    this.clearScanHandoff()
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
    return cloneQuickOverlay(this.overlay)
  }

  getContext(): QuickContextPayload {
    return { thumbnail: this.contextThumbnail }
  }

  private clearScanHandoff(): void {
    if (this.scanHandoffTimer) {
      clearTimeout(this.scanHandoffTimer)
      this.scanHandoffTimer = null
    }
  }

  private setContext(thumbnail: string | null): void {
    if (this.contextThumbnail === thumbnail) return
    this.contextThumbnail = thumbnail
    if (!this.disposed) this.options.onContext({ thumbnail })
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

  private beginDrag(target: 'orb' | 'popup'): void {
    this.endDrag()
    const win = target === 'orb' ? this.orbWindow : this.popupWindow
    if (!win || win.isDestroyed()) return
    const bounds = win.getBounds()
    const cursor = screen.getCursorScreenPoint()
    this.dragState = {
      target,
      startBounds: { x: bounds.x, y: bounds.y },
      startCursor: { x: cursor.x, y: cursor.y },
      width: bounds.width,
      height: bounds.height
    }
    this.dragTimer = setInterval(() => {
      if (this.disposed || !this.dragState) return
      const drag = this.dragState
      const winNow = drag.target === 'orb' ? this.orbWindow : this.popupWindow
      if (!winNow || winNow.isDestroyed()) return
      const point = screen.getCursorScreenPoint()
      const nextX = drag.startBounds.x + (point.x - drag.startCursor.x)
      const nextY = drag.startBounds.y + (point.y - drag.startCursor.y)
      const display = screen.getDisplayMatching({
        x: nextX,
        y: nextY,
        width: drag.width,
        height: drag.height
      })
      const area = display.workArea
      winNow.setBounds({
        x: clamp(nextX, area.x, area.x + area.width - drag.width),
        y: clamp(nextY, area.y, area.y + area.height - drag.height),
        width: drag.width,
        height: drag.height
      })
    }, 16)
  }

  private endDrag(target?: 'orb' | 'popup'): void {
    if (target && this.dragState && this.dragState.target !== target) return
    const drag = this.dragState
    if (this.dragTimer) {
      clearInterval(this.dragTimer)
      this.dragTimer = null
    }
    this.dragState = null
    if (!drag) return
    const win = drag.target === 'orb' ? this.orbWindow : this.popupWindow
    if (!win || win.isDestroyed()) return
    const bounds = win.getBounds()
    if (drag.target === 'orb') {
      this.prefs.x = bounds.x
      this.prefs.y = bounds.y
    } else {
      this.prefs.popupX = bounds.x
      this.prefs.popupY = bounds.y
    }
    this.savePreferences()
  }

  beginOrbDrag(): void {
    this.beginDrag('orb')
  }

  endOrbDrag(): void {
    this.endDrag('orb')
  }

  beginPopupDrag(): void {
    if (!this.popupVisible) return
    this.beginDrag('popup')
  }

  endPopupDrag(): void {
    this.endDrag('popup')
  }

  private positionPopup(): void {
    const popup = this.popupWindow
    if (!popup || popup.isDestroyed()) return
    const savedPosition =
      this.prefs.popupX !== null && this.prefs.popupY !== null
        ? { x: this.prefs.popupX, y: this.prefs.popupY }
        : null
    const anchorPos = this.orbPosition()
    const probe = savedPosition ?? anchorPos
    const display = screen.getDisplayMatching({
      x: probe.x,
      y: probe.y,
      width: savedPosition ? POPUP_WIDTH : ORB_SIZE,
      height: savedPosition ? this.popupHeight : ORB_SIZE
    })
    const area = display.workArea
    const height = clamp(this.popupHeight, POPUP_MIN_HEIGHT, Math.min(POPUP_MAX_HEIGHT, area.height - 16))

    if (savedPosition) {
      const x = clamp(savedPosition.x, area.x + 8, area.x + area.width - POPUP_WIDTH - 8)
      const y = clamp(savedPosition.y, area.y + 8, area.y + area.height - height - 8)
      popup.setBounds({ x, y, width: POPUP_WIDTH, height })
      return
    }

    const anchor = {
      x: anchorPos.x,
      y: anchorPos.y,
      width: ORB_SIZE,
      height: ORB_SIZE
    }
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
    // Show without activation: the answer/stream arrives without taking keyboard
    // focus away from the app the user is working in. Clicking interacts as normal.
    popup.showInactive()
    popup.setAlwaysOnTop(true, 'floating')
    this.refreshOrbVisibility()
    this.emitOverlay()
    this.emitState()
  }

  private hidePopupWindow(): void {
    this.endPopupDrag()
    const popup = this.popupWindow
    if (popup && !popup.isDestroyed() && popup.isVisible()) popup.hide()
    this.popupVisible = false
  }

  private finishCancelledCapture(): QuickUiState {
    this.captureInFlight = false
    this.captureCancelled = false
    this.scanToken = null
    this.clearScanHandoff()
    this.overlay = createQuickOverlay(this.overlay.theme)
    this.setContext(null)
    const shouldRestoreMain = this.restoreMainOnClose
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

  private async showPopupError(message: string, errorCode: string | null = null): Promise<void> {
    this.clearScanHandoff()
    this.setContext(null)
    this.overlay = {
      ...createQuickOverlay(this.overlay.theme),
      phase: 'error',
      error: message,
      errorCode,
      startedAt: Date.now()
    }
    this.scanToken = null
    this.captureInFlight = false
    await this.showPopup()
  }

  async triggerScan(): Promise<QuickUiState> {
    if (this.disposed) return this.getState()
    if (this.options.delegateCapture) {
      this.options.delegateCapture()
      return this.getState()
    }
    if (this.captureInFlight || this.overlay.phase === 'loading' || this.overlay.phase === 'streaming') {
      return this.getState()
    }
    if (this.options.isEngineBusy()) {
      const main = this.options.getMainWindow()
      const mainForeground = Boolean(
        main && !main.isDestroyed() && main.isVisible() && !main.isMinimized() && main.isFocused()
      )
      if (!mainForeground) {
        await this.showPopupError('Still finishing the last scan. Try again in a moment.')
      }
      return this.getState()
    }
    if (!this.appReady) {
      await this.showPopupError('LocalPilot Vision is still opening. Try again in a moment.')
      return this.getState()
    }

    this.captureInFlight = true
    this.captureCancelled = false
    this.clearScanHandoff()
    this.setContext(null)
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
    if (this.captureCancelled) return this.finishCancelledCapture()

    let observation: ScreenObservation
    try {
      observation = await observeScreen(undefined, { force: false })
    } catch (error) {
      if (this.captureCancelled) return this.finishCancelledCapture()
      if (this.disposed) return this.getState()
      const message =
        error && typeof error === 'object' && 'userMessage' in error
          ? String((error as { userMessage?: unknown }).userMessage)
          : error instanceof Error
            ? error.message
            : 'That screen could not be captured. Try again.'
      await this.showPopupError(message || 'That screen could not be captured. Try again.')
      return this.getState()
    }
    if (this.captureCancelled) return this.finishCancelledCapture()

    this.captureInFlight = false
    const scanId = crypto.randomUUID()
    const startedAt = Date.now()
    this.scanToken = scanId
    this.setContext(observation.capture.dataUrl)
    this.overlay = {
      ...createQuickOverlay(this.overlay.theme),
      phase: 'loading',
      question: QUICK_SCAN_QUESTION,
      sourceName: observation.sourceName,
      sourceType: observation.sourceType,
      capturedAt: observation.capture.capturedAt,
      reused: observation.reused,
      difference: observation.difference,
      startedAt,
      turns: [loadingQuickTurn(QUICK_SCAN_QUESTION)]
    }
    await this.showPopup()
    this.clearScanHandoff()
    // Let the caller's quick:scan response settle first so an immediate
    // collapse can cancel before any local session or inference is created.
    this.scanHandoffTimer = setTimeout(() => {
      this.scanHandoffTimer = null
      if (this.disposed || this.scanToken !== scanId || !this.popupVisible) return
      this.options.onScanCaptured({
        scanId,
        observation,
        question: QUICK_SCAN_QUESTION,
        startedAt
      })
    }, SCAN_HANDOFF_DELAY_MS)
    return this.getState()
  }

  claimScan(scanId: string): boolean {
    return this.popupVisible && Boolean(scanId) && this.scanToken === scanId
  }

  isScanActive(scanId: string): boolean {
    return this.popupVisible && Boolean(scanId) && this.scanToken === scanId
  }

  updateOverlay(patch: QuickOverlayUpdate): void {
    if (!patch || typeof patch !== 'object') return
    if (!this.popupVisible) {
      if (patch.theme === 'dark' || patch.theme === 'light') {
        this.overlay = { ...this.overlay, theme: patch.theme }
      }
      return
    }
    const previousPhase = this.overlay.phase
    const next = applyQuickOverlayUpdate(this.overlay, patch)
    this.overlay = next
    if (next.phase === 'complete' || next.phase === 'error' || next.phase === 'idle') this.scanToken = null
    this.emitOverlay()
    if (next.phase !== previousPhase) this.emitState()
  }

  async collapse(): Promise<QuickUiState> {
    if (this.captureInFlight) {
      this.captureCancelled = true
      this.scanToken = null
      this.clearScanHandoff()
      this.endPopupDrag()
      this.hidePopupWindow()
      this.overlay = createQuickOverlay(this.overlay.theme)
      this.setContext(null)
      this.emitOverlay()
      this.emitState()
      return this.getState()
    }
    const hadPopup = this.popupVisible
    const wasRunning =
      this.popupVisible &&
      (this.overlay.phase === 'capturing' || this.overlay.phase === 'loading' || this.overlay.phase === 'streaming')
    const hadScan = this.scanToken !== null
    this.scanToken = null
    this.clearScanHandoff()
    this.endPopupDrag()
    this.hidePopupWindow()
    if (wasRunning || hadScan) this.options.cancelEngine()
    if (this.popupVisible) return this.getState()
    this.overlay = createQuickOverlay(this.overlay.theme)
    this.setContext(null)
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
    if (!conversationId || this.overlay.turns.length === 0) return
    const next = cloneQuickOverlay(this.overlay)
    const last = next.turns[next.turns.length - 1] as QuickOverlayTurn
    last.phase = 'loading'
    last.answer = ''
    last.error = null
    last.errorCode = null
    next.phase = 'loading'
    next.question = last.question
    next.text = ''
    next.error = null
    next.errorCode = null
    next.modelId = null
    next.durationMs = null
    next.startedAt = Date.now()
    this.overlay = next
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
    const next = cloneQuickOverlay(this.overlay)
    next.turns.push(loadingQuickTurn(question))
    next.phase = 'loading'
    next.text = ''
    next.question = question
    next.error = null
    next.errorCode = null
    next.requestId = null
    next.modelId = null
    next.durationMs = null
    next.startedAt = startedAt
    this.overlay = next
    this.emitOverlay()
    this.emitState()
    this.options.onFollowUp({ conversationId, question })
  }

  openInApp(): void {
    const conversationId = this.overlay.conversationId
    this.restoreMainOnClose = false
    this.clearScanHandoff()
    this.endPopupDrag()
    if (this.popupVisible) {
      const wasRunning = this.overlay.phase === 'loading' || this.overlay.phase === 'streaming'
      this.scanToken = null
      this.hidePopupWindow()
      if (wasRunning) this.options.cancelEngine()
      this.overlay = createQuickOverlay(this.overlay.theme)
      this.setContext(null)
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
