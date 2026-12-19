import { z } from 'zod'
import { CapabilityPresetSchema } from './capability'
import { IdSchema, IsoDateTimeSchema, NullableIsoDateTimeSchema, UserIdSchema } from './ids'

export const ConversationSchema = z.object({
  id: IdSchema,
  userId: UserIdSchema,
  title: z.string().trim().min(1).max(120),
  activePreset: CapabilityPresetSchema,
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
  deletedAt: NullableIsoDateTimeSchema.optional(),
  sourceDeviceId: IdSchema.optional()
})
export type Conversation = z.infer<typeof ConversationSchema>

export const ConversationCreateSchema = ConversationSchema.pick({
  title: true,
  activePreset: true
}).extend({
  id: IdSchema.optional(),
  title: z.string().trim().min(1).max(120).default('New conversation')
})
export type ConversationCreate = z.infer<typeof ConversationCreateSchema>

export const ConversationUpdateSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  activePreset: CapabilityPresetSchema.optional(),
  updatedAt: IsoDateTimeSchema
})
export type ConversationUpdate = z.infer<typeof ConversationUpdateSchema>
