import { DocumentExtractionSchema, type DocumentExtraction } from '@aura/schemas'
import { AuraError } from './errors'

export type ExtractionParseResult =
  | { ok: true; value: DocumentExtraction; raw: string }
  | {
      ok: false
      raw: string
      code: 'INVALID_MODEL_OUTPUT'
      warning: string
      issues: string[]
    }

function stripCodeFence(raw: string): string {
  const trimmed = raw.trim()
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed)
  return fenced?.[1]?.trim() ?? trimmed
}

/**
 * Validate a structured document extraction emitted by the model. Invalid
 * output is never silently discarded: callers receive the original raw text
 * together with a validation warning so it can be shown to the user.
 */
export function parseDocumentExtraction(raw: string): ExtractionParseResult {
  const candidate = stripCodeFence(raw)
  let parsed: unknown
  try {
    parsed = JSON.parse(candidate)
  } catch {
    return {
      ok: false,
      raw,
      code: 'INVALID_MODEL_OUTPUT',
      warning: 'The extracted data was not valid JSON. Showing the original model response instead.',
      issues: ['Response is not valid JSON']
    }
  }

  const result = DocumentExtractionSchema.safeParse(parsed)
  if (!result.success) {
    return {
      ok: false,
      raw,
      code: 'INVALID_MODEL_OUTPUT',
      warning: 'The extracted data did not match the expected schema. Showing the original model response instead.',
      issues: result.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
    }
  }

  return { ok: true, value: result.data, raw }
}

export function requireDocumentExtraction(raw: string): DocumentExtraction {
  const result = parseDocumentExtraction(raw)
  if (!result.ok) {
    throw new AuraError(result.code, result.warning, result.warning, { details: { issues: result.issues } })
  }
  return result.value
}

export function extractionNeedsReview(extraction: DocumentExtraction): boolean {
  return extraction.fields.some((field) => field.needsReview || field.value === null) || extraction.unreadableAreas.length > 0
}
