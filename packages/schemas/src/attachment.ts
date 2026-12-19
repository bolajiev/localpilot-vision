import { z } from 'zod'
import { IdSchema, IsoDateTimeSchema, NullableIsoDateTimeSchema, UserIdSchema } from './ids'

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024

export const MimeTypeSchema = z.enum(ALLOWED_IMAGE_MIME_TYPES)

export const AttachmentSchema = z.object({
  id: IdSchema,
  conversationId: IdSchema,
  userId: UserIdSchema,
  filename: z.string().trim().min(1).max(200),
  mimeType: MimeTypeSchema,
  fileSize: z.number().int().positive().max(MAX_ATTACHMENT_BYTES),
  /** Local-only path/URI. Never persisted to Supabase rows. */
  localUri: z.string().min(1).optional(),
  /** Private storage object path. Set only after explicit user consent to share. */
  storagePath: z.string().min(1).nullable().optional(),
  sharedAcrossDevices: z.boolean().default(false),
  createdAt: IsoDateTimeSchema,
  deletedAt: NullableIsoDateTimeSchema.optional()
})
export type Attachment = z.infer<typeof AttachmentSchema>

/** Metadata shape allowed in the remote database or sync payloads (no local paths). */
export const RemoteAttachmentSchema = AttachmentSchema.omit({
  localUri: true
})
export type RemoteAttachment = z.infer<typeof RemoteAttachmentSchema>

export const AttachmentCreateSchema = AttachmentSchema.pick({
  conversationId: true,
  filename: true,
  mimeType: true,
  fileSize: true
}).extend({
  id: IdSchema.optional(),
  localUri: z.string().min(1).optional()
})
export type AttachmentCreate = z.infer<typeof AttachmentCreateSchema>
