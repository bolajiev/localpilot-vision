export const SAFE_ACTIONS = ['copy_text', 'save_note', 'copy_suggested_command', 'open_user_selected_file'] as const
export type SafeAction = (typeof SAFE_ACTIONS)[number]

export interface ActionDescription {
  id: SafeAction
  label: string
  description: string
  requiresConfirmation: true
}

const DESCRIPTIONS: Record<SafeAction, ActionDescription> = {
  copy_text: {
    id: 'copy_text',
    label: 'Copy text',
    description: 'Copies the selected assistant text to the system clipboard.',
    requiresConfirmation: true
  },
  save_note: {
    id: 'save_note',
    label: 'Save AURA note',
    description: 'Saves the selected text as a note inside AURA. Nothing outside the app is changed.',
    requiresConfirmation: true
  },
  copy_suggested_command: {
    id: 'copy_suggested_command',
    label: 'Copy suggested command',
    description: 'Copies a command to the clipboard without running it.',
    requiresConfirmation: true
  },
  open_user_selected_file: {
    id: 'open_user_selected_file',
    label: 'Open a file you choose',
    description: 'Opens a file only after you select it in the system file picker.',
    requiresConfirmation: true
  }
}

export function isSafeAction(value: string): value is SafeAction {
  return (SAFE_ACTIONS as readonly string[]).includes(value)
}

export function describeSafeAction(action: SafeAction): ActionDescription {
  return DESCRIPTIONS[action]
}

export interface ActionRequest {
  action: SafeAction
  confirmed: boolean
  payloadPreview: string
}

export interface ActionPolicyResult {
  allowed: boolean
  reason?: string
}

/**
 * The MVP only permits a tiny allow-list of reversible actions. Every action
 * must be confirmed by the user, and destructive / financial / messaging
 * actions are never allowed regardless of model output.
 */
export function evaluateActionPolicy(request: ActionRequest): ActionPolicyResult {
  if (!isSafeAction(request.action)) {
    return { allowed: false, reason: 'This action is not permitted in the AURA MVP.' }
  }
  if (!request.confirmed) {
    return { allowed: false, reason: 'User confirmation is required before this action runs.' }
  }
  if (request.action === 'copy_suggested_command') {
    const clean = request.payloadPreview.trim()
    if (!clean) return { allowed: false, reason: 'No suggested command was supplied.' }
    if (/[\r\n]/.test(clean)) {
      return { allowed: false, reason: 'Suggested commands must be a single line so they cannot be chained unnoticed.' }
    }
  }
  return { allowed: true }
}
