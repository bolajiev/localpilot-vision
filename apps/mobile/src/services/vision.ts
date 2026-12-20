import { Platform } from 'react-native'
import {
  MODEL_CATALOG,
  PRIMARY_MODEL_ID,
  QVAC_SDK_VERSION,
  QvacVisionProvider,
  VisionService,
  type AuraModelId,
  type VisionStatus
} from '@aura/ai'
import { MOBILE_MODEL_CONFIG } from '../lib/vision-config'

const MODEL_CONTEXT_SIZE = MOBILE_MODEL_CONFIG.contextSize
const IMAGE_MAX_TOKENS = MOBILE_MODEL_CONFIG.imageMaxTokens
const PREDICT_TOKENS = MOBILE_MODEL_CONFIG.predictTokens
const INFERENCE_TIMEOUT_MS = MOBILE_MODEL_CONFIG.timeoutMs

export const ACTIVE_MODEL_ID: AuraModelId = PRIMARY_MODEL_ID
export const ACTIVE_MODEL = MODEL_CATALOG[ACTIVE_MODEL_ID]
export const MOBILE_RUNTIME_LABEL = `@qvac/sdk@${QVAC_SDK_VERSION}+expo`

type StatusListener = (status: VisionStatus) => void

let provider: QvacVisionProvider | null = null
let service: VisionService | null = null
let lastStatus: VisionStatus | null = null
let lastError: string | null = null
let preparePromise: Promise<void> | null = null
const listeners = new Set<StatusListener>()

function emit(status: VisionStatus): void {
  lastStatus = status
  for (const listener of listeners) listener(status)
}

function deviceLabel(): string {
  return Platform.OS === 'android' ? `android-${String(Platform.Version)}-cpu` : `${Platform.OS}-cpu`
}

/**
 * Lazily create the real local QVAC VisionPsy2 runtime. Nothing loads until the
 * user asks AURA to analyse an image (or explicitly preloads the model).
 */
export function getVisionService(): VisionService {
  if (service) return service
  provider = new QvacVisionProvider({
    modelId: ACTIVE_MODEL_ID,
    device: 'cpu',
    ctxSize: MODEL_CONTEXT_SIZE,
    imageMinTokens: 64,
    imageMaxTokens: IMAGE_MAX_TOKENS,
    imageMaxMegapixels: 1000,
    predict: PREDICT_TOKENS,
    timeoutMs: INFERENCE_TIMEOUT_MS,
    deviceLabel: deviceLabel(),
    runtimeVersion: MOBILE_RUNTIME_LABEL,
    onStatus: emit
  })
  service = new VisionService(provider)
  return service
}

export function subscribeVisionStatus(listener: StatusListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getVisionStatus(): VisionStatus | null {
  return lastStatus
}

export function getLastVisionError(): string | null {
  return lastError
}

export function clearLastVisionError(): void {
  lastError = null
}

export function markVisionError(message: string): void {
  lastError = message
}

export async function prepareVision(): Promise<void> {
  if (preparePromise) return preparePromise
  const vision = getVisionService()
  preparePromise = vision
    .ensureReady()
    .then(() => {
      lastError = null
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : 'The local model could not be prepared.'
      lastError = message
      throw error instanceof Error ? error : new Error(message)
    })
    .finally(() => {
      preparePromise = null
    })
  return preparePromise
}

export function isVisionReady(): boolean {
  return provider?.isReady() ?? false
}
