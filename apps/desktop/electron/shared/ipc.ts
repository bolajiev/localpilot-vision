import type {
  AuraErrorShape,
  CapabilityPreset,
  Conversation,
  Attachment,
  Message,
  ModelRun
} from '@aura/schemas'

export interface AppConfig {
  appVersion: string
  appEnv: string
  platform: string
  devicePlatform: 'windows' | 'macos' | 'linux'
  hostname: string
  deviceName: string
  isPackaged: boolean
  secureStorageAvailable: boolean
  sync: {
    configured: boolean
    url: string
    anonKey: string
  }
  vision: {
    modelId: string
    quantization: string
    runtime: string
    device: string
    local: true
    modelSource: 'local' | 'registry'
    license: string
    source: string
    modelFilename: string
    modelPath: string | null
    projectionPath: string | null
  }
}

export interface VisionStatusView {
  phase: string
  message: string
  local: boolean
  modelId: string
  progress?: number
  errorCode?: string
}

export interface VisionAnalyzeRequest {
  requestId: string
  /** Present for a floating quick scan so main can reject a cancelled scan before model load. */
  quickScanId?: string
  preset: CapabilityPreset
  question: string
  imagePaths: string[]
  history: Array<{ role: 'user' | 'assistant'; content: string }>
}

export interface VisionAnalyzeResponse {
  text: string
  modelId: string
  runtime: string
  durationMs: number
  device: string
  stats?: {
    promptTokens?: number
    generatedTokens?: number
    tokensPerSecond?: number
    timeToFirstToken?: number
    backendDevice?: string
  }
}

export interface PickedImage {
  path: string
  name: string
  size: number
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp'
  dataUrl: string
  width?: number
  height?: number
}

export interface ScreenSource {
  id: string
  name: string
  type: 'screen' | 'window'
  thumbnailDataUrl: string
}

export interface CaptureResult extends PickedImage {
  capturedAt: string
  sourceId?: string
  sourceName?: string
  sourceType?: 'screen' | 'window'
}

export type ScreenSourceType = 'screen' | 'window'

export interface ScreenObservation {
  sourceId: string
  sourceName: string
  sourceType: ScreenSourceType
  changed: boolean
  reused: boolean
  /** Fraction (0..1) of sampled screen pixels that changed since the cached frame. */
  difference: number
  hash: string
  observedAt: string
  cachedCaptureAt: string
  capture: CaptureResult
}

export const DEFAULT_QUICK_SCAN_QUESTION = 'Explain what is on this screen and what I should know.'

export type QuickPhase = 'idle' | 'capturing' | 'loading' | 'streaming' | 'complete' | 'error'

export type QuickTurnPhase = 'loading' | 'streaming' | 'complete' | 'error'

export interface QuickOverlayTurn {
  question: string
  answer: string
  phase: QuickTurnPhase
  error: string | null
  errorCode: string | null
}

/** Small captured-screen preview for the floating chat header. */
export interface QuickContextPayload {
  thumbnail: string | null
}

/** Real window state for the floating quick-scan orb and answer popup. */
export interface QuickUiState {
  orbEnabled: boolean
  orbVisible: boolean
  popupVisible: boolean
  scanInFlight: boolean
  phase: QuickPhase
  shortcut: string
  shortcutRegistered: boolean
  trayAvailable: boolean
  mainWindowVisible: boolean
  appReady: boolean
}

/** Real state mirrored to the floating answer popup over the current app. */
export interface QuickOverlayState {
  phase: QuickPhase
  question: string | null
  text: string
  sourceName: string | null
  sourceType: ScreenSourceType | null
  capturedAt: string | null
  reused: boolean
  difference: number
  error: string | null
  errorCode: string | null
  conversationId: string | null
  requestId: string | null
  modelId: string | null
  durationMs: number | null
  startedAt: number | null
  theme: 'dark' | 'light'
  /** Full short conversation shown in the floating screen chat. */
  turns: QuickOverlayTurn[]
}

export interface QuickOverlayUpdate {
  phase?: QuickPhase
  question?: string | null
  text?: string
  error?: string | null
  errorCode?: string | null
  conversationId?: string | null
  requestId?: string | null
  modelId?: string | null
  durationMs?: number | null
  startedAt?: number | null
  theme?: 'dark' | 'light'
}

export interface QuickScanPayload {
  scanId: string
  observation: ScreenObservation
  question: string
  startedAt: number
}

export interface QuickFollowUpPayload {
  conversationId: string
  question: string
}

export interface QuickRetryPayload {
  conversationId: string | null
}

export interface StoredSession {
  accessToken: string
  refreshToken: string
  userId: string
}

export interface IpcErrorEnvelope {
  __auraError: true
  error: AuraErrorShape
}

export type IpcResult<T> = T | IpcErrorEnvelope

export function isIpcError<T>(value: IpcResult<T>): value is IpcErrorEnvelope {
  return typeof value === 'object' && value !== null && '__auraError' in value
}

export interface HelperCaptureInfo {
  path: string
  name: string
  dataUrl: string
  width: number
  height: number
  sourceName: string
  sourceType: 'screen' | 'window' | 'area' | 'image'
  capturedAt: string
}

export interface HelperTurn {
  question: string
  answer: string
  phase: QuickTurnPhase
  error: string | null
  errorCode: string | null
}

export interface HelperPanelState {
  phase: 'idle' | 'waiting' | 'loading' | 'streaming' | 'complete' | 'error'
  capture: HelperCaptureInfo | null
  conversationId: string | null
  question: string | null
  text: string
  turns: HelperTurn[]
  error: string | null
  errorCode: string | null
  startedAt: number | null
  modelId: string | null
  durationMs: number | null
  modelReady: boolean
  modelPhase: string
  modelDevice: string
  theme: 'dark'
}

export interface HelperUiState {
  captureBarVisible: boolean
  panelVisible: boolean
  pickerVisible: boolean
  snipVisible: boolean
}

export interface SnipState {
  imageDataUrl: string
  displayWidth: number
  displayHeight: number
  imageWidth: number
  imageHeight: number
}

export interface RecentScan {
  id: string
  title: string
  updatedAt: string
  ready: boolean
}

export interface SnipRect {
  x: number
  y: number
  width: number
  height: number
}

export interface VisionStatusPayload extends VisionStatusView {
  runtime: string
  device: string
}

export interface VisionTokenPayload {
  requestId: string
  token: string
}

export interface LocalSettings {
  syncEnabled: boolean
  theme: 'dark' | 'light'
  onboarded: boolean
}

export interface LocalStoreData {
  version: 1
  deviceId: string
  conversations: Conversation[]
  messages: Message[]
  attachments: Attachment[]
  runs: ModelRun[]
  settings: LocalSettings
}

export type ModelSourceKind = 'env' | 'userData' | 'resources' | 'development' | 'missing'

export interface ModelFileState {
  role: 'model' | 'projector'
  filename: string
  url: string
  /** Where this file would be cached/reused across app updates. */
  cachePath: string
  /** Currently resolved readable file (cache, env, legacy resources or dev). */
  activePath: string | null
  source: ModelSourceKind
  expectedBytes: number
  expectedSha256: string
  present: boolean
  bytes: number | null
}

export interface ModelDownloadProgress {
  role: 'model' | 'projector'
  filename: string
  receivedBytes: number
  totalBytes: number
  percent: number
}

export interface ModelStatePayload {
  modelId: string
  ready: boolean
  source: ModelSourceKind
  cacheDirectory: string
  totalBytes: number
  cachedBytes: number
  downloading: boolean
  progress: ModelDownloadProgress | null
  error: string | null
  files: ModelFileState[]
}

export type AppUpdateStatus =
  | 'disabled'
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error'

export interface AppUpdateStatePayload {
  enabled: boolean
  configured: boolean
  currentVersion: string
  status: AppUpdateStatus
  version: string | null
  releaseName: string | null
  releaseNotes: string | null
  percent: number | null
  transferred: number | null
  total: number | null
  message: string | null
  detail: string | null
  lastCheckedAt: string | null
}

export interface DesktopApi {
  getConfig(): Promise<AppConfig>
  vision: {
    getStatus(): Promise<{ status: VisionStatusPayload | null; ready: boolean }>
    prepare(): Promise<VisionStatusPayload>
    analyze(request: VisionAnalyzeRequest): Promise<VisionAnalyzeResponse>
    cancel(): Promise<void>
    onStatus(listener: (status: VisionStatusPayload) => void): () => void
    onToken(listener: (payload: VisionTokenPayload) => void): () => void
  }
  capture: {
    listSources(): Promise<ScreenSource[]>
    saveSource(sourceId: string): Promise<CaptureResult>
    observe(sourceId?: string, options?: { force?: boolean }): Promise<ScreenObservation>
    discard(path: string): Promise<void>
  }
  files: {
    pickImage(): Promise<PickedImage | null>
    readImageDataUrl(path: string): Promise<string>
    persistImage(sourcePath: string, conversationId: string): Promise<{ path: string }>
    /** Copy an observed screen capture into an attachment without consuming the cached temp frame. */
    persistCapture(sourcePath: string, conversationId: string): Promise<{ path: string }>
    saveTempImage(dataUrl: string, filename: string): Promise<PickedImage>
    discardTemp(path: string): Promise<void>
    deleteLocal(paths: string[]): Promise<void>
  }
  safe: {
    copyText(text: string): Promise<void>
    copySuggestedCommand(command: string): Promise<void>
    saveNote(text: string, title?: string): Promise<{ path: string }>
  }
  session: {
    load(): Promise<StoredSession | null>
    save(session: StoredSession): Promise<{ persisted: boolean }>
    clear(): Promise<void>
  }
  store: {
    load(): Promise<LocalStoreData>
    save(data: LocalStoreData): Promise<void>
  }
  clearLocalData(): Promise<LocalStoreData>
  onMenuNewConversation(listener: () => void): () => void
  setup: {
    finish(): Promise<void>
  }
  helper: {
    openCaptureBar(): Promise<void>
    captureWhole(): Promise<void>
    pickImage(): Promise<void>
    showWindowPicker(): Promise<void>
    listTargets(): Promise<ScreenSource[]>
    captureTarget(sourceId: string): Promise<void>
    startArea(): Promise<void>
    getSnip(): Promise<SnipState | null>
    finishSnip(rect: SnipRect): Promise<void>
    cancelSnip(): Promise<void>
    cancelCapture(): Promise<void>
    getPanel(): Promise<HelperPanelState>
    onPanel(listener: (state: HelperPanelState) => void): () => void
    ask(question: string): Promise<void>
    retry(): Promise<void>
    stop(): Promise<void>
    closePanel(): Promise<void>
    copy(text: string): Promise<void>
    saveNote(text: string, title?: string): Promise<{ path: string }>
    resizePanel(height: number): Promise<void>
    getRecent(): Promise<RecentScan[]>
    openRecent(conversationId: string): Promise<void>
    onState(listener: (state: HelperUiState) => void): () => void
  }
  quick: {
    getState(): Promise<QuickUiState>
    getOverlay(): Promise<QuickOverlayState>
    getContext(): Promise<QuickContextPayload>
    scan(): Promise<QuickUiState>
    collapse(): Promise<QuickUiState>
    retry(): Promise<void>
    ask(question: string): Promise<void>
    openInApp(): Promise<void>
    copy(text: string): Promise<void>
    resizePopup(height: number): Promise<void>
    setOrbEnabled(enabled: boolean): Promise<QuickUiState>
    beginOrbDrag(): Promise<void>
    endOrbDrag(): Promise<void>
    beginPopupDrag(): Promise<void>
    endPopupDrag(): Promise<void>
    updateOverlay(patch: QuickOverlayUpdate): Promise<void>
    claimScan(scanId: string): Promise<boolean>
    setReady(): Promise<void>
    onState(listener: (state: QuickUiState) => void): () => void
    onOverlay(listener: (state: QuickOverlayState) => void): () => void
    onContext(listener: (payload: QuickContextPayload) => void): () => void
    onScan(listener: (payload: QuickScanPayload) => void): () => void
    onFollowUp(listener: (payload: QuickFollowUpPayload) => void): () => void
    onRetry(listener: (payload: QuickRetryPayload) => void): () => void
    onOpenConversation(listener: (payload: { conversationId: string | null }) => void): () => void
  }
  models: {
    getState(): Promise<ModelStatePayload>
    download(): Promise<ModelStatePayload>
    cancel(): Promise<void>
    onState(listener: (state: ModelStatePayload) => void): () => void
  }
  updates: {
    getState(): Promise<AppUpdateStatePayload>
    check(): Promise<AppUpdateStatePayload>
    download(): Promise<AppUpdateStatePayload>
    install(): Promise<void>
    onState(listener: (state: AppUpdateStatePayload) => void): () => void
  }
}
