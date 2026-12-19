import type { CapabilityPreset } from '@aura/schemas'
import type { PickedImage } from '../electron/shared/ipc'

export type ToastKind = 'info' | 'success' | 'warning' | 'error'

export interface ToastItem {
  id: string
  kind: ToastKind
  message: string
}

export interface PendingImage extends PickedImage {
  id: string
  kind: 'file' | 'paste' | 'capture'
  isTemp: boolean
  createdAt: string
}

export interface Draft {
  question: string
  images: PendingImage[]
}

export interface HistoryEntry {
  role: 'user' | 'assistant'
  content: string
}

export interface RunErrorState {
  conversationId: string
  userMessageId: string
  question: string
  imagePaths: string[]
  history: HistoryEntry[]
  preset: CapabilityPreset
  code?: string
  message: string
  retryable: boolean
}

export interface ActiveRun {
  requestId: string
  conversationId: string
  userMessageId: string
  question: string
  preset: CapabilityPreset
  text: string
  startedAt: number
}

export type SettingsTab = 'general' | 'ai' | 'sync' | 'privacy' | 'diagnostics'

export interface SafeActionRequest {
  action: 'copy_text' | 'save_note' | 'copy_suggested_command'
  description: string
  label: string
  preview: string
  payload: string
  title?: string
}
