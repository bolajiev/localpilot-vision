/**
 * Application-owned vision provider interface. UI code depends on this and
 * never on QVAC-specific APIs.
 */
export type VisionInput = {
  imageUris: string[]
  prompt: string
  conversationHistory?: Array<{
    role: 'user' | 'assistant'
    content: string
  }>
  /** Optional cancellation signal. */
  signal?: AbortSignal
  /** Optional per-request timeout override. */
  timeoutMs?: number
  /** Optional streaming callback for user-visible progress. */
  onToken?: (token: string) => void
}

export type VisionResult = {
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

export interface VisionProvider {
  initialize(): Promise<void>
  isReady(): boolean
  analyze(input: VisionInput): Promise<VisionResult>
  dispose(): Promise<void>
}

export type VisionPhase =
  | 'idle'
  | 'checking'
  | 'loading'
  | 'ready'
  | 'inferring'
  | 'error'
  | 'disposed'

export interface VisionStatus {
  phase: VisionPhase
  message: string
  /** True when inference runs on this device rather than a cloud API. */
  local: true
  modelId: string
  progress?: number
  errorCode?: string
}
