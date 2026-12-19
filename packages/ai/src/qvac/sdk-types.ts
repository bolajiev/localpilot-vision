/**
 * Minimal structural types for the parts of @qvac/sdk@0.27 used by AURA.
 * Keeping them here makes the adapter testable without loading native binaries.
 */
export interface QvacCompletionEvent {
  type: string
  text?: string
  seq?: number
  stopReason?: string
  error?: { message?: string }
}

export interface QvacCompletionFinal {
  content?: string
  stopReason?: string
  stats?: Record<string, unknown>
}

export interface QvacCompletionRun {
  requestId: string
  events: AsyncIterable<QvacCompletionEvent>
  final: Promise<QvacCompletionFinal>
  stats?: Promise<Record<string, unknown> | undefined>
}

export interface QvacModelProgress {
  percentage?: number
  downloaded?: number
  total?: number
}

export interface QvacSdkLike {
  loadModel(options: Record<string, unknown>): Promise<string>
  completion(options: Record<string, unknown>): QvacCompletionRun
  unloadModel(options: Record<string, unknown>): Promise<unknown>
  cancel?(options: Record<string, unknown>): Promise<void>
  VERBOSITY?: { ERROR?: number | string }
  [key: string]: unknown
}

export type QvacSdkLoader = () => Promise<QvacSdkLike>

export const defaultQvacSdkLoader: QvacSdkLoader = async () => {
  const sdk = (await import('@qvac/sdk')) as unknown as QvacSdkLike
  return sdk
}
