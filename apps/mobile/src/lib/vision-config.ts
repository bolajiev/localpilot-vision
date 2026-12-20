import type { CapabilityPreset } from '@aura/schemas'

/**
 * Mobile inference budget tuned for interactive phone use.
 * The evaluation model read one image at 512 vision tokens and answered in
 * fewer than 120 tokens; phone CPU inference scales linearly with both, so the
 * mobile client stays inside that budget and keeps follow-up history tiny.
 */
export const MOBILE_MODEL_CONFIG = {
  contextSize: 4096,
  imageMaxTokens: 512,
  predictTokens: 160,
  timeoutMs: 600_000
} as const

export const MOBILE_HISTORY_LIMITS = {
  maxMessages: 2,
  maxChars: 1200
} as const

export const CONCISE_ANSWER_INSTRUCTION =
  'Answer in 2-3 short sentences using simple everyday words. Keep it under 60 words unless the user asks for more detail.'

export const MOBILE_PRESET_LABELS: Record<CapabilityPreset, string> = {
  understand: 'Photo',
  read: 'Document',
  work: 'Screen'
}

export const MOBILE_PRESET_EMPTY_TEXT: Record<CapabilityPreset, string> = {
  understand: 'Choose a photo or take one, then ask anything.',
  read: 'Choose a document photo, then ask anything.',
  work: 'Choose a screenshot, then ask anything.'
}

export const MOBILE_DEFAULT_QUESTIONS: Record<CapabilityPreset, string> = {
  understand: 'What is this? Explain it simply.',
  read: 'Read this and explain what it says.',
  work: 'What does this screen show? Explain anything that looks wrong.'
}

export function defaultQuestionForPreset(preset: CapabilityPreset): string {
  return MOBILE_DEFAULT_QUESTIONS[preset]
}
