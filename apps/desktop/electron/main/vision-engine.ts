import { statSync } from 'node:fs'
import { AuraError, toAuraError } from '@aura/core'
import { CapabilityPresetSchema } from '@aura/schemas'
import { QvacVisionProvider, VisionService, type VisionStatus, type AuraModelId } from '@aura/ai'
import type {
  AppConfig,
  VisionAnalyzeRequest,
  VisionAnalyzeResponse,
  VisionStatusPayload
} from '../shared/ipc'
import { isAllowedImagePath } from './file-access'
import { saveBackendPreference } from './config'
import { buildDesktopPrompt, DESKTOP_MODEL_CONFIG } from '../shared/vision-config'

type Broadcast = (channel: string, payload: unknown) => void

const MODEL_CONTEXT_SIZE = DESKTOP_MODEL_CONFIG.contextSize
const IMAGE_MAX_TOKENS = DESKTOP_MODEL_CONFIG.imageMaxTokens
const PREDICT_TOKENS = DESKTOP_MODEL_CONFIG.predictTokens
const INFERENCE_TIMEOUT_MS = DESKTOP_MODEL_CONFIG.timeoutMs

/**
 * Owns the local QVAC VisionPsy2 runtime inside the Electron main process.
 * The renderer never receives SDK handles, file-system tokens, or model
 * lifecycle controls other than this narrow request/status API.
 */
export class VisionEngine {
  private provider: QvacVisionProvider | null = null
  private service: VisionService | null = null
  private activeAbort: AbortController | null = null
  private lastStatus: VisionStatus | null = null
  private resolvedDevice: 'cpu' | 'gpu'
  private deviceLabel: string
  readonly runtimeLabel: string

  constructor(
    private readonly config: AppConfig,
    private readonly broadcast: Broadcast,
    private readonly resolveModelPaths?: () => { modelPath: string | null; projectionPath: string | null }
  ) {
    this.resolvedDevice = config.vision.device === 'cpu' ? 'cpu' : 'gpu'
    this.deviceLabel = `${config.platform}-${this.resolvedDevice}`
    this.runtimeLabel = config.vision.runtime
  }

  private ensureService(): VisionService {
    if (this.service) return this.service
    const vision = this.config.vision
    const modelPaths = this.resolveModelPaths?.() ?? {
      modelPath: vision.modelPath,
      projectionPath: vision.projectionPath
    }
    const useLocalFiles = Boolean(modelPaths.modelPath && modelPaths.projectionPath)
    const provider = new QvacVisionProvider({
      modelId: vision.modelId as AuraModelId,
      modelSrc: useLocalFiles ? (modelPaths.modelPath ?? undefined) : undefined,
      projectionModelSrc: useLocalFiles ? (modelPaths.projectionPath ?? undefined) : undefined,
      device: vision.device === 'gpu' ? 'gpu' : 'cpu',
      ctxSize: MODEL_CONTEXT_SIZE,
      imageMinTokens: 64,
      imageMaxTokens: IMAGE_MAX_TOKENS,
      imageMaxMegapixels: 1000,
      threads: DESKTOP_MODEL_CONFIG.threads,
      threadsBatch: DESKTOP_MODEL_CONFIG.threads,
      predict: PREDICT_TOKENS,
      timeoutMs: INFERENCE_TIMEOUT_MS,
      deviceLabel: this.deviceLabel,
      deviceLabelFor: (device) => `${this.config.platform}-${device}`,
      onBackendResolved: (device) => {
        this.resolvedDevice = device
        this.deviceLabel = `${this.config.platform}-${device}`
        saveBackendPreference(device)
      },
      runtimeVersion: `${this.runtimeLabel}+bare`,
      onStatus: (status) => {
        this.lastStatus = status
        this.service?.setStatus(status)
      },
      validateImages: async (paths) => {
        for (const path of paths) {
          if (!isAllowedImagePath(path)) {
            throw new AuraError('INVALID_IMAGE', 'Image path was not selected by the user', 'Add the image again before asking LocalPilot Vision to analyse it.')
          }
          let stats
          try {
            stats = statSync(path)
          } catch {
            throw new AuraError('INVALID_IMAGE', 'Image file is missing', 'That image could not be found locally. Add it again.')
          }
          if (!stats.isFile() || stats.size <= 0) {
            throw new AuraError('INVALID_IMAGE', 'Image file is unreadable', 'That image could not be read locally. Add it again.')
          }
        }
      }
    })

    const service = new VisionService(provider, { promptBuilder: buildDesktopPrompt })
    service.attachStatusListener((status) => {
      if (!status) return
      this.lastStatus = status
      this.broadcast('vision:status', this.toPayload(status))
    })
    this.provider = provider
    this.service = service
    return service
  }

  private toPayload(status: VisionStatus): VisionStatusPayload {
    return {
      ...status,
      runtime: this.runtimeLabel,
      device: this.deviceLabel
    }
  }

  getDiagnostics(): { requestedDevice: string; resolvedDevice: 'cpu' | 'gpu'; modelReady: boolean; busy: boolean } {
    return {
      requestedDevice: this.config.vision.device,
      resolvedDevice: this.resolvedDevice,
      modelReady: this.provider?.isReady() ?? false,
      busy: this.activeAbort !== null
    }
  }

  isBusy(): boolean {
    return this.activeAbort !== null
  }

  getStatus(): { status: VisionStatusPayload | null; ready: boolean } {
    return {
      status: this.lastStatus ? this.toPayload(this.lastStatus) : null,
      ready: this.provider?.isReady() ?? false
    }
  }

  async prepare(): Promise<VisionStatusPayload> {
    const service = this.ensureService()
    await service.ensureReady()
    this.lastStatus = service.getStatus() ?? {
      phase: 'ready',
      message: `${this.config.vision.modelId} ready locally`,
      local: true,
      modelId: this.config.vision.modelId
    }
    return this.toPayload(this.lastStatus)
  }

  async analyze(raw: unknown, hooks?: { onToken?: (token: string) => void }): Promise<VisionAnalyzeResponse> {
    const request = validateAnalyzeRequest(raw)
    for (const path of request.imagePaths) {
      if (!isAllowedImagePath(path)) {
        throw new AuraError('INVALID_IMAGE', 'Image path was not authorized', 'Add the image again before asking LocalPilot Vision to analyse it.')
      }
    }
    if (this.activeAbort) {
      throw new AuraError(
        'INFERENCE_FAILED',
        'An inference is already running',
        'LocalPilot Vision is still analysing the previous request. Wait for it to finish or cancel it.',
        { retryable: true }
      )
    }
    const abort = new AbortController()
    this.activeAbort = abort
    const service = this.ensureService()
    try {
      const result = await service.analyze({
        preset: request.preset,
        question: request.question,
        imageUris: request.imagePaths,
        conversationHistory: request.history,
        signal: abort.signal,
        onToken: (token) => {
          this.broadcast('vision:token', { requestId: request.requestId, token })
          hooks?.onToken?.(token)
        }
      })
      return {
        text: result.text,
        modelId: result.modelId,
        runtime: result.runtime,
        durationMs: result.durationMs,
        device: result.device,
        ...(result.stats ? { stats: result.stats } : {})
      }
    } catch (error) {
      const auraError = toAuraError(error, 'INFERENCE_FAILED')
      throw auraError
    } finally {
      if (this.activeAbort === abort) this.activeAbort = null
    }
  }

  cancel(): void {
    this.activeAbort?.abort()
  }

  async dispose(): Promise<void> {
    this.activeAbort?.abort()
    this.activeAbort = null
    if (this.service) {
      await this.service.dispose()
    }
  }
}

function validateAnalyzeRequest(raw: unknown): VisionAnalyzeRequest {
  if (!raw || typeof raw !== 'object') {
    throw new AuraError('VALIDATION_FAILED', 'Malformed analysis request', 'Something went wrong preparing the request. Please try again.')
  }
  const value = raw as Record<string, unknown>
  const requestId = typeof value.requestId === 'string' && value.requestId.length > 0 && value.requestId.length <= 120 ? value.requestId : null
  const question = typeof value.question === 'string' ? value.question.trim() : ''
  const presetResult = CapabilityPresetSchema.safeParse(value.preset)
  const imagePaths = Array.isArray(value.imagePaths)
    ? value.imagePaths.filter((item): item is string => typeof item === 'string' && item.length > 0)
    : []
  const history = Array.isArray(value.history)
    ? value.history
        .filter(
          (item): item is { role: 'user' | 'assistant'; content: string } =>
            Boolean(item) &&
            typeof item === 'object' &&
            ((item as { role?: unknown }).role === 'user' || (item as { role?: unknown }).role === 'assistant') &&
            typeof (item as { content?: unknown }).content === 'string'
        )
        .slice(-16)
        .map((item) => ({ role: item.role, content: item.content.slice(0, 12_000) }))
    : []

  if (!requestId) {
    throw new AuraError('VALIDATION_FAILED', 'Missing request id', 'Something went wrong preparing the request. Please try again.')
  }
  if (!presetResult.success) {
    throw new AuraError('VALIDATION_FAILED', 'Unknown capability preset', 'Choose Understand, Read, or Work and try again.')
  }
  if (!question) {
    throw new AuraError('VALIDATION_FAILED', 'Question is empty', 'Type a question about the image first.')
  }
  if (question.length > 4000) {
    throw new AuraError('VALIDATION_FAILED', 'Question is too long', 'Keep the question under 4000 characters.')
  }
  if (imagePaths.length === 0) {
    throw new AuraError('INVALID_IMAGE', 'No image supplied', 'Add a photo or screenshot before asking LocalPilot Vision.')
  }
  if (imagePaths.length > 4) {
    throw new AuraError('INVALID_IMAGE', 'Too many images supplied', 'Attach up to 4 images in one request.')
  }
  return {
    requestId,
    preset: presetResult.data,
    question,
    imagePaths: imagePaths.map((item) => item.slice(0, 4096)),
    history
  }
}
