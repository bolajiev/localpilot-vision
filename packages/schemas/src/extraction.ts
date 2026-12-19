import { z } from 'zod'

export const ExtractedFieldSchema = z.object({
  label: z.string().min(1).max(120),
  value: z.string().max(500).nullable(),
  confidenceNote: z.string().max(300).optional(),
  needsReview: z.boolean()
})
export type ExtractedField = z.infer<typeof ExtractedFieldSchema>

export const DocumentExtractionSchema = z.object({
  documentType: z.string().max(120).nullable(),
  summary: z.string().max(4000),
  fields: z.array(ExtractedFieldSchema).max(60),
  unreadableAreas: z.array(z.string().max(300)).max(40).default([]),
  userWarnings: z.array(z.string().max(300)).max(20).default([])
})
export type DocumentExtraction = z.infer<typeof DocumentExtractionSchema>
