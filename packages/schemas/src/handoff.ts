import { z } from 'zod'
import { IdSchema, IsoDateTimeSchema, NullableIsoDateTimeSchema, UserIdSchema } from './ids'

export const HandoffStatusSchema = z.enum(['pending', 'available', 'opened', 'revoked'])
export type HandoffStatus = z.infer<typeof HandoffStatusSchema>

export const HandoffSchema = z.object({
  id: IdSchema,
  userId: UserIdSchema,
  conversationId: IdSchema,
  sourceDeviceId: IdSchema,
  targetDeviceId: IdSchema.optional(),
  createdAt: IsoDateTimeSchema,
  openedAt: NullableIsoDateTimeSchema.optional(),
  revokedAt: NullableIsoDateTimeSchema.optional(),
  attachmentIdsShared: z.array(IdSchema).default([]),
  status: HandoffStatusSchema
})
export type Handoff = z.infer<typeof HandoffSchema>

export const HandoffCreateSchema = HandoffSchema.pick({
  conversationId: true,
  sourceDeviceId: true,
  targetDeviceId: true
}).extend({
  attachmentIdsShared: z.array(IdSchema).default([])
})
export type HandoffCreate = z.infer<typeof HandoffCreateSchema>
