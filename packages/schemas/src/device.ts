import { z } from 'zod'
import { IdSchema, IsoDateTimeSchema, NullableIsoDateTimeSchema, UserIdSchema } from './ids'

export const DEVICE_PLATFORMS = ['android', 'ios', 'windows', 'macos', 'linux', 'web'] as const
export const DevicePlatformSchema = z.enum(DEVICE_PLATFORMS)
export type DevicePlatform = z.infer<typeof DevicePlatformSchema>

export const DeviceSchema = z.object({
  id: IdSchema,
  userId: UserIdSchema,
  deviceName: z.string().trim().min(1).max(80),
  platform: DevicePlatformSchema,
  appVersion: z.string().trim().min(1).max(40),
  lastSeenAt: IsoDateTimeSchema,
  createdAt: IsoDateTimeSchema,
  revokedAt: NullableIsoDateTimeSchema.optional()
})
export type Device = z.infer<typeof DeviceSchema>

export const DeviceRegistrationSchema = DeviceSchema.pick({
  deviceName: true,
  platform: true,
  appVersion: true
}).extend({
  id: IdSchema.optional()
})
export type DeviceRegistration = z.infer<typeof DeviceRegistrationSchema>
