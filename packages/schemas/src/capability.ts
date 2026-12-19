import { z } from 'zod'

export const CAPABILITY_PRESETS = ['understand', 'read', 'work'] as const
export const CapabilityPresetSchema = z.enum(CAPABILITY_PRESETS)
export type CapabilityPreset = z.infer<typeof CapabilityPresetSchema>
