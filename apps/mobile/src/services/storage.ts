import { Directory, File, Paths } from 'expo-file-system'
import * as SecureStore from 'expo-secure-store'
import { newId } from '@aura/core'
import type { MobileStoreData, SyncOverride } from '../types'

const ROOT_DIR = 'aura'
const STORE_FILE = 'store.json'
const ATTACHMENTS_DIR = 'attachments'

const SESSION_ACCESS_KEY = 'aura.session.access'
const SESSION_REFRESH_KEY = 'aura.session.refresh'
const SESSION_USER_KEY = 'aura.session.user'
const SYNC_OVERRIDE_KEY = 'aura.sync.override'

export interface StoredSession {
  accessToken: string
  refreshToken: string
  userId: string
}

function ensureRoot(): Directory {
  const root = new Directory(Paths.document, ROOT_DIR)
  if (!root.exists) root.create({ intermediates: true, idempotent: true })
  return root
}

export function ensureDir(...parts: string[]): Directory {
  let current = ensureRoot()
  for (const part of parts) {
    current = new Directory(current, part)
    if (!current.exists) current.create({ intermediates: true, idempotent: true })
  }
  return current
}

export function createDefaultStore(deviceName: string): MobileStoreData {
  return {
    version: 1,
    deviceId: newId(),
    deviceName,
    conversations: [],
    messages: [],
    attachments: [],
    runs: [],
    settings: { onboarded: false, syncEnabled: true }
  }
}

function sanitizeStore(raw: unknown, deviceName: string): MobileStoreData {
  const fallback = createDefaultStore(deviceName)
  if (!raw || typeof raw !== 'object') return fallback
  const value = raw as Partial<MobileStoreData>
  const rawConversations = Array.isArray(value.conversations) ? value.conversations : []
  const messages = Array.isArray(value.messages) ? value.messages : []
  const attachments = Array.isArray(value.attachments) ? value.attachments : []
  // Drafts are in-memory only; a session row with no message or image is only
  // leftover from a cancelled camera/library flow. Drop it when loading data.
  const usedConversationIds = new Set<string>([
    ...messages.map((message) => message.conversationId),
    ...attachments.map((attachment) => attachment.conversationId)
  ])
  const conversations = rawConversations.filter((conversation) => usedConversationIds.has(conversation.id))
  return {
    version: 1,
    deviceId: typeof value.deviceId === 'string' && value.deviceId.length > 0 ? value.deviceId : fallback.deviceId,
    deviceName: typeof value.deviceName === 'string' && value.deviceName.length > 0 ? value.deviceName : deviceName,
    conversations,
    messages,
    attachments,
    runs: Array.isArray(value.runs) ? value.runs : [],
    settings: {
      onboarded: Boolean(value.settings?.onboarded),
      syncEnabled: value.settings?.syncEnabled !== false
    }
  }
}

export async function loadStore(deviceName: string): Promise<MobileStoreData> {
  const file = new File(ensureRoot(), STORE_FILE)
  if (!file.exists) {
    const fresh = createDefaultStore(deviceName)
    await saveStore(fresh)
    return fresh
  }
  try {
    const text = await file.text()
    const parsed = JSON.parse(text) as Partial<MobileStoreData>
    const sanitized = sanitizeStore(parsed, deviceName)
    const rawConversationCount = Array.isArray(parsed.conversations) ? parsed.conversations.length : 0
    if (sanitized.conversations.length !== rawConversationCount) {
      await saveStore(sanitized).catch(() => undefined)
    }
    return sanitized
  } catch {
    // A corrupt local store must not crash the app; keep a copy for recovery.
    const backup = new File(ensureRoot(), `store.corrupt.${Date.now()}.json`)
    try {
      await file.copy(backup)
    } catch {
      // ignore backup failure
    }
    const fresh = createDefaultStore(deviceName)
    await saveStore(fresh)
    return fresh
  }
}

export async function saveStore(data: MobileStoreData): Promise<void> {
  const file = new File(ensureRoot(), STORE_FILE)
  if (!file.exists) file.create({ overwrite: true, intermediates: true })
  await file.write(JSON.stringify(data))
}

/** Remove all local conversations, attachments, notes and temporary files. */
export async function clearLocalFiles(): Promise<void> {
  const root = new Directory(Paths.document, ROOT_DIR)
  if (root.exists) {
    root.delete()
  }
  const rootAgain = ensureRoot()
  const attachments = new Directory(rootAgain, ATTACHMENTS_DIR)
  if (!attachments.exists) attachments.create({ intermediates: true, idempotent: true })
  const cacheRoot = new Directory(Paths.cache, ROOT_DIR)
  if (cacheRoot.exists) {
    try {
      cacheRoot.delete()
    } catch {
      // Cache cleanup is best effort.
    }
  }
}

// --- Secure session token storage -----------------------------------------

export async function saveSession(session: StoredSession): Promise<boolean> {
  try {
    await SecureStore.setItemAsync(SESSION_ACCESS_KEY, session.accessToken)
    await SecureStore.setItemAsync(SESSION_REFRESH_KEY, session.refreshToken)
    await SecureStore.setItemAsync(SESSION_USER_KEY, session.userId)
    return true
  } catch {
    return false
  }
}

export async function loadSession(): Promise<StoredSession | null> {
  try {
    const [accessToken, refreshToken, userId] = await Promise.all([
      SecureStore.getItemAsync(SESSION_ACCESS_KEY),
      SecureStore.getItemAsync(SESSION_REFRESH_KEY),
      SecureStore.getItemAsync(SESSION_USER_KEY)
    ])
    if (!accessToken || !refreshToken || !userId) return null
    return { accessToken, refreshToken, userId }
  } catch {
    return null
  }
}

export async function clearSession(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(SESSION_ACCESS_KEY).catch(() => undefined),
    SecureStore.deleteItemAsync(SESSION_REFRESH_KEY).catch(() => undefined),
    SecureStore.deleteItemAsync(SESSION_USER_KEY).catch(() => undefined)
  ])
}

export async function loadSyncOverride(): Promise<SyncOverride | null> {
  try {
    const raw = await SecureStore.getItemAsync(SYNC_OVERRIDE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<SyncOverride>
    if (typeof parsed.url !== 'string' || typeof parsed.anonKey !== 'string') return null
    if (!parsed.url || !parsed.anonKey) return null
    return { url: parsed.url, anonKey: parsed.anonKey }
  } catch {
    return null
  }
}

export async function saveSyncOverride(override: SyncOverride | null): Promise<void> {
  if (!override) {
    await SecureStore.deleteItemAsync(SYNC_OVERRIDE_KEY).catch(() => undefined)
    return
  }
  await SecureStore.setItemAsync(SYNC_OVERRIDE_KEY, JSON.stringify(override))
}
