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
}
