import { z } from 'zod'
import { IdSchema, IsoDateTimeSchema, UserIdSchema } from './ids'

export const ModelRunSchema = z.object({
  id: IdSchema,
  userId: UserIdSchema,
  conversationId: IdSchema,
  messageId: IdSchema.nullable(),
  deviceId: IdSchema,
  modelId: z.string().min(1).max(120),
  runtimeVersion: z.string().min(1).max(160),
  devicePlatform: z.string().min(1).max(40),
  deviceModel: z.string().min(1).max(120),
  durationMs: z.number().int().nonnegative(),
  success: z.boolean(),
  errorCode: z.string().min(1).max(80).nullable(),
  createdAt: IsoDateTimeSchema
})
export type ModelRun = z.infer<typeof ModelRunSchema>

export const ModelRunCreateSchema = ModelRunSchema.omit({
  id: true,
  userId: true,
  createdAt: true
}).extend({
  id: IdSchema.optional(),
  createdAt: IsoDateTimeSchema.optional()
})
export type ModelRunCreate = z.infer<typeof ModelRunCreateSchema>
