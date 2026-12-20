import type { Attachment, CapabilityPreset, Conversation, Message, ModelRun } from '@aura/schemas'

export interface MobileSettings {
  onboarded: boolean
  syncEnabled: boolean
}

/** Local durable data stored on this phone. Mirrors the desktop LocalStoreData shape. */
export interface MobileStoreData {
  version: 1
  deviceId: string
  deviceName: string
  conversations: Conversation[]
  messages: Message[]
  attachments: Attachment[]
  runs: ModelRun[]
  settings: MobileSettings
}

export interface PendingImage {
  id: string
  uri: string
  name: string
  mimeType: string
  size: number
  width?: number
  height?: number
}

export interface Draft {
  question: string
  images: PendingImage[]
}

export interface HistoryEntry {
  role: 'user' | 'assistant'
  content: string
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

export interface RunError {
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

export type ToastKind = 'info' | 'success' | 'warning' | 'error'

export interface ToastItem {
  id: string
  kind: ToastKind
  message: string
}

export type TabKey = 'assistant' | 'history' | 'settings'

export type AuthStatus = 'loading' | 'signed_out' | 'signed_in'

export interface AuthView {
  status: AuthStatus
  userId: string | null
  email: string | null
}

export interface SyncOverride {
  url: string
  anonKey: string
}

export interface PairResult {
  sourceDeviceId: string
  pairedAt: string
}

export type { Attachment, CapabilityPreset, Conversation, Message, ModelRun }
