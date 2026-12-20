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

export type WindowMode = 'expanded' | 'compact'

export interface WindowModeState {
  mode: WindowMode
  alwaysOnTop: boolean
  width: number
  height: number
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
  windowMode: {
    getMode(): Promise<WindowModeState>
    setMode(mode: WindowMode): Promise<WindowModeState>
    onMode(listener: (state: WindowModeState) => void): () => void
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
