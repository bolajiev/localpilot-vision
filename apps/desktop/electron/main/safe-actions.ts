import { clipboard } from 'electron'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { AuraError, evaluateActionPolicy } from '@aura/core'
import { notesDir } from './store'

export function copyTextAction(text: string): void {
  if (typeof text !== 'string' || !text.trim()) {
    throw new AuraError('VALIDATION_FAILED', 'No text supplied to copy', 'There is no text to copy.')
  }
  const clipped = text.slice(0, 100_000)
  const policy = evaluateActionPolicy({ action: 'copy_text', confirmed: true, payloadPreview: clipped })
  if (!policy.allowed) {
    throw new AuraError('VALIDATION_FAILED', policy.reason ?? 'Action not allowed', 'That action is not allowed.')
  }
  clipboard.writeText(clipped)
}

/**
 * Copies a model-suggested command as a single line. LocalPilot Vision never executes it.
 */
export function copySuggestedCommandAction(command: string): void {
  if (typeof command !== 'string' || !command.trim()) {
    throw new AuraError('VALIDATION_FAILED', 'No suggested command supplied', 'There is no suggested command to copy.')
  }
  const candidate = command.trim().slice(0, 2000)
  const policy = evaluateActionPolicy({
    action: 'copy_suggested_command',
    confirmed: true,
    payloadPreview: candidate
  })
  if (!policy.allowed) {
    throw new AuraError('VALIDATION_FAILED', policy.reason ?? 'Action not allowed', 'Commands must be a single line to be copied safely.')
  }
  clipboard.writeText(candidate)
}

export function saveNoteAction(text: string, title?: string): { path: string } {
  if (typeof text !== 'string' || !text.trim()) {
    throw new AuraError('VALIDATION_FAILED', 'No note text supplied', 'There is no text to save as a note.')
  }
  const content = text.slice(0, 100_000)
  const policy = evaluateActionPolicy({ action: 'save_note', confirmed: true, payloadPreview: content.slice(0, 200) })
  if (!policy.allowed) {
    throw new AuraError('VALIDATION_FAILED', policy.reason ?? 'Action not allowed', 'That action is not allowed.')
  }
  const safeTitle = (typeof title === 'string' ? title : 'LocalPilot Vision note')
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 48) || 'LocalPilotVision-note'
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  mkdirSync(notesDir(), { recursive: true })
  const target = resolve(notesDir(), `${safeTitle}-${stamp}.md`)
  const body = `# ${safeTitle.replace(/-/g, ' ')}\n\n${content}\n`
  writeFileSync(target, body, { encoding: 'utf8', mode: 0o600 })
  return { path: target }
}

export function notesDirectory(): string {
  return join(notesDir())
}
