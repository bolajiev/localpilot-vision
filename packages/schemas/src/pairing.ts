import { z } from 'zod'
import { IdSchema, IsoDateTimeSchema, UserIdSchema } from './ids'

export const PAIRING_URL_SCHEME = 'aura://pair'
export const PAIRING_TOKEN_BYTES = 32
export const PAIRING_TTL_MS = 5 * 60 * 1000

export const PairingPayloadSchema = z.object({
  sessionId: IdSchema,
  token: z.string().min(32).max(128),
  sourceDeviceId: IdSchema,
  expiresAt: IsoDateTimeSchema
})
export type PairingPayload = z.infer<typeof PairingPayloadSchema>

export const PairingSessionSchema = z.object({
  id: IdSchema,
  userId: UserIdSchema,
  sourceDeviceId: IdSchema,
  targetDeviceId: IdSchema.nullable().optional(),
  expiresAt: IsoDateTimeSchema,
  usedAt: IsoDateTimeSchema.nullable().optional(),
  createdAt: IsoDateTimeSchema
})
export type PairingSession = z.infer<typeof PairingSessionSchema>

export const PairingRedeemResultSchema = z.object({
  sessionId: IdSchema,
  sourceDeviceId: IdSchema,
  targetDeviceId: IdSchema,
  pairedAt: IsoDateTimeSchema
})
export type PairingRedeemResult = z.infer<typeof PairingRedeemResultSchema>

/**
 * Build the QR payload. It contains only a short-lived, single-use pairing token —
 * never a permanent access token, email, or service-role key.
 */
export function createPairingUrl(payload: PairingPayload): string {
  const validated = PairingPayloadSchema.parse(payload)
  const params = new URLSearchParams({
    session: validated.sessionId,
    token: validated.token,
    source: validated.sourceDeviceId,
    exp: validated.expiresAt
  })
  return `${PAIRING_URL_SCHEME}?${params.toString()}`
}

export function parsePairingUrl(url: string): PairingPayload | null {
  try {
    const parsed = new URL(url)
    const expected = new URL(PAIRING_URL_SCHEME)
    if (parsed.protocol !== expected.protocol || parsed.host !== expected.host) return null
    const payload = {
      sessionId: parsed.searchParams.get('session'),
      token: parsed.searchParams.get('token'),
      sourceDeviceId: parsed.searchParams.get('source'),
      expiresAt: parsed.searchParams.get('exp')
    }
    const result = PairingPayloadSchema.safeParse(payload)
    return result.success ? result.data : null
  } catch {
    return null
  }
}

export function isPairingExpired(payload: Pick<PairingPayload, 'expiresAt'>, now = new Date()): boolean {
  return new Date(payload.expiresAt).getTime() <= now.getTime()
}
