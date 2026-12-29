import type { CapabilityPreset } from '@aura/schemas'
import { AuraError, buildPrompt, isAuraError } from '@aura/core'
import type { VisionInput, VisionProvider, VisionResult, VisionStatus } from './adapter'

export interface AnalyzeRequest {
  preset: CapabilityPreset
  question: string
  imageUris: string[]
  conversationHistory?: Array<{ role: 'user' | 'assistant'; content: string }>
  signal?: AbortSignal
  onToken?: (token: string) => void
}

/**
 * High-level orchestration shared by mobile and desktop. It composes the
 * versioned preset prompt, guarantees initialization, and converts unknown
 * failures into the shared error shape.
 */
export class VisionService {
  private readonly provider: VisionProvider
  private lastStatus: VisionStatus | null = null

  private readonly promptBuilder: (preset: CapabilityPreset, question: string) => string

  constructor(
    provider: VisionProvider,
    options: {
      onStatus?: (status: VisionStatus) => void
      /** Optional platform-specific prompt builder (defaults to the shared full prompts). */
      promptBuilder?: (preset: CapabilityPreset, question: string) => string
    } = {}
  ) {
    this.provider = provider
    this.promptBuilder = options.promptBuilder ?? buildPrompt
    const listener = options.onStatus
    if (listener) {
      this.attachStatusListener((status) => {
        if (status) listener(status)
      })
    }
  }

  attachStatusListener(listener: (status: VisionStatus | null) => void): () => void {
    listener(this.lastStatus)
    this.statusListeners.add(listener)
    return () => this.statusListeners.delete(listener)
  }

  private readonly statusListeners = new Set<(status: VisionStatus | null) => void>()

  setStatus(status: VisionStatus | null): void {
    this.lastStatus = status
    for (const listener of this.statusListeners) listener(status)
  }

  getStatus(): VisionStatus | null {
    return this.lastStatus
  }

  isReady(): boolean {
    return this.provider.isReady()
  }

  async ensureReady(): Promise<void> {
    if (this.provider.isReady()) return
    this.setStatus({
      phase: 'loading',
      message: 'Loading the vision model locally…',
      local: true,
      modelId: 'VisionPsy2'
    })
    try {
      await this.provider.initialize()
    } catch (error) {
      const auraError = normalizeInferenceError(error, 'MODEL_LOAD_FAILED')
      this.setStatus({
        phase: 'error',
        message: auraError.userMessage,
        local: true,
        modelId: 'VisionPsy2',
        errorCode: auraError.code
      })
      throw auraError
    }
  }

  async analyze(request: AnalyzeRequest): Promise<VisionResult> {
    if (!request.question.trim()) {
      throw new AuraError('VALIDATION_FAILED', 'Question is empty', 'Type a question about the image first.')
    }
    if (request.signal?.aborted) {
      throw new AuraError('INFERENCE_CANCELLED', 'Analysis was cancelled before it started', 'Analysis was cancelled.')
    }
    try {
      await this.ensureReady()
    } catch (error) {
      if (request.signal?.aborted) {
        throw new AuraError('INFERENCE_CANCELLED', 'Analysis was cancelled while loading the model', 'Analysis was cancelled.')
      }
      throw error
    }
    if (request.signal?.aborted) {
      throw new AuraError('INFERENCE_CANCELLED', 'Analysis was cancelled while loading the model', 'Analysis was cancelled.')
    }
    const prompt = this.promptBuilder(request.preset, request.question)
    const input: VisionInput = {
      imageUris: request.imageUris,
      prompt,
      conversationHistory: request.conversationHistory,
      signal: request.signal,
      onToken: request.onToken
    }
    try {
      const result = await this.provider.analyze(input)
      this.setStatus({
        phase: 'ready',
        message: `Answered locally by ${result.modelId} in ${(result.durationMs / 1000).toFixed(1)}s`,
        local: true,
        modelId: result.modelId
      })
      return result
    } catch (error) {
      const auraError = normalizeInferenceError(error, 'INFERENCE_FAILED')
      // A cancelled request must not leave the engine looking broken: the
      // loaded model is still ready for the next question.
      if (auraError.code === 'INFERENCE_CANCELLED') {
        this.setStatus({
          phase: 'ready',
          message: 'Analysis cancelled. The local model is ready.',
          local: true,
          modelId: this.lastStatus?.modelId ?? 'VisionPsy2'
        })
      } else {
        this.setStatus({
          phase: 'error',
          message: auraError.userMessage,
          local: true,
          modelId: this.lastStatus?.modelId ?? 'VisionPsy2',
          errorCode: auraError.code
        })
      }
      throw auraError
    }
  }

  async dispose(): Promise<void> {
    await this.provider.dispose()
  }
}

function normalizeInferenceError(error: unknown, fallbackCode: 'MODEL_LOAD_FAILED' | 'INFERENCE_FAILED'): AuraError {
  if (isAuraError(error)) return error
  const message = error instanceof Error ? error.message : String(error)
  return new AuraError(
    fallbackCode,
    message || 'Unknown vision error',
    fallbackCode === 'MODEL_LOAD_FAILED'
      ? 'AURA could not load the local vision model on this device.'
      : 'The model could not analyse this image. Please try again.',
    { retryable: true, cause: error }
  )
}
