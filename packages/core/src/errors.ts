import { AuraErrorShapeSchema, ErrorCodeSchema, type AuraErrorShape, type ErrorCode } from '@aura/schemas'

export class AuraError extends Error {
  readonly code: ErrorCode
  readonly userMessage: string
  readonly retryable: boolean
  readonly details?: Record<string, unknown>

  constructor(
    code: ErrorCode,
    message: string,
    userMessage: string,
    options: { retryable?: boolean; details?: Record<string, unknown>; cause?: unknown } = {}
  ) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause })
    this.name = 'AuraError'
    this.code = ErrorCodeSchema.parse(code)
    this.userMessage = userMessage
    this.retryable = options.retryable ?? false
    this.details = options.details
  }

  toShape(): AuraErrorShape {
    return AuraErrorShapeSchema.parse({
      code: this.code,
      message: this.message,
      userMessage: this.userMessage,
      retryable: this.retryable,
      ...(this.details ? { details: this.details } : {})
    })
  }
}

export function isAuraError(value: unknown): value is AuraError {
  return value instanceof AuraError
}

/**
 * Convert any thrown value to the shared error shape. Unknown errors keep a
 * generic user-facing message so stack traces and secrets never reach the UI.
 */
export function toAuraError(value: unknown, fallbackCode: ErrorCode = 'UNKNOWN'): AuraError {
  if (isAuraError(value)) return value
  const message = value instanceof Error ? value.message : String(value)
  return new AuraError(fallbackCode, message || 'Unexpected error', 'Something went wrong. Please try again.')
}

export function errorShapeFromUnknown(value: unknown, fallbackCode: ErrorCode = 'UNKNOWN'): AuraErrorShape {
  return toAuraError(value, fallbackCode).toShape()
}
