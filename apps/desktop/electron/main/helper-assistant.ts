import { BrowserWindow, nativeImage, screen } from 'electron'
import { buildModelHistory, createMessage, deriveConversationTitle, updateConversation } from '@aura/core'
import { LOCAL_USER_ID, type Attachment, type Conversation, type Message, type ModelRun } from '@aura/schemas'
import type {
  AppConfig,
  HelperCaptureInfo,
  HelperPanelState,
  HelperTurn,
  HelperUiState,
  RecentScan,
  ScreenObservation,
  ScreenSource,
  SnipRect,
  SnipState
} from '../shared/ipc'
import { DESKTOP_HISTORY_LIMITS } from '../shared/vision-config'
import {
  cropCaptureImage,
  discardCaptureFile,
  listCaptureSources,
  observeScreen
} from './capture'
import {
  authorizeStoreAttachments,
  deleteLocalAttachments,
  pickImageFile,
  persistCapture,
  persistImage,
  readImageAsDataUrl
} from './file-access'
import { copyTextAction, saveNoteAction } from './safe-actions'
import type { LocalStore } from './store'
import type { VisionEngine } from './vision-engine'

type HelperSurface = 'capture-bar' | 'window-picker' | 'snip' | 'panel'

interface HelperAssistantOptions {
  preloadPath: string
  loadSurface: (win: BrowserWindow, surface: HelperSurface) => void
  store: LocalStore
  vision: VisionEngine
  getConfig: () => AppConfig
  onState: () => void
}

interface PendingCapture extends HelperCaptureInfo {
  mimeType: Attachment['mimeType']
  fileSize: number
  tempKind: 'capture' | 'file'
}

const CAPTURE_BAR_WIDTH = 462
const CAPTURE_BAR_HEIGHT = 64
const PANEL_WIDTH = 440
const PANEL_MIN_HEIGHT = 220
const PANEL_MAX_HEIGHT = 640
const PICKER_WIDTH = 540
const PICKER_HEIGHT = 440
const CAPTURE_HIDE_DELAY_MS = 160

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

function emptyPanelState(): HelperPanelState {
  return {
    phase: 'idle',
    capture: null,
    conversationId: null,
    question: null,
    text: '',
    turns: [],
    error: null,
    errorCode: null,
    startedAt: null,
    modelId: null,
    durationMs: null,
    modelReady: false,
    modelPhase: 'idle',
    modelDevice: '',
    theme: 'dark'
  }
}

function errorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'userMessage' in error) {
    const message = (error as { userMessage?: unknown }).userMessage
    if (typeof message === 'string' && message) return message
  }
  return error instanceof Error && error.message ? error.message : fallback
}

function errorCode(error: unknown): string | null {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: unknown }).code
    if (typeof code === 'string') return code
  }
  return null
}

function isCancelledError(error: unknown): boolean {
  return errorCode(error) === 'INFERENCE_CANCELLED'
}

function sortMessages(messages: Message[]): Message[] {
  return [...messages].sort((a, b) => {
    const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    return diff !== 0 ? diff : a.id.localeCompare(b.id)
  })
}

/**
 * Always-running desktop helper. Owns the tiny capture bar, window picker,
 * screenshot snip overlay and answer panel, and runs sessions/inference in the
 * main process so no renderer window needs to stay open.
 */
export class HelperAssistant {
  private captureBarWindow: BrowserWindow | null = null
  private pickerWindow: BrowserWindow | null = null
  private snipWindow: BrowserWindow | null = null
  private panelWindow: BrowserWindow | null = null
  private captureBarReady: Promise<void> = Promise.resolve()
  private pickerReady: Promise<void> = Promise.resolve()
  private snipReady: Promise<void> = Promise.resolve()
  private panelReady: Promise<void> = Promise.resolve()
  private captureBarVisible = false
  private pickerVisible = false
  private snipVisible = false
  private panelVisible = false
  private transitioning = false
  private disposed = false
  private panelState: HelperPanelState = emptyPanelState()
  private pendingCapture: PendingCapture | null = null
  private snipState: SnipState | null = null
  private snipBasePath: string | null = null
  private snipDisplaySize: { width: number; height: number } | null = null
  private activeRequestId: string | null = null
  private panelHeight = 420
  private panelX: number | null = null
  private panelY: number | null = null
  private anchorBounds: { x: number; y: number; width: number; height: number } | null = null

  constructor(private readonly options: HelperAssistantOptions) {}

  private modelInfo(): Pick<HelperPanelState, 'modelReady' | 'modelPhase' | 'modelDevice'> {
    const status = this.options.vision.getStatus()
    const diagnostics = this.options.vision.getDiagnostics()
    return {
      modelReady: status.ready,
      modelPhase: status.status?.phase ?? 'idle',
      modelDevice: status.status?.device ?? `${this.options.getConfig().platform}-${diagnostics.resolvedDevice}`
    }
  }

  private syncModelInfo(): void {
    Object.assign(this.panelState, this.modelInfo())
  }

  notifyModelStatus(): void {
    if (this.disposed) return
    this.syncModelInfo()
    if (this.panelVisible) this.emitPanel()
    this.options.onState()
  }

  createWindows(): void {
    this.createCaptureBarWindow()
    this.createPanelWindow()
  }

  private secureWindow(win: BrowserWindow): void {
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', (event) => event.preventDefault())
    win.webContents.on('will-attach-webview', (event) => event.preventDefault())
  }

  private baseWebPreferences() {
    return {
      preload: this.options.preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      backgroundThrottling: false
    }
  }

  private createCaptureBarWindow(): void {
    if (this.captureBarWindow && !this.captureBarWindow.isDestroyed()) return
    const win = new BrowserWindow({
      width: CAPTURE_BAR_WIDTH,
      height: CAPTURE_BAR_HEIGHT,
      show: false,
      frame: false,
      transparent: false,
      backgroundColor: '#141519',
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: true,
      alwaysOnTop: true,
      title: 'LocalPilot Vision capture',
      webPreferences: this.baseWebPreferences()
    })
    this.secureWindow(win)
    win.setAlwaysOnTop(true, 'screen-saver')
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    win.on('blur', () => {
      if (!this.transitioning && !this.disposed) this.hideCaptureSurfaces()
    })
    win.on('closed', () => {
      if (this.captureBarWindow === win) this.captureBarWindow = null
    })
    this.captureBarWindow = win
    this.captureBarReady = new Promise<void>((resolve) => {
      win.webContents.once('did-finish-load', () => resolve())
    })
    this.options.loadSurface(win, 'capture-bar')
  }

  private createPanelWindow(): void {
    if (this.panelWindow && !this.panelWindow.isDestroyed()) return
    const win = new BrowserWindow({
      width: PANEL_WIDTH,
      height: this.panelHeight,
      show: false,
      frame: false,
      transparent: false,
      backgroundColor: '#101114',
      resizable: false,
      movable: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: true,
      alwaysOnTop: true,
      title: 'LocalPilot Vision',
      webPreferences: this.baseWebPreferences()
    })
    this.secureWindow(win)
    win.setAlwaysOnTop(true, 'screen-saver')
    win.on('closed', () => {
      if (this.panelWindow === win) this.panelWindow = null
    })
    this.panelWindow = win
    this.panelReady = new Promise<void>((resolve) => {
      win.webContents.once('did-finish-load', () => resolve())
    })
    this.options.loadSurface(win, 'panel')
  }

  private createPickerWindow(): void {
    if (this.pickerWindow && !this.pickerWindow.isDestroyed()) return
    const win = new BrowserWindow({
      width: PICKER_WIDTH,
      height: PICKER_HEIGHT,
      show: false,
      frame: false,
      transparent: false,
      backgroundColor: '#101114',
      resizable: false,
      movable: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: true,
      alwaysOnTop: true,
      title: 'LocalPilot Vision — Choose a window',
      webPreferences: this.baseWebPreferences()
    })
    this.secureWindow(win)
    win.setAlwaysOnTop(true, 'screen-saver')
    win.on('blur', () => {
      if (!this.transitioning && !this.disposed) this.hidePicker()
    })
    win.on('closed', () => {
      if (this.pickerWindow === win) this.pickerWindow = null
    })
    this.pickerWindow = win
    this.pickerReady = new Promise<void>((resolve) => {
      win.webContents.once('did-finish-load', () => resolve())
    })
    this.options.loadSurface(win, 'window-picker')
  }

  private createSnipWindow(): void {
    if (this.snipWindow && !this.snipWindow.isDestroyed()) return
    const win = new BrowserWindow({
      width: 1280,
      height: 720,
      show: false,
      frame: false,
      transparent: false,
      backgroundColor: '#000000',
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: false,
      alwaysOnTop: true,
      title: 'LocalPilot Vision — Select area',
      webPreferences: this.baseWebPreferences()
    })
    this.secureWindow(win)
    win.setAlwaysOnTop(true, 'screen-saver')
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    win.on('closed', () => {
      if (this.snipWindow === win) this.snipWindow = null
    })
    this.snipWindow = win
    this.snipReady = new Promise<void>((resolve) => {
      win.webContents.once('did-finish-load', () => resolve())
    })
    this.options.loadSurface(win, 'snip')
  }

  updatePanelModelInfoInPlace(): void {
    this.syncModelInfo()
  }

  private emitPanel(): void {
    const win = this.panelWindow
    if (!win || win.isDestroyed()) return
    win.webContents.send('helper:panel', this.getPanelState())
  }

  private emitState(): void {
    const state = this.getState()
    for (const win of [this.captureBarWindow, this.pickerWindow, this.snipWindow, this.panelWindow]) {
      if (win && !win.isDestroyed()) win.webContents.send('helper:state', state)
    }
    this.options.onState()
  }

  getState(): HelperUiState {
    return {
      captureBarVisible: this.captureBarVisible,
      panelVisible: this.panelVisible,
      pickerVisible: this.pickerVisible,
      snipVisible: this.snipVisible
    }
  }

  getPanelState(): HelperPanelState {
    this.syncModelInfo()
    return {
      ...this.panelState,
      capture: this.panelState.capture ? { ...this.panelState.capture } : null,
      turns: this.panelState.turns.map((turn) => ({ ...turn }))
    }
  }

  private activeDisplay() {
    return screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  }

  private positionCaptureBar(): { x: number; y: number; width: number; height: number } {
    const display = this.activeDisplay()
    const area = display.workArea
    const width = CAPTURE_BAR_WIDTH
    const height = CAPTURE_BAR_HEIGHT
    const x = clamp(area.x + Math.round((area.width - width) / 2), area.x + 8, area.x + Math.max(8, area.width - width - 8))
    const y = area.y + 24
    this.anchorBounds = { x, y, width, height }
    return { x, y, width, height }
  }

  private hideCaptureBarOnly(): void {
    if (this.captureBarWindow && !this.captureBarWindow.isDestroyed()) this.captureBarWindow.hide()
    this.captureBarVisible = false
  }

  private hidePicker(): void {
    if (this.pickerWindow && !this.pickerWindow.isDestroyed()) this.pickerWindow.hide()
    this.pickerVisible = false
  }

  private hideSnip(): void {
    if (this.snipWindow && !this.snipWindow.isDestroyed()) this.snipWindow.hide()
    this.snipVisible = false
  }

  private hideCaptureSurfaces(): void {
    this.hideCaptureBarOnly()
    this.hidePicker()
    this.emitState()
  }

  async openCaptureBar(): Promise<void> {
    if (this.disposed) return
    if (this.panelVisible && (this.panelState.phase === 'loading' || this.panelState.phase === 'streaming')) {
      this.cancelActiveRequest()
      this.hidePanel()
    }
    this.transitioning = true
    this.hidePicker()
    this.hideSnip()
    this.createCaptureBarWindow()
    await this.captureBarReady.catch(() => undefined)
    if (this.disposed) return
    const bounds = this.positionCaptureBar()
    if (this.panelVisible && this.panelState.phase === 'waiting') {
      this.hidePanel()
    }
    const win = this.captureBarWindow
    if (!win || win.isDestroyed()) return
    win.setBounds(bounds)
    this.captureBarVisible = true
    this.transitioning = false
    win.show()
    win.focus()
    this.emitState()
  }

  async cancelCapture(): Promise<void> {
    this.transitioning = false
    this.hideCaptureSurfaces()
    if (this.snipVisible || this.snipState) {
      this.clearSnip()
      this.hideSnip()
    }
  }

  async cancelSnip(): Promise<void> {
    this.clearSnip()
    this.transitioning = false
    this.hideSnip()
    this.emitState()
  }

  private clearSnip(): void {
    if (this.snipBasePath) {
      try {
        discardCaptureFile(this.snipBasePath)
      } catch {
        // Ignore cleanup races.
      }
    }
    this.snipBasePath = null
    this.snipDisplaySize = null
    this.snipState = null
  }

  private setPendingFromObservation(observation: ScreenObservation, sourceType: HelperCaptureInfo['sourceType']): void {
    const capture = observation.capture
    this.pendingCapture = {
      path: capture.path,
      name: capture.name,
      dataUrl: capture.dataUrl,
      width: capture.width ?? 0,
      height: capture.height ?? 0,
      sourceName: observation.sourceName || capture.sourceName || 'Screen capture',
      sourceType,
      capturedAt: capture.capturedAt,
      mimeType: 'image/png',
      fileSize: capture.size,
      tempKind: 'capture'
    }
  }

  async captureWhole(): Promise<void> {
    if (this.transitioning && !this.captureBarVisible) return
    this.transitioning = true
    this.hideCaptureBarOnly()
    await sleep(CAPTURE_HIDE_DELAY_MS)
    try {
      const observation = await observeScreen(undefined, { force: true })
      this.transitioning = false
      this.setPendingFromObservation(observation, 'screen')
      await this.showPanelWaiting()
    } catch (error) {
      this.transitioning = false
      await this.showCaptureError(errorMessage(error, 'Screen capture is not available right now. Check screen permission and try again.'))
    }
  }

  async showWindowPicker(): Promise<void> {
    if (this.disposed) return
    this.transitioning = true
    this.hideCaptureBarOnly()
    this.createPickerWindow()
    await this.pickerReady.catch(() => undefined)
    if (this.disposed) return
    const display = this.activeDisplay()
    const area = display.workArea
    const width = Math.min(PICKER_WIDTH, Math.max(320, area.width - 24))
    const height = Math.min(PICKER_HEIGHT, Math.max(260, area.height - 24))
    const x = clamp(area.x + Math.round((area.width - width) / 2), area.x + 8, area.x + Math.max(8, area.width - width - 8))
    const y = clamp(area.y + Math.round((area.height - height) / 2), area.y + 8, area.y + Math.max(8, area.height - height - 8))
    const win = this.pickerWindow
    if (!win || win.isDestroyed()) return
    win.setBounds({ x, y, width, height })
    this.pickerVisible = true
    this.transitioning = false
    win.show()
    win.focus()
    this.emitState()
  }

  async cancelPicker(): Promise<void> {
    this.transitioning = false
    this.hidePicker()
    this.emitState()
  }

  async listTargets(): Promise<ScreenSource[]> {
    const all = await listCaptureSources()
    const screens = all.filter((source) => source.type === 'screen')
    const windows = all.filter(
      (source) =>
        source.type === 'window' &&
        !/LocalPilot Vision/i.test(source.name) &&
        !/Program Manager/i.test(source.name)
    )
    return windows.length > 0 ? windows.slice(0, 24) : screens
  }

  async captureTarget(sourceId: string): Promise<void> {
    this.transitioning = true
    this.hidePicker()
    await sleep(CAPTURE_HIDE_DELAY_MS)
    try {
      const observation = await observeScreen(sourceId, { force: true })
      this.transitioning = false
      this.setPendingFromObservation(observation, observation.sourceType)
      await this.showPanelWaiting()
    } catch (error) {
      this.transitioning = false
      await this.showCaptureError(errorMessage(error, 'That screen or window could not be captured. Pick another source.'))
    }
  }

  async startArea(): Promise<void> {
    if (this.disposed) return
    this.transitioning = true
    this.hideCaptureBarOnly()
    await sleep(CAPTURE_HIDE_DELAY_MS)
    try {
      const observation = await observeScreen(undefined, { force: true })
      const image = nativeImage.createFromPath(observation.capture.path)
      if (image.isEmpty()) throw new Error('Captured frame could not be read')
      const imageSize = image.getSize()
      const display = screen.getPrimaryDisplay()
      const bounds = display.bounds
      this.createSnipWindow()
      await this.snipReady.catch(() => undefined)
      if (this.disposed) return
      this.snipBasePath = observation.capture.path
      this.snipDisplaySize = { width: bounds.width, height: bounds.height }
      this.snipState = {
        imageDataUrl: observation.capture.dataUrl,
        displayWidth: bounds.width,
        displayHeight: bounds.height,
        imageWidth: imageSize.width,
        imageHeight: imageSize.height
      }
      const win = this.snipWindow
      if (!win || win.isDestroyed()) return
      win.setBounds(bounds)
      this.snipVisible = true
      this.transitioning = false
      win.show()
      win.focus()
      this.emitState()
    } catch (error) {
      this.transitioning = false
      this.clearSnip()
      await this.showCaptureError(errorMessage(error, 'Screen capture is not available right now. Check screen permission and try again.'))
    }
  }

  getSnipState(): SnipState | null {
    return this.snipState ? { ...this.snipState } : null
  }

  async finishSnip(rect: SnipRect): Promise<void> {
    const basePath = this.snipBasePath
    const displaySize = this.snipDisplaySize
    if (!basePath || !displaySize) return
    try {
      const cropped = cropCaptureImage(basePath, rect, displaySize)
      this.clearSnip()
      this.hideSnip()
      this.transitioning = false
      this.pendingCapture = {
        path: cropped.path,
        name: cropped.name,
        dataUrl: cropped.dataUrl,
        width: cropped.width ?? 0,
        height: cropped.height ?? 0,
        sourceName: 'Selected area',
        sourceType: 'area',
        capturedAt: cropped.capturedAt,
        mimeType: 'image/png',
        fileSize: cropped.size,
        tempKind: 'capture'
      }
      await this.showPanelWaiting()
    } catch (error) {
      await this.cancelSnip()
      await this.showCaptureError(errorMessage(error, 'Could not crop that area. Try again.'))
    }
  }

  async pickImage(): Promise<void> {
    this.transitioning = true
    this.hideCaptureBarOnly()
    try {
      const picked = await pickImageFile()
      this.transitioning = false
      if (!picked) return
      let width = picked.width ?? 0
      let height = picked.height ?? 0
      if (!width || !height) {
        const image = nativeImage.createFromPath(picked.path)
        if (!image.isEmpty()) {
          const size = image.getSize()
          width = size.width
          height = size.height
        }
      }
      this.pendingCapture = {
        path: picked.path,
        name: picked.name,
        dataUrl: picked.dataUrl,
        width,
        height,
        sourceName: 'Image file',
        sourceType: 'image',
        capturedAt: new Date().toISOString(),
        mimeType: picked.mimeType,
        fileSize: picked.size,
        tempKind: 'file'
      }
      await this.showPanelWaiting()
    } catch (error) {
      this.transitioning = false
      await this.showCaptureError(errorMessage(error, 'That image could not be opened. Try another one.'))
    }
  }

  private async showCaptureError(message: string): Promise<void> {
    this.panelState = {
      ...emptyPanelState(),
      ...this.modelInfo(),
      phase: 'error',
      error: message,
      errorCode: null
    }
    await this.showPanel(true)
  }

  private async showPanelWaiting(): Promise<void> {
    if (!this.pendingCapture) return
    this.panelState = {
      ...emptyPanelState(),
      ...this.modelInfo(),
      phase: 'waiting',
      capture: { ...this.pendingCapture }
    }
    this.panelHeight = 520
    await this.showPanel(true)
  }

  private positionPanel(forceCenterNearCursor = false): { x: number; y: number; width: number; height: number } {
    const width = PANEL_WIDTH
    const display = this.activeDisplay()
    const area = display.workArea
    const height = clamp(this.panelHeight, PANEL_MIN_HEIGHT, Math.min(PANEL_MAX_HEIGHT, area.height - 16))
    if (!forceCenterNearCursor && this.panelX !== null && this.panelY !== null) {
      const x = clamp(this.panelX, area.x + 8, area.x + Math.max(8, area.width - width - 8))
      const y = clamp(this.panelY, area.y + 8, area.y + Math.max(8, area.height - height - 8))
      return { x, y, width, height }
    }
    const anchor = this.anchorBounds
    let x: number
    let y: number
    if (anchor) {
      const matched = screen.getDisplayMatching({ x: anchor.x, y: anchor.y, width: anchor.width, height: anchor.height })
      const anchorArea = matched.workArea
      x = clamp(anchor.x + Math.round((anchor.width - width) / 2), anchorArea.x + 8, anchorArea.x + Math.max(8, anchorArea.width - width - 8))
      y = anchor.y + anchor.height + 10
      if (y + height > anchorArea.y + anchorArea.height - 8) {
        y = Math.max(anchorArea.y + 8, anchorArea.y + anchorArea.height - height - 8)
      }
    } else {
      const cursor = screen.getCursorScreenPoint()
      x = clamp(cursor.x - Math.round(width / 2), area.x + 8, area.x + Math.max(8, area.width - width - 8))
      y = clamp(cursor.y + 18, area.y + 8, area.y + Math.max(8, area.height - height - 8))
    }
    this.panelX = x
    this.panelY = y
    return { x, y, width, height }
  }

  private async showPanel(focus: boolean): Promise<void> {
    this.createPanelWindow()
    await this.panelReady.catch(() => undefined)
    if (this.disposed) return
    const win = this.panelWindow
    if (!win || win.isDestroyed()) return
    const bounds = this.positionPanel()
    win.setBounds(bounds)
    this.panelVisible = true
    this.panelHeight = bounds.height
    if (focus) {
      win.show()
      win.focus()
    } else {
      win.showInactive()
    }
    win.setAlwaysOnTop(true, 'screen-saver')
    this.emitPanel()
    this.emitState()
  }

  private hidePanel(): void {
    if (this.panelWindow && !this.panelWindow.isDestroyed()) this.panelWindow.hide()
    this.panelVisible = false
  }

  private cancelActiveRequest(): void {
    if (this.activeRequestId) {
      this.options.vision.cancel()
    }
  }

  async closePanel(): Promise<void> {
    if (this.activeRequestId) {
      this.cancelActiveRequest()
      this.activeRequestId = null
    }
    this.hidePanel()
    if (this.pendingCapture) {
      if (this.pendingCapture.tempKind === 'capture') {
        try {
          discardCaptureFile(this.pendingCapture.path)
        } catch {
          // Ignore cleanup races.
        }
      }
      this.pendingCapture = null
    }
    this.panelState = { ...emptyPanelState(), ...this.modelInfo() }
    this.emitPanel()
    this.emitState()
  }

  resizePanel(height: number): void {
    if (!Number.isFinite(height) || this.disposed) return
    const win = this.panelWindow
    if (!win || win.isDestroyed()) return
    const display = screen.getDisplayMatching(win.getBounds())
    const area = display.workArea
    this.panelHeight = clamp(Math.ceil(height), PANEL_MIN_HEIGHT, Math.min(PANEL_MAX_HEIGHT, area.height - 16))
    if (this.panelVisible) {
      const bounds = this.positionPanel()
      win.setBounds(bounds)
    }
  }

  private storeData() {
    return this.options.store.load()
  }

  private saveStore(data: ReturnType<LocalStore['load']>): void {
    this.options.store.save(data)
    authorizeStoreAttachments(data)
  }

  private publicCaptureFromAttachment(attachment: Attachment, fallbackName: string): HelperCaptureInfo {
    let dataUrl = ''
    let width = 0
    let height = 0
    if (attachment.localUri) {
      try {
        const image = nativeImage.createFromPath(attachment.localUri)
        if (!image.isEmpty()) {
          const size = image.getSize()
          width = size.width
          height = size.height
        }
        dataUrl = readImageAsDataUrl(attachment.localUri)
      } catch {
        // Missing local image; show the text-only thread.
      }
    }
    return {
      path: attachment.localUri ?? '',
      name: attachment.filename || fallbackName,
      dataUrl,
      width,
      height,
      sourceName: attachment.filename || fallbackName,
      sourceType: 'screen',
      capturedAt: attachment.createdAt
    }
  }

  private latestConversationImage(data: ReturnType<LocalStore['load']>, conversationId: string): { paths: string[]; attachment?: Attachment } {
    const messages = sortMessages(data.messages.filter((message) => message.conversationId === conversationId))
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index]
      if (!message || message.role !== 'user') continue
      const attachment = (message.attachmentIds ?? [])
        .map((id) => data.attachments.find((item) => item.id === id))
        .filter((item): item is Attachment => Boolean(item))
      const paths = attachment.map((item) => item.localUri ?? '').filter(Boolean)
      if (paths.length > 0) return { paths, attachment: attachment[0] }
    }
    return { paths: [] }
  }

  private async beginFirstQuestion(question: string): Promise<void> {
    const pending = this.pendingCapture
    if (!pending) return
    const data = this.storeData()
    const now = new Date().toISOString()
    const conversationId = crypto.randomUUID()
    const attachmentId = crypto.randomUUID()
    let persistedPath: string
    try {
      persistedPath =
        pending.tempKind === 'capture'
          ? persistCapture(pending.path, conversationId).path
          : persistImage(pending.path, conversationId).path
    } catch (error) {
      this.panelState = {
        ...this.panelState,
        phase: 'error',
        error: errorMessage(error, 'That image could not be saved locally. Capture it again.'),
        errorCode: errorCode(error)
      }
      this.emitPanel()
      return
    }
    const attachment: Attachment = {
      id: attachmentId,
      conversationId,
      userId: LOCAL_USER_ID,
      filename: pending.name,
      mimeType: pending.mimeType,
      fileSize: pending.fileSize,
      localUri: persistedPath,
      sharedAcrossDevices: false,
      createdAt: now
    }
    const conversation: Conversation = {
      id: conversationId,
      userId: LOCAL_USER_ID,
      title: deriveConversationTitle(question),
      activePreset: 'understand',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      sourceDeviceId: data.deviceId
    }
    const userMessage = createMessage(
      {
        conversationId,
        role: 'user',
        content: question,
        preset: 'understand',
        attachmentIds: [attachmentId]
      },
      { id: crypto.randomUUID(), userId: LOCAL_USER_ID, deviceId: data.deviceId, now }
    )
    this.saveStore({
      ...data,
      conversations: [conversation, ...data.conversations],
      messages: [...data.messages, userMessage],
      attachments: [...data.attachments, attachment],
      settings: { ...data.settings, onboarded: true }
    })
    const publicCapture: HelperCaptureInfo = {
      path: persistedPath,
      name: pending.name,
      dataUrl: pending.dataUrl,
      width: pending.width,
      height: pending.height,
      sourceName: pending.sourceName,
      sourceType: pending.sourceType,
      capturedAt: pending.capturedAt
    }
    this.pendingCapture = null
    this.panelState = {
      ...this.panelState,
      ...this.modelInfo(),
      phase: 'loading',
      capture: publicCapture,
      conversationId,
      question,
      text: '',
      turns: [{ question, answer: '', phase: 'loading', error: null, errorCode: null }],
      error: null,
      errorCode: null,
      startedAt: Date.now(),
      modelId: null,
      durationMs: null
    }
    this.emitPanel()
    this.options.onState()
    await this.runAnalysis(conversationId, conversation.activePreset, question, [persistedPath], [])
  }

  private async beginFollowUp(question: string, conversationId: string): Promise<void> {
    const data = this.storeData()
    const conversation = data.conversations.find((item) => item.id === conversationId && !item.deletedAt)
    if (!conversation) {
      this.panelState = { ...this.panelState, phase: 'error', error: 'That scan is no longer available.', errorCode: 'NOT_FOUND' }
      this.emitPanel()
      return
    }
    const conversationMessages = sortMessages(data.messages.filter((message) => message.conversationId === conversationId))
    const { paths } = this.latestConversationImage(data, conversationId)
    if (paths.length === 0) {
      this.panelState = { ...this.panelState, phase: 'error', error: 'This scan no longer has its image.', errorCode: 'INVALID_IMAGE' }
      this.emitPanel()
      return
    }
    const history = buildModelHistory(conversationMessages, DESKTOP_HISTORY_LIMITS)
    const now = new Date().toISOString()
    const userMessage = createMessage(
      { conversationId, role: 'user', content: question, preset: conversation.activePreset },
      { id: crypto.randomUUID(), userId: LOCAL_USER_ID, deviceId: data.deviceId, now }
    )
    this.saveStore({
      ...data,
      conversations: data.conversations.map((item) =>
        item.id === conversationId ? updateConversation(item, { updatedAt: now }) : item
      ),
      messages: [...data.messages, userMessage]
    })
    this.panelState = {
      ...this.panelState,
      ...this.modelInfo(),
      phase: 'loading',
      question,
      text: '',
      turns: [...this.panelState.turns, { question, answer: '', phase: 'loading', error: null, errorCode: null }],
      error: null,
      errorCode: null,
      startedAt: Date.now(),
      modelId: null,
      durationMs: null
    }
    this.emitPanel()
    this.options.onState()
    await this.runAnalysis(conversationId, conversation.activePreset, question, paths, history)
  }

  async ask(rawQuestion: string): Promise<void> {
    const question = typeof rawQuestion === 'string' ? rawQuestion.trim() : ''
    if (!question || question.length > 4000) return
    if (this.panelState.phase === 'loading' || this.panelState.phase === 'streaming') return
    if (this.panelState.phase === 'waiting' || !this.panelState.conversationId) {
      await this.beginFirstQuestion(question)
      return
    }
    await this.beginFollowUp(question, this.panelState.conversationId)
  }

  private async runAnalysis(
    conversationId: string,
    preset: Conversation['activePreset'],
    question: string,
    imagePaths: string[],
    history: Array<{ role: 'user' | 'assistant'; content: string }>
  ): Promise<void> {
    const requestId = crypto.randomUUID()
    this.activeRequestId = requestId
    const startedAt = Date.now()
    try {
      const result = await this.options.vision.analyze(
        { requestId, preset, question, imagePaths, history },
        {
          onToken: (token) => {
            if (this.activeRequestId !== requestId) return
            const nextTurns = this.panelState.turns.map((turn, index) =>
              index === this.panelState.turns.length - 1
                ? { ...turn, answer: turn.answer + token, phase: 'streaming' as const }
                : turn
            )
            this.panelState = {
              ...this.panelState,
              phase: 'streaming',
              turns: nextTurns,
              text: nextTurns[nextTurns.length - 1]?.answer ?? ''
            }
            this.emitPanel()
          }
        }
      )
      if (this.activeRequestId !== requestId) return
      this.activeRequestId = null
      const data = this.storeData()
      const finishedAt = new Date().toISOString()
      const config = this.options.getConfig()
      const assistant = createMessage(
        {
          conversationId,
          role: 'assistant',
          content: result.text,
          originalContent: result.text,
          preset,
          modelId: result.modelId,
          runtime: result.runtime,
          durationMs: result.durationMs
        },
        { id: crypto.randomUUID(), userId: LOCAL_USER_ID, deviceId: data.deviceId, now: finishedAt }
      )
      const run: ModelRun = {
        id: crypto.randomUUID(),
        userId: LOCAL_USER_ID,
        conversationId,
        messageId: assistant.id,
        deviceId: data.deviceId,
        modelId: result.modelId,
        runtimeVersion: result.runtime,
        devicePlatform: config.devicePlatform,
        deviceModel: result.device,
        durationMs: result.durationMs,
        success: true,
        errorCode: null,
        createdAt: finishedAt
      }
      this.saveStore({
        ...data,
        conversations: data.conversations.map((item) =>
          item.id === conversationId ? { ...item, updatedAt: finishedAt } : item
        ),
        messages: [...data.messages, assistant],
        runs: [...data.runs.slice(-99), run]
      })
      const nextTurns: HelperTurn[] = this.panelState.turns.map((turn, index) =>
        index === this.panelState.turns.length - 1
          ? { ...turn, answer: result.text, phase: 'complete', error: null, errorCode: null }
          : turn
      )
      this.panelState = {
        ...this.panelState,
        ...this.modelInfo(),
        phase: 'complete',
        turns: nextTurns,
        text: result.text,
        modelId: result.modelId,
        durationMs: result.durationMs,
        error: null,
        errorCode: null,
        question
      }
      this.emitPanel()
      this.options.onState()
    } catch (error) {
      if (this.activeRequestId !== requestId) return
      this.activeRequestId = null
      const cancelled = isCancelledError(error)
      const message = cancelled ? 'Stopped.' : errorMessage(error, 'The local model could not finish.')
      const code = cancelled ? 'INFERENCE_CANCELLED' : errorCode(error)
      const finishedAt = new Date().toISOString()
      const data = this.storeData()
      const config = this.options.getConfig()
      const run: ModelRun = {
        id: crypto.randomUUID(),
        userId: LOCAL_USER_ID,
        conversationId,
        messageId: null,
        deviceId: data.deviceId,
        modelId: config.vision.modelId,
        runtimeVersion: config.vision.runtime,
        devicePlatform: config.devicePlatform,
        deviceModel: `${config.platform}-${this.options.vision.getDiagnostics().resolvedDevice}`,
        durationMs: Math.max(0, Date.now() - startedAt),
        success: false,
        errorCode: code ?? 'INFERENCE_FAILED',
        createdAt: finishedAt
      }
      try {
        this.saveStore({ ...data, runs: [...data.runs.slice(-99), run] })
      } catch {
        // Keep the panel error even if the failed run cannot be saved.
      }
      const nextTurns: HelperTurn[] = this.panelState.turns.map((turn, index) =>
        index === this.panelState.turns.length - 1
          ? { ...turn, phase: 'error', error: message, errorCode: code }
          : turn
      )
      this.panelState = {
        ...this.panelState,
        ...this.modelInfo(),
        phase: 'error',
        turns: nextTurns,
        error: message,
        errorCode: code,
        durationMs: run.durationMs
      }
      this.emitPanel()
      this.options.onState()
    }
  }

  async retry(): Promise<void> {
    if (this.panelState.phase === 'loading' || this.panelState.phase === 'streaming') return
    const conversationId = this.panelState.conversationId
    const lastTurn = this.panelState.turns[this.panelState.turns.length - 1]
    if (!conversationId || !lastTurn) return
    const data = this.storeData()
    const conversation = data.conversations.find((item) => item.id === conversationId && !item.deletedAt)
    if (!conversation) return
    const { paths } = this.latestConversationImage(data, conversationId)
    if (paths.length === 0) return
    const conversationMessages = sortMessages(data.messages.filter((message) => message.conversationId === conversationId))
    // If the failed turn's user message is the last message, omit it from
    // history because the retry re-asks the same question.
    const lastMessage = conversationMessages[conversationMessages.length - 1]
    const historyMessages =
      lastMessage && lastMessage.role === 'user' && lastMessage.content === lastTurn.question
        ? conversationMessages.slice(0, -1)
        : conversationMessages
    const history = buildModelHistory(historyMessages, DESKTOP_HISTORY_LIMITS)
    const resetTurns = this.panelState.turns.map((turn, index) =>
      index === this.panelState.turns.length - 1
        ? { ...turn, answer: '', phase: 'loading' as const, error: null, errorCode: null }
        : turn
    )
    this.panelState = {
      ...this.panelState,
      ...this.modelInfo(),
      phase: 'loading',
      turns: resetTurns,
      text: '',
      question: lastTurn.question,
      error: null,
      errorCode: null,
      startedAt: Date.now(),
      modelId: null,
      durationMs: null
    }
    this.emitPanel()
    await this.runAnalysis(conversationId, conversation.activePreset, lastTurn.question, paths, history)
  }

  async stop(): Promise<void> {
    if (!this.activeRequestId) return
    this.cancelActiveRequest()
  }

  getRecentScans(): RecentScan[] {
    try {
      const data = this.storeData()
      return data.conversations
        .filter((conversation) => !conversation.deletedAt)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 8)
        .map((conversation) => {
          const thread = sortMessages(data.messages.filter((message) => message.conversationId === conversation.id))
          const latest = thread[thread.length - 1]
          return {
            id: conversation.id,
            title: conversation.title || 'Capture',
            updatedAt: conversation.updatedAt,
            ready: latest?.role === 'assistant'
          }
        })
    } catch {
      return []
    }
  }

  async openRecent(conversationId: string): Promise<void> {
    const data = this.storeData()
    authorizeStoreAttachments(data)
    const conversation = data.conversations.find((item) => item.id === conversationId && !item.deletedAt)
    if (!conversation) return
    const thread = sortMessages(data.messages.filter((message) => message.conversationId === conversationId))
    const turns: HelperTurn[] = []
    let modelId: string | null = null
    let durationMs: number | null = null
    let lastAssistant: Message | null = null
    for (const message of thread) {
      if (message.role === 'user') {
        turns.push({ question: message.content, answer: '', phase: 'complete', error: null, errorCode: null })
      } else {
        const turn = turns[turns.length - 1]
        if (turn) {
          turn.answer = message.content
          turn.phase = 'complete'
          modelId = message.modelId ?? modelId
          durationMs = message.durationMs ?? durationMs
          lastAssistant = message
        }
      }
    }
    if (turns.length > 0 && turns[turns.length - 1]?.phase === 'complete' && !turns[turns.length - 1]?.answer) {
      const last = turns[turns.length - 1] as HelperTurn
      last.phase = 'error'
      last.error = 'Stopped before an answer was saved.'
      last.errorCode = 'INFERENCE_CANCELLED'
    }
    const imageInfo = this.latestConversationImage(data, conversationId)
    const capture = imageInfo.attachment
      ? this.publicCaptureFromAttachment(imageInfo.attachment, conversation.title || 'Capture')
      : null
    const lastTurn = turns[turns.length - 1]
    this.panelState = {
      ...emptyPanelState(),
      ...this.modelInfo(),
      phase:
        lastTurn?.phase === 'error'
          ? 'error'
          : lastAssistant
            ? 'complete'
            : turns.length > 0
              ? 'error'
              : 'complete',
      capture,
      conversationId,
      question: lastTurn?.question ?? null,
      text: lastAssistant?.content ?? lastTurn?.answer ?? '',
      turns,
      error: lastTurn?.phase === 'error' ? lastTurn.error : null,
      errorCode: lastTurn?.phase === 'error' ? lastTurn.errorCode : null,
      modelId,
      durationMs,
      startedAt: Date.now()
    }
    this.pendingCapture = null
    this.panelX = null
    this.panelY = null
    await this.showPanel(true)
  }

  async copy(text: string): Promise<void> {
    copyTextAction(text)
  }

  async saveNote(text: string, title?: string): Promise<{ path: string }> {
    return saveNoteAction(text, title)
  }

  async clearHistory(): Promise<void> {
    const data = this.storeData()
    const paths = data.attachments.map((attachment) => attachment.localUri ?? '').filter(Boolean)
    this.saveStore({ ...data, conversations: [], messages: [], attachments: [], runs: [] })
    deleteLocalAttachments(paths)
    this.options.onState()
  }

  getPanelWindow(): BrowserWindow | null {
    return this.panelWindow
  }

  getCaptureBarWindow(): BrowserWindow | null {
    return this.captureBarWindow
  }

  getPickerWindow(): BrowserWindow | null {
    return this.pickerWindow
  }

  getSnipWindow(): BrowserWindow | null {
    return this.snipWindow
  }

  dispose(): void {
    this.disposed = true
    this.cancelActiveRequest()
    for (const win of [this.captureBarWindow, this.pickerWindow, this.snipWindow, this.panelWindow]) {
      if (win && !win.isDestroyed()) win.destroy()
    }
    this.captureBarWindow = null
    this.pickerWindow = null
    this.snipWindow = null
    this.panelWindow = null
  }
}
