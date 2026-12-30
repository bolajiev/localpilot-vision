import { AuraError, toAuraError } from '@aura/core'
import type { AuraErrorShape } from '@aura/schemas'
import type { VisionInput, VisionProvider, VisionResult, VisionStatus } from '../adapter'
import { getModelSpec, QVAC_SDK_VERSION, type AuraModelId } from '../models'
import {
  defaultQvacSdkLoader,
  type QvacCompletionEvent,
  type QvacSdkLike,
  type QvacSdkLoader
} from './sdk-types'

export interface QvacVisionProviderOptions {
  /** AURA model identifier, e.g. VisionPsy2-850M. */
  modelId?: AuraModelId
  /**
   * Local GGUF path for the language-model weights. When omitted, the SDK
   * registry constant is used (on mobile the SDK downloads the registry model).
   */
  modelSrc?: string
  /** Local GGUF path for the vision projector (mmproj). */
  projectionModelSrc?: string
  /** "cpu" works everywhere; "gpu" requires a QVAC-supported GPU backend. */
  device?: 'cpu' | 'gpu'
  ctxSize?: number
  imageMinTokens?: number
  imageMaxTokens?: number
  imageMaxMegapixels?: number
  /** CPU generation threads (also used for CPU fallback when GPU load fails). */
  threads?: number
  /** CPU prompt/batch threads. */
  threadsBatch?: number
  /** Writable OpenCL kernel cache directory on Android for fast GPU startup. */
  openclCacheDir?: string
  predict?: number
  timeoutMs?: number
  /** Human-readable device label recorded with every result. */
  deviceLabel?: string
  /** Optional label builder once the actual backend (GPU or CPU fallback) is known. */
  deviceLabelFor?: (device: 'cpu' | 'gpu') => string
  /** Reports the backend that actually loaded (GPU or CPU fallback). */
  onBackendResolved?: (device: 'cpu' | 'gpu') => void
  runtimeVersion?: string
  onStatus?: (status: VisionStatus) => void
  /** Injectable for tests; production uses the real @qvac/sdk. */
  sdk?: QvacSdkLike
  loadSdk?: QvacSdkLoader
  /** Optional local image validation hook (existence/readability check). */
  validateImages?: (imageUris: string[]) => Promise<void>
  now?: () => number
}

const DEFAULT_CTX_SIZE = 32768
const DEFAULT_IMAGE_MAX_TOKENS = 8192
const DEFAULT_PREDICT = 768
const DEFAULT_TIMEOUT_MS = 180_000

/**
 * Normalize a file URI or plain path into the path form QVAC expects. This is
 * string-only so it works in Node, Electron and React Native.
 */
export function normalizeImagePath(uri: string): string {
  if (uri.startsWith('file://')) {
    try {
      return decodeURIComponent(new URL(uri).pathname)
    } catch {
      return uri.slice('file://'.length)
    }
  }
  return uri
}

export class QvacVisionProvider implements VisionProvider {
  private readonly options: QvacVisionProviderOptions
  private readonly spec
  private readonly now: () => number
  private sdk: QvacSdkLike | null = null
  private loadedModelHandle: string | null = null
  private loadPromise: Promise<void> | null = null
  private activeRun: { requestId: string } | null = null
  private disposed = false
  private resolvedDevice: 'cpu' | 'gpu' | null = null

  constructor(options: QvacVisionProviderOptions = {}) {
    this.options = options
    this.sdk = options.sdk ?? null
    this.spec = getModelSpec(options.modelId ?? 'VisionPsy2-850M')
    this.now = options.now ?? (() => Date.now())
  }

  get modelId(): string {
    return this.spec.id
  }

  get runtimeLabel(): string {
    return this.options.runtimeVersion ?? `@qvac/sdk@${QVAC_SDK_VERSION}+bare`
  }

  get deviceLabel(): string {
    if (this.resolvedDevice && this.options.deviceLabelFor) {
      return this.options.deviceLabelFor(this.resolvedDevice)
    }
    return this.options.deviceLabel ?? `${this.options.device ?? 'cpu'}-device`
  }

  isReady(): boolean {
    return this.loadedModelHandle !== null && !this.disposed
  }

  private emit(status: VisionStatus): void {
    this.options.onStatus?.(status)
  }

  private errorShape(error: AuraError): AuraErrorShape {
    return error.toShape()
  }

  async initialize(): Promise<void> {
    if (this.disposed) {
      throw new AuraError('MODEL_NOT_READY', 'Provider was disposed', 'The vision engine has been shut down.')
    }
    if (this.isReady()) return
    if (this.loadPromise) return this.loadPromise

    this.loadPromise = this.initializeInternal()
    try {
      await this.loadPromise
    } finally {
      this.loadPromise = null
    }
  }

  private async initializeInternal(): Promise<void> {
    const started = this.now()
    this.emit({
      phase: 'loading',
      message: `Loading ${this.spec.id} locally…`,
      local: true,
      modelId: this.spec.id,
      progress: 0
    })

    try {
      const sdk = this.sdk ?? (await (this.options.loadSdk ?? defaultQvacSdkLoader)())
      this.sdk = sdk

      // Prefer the SDK registry constant as the model/projection source when
      // explicit local files were not supplied. The registry resolves cached
      // downloads (including local-file style paths set by the caller).
      const modelSrc = this.options.modelSrc ?? sdk[this.spec.sdkModelConstant] ?? this.spec.sdkModelConstant
      const projectionModelSrc =
        this.options.projectionModelSrc ?? sdk[this.spec.sdkProjectionConstant] ?? this.spec.sdkProjectionConstant

      const requestedDevice = this.options.device ?? 'cpu'
      const baseModelConfig: Record<string, unknown> = {
        projectionModelSrc,
        device: requestedDevice,
        ctxSize: this.options.ctxSize ?? DEFAULT_CTX_SIZE,
        imageMinTokens: this.options.imageMinTokens ?? 64,
        imageMaxTokens: this.options.imageMaxTokens ?? DEFAULT_IMAGE_MAX_TOKENS,
        imageMaxMegapixels: this.options.imageMaxMegapixels ?? 1000,
        imageTileMode: 'disabled',
        verbosity: sdk.VERBOSITY?.ERROR ?? 0
      }
      if (this.options.threads !== undefined) baseModelConfig.threads = this.options.threads
      if (this.options.threadsBatch !== undefined) baseModelConfig.threadsBatch = this.options.threadsBatch
      if (this.options.openclCacheDir) baseModelConfig.openclCacheDir = this.options.openclCacheDir

      const onProgress = (progress: { percentage?: number; downloaded?: number; total?: number }) => {
        const percent = typeof progress.percentage === 'number' ? Math.max(0, Math.min(100, progress.percentage)) : undefined
        this.emit({
          phase: 'loading',
          message:
            percent !== undefined && percent < 100
              ? `Preparing ${this.spec.id} locally (${percent.toFixed(0)}%)…`
              : `Loading ${this.spec.id} locally…`,
          local: true,
          modelId: this.spec.id,
          progress: percent
        })
      }

      // Prefer GPU (Vulkan/OpenCL on Android, Metal/CUDA/Vulkan on desktop).
      // If GPU initialization fails, retry the same model on CPU so a device
      // with an unsupported driver still gets a local answer instead of an error.
      let modelHandle: string
      try {
        modelHandle = await sdk.loadModel({
          modelSrc,
          modelType: 'llamacpp-completion',
          modelConfig: baseModelConfig,
          onProgress
        })
      } catch (gpuError) {
        if (requestedDevice !== 'gpu') throw gpuError
        this.emit({
          phase: 'loading',
          message: `GPU unavailable — loading ${this.spec.id} on CPU…`,
          local: true,
          modelId: this.spec.id
        })
        modelHandle = await sdk.loadModel({
          modelSrc,
          modelType: 'llamacpp-completion',
          modelConfig: { ...baseModelConfig, device: 'cpu' },
          onProgress
        })
        // This load definitely succeeded after an explicit GPU-to-CPU retry.
        this.resolvedDevice = 'cpu'
        this.options.onBackendResolved?.('cpu')
      }

      if (typeof modelHandle !== 'string' || !modelHandle) {
        throw new Error('QVAC loadModel did not return a model handle')
      }
      this.loadedModelHandle = modelHandle
      const seconds = ((this.now() - started) / 1000).toFixed(1)
      this.emit({
        phase: 'ready',
        message: `${this.spec.id} ready locally (${seconds}s load)`,
        local: true,
        modelId: this.spec.id,
        progress: 100
      })
    } catch (error) {
      const auraError = toAuraError(error, 'MODEL_LOAD_FAILED')
      const mapped =
        auraError.code === 'UNKNOWN'
          ? new AuraError('MODEL_LOAD_FAILED', auraError.message, `AURA could not load ${this.spec.id} on this device.`, {
              retryable: true,
              cause: error
            })
          : auraError
      this.loadedModelHandle = null
      this.emit({
        phase: 'error',
        message: mapped.userMessage,
        local: true,
        modelId: this.spec.id,
        errorCode: mapped.code
      })
      throw mapped
    }
  }

  async analyze(input: VisionInput): Promise<VisionResult> {
    if (this.disposed) {
      throw new AuraError('MODEL_NOT_READY', 'Provider was disposed', 'The vision engine has been shut down.')
    }
    if (!this.isReady() || !this.sdk || !this.loadedModelHandle) {
      throw new AuraError('MODEL_NOT_READY', 'Model is not initialized', 'The vision model is not ready yet.')
    }
    if (!input.prompt || !input.prompt.trim()) {
      throw new AuraError('VALIDATION_FAILED', 'Prompt is empty', 'Type a question about the image first.')
    }
    if (!Array.isArray(input.imageUris) || input.imageUris.length === 0) {
      throw new AuraError('INVALID_IMAGE', 'No image supplied', 'Add a photo or screenshot before asking AURA.')
    }
    if (this.activeRun) {
      throw new AuraError(
        'INFERENCE_FAILED',
        'An inference is already running',
        'AURA is still analysing the previous image. Wait for it to finish.',
        { retryable: true }
      )
    }

    const paths = input.imageUris.map(normalizeImagePath).filter((value) => value.length > 0)
    if (paths.length !== input.imageUris.length) {
      throw new AuraError('INVALID_IMAGE', 'Image path is empty', 'That image could not be read.')
    }

    try {
      if (this.options.validateImages) {
        await this.options.validateImages(paths)
      }
    } catch (error) {
      if (error instanceof AuraError) throw error
      throw new AuraError('INVALID_IMAGE', 'Image validation failed', 'The selected image could not be read.', {
        cause: error
      })
    }

    const sdk = this.sdk
    const runtime = this.runtimeLabel
    const started = this.now()
    const timeoutMs = input.timeoutMs ?? this.options.timeoutMs ?? DEFAULT_TIMEOUT_MS

    const history = [
      ...(input.conversationHistory ?? []).map((message) => ({ role: message.role, content: message.content })),
      {
        role: 'user',
        content: [
          ...paths.map((path) => ({ type: 'media' as const, path })),
          { type: 'text' as const, text: input.prompt }
        ]
      }
    ]

    this.emit({
      phase: 'inferring',
      message: `Analysing locally with ${this.spec.id}…`,
      local: true,
      modelId: this.spec.id
    })

    let run
    try {
      run = sdk.completion({
        modelId: this.loadedModelHandle,
        history,
        stream: true,
        generationParams: {
          temperature: 0,
          repeatPenalty: 1,
          predict: this.options.predict ?? DEFAULT_PREDICT,
          reasoningBudget: 0
        }
      })
      this.activeRun = { requestId: run.requestId }
    } catch (error) {
      this.emit({ phase: 'error', message: 'Inference could not start', local: true, modelId: this.spec.id })
      throw new AuraError('INFERENCE_FAILED', error instanceof Error ? error.message : String(error), 'The model could not start analysing this image. Please try again.', {
        retryable: true,
        cause: error
      })
    }

    let timedOut = false
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | null = null
    const cancelRun = () => {
      try {
        void sdk.cancel?.({ requestId: run.requestId })?.catch?.(() => undefined)
      } catch {
        // Cancellation is best-effort; the timeout/abort error is still surfaced.
      }
    }
    const onAbort = () => {
      cancelled = true
      cancelRun()
    }

    if (input.signal) {
      if (input.signal.aborted) {
        cancelled = true
        cancelRun()
      } else {
        input.signal.addEventListener('abort', onAbort, { once: true })
      }
    }
    timer = setTimeout(() => {
      timedOut = true
      cancelRun()
    }, timeoutMs)

    let text = ''
    try {
      for await (const event of run.events as AsyncIterable<QvacCompletionEvent>) {
        if (event.type === 'contentDelta' && typeof event.text === 'string') {
          text += event.text
          input.onToken?.(event.text)
        } else if (event.type === 'completionDone' && event.stopReason === 'error') {
          throw new Error(event.error?.message ?? 'Model reported an inference error')
        }
        if (timedOut || cancelled) break
      }

      if (timedOut) {
        throw new AuraError(
          'INFERENCE_TIMEOUT',
          `Inference exceeded ${timeoutMs} ms`,
          'The model took too long to answer. You can retry with a smaller image or a shorter question.',
          { retryable: true }
        )
      }
      if (cancelled) {
        throw new AuraError('INFERENCE_CANCELLED', 'Inference was cancelled', 'Analysis was cancelled.')
      }
      // Surface final errors / stop reasons where available.
      const final = await run.final.catch((error: unknown) => {
        throw new AuraError('INFERENCE_FAILED', error instanceof Error ? error.message : String(error), 'The model could not finish analysing this image. Please try again.', {
          retryable: true,
          cause: error
        })
      })
      if (final?.stopReason === 'error') {
        throw new AuraError('INFERENCE_FAILED', 'Model finished with an error', 'The model could not finish analysing this image. Please try again.', {
          retryable: true
        })
      }
      if (!text.trim() && typeof final?.content === 'string') {
        text = final.content
      }
      if (!text.trim()) {
        throw new AuraError('INFERENCE_FAILED', 'Model returned an empty response', 'The model did not return an answer. Please try again or rephrase the question.', {
          retryable: true
        })
      }
    } catch (error) {
      this.emit({
        phase: 'error',
        message: error instanceof AuraError ? error.userMessage : 'Inference failed',
        local: true,
        modelId: this.spec.id,
        errorCode: error instanceof AuraError ? error.code : 'INFERENCE_FAILED'
      })
      if (error instanceof AuraError) throw error
      throw new AuraError('INFERENCE_FAILED', error instanceof Error ? error.message : String(error), 'The model could not finish analysing this image. Please try again.', {
        retryable: true,
        cause: error
      })
    } finally {
      if (timer) clearTimeout(timer)
      if (input.signal) input.signal.removeEventListener('abort', onAbort)
      this.activeRun = null
    }

    const durationMs = Math.max(0, Math.round(this.now() - started))
    const rawStats = await run.stats?.catch?.(() => undefined)
    const stats = rawStats
      ? {
          promptTokens: typeof rawStats.promptTokens === 'number' ? rawStats.promptTokens : undefined,
          generatedTokens: typeof rawStats.generatedTokens === 'number' ? rawStats.generatedTokens : undefined,
          tokensPerSecond: typeof rawStats.tokensPerSecond === 'number' ? rawStats.tokensPerSecond : undefined,
          timeToFirstToken: typeof rawStats.timeToFirstToken === 'number' ? rawStats.timeToFirstToken : undefined,
          backendDevice: typeof rawStats.backendDevice === 'string' ? rawStats.backendDevice : undefined
        }
      : undefined
    const reportedBackend = stats?.backendDevice === 'cpu' || stats?.backendDevice === 'gpu' ? stats.backendDevice : null
    if (reportedBackend && reportedBackend !== this.resolvedDevice) {
      this.resolvedDevice = reportedBackend
      this.options.onBackendResolved?.(reportedBackend)
    }

    this.emit({
      phase: 'ready',
      message: `Answered locally by ${this.spec.id} in ${(durationMs / 1000).toFixed(1)}s`,
      local: true,
      modelId: this.spec.id
    })

    return {
      text: text.trim(),
      modelId: this.spec.id,
      runtime,
      durationMs,
      device: this.deviceLabel,
      stats
    }
  }

  async dispose(): Promise<void> {
    if (this.disposed) return
    this.disposed = true
    const handle = this.loadedModelHandle
    this.loadedModelHandle = null
    if (handle && this.sdk) {
      try {
        await this.sdk.unloadModel({ modelId: handle, clearStorage: false })
      } catch {
        // Unload failures must not hide disposal; resources are released by process exit.
      }
    }
    this.emit({
      phase: 'disposed',
      message: 'Vision engine shut down',
      local: true,
      modelId: this.spec.id
    })
  }
}
