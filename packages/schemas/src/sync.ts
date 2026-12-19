import { z } from 'zod'
import { CapabilityPresetSchema } from './capability'
import { IdSchema, IsoDateTimeSchema } from './ids'

export const SyncStateSchema = z.enum(['local', 'syncing', 'synced', 'offline', 'error'])
export type SyncState = z.infer<typeof SyncStateSchema>

/**
 * The only shape sent through the sync layer for a conversation. Note that it
 * carries text and attachment *metadata* only; attachment bytes are uploaded
 * exclusively through the explicit attachment-sharing flow.
 */
export const SyncEnvelopeSchema = z.object({
  conversationId: IdSchema,
  title: z.string().min(1).max(120),
  activePreset: CapabilityPresetSchema,
  updatedAt: IsoDateTimeSchema,
  messages: z.array(
    z.object({
      id: IdSchema,
      role: z.enum(['user', 'assistant', 'system']),
      content: z.string().min(1),
      originalContent: z.string().nullable().optional(),
      preset: CapabilityPresetSchema.optional(),
      modelId: z.string().nullable().optional(),
      runtime: z.string().nullable().optional(),
      durationMs: z.number().int().nonnegative().nullable().optional(),
      createdAt: IsoDateTimeSchema,
      editedAt: IsoDateTimeSchema.nullable().optional(),
      extraction: z.record(z.string(), z.unknown()).nullable().optional(),
      extractionWarning: z.string().nullable().optional(),
      attachmentIds: z.array(IdSchema).optional()
    })
  ),
  attachmentRefs: z.array(
    z.object({
      id: IdSchema,
      filename: z.string(),
      mimeType: z.string(),
      fileSize: z.number().int().nonnegative(),
      sharedAcrossDevices: z.boolean()
    })
  )
})
export type SyncEnvelope = z.infer<typeof SyncEnvelopeSchema>
