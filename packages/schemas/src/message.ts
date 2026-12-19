import { z } from 'zod'
import { CapabilityPresetSchema } from './capability'
import { DocumentExtractionSchema } from './extraction'
import { IdSchema, IsoDateTimeSchema, NullableIsoDateTimeSchema, UserIdSchema } from './ids'

export const MessageRoleSchema = z.enum(['user', 'assistant', 'system'])
export type MessageRole = z.infer<typeof MessageRoleSchema>

export const MessageSchema = z.object({
  id: IdSchema,
  conversationId: IdSchema,
  userId: UserIdSchema,
  deviceId: IdSchema,
  role: MessageRoleSchema,
  /** Final user-facing text. For assistant replies this may be edited by a human. */
  content: z.string().min(1).max(32_000),
  /** Unmodified model output, preserved when the user edits a reply. */
  originalContent: z.string().max(32_000).nullable().optional(),
  preset: CapabilityPresetSchema.optional(),
  modelId: z.string().min(1).max(120).nullable().optional(),
  runtime: z.string().min(1).max(160).nullable().optional(),
  durationMs: z.number().int().nonnegative().nullable().optional(),
  createdAt: IsoDateTimeSchema,
  editedAt: NullableIsoDateTimeSchema.optional(),
  editedByDeviceId: IdSchema.optional(),
  extraction: DocumentExtractionSchema.nullable().optional(),
  extractionWarning: z.string().max(500).nullable().optional(),
  /** Local attachment IDs associated with this message (metadata only). */
  attachmentIds: z.array(IdSchema).max(8).optional()
})
export type Message = z.infer<typeof MessageSchema>

export const MessageCreateSchema = MessageSchema.pick({
  conversationId: true,
  role: true,
  content: true,
  preset: true
}).extend({
  id: IdSchema.optional(),
  deviceId: IdSchema.optional(),
  userId: UserIdSchema.optional(),
  originalContent: z.string().max(32_000).nullable().optional(),
  modelId: z.string().max(120).nullable().optional(),
  runtime: z.string().max(160).nullable().optional(),
  durationMs: z.number().int().nonnegative().nullable().optional(),
  extraction: DocumentExtractionSchema.nullable().optional(),
  extractionWarning: z.string().max(500).nullable().optional(),
  attachmentIds: z.array(IdSchema).max(8).optional()
})
export type MessageCreate = z.infer<typeof MessageCreateSchema>

export const MessageEditSchema = z.object({
  content: z.string().trim().min(1).max(32_000),
  editedAt: IsoDateTimeSchema,
  editedByDeviceId: IdSchema.optional()
})
export type MessageEdit = z.infer<typeof MessageEditSchema>
