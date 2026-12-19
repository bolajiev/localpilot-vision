import { z } from 'zod'

export const ERROR_CODES = [
  'MODEL_NOT_CONFIGURED',
  'MODEL_LOAD_FAILED',
  'MODEL_NOT_READY',
  'INFERENCE_FAILED',
  'INFERENCE_TIMEOUT',
  'INFERENCE_CANCELLED',
  'INVALID_IMAGE',
  'UNSUPPORTED_PLATFORM',
  'INVALID_MODEL_OUTPUT',
  'SYNC_NOT_CONFIGURED',
  'SYNC_FAILED',
  'UNAUTHORIZED',
  'DEVICE_REVOKED',
  'PAIRING_EXPIRED',
  'PAIRING_INVALID',
  'ATTACHMENT_CONSENT_REQUIRED',
  'ATTACHMENT_TOO_LARGE',
  'ATTACHMENT_UNSUPPORTED_TYPE',
  'VALIDATION_FAILED',
  'NOT_FOUND',
  'UNKNOWN'
] as const

export const ErrorCodeSchema = z.enum(ERROR_CODES)
export type ErrorCode = z.infer<typeof ErrorCodeSchema>

export const AuraErrorShapeSchema = z.object({
  code: ErrorCodeSchema,
  message: z.string().min(1),
  userMessage: z.string().min(1),
  retryable: z.boolean(),
  details: z.record(z.string(), z.unknown()).optional()
})
export type AuraErrorShape = z.infer<typeof AuraErrorShapeSchema>
