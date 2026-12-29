import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Platform } from 'react-native'
import {
  buildModelHistory,
  createMessage,
  deriveConversationTitle,
  editMessage,
  isAuraError,
  newId,
  updateConversation,
  type HistoryMessage
} from '@aura/core'
import {
  ALLOWED_IMAGE_MIME_TYPES,
  LOCAL_USER_ID,
  MAX_ATTACHMENT_BYTES,
  isPairingExpired,
  parsePairingUrl,
  type Attachment,
  type CapabilityPreset,
  type Conversation,
  type Device,
  type Handoff,
  type Message,
  type ModelRun,
  type ModelRunCreate,
  type RemoteAttachment
} from '@aura/schemas'
import {
  SupabaseSyncService,
  createSupabaseClient,
  mergeConversation,
  updateMessageContent
} from '@aura/sync'
import type { VisionStatus } from '@aura/ai'
import {
  CONCISE_ANSWER_INSTRUCTION,
  MOBILE_HISTORY_LIMITS,
  defaultQuestionForPreset
} from '../lib/vision-config'
import { getVisionService, isVisionReady, prepareVision, subscribeVisionStatus } from '../services/vision'
import { updateScreenOrbOverlay, type PendingScreenScan } from '../services/screen-orb'
import {
  clearLocalFiles,
  clearSession,
  createDefaultStore,
  loadSession,
  loadStore,
  loadSyncOverride,
  saveSession,
  saveStore,
  saveSyncOverride
} from '../services/storage'
import {
  capturePhoto,
  deleteConversationFiles,
  deleteLocalFiles,
  downloadSharedImage,
  persistImage,
  pickImagesFromLibrary,
  readImageBytes
} from '../services/files'
import type {
  ActiveRun,
  Attachment as UiAttachment,
  AuthView,
  Draft,
  MobileStoreData,
  PairResult,
  PendingImage,
  RunError,
  SyncOverride,
  ToastItem,
  ToastKind
} from '../types'

const APP_VERSION = '0.4.0'
const MAX_IMAGES_PER_QUESTION = 4
const MAX_QUESTION_LENGTH = 4000
const ENV_SYNC_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim()
const ENV_SYNC_ANON_KEY = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim()

function deviceNameForPlatform(): string {
  if (Platform.OS === 'android') return 'Android phone'
  if (Platform.OS === 'ios') return 'iPhone'
  return 'Mobile device'
}

function devicePlatform(): 'android' | 'ios' | 'web' {
  if (Platform.OS === 'android') return 'android'
  if (Platform.OS === 'ios') return 'ios'
  return 'web'
}

function errorInfo(error: unknown): { message: string; code?: string; retryable?: boolean } {
  if (isAuraError(error)) {
    return { message: error.userMessage, code: error.code, retryable: error.retryable }
  }
  if (error instanceof Error) return { message: error.message }
  return { message: 'Something went wrong. Please try again.' }
}

function sortMessages(messages: Message[]): Message[] {
  return [...messages].sort((a, b) => {
    const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    return diff !== 0 ? diff : a.id.localeCompare(b.id)
  })
}

function sortConversations(conversations: Conversation[]): Conversation[] {
  return conversations
    .filter((conversation) => !conversation.deletedAt)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
}

function validateSyncUrl(input: string): string {
  let parsed: URL
  try {
    parsed = new URL(input.trim())
  } catch {
    throw new Error('Enter a valid Supabase project URL.')
  }
  const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'
  if (parsed.protocol !== 'https:' && !(isLocal && parsed.protocol === 'http:')) {
    throw new Error('Sync URL must use https:// (http:// is allowed only for localhost development).')
  }
  if (parsed.username || parsed.password) {
    throw new Error('The sync URL must not contain credentials.')
  }
  return parsed.origin
}

interface RunAnalysisInput {
  conversationId: string
  userMessageId: string
  question: string
  imagePaths: string[]
  history: HistoryMessage[]
  preset: CapabilityPreset
  /** Mirror real loading/streaming/final states into the Android result sheet. */
  overlay?: boolean
}

export function useAuraMobile() {
  const [data, setData] = useState<MobileStoreData | null>(null)
  const dataRef = useRef<MobileStoreData | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [toasts, setToasts] = useState<ToastItem[]>([])
  const toastTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimers.current.get(id)
    if (timer) clearTimeout(timer)
    toastTimers.current.delete(id)
    setToasts((previous) => previous.filter((toast) => toast.id !== id))
  }, [])

  const pushToast = useCallback(
    (kind: ToastKind, message: string) => {
      const id = newId()
      setToasts((previous) => [...previous.slice(-2), { id, kind, message }])
      const timer = setTimeout(
        () => dismissToast(id),
        kind === 'error' || kind === 'warning' ? 6500 : 4200
      )
      toastTimers.current.set(id, timer)
    },
    [dismissToast]
  )

  useEffect(() => {
    const timers = toastTimers.current
    return () => {
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    }
  }, [])

  const update = useCallback((updater: (previous: MobileStoreData) => MobileStoreData): MobileStoreData | null => {
    const current = dataRef.current
    if (!current) return null
    const next = updater(current)
    if (next === current) return current
    dataRef.current = next
    setData(next)
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null
      void saveStore(next)
        .then(() => setSaveError(null))
        .catch((error: unknown) => setSaveError(errorInfo(error).message))
    }, 300)
    return next
  }, [])

  // --- Initial local load ---------------------------------------------------
  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const loaded = await loadStore(deviceNameForPlatform())
        if (!active) return
        dataRef.current = loaded
        setData(loaded)
        setLoadError(null)
      } catch (error) {
        if (!active) return
        setLoadError(errorInfo(error).message)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  // --- Vision runtime status ------------------------------------------------
  const [visionStatus, setVisionStatus] = useState<VisionStatus | null>(null)
  const [visionReady, setVisionReady] = useState(false)
  const [visionError, setVisionError] = useState<string | null>(null)

  useEffect(() => {
    setVisionReady(isVisionReady())
    return subscribeVisionStatus((status) => {
      setVisionStatus(status)
      setVisionReady(isVisionReady())
      if (status.phase === 'error') setVisionError(status.message)
      if (status.phase === 'ready') setVisionError(null)
    })
  }, [])

  const prepareLocalModel = useCallback(async () => {
    setVisionError(null)
    try {
      await prepareVision()
      setVisionReady(true)
      pushToast('success', 'LocalPilot Vision is ready to use.')
    } catch (error) {
      const info = errorInfo(error)
      setVisionError(info.message)
      pushToast('error', info.message)
    }
  }, [pushToast])

  // Warm the local model as soon as the app has an onboarded store, so the
  // first scan does not also pay the model-load wait. Failures stay in Settings;
  // no startup toast spam.
  useEffect(() => {
    if (!data?.settings.onboarded) return
    if (visionReady) return
    const phase = visionStatus?.phase
    if (phase === 'loading' || phase === 'checking' || phase === 'error') return
    void prepareVision().catch(() => undefined)
  }, [data?.settings.onboarded, visionReady, visionStatus?.phase])

  // --- Sync configuration ---------------------------------------------------
  const [override, setOverride] = useState<SyncOverride | null>(null)
  const envConfigured = Boolean(ENV_SYNC_URL && ENV_SYNC_ANON_KEY)

  useEffect(() => {
    let active = true
    void loadSyncOverride().then((stored) => {
      if (active) setOverride(stored)
    })
    return () => {
      active = false
    }
  }, [])

  const effectiveSync = useMemo(() => {
    if (envConfigured) return { url: ENV_SYNC_URL, anonKey: ENV_SYNC_ANON_KEY }
    if (override) return override
    return { url: '', anonKey: '' }
  }, [envConfigured, override])

  const syncConfigured = Boolean(effectiveSync.url && effectiveSync.anonKey)

  const client = useMemo(() => {
    if (!syncConfigured) return null
    try {
      return createSupabaseClient({ url: effectiveSync.url, anonKey: effectiveSync.anonKey })
    } catch {
      return null
    }
  }, [syncConfigured, effectiveSync.url, effectiveSync.anonKey])

  const service = useMemo(() => (client ? new SupabaseSyncService(client) : null), [client])
  const serviceRef = useRef<SupabaseSyncService | null>(null)
  serviceRef.current = service

  const configureSync = useCallback(
    async (url: string, anonKey: string) => {
      if (envConfigured) throw new Error('Sync is configured by environment variables for this build.')
      const normalized = validateSyncUrl(url)
      const key = anonKey.trim()
      if (key.length < 20) throw new Error('Enter the Supabase anon/public key.')
      const next = { url: normalized, anonKey: key }
      await saveSyncOverride(next)
      setOverride(next)
    },
    [envConfigured]
  )

  const clearSyncConfig = useCallback(async () => {
    await saveSyncOverride(null)
    setOverride(null)
  }, [])

  // --- Auth -----------------------------------------------------------------
  const [auth, setAuth] = useState<AuthView>({ status: 'loading', userId: null, email: null })
  const authRef = useRef(auth)
  authRef.current = auth

  useEffect(() => {
    if (!client || !service) {
      setAuth({ status: 'signed_out', userId: null, email: null })
      return
    }
    let active = true
    setAuth({ status: 'loading', userId: null, email: null })
    const { data: subscription } = client.auth.onAuthStateChange((event, session) => {
      if (!active) return
      if (session?.user) {
        setAuth({ status: 'signed_in', userId: session.user.id, email: session.user.email ?? null })
        void saveSession({
          accessToken: session.access_token,
          refreshToken: session.refresh_token,
          userId: session.user.id
        })
      } else if (event === 'SIGNED_OUT') {
        setAuth({ status: 'signed_out', userId: null, email: null })
        void clearSession()
      }
    })

    void (async () => {
      try {
        const stored = await loadSession()
        if (!active) return
        if (stored) {
          const { data: sessionData, error } = await client.auth.setSession({
            access_token: stored.accessToken,
            refresh_token: stored.refreshToken
          })
          if (error) throw error
          if (!active) return
          if (sessionData.session?.user) {
            setAuth({
              status: 'signed_in',
              userId: sessionData.session.user.id,
              email: sessionData.session.user.email ?? null
            })
          } else {
            setAuth({ status: 'signed_out', userId: null, email: null })
          }
        } else {
          setAuth({ status: 'signed_out', userId: null, email: null })
        }
      } catch {
        // Keep stored tokens so the next launch can retry when back online.
        if (active) setAuth({ status: 'signed_out', userId: null, email: null })
      }
    })()

    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [client, service])

  const signIn = useCallback(
    async (email: string, password: string): Promise<void> => {
      if (!service || !client) throw new Error('Sync is not configured yet.')
      await service.signInWithEmail(email.trim(), password)
      const { data: sessionData } = await client.auth.getSession()
      if (sessionData.session?.user) {
        setAuth({
          status: 'signed_in',
          userId: sessionData.session.user.id,
          email: sessionData.session.user.email ?? email.trim()
        })
        await saveSession({
          accessToken: sessionData.session.access_token,
          refreshToken: sessionData.session.refresh_token,
          userId: sessionData.session.user.id
        })
      }
    },
    [service, client]
  )

  const signUp = useCallback(
    async (email: string, password: string): Promise<{ needsConfirmation: boolean }> => {
      if (!client) throw new Error('Sync is not configured yet.')
      const { data: result, error } = await client.auth.signUp({ email: email.trim(), password })
      if (error) throw error
      if (result.session?.user) {
        setAuth({
          status: 'signed_in',
          userId: result.session.user.id,
          email: result.session.user.email ?? email.trim()
        })
        await saveSession({
          accessToken: result.session.access_token,
          refreshToken: result.session.refresh_token,
          userId: result.session.user.id
        })
        return { needsConfirmation: false }
      }
      return { needsConfirmation: true }
    },
    [client]
  )

  // --- Devices, pairing, handoffs --------------------------------------------
  const [devices, setDevices] = useState<Device[]>([])
  const [devicesLoading, setDevicesLoading] = useState(false)
  const [deviceError, setDeviceError] = useState<string | null>(null)
  const registeredKeyRef = useRef<string | null>(null)

  const [handoffs, setHandoffs] = useState<Handoff[]>([])
  const [handoffsLoading, setHandoffsLoading] = useState(false)
  const [handoffError, setHandoffError] = useState<string | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [syncingConversationId, setSyncingConversationId] = useState<string | null>(null)

  const signOut = useCallback(async (): Promise<void> => {
    const currentService = serviceRef.current
    if (currentService) {
      await currentService.signOut().catch(() => undefined)
    }
    await clearSession()
    registeredKeyRef.current = null
    setAuth({ status: 'signed_out', userId: null, email: null })
    setDevices([])
    setHandoffs([])
    setDeviceError(null)
    setHandoffError(null)
    setSyncError(null)
  }, [])

  const refreshDevices = useCallback(async (): Promise<void> => {
    const currentService = serviceRef.current
    if (!currentService || authRef.current.status !== 'signed_in') return
    setDevicesLoading(true)
    try {
      const list = await currentService.listDevices()
      setDevices(list)
      setDeviceError(null)
    } catch (error) {
      setDeviceError(errorInfo(error).message)
    } finally {
      setDevicesLoading(false)
    }
  }, [])

  const ensureRegistered = useCallback(async (): Promise<void> => {
    const currentService = serviceRef.current
    const snapshot = dataRef.current
    const userId = authRef.current.userId
    if (!currentService || !snapshot || !userId) return
    const key = `${userId}:${effectiveSync.url}:${snapshot.deviceId}`
    if (registeredKeyRef.current === key) return
    registeredKeyRef.current = key
    setDeviceError(null)
    try {
      await currentService.registerDevice({
        id: snapshot.deviceId,
        deviceName: snapshot.deviceName,
        platform: devicePlatform(),
        appVersion: APP_VERSION
      })
      const list = await currentService.listDevices()
      setDevices(list)
    } catch (error) {
      registeredKeyRef.current = null
      setDeviceError(errorInfo(error).message)
    }
  }, [effectiveSync.url])

  useEffect(() => {
    if (auth.status !== 'signed_in') {
      registeredKeyRef.current = null
      return
    }
    if (!data?.deviceId) return
    void ensureRegistered()
  }, [auth.status, auth.userId, data?.deviceId, ensureRegistered])

  const retryRegistration = useCallback(async (): Promise<void> => {
    registeredKeyRef.current = null
    await ensureRegistered()
  }, [ensureRegistered])

  const revokeDevice = useCallback(
    async (deviceId: string): Promise<void> => {
      const currentService = serviceRef.current
      if (!currentService) throw new Error('Sync is not configured.')
      await currentService.revokeDevice(deviceId)
      const now = new Date().toISOString()
      setDevices((previous) =>
        previous.map((device) => (device.id === deviceId ? { ...device, revokedAt: now } : device))
      )
      if (dataRef.current?.deviceId === deviceId) {
        setDeviceError('This phone was revoked. It can no longer sync until you pair it again from an active device.')
      }
      pushToast('success', 'Device revoked. It can no longer sync with your account.')
    },
    [pushToast]
  )

  const redeemPairing = useCallback(
    async (scanned: string): Promise<PairResult> => {
      const currentService = serviceRef.current
      const snapshot = dataRef.current
      if (!currentService) throw new Error('Sign in to sync before pairing.')
      if (authRef.current.status !== 'signed_in') throw new Error('Sign in on this phone first, then scan the desktop QR code.')
      if (!snapshot) throw new Error('Local data is still loading.')
      const payload = parsePairingUrl(scanned.trim())
      if (!payload) throw new Error('That QR code is not an LocalPilot Vision pairing code.')
      if (isPairingExpired(payload)) {
        throw new Error('This pairing code has expired. Ask your desktop for a new one.')
      }
      await ensureRegistered()
      const result = await currentService.redeemPairingSession(payload, snapshot.deviceId)
      await refreshDevices()
      pushToast('success', 'Phone paired. You can now receive sessions from your desktop.')
      return { sourceDeviceId: result.sourceDeviceId, pairedAt: result.pairedAt }
    },
    [ensureRegistered, pushToast, refreshDevices]
  )

  const refreshHandoffs = useCallback(async (options: { silent?: boolean } = {}): Promise<void> => {
    const currentService = serviceRef.current
    const snapshot = dataRef.current
    if (!currentService || authRef.current.status !== 'signed_in' || !snapshot) return
    if (!options.silent) setHandoffsLoading(true)
    try {
      const list = await currentService.listIncomingHandoffs(snapshot.deviceId)
      setHandoffs(list.filter((handoff) => handoff.sourceDeviceId !== snapshot.deviceId))
      setHandoffError(null)
    } catch (error) {
      setHandoffError(errorInfo(error).message)
    } finally {
      if (!options.silent) setHandoffsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!service || auth.status !== 'signed_in' || !data?.deviceId) return
    void refreshHandoffs({ silent: true })
    const timer = setInterval(() => {
      void refreshHandoffs({ silent: true })
    }, 15000)
    return () => clearInterval(timer)
  }, [service, auth.status, auth.userId, data?.deviceId, refreshHandoffs])

  // --- Conversation sync ----------------------------------------------------
  const mergeRemoteAttachment = useCallback((previous: Attachment[], remote: RemoteAttachment): Attachment[] => {
    const existing = previous.find((item) => item.id === remote.id)
    if (!existing) {
      return [...previous, remote]
    }
    return previous.map((item) =>
      item.id === remote.id
        ? {
            ...item,
            storagePath: remote.storagePath ?? item.storagePath,
            sharedAcrossDevices: item.sharedAcrossDevices || remote.sharedAcrossDevices
          }
        : item
    )
  }, [])

  const syncConversationNow = useCallback(
    async (conversationId: string, options: { silent?: boolean } = {}): Promise<boolean> => {
      const currentService = serviceRef.current
      const snapshot = dataRef.current
      if (!currentService || authRef.current.status !== 'signed_in' || !snapshot) return false
      const conversation = snapshot.conversations.find((item) => item.id === conversationId)
      if (!conversation) return false
      const messages = sortMessages(snapshot.messages.filter((item) => item.conversationId === conversationId))
      const attachments = snapshot.attachments.filter((item) => item.conversationId === conversationId)
      setSyncingConversationId(conversationId)
      setSyncError(null)
      try {
        const result = await currentService.syncConversation(conversation, messages, attachments)
        update((previous) => {
          const localConv = previous.conversations.find((item) => item.id === conversationId)
          if (!localConv) return previous
          const localMessages = sortMessages(previous.messages.filter((item) => item.conversationId === conversationId))
          const merged = mergeConversation(localConv, result.conversation, localMessages, result.messages)
          return {
            ...previous,
            conversations: previous.conversations.map((item) =>
              item.id === conversationId ? merged.conversation : item
            ),
            messages: [
              ...previous.messages.filter((item) => item.conversationId !== conversationId),
              ...merged.messages
            ]
          }
        })
        // Push human edits through the append-only edit RPC.
        for (const message of messages) {
          if (message.editedAt && message.role === 'assistant') {
            await updateMessageContent(
              currentService.client,
              message.id,
              message.content,
              message.editedAt,
              snapshot.deviceId
            ).catch(() => undefined)
          }
        }
        if (result.conflicts.length > 0) {
          pushToast(
            'warning',
            `Sync conflict resolved for ${result.conflicts.length} message(s); newer edits were kept.`
          )
        } else if (!options.silent) {
          pushToast('success', 'Session synced (text only — images stay local unless you share them).')
        }
        return true
      } catch (error) {
        const message = errorInfo(error).message
        setSyncError(message)
        if (!options.silent) pushToast('error', message)
        return false
      } finally {
        setSyncingConversationId((current) => (current === conversationId ? null : current))
      }
    },
    [pushToast, update]
  )

  const applyRemote = useCallback((remote: Array<{ conversation: Conversation; messages: Message[] }>, remoteAttachments: RemoteAttachment[][]) => {
    update((previous) => {
      let conversations = [...previous.conversations]
      let messages = [...previous.messages]
      let attachments = [...previous.attachments]
      remote.forEach((item, index) => {
        const existing = conversations.find((entry) => entry.id === item.conversation.id)
        const localMessages = messages.filter((message) => message.conversationId === item.conversation.id)
        const merged = existing
          ? mergeConversation(existing, item.conversation, localMessages, item.messages)
          : { conversation: item.conversation, messages: item.messages }
        conversations = existing
          ? conversations.map((entry) => (entry.id === merged.conversation.id ? merged.conversation : entry))
          : [...conversations, merged.conversation]
        messages = [
          ...messages.filter((message) => message.conversationId !== item.conversation.id),
          ...merged.messages
        ]
        for (const remoteAttachment of remoteAttachments[index] ?? []) {
          attachments = mergeRemoteAttachment(attachments, remoteAttachment)
        }
      })
      return { ...previous, conversations, messages, attachments }
    })
  }, [mergeRemoteAttachment, update])

  const pullRemote = useCallback(
    async (silent = false): Promise<number> => {
      const currentService = serviceRef.current
      if (!currentService || authRef.current.status !== 'signed_in') {
        if (!silent) pushToast('warning', 'Sign in and configure sync to pull sessions from your account.')
        return 0
      }
      try {
        const remote = await currentService.pullConversations()
        const attachmentLists = await Promise.all(
          remote.map((item) => currentService.listConversationAttachments(item.conversation.id).catch(() => []))
        )
        applyRemote(remote, attachmentLists)
        setSyncError(null)
        if (!silent) {
          pushToast(
            'success',
            remote.length > 0
              ? `Pulled ${remote.length} session(s) from your account.`
              : 'No sessions are stored in your account yet.'
          )
        }
        return remote.length
      } catch (error) {
        const message = errorInfo(error).message
        setSyncError(message)
        if (!silent) pushToast('error', message)
        return 0
      }
    },
    [applyRemote, pushToast]
  )

  const openHandoff = useCallback(
    async (handoff: Handoff): Promise<string> => {
      const currentService = serviceRef.current
      if (!currentService || authRef.current.status !== 'signed_in') {
        throw new Error('Sign in to open this handoff.')
      }
      const remote = await currentService.pullConversations()
      const attachmentLists = await Promise.all(
        remote.map((item) => currentService.listConversationAttachments(item.conversation.id).catch(() => []))
      )
      applyRemote(remote, attachmentLists)
      const exists = dataRef.current?.conversations.some((item) => item.id === handoff.conversationId)
      if (!exists) {
        throw new Error('That session is no longer available in your account.')
      }
      await currentService.markHandoffOpened(handoff.id).catch(() => undefined)
      setHandoffs((previous) =>
        previous.map((item) =>
          item.id === handoff.id ? { ...item, status: 'opened', openedAt: new Date().toISOString() } : item
        )
      )
      return handoff.conversationId
    },
    [applyRemote]
  )

  const revokeHandoff = useCallback(
    async (handoffId: string): Promise<void> => {
      const currentService = serviceRef.current
      if (!currentService) throw new Error('Sync is not configured.')
      await currentService.revokeHandoff(handoffId)
      setHandoffs((previous) =>
        previous.map((item) =>
          item.id === handoffId ? { ...item, status: 'revoked', revokedAt: new Date().toISOString() } : item
        )
      )
      pushToast('success', 'Handoff revoked.')
    },
    [pushToast]
  )

  // --- Explicit attachment sharing -------------------------------------------
  const shareAttachment = useCallback(
    async (attachmentId: string): Promise<UiAttachment> => {
      const currentService = serviceRef.current
      const snapshot = dataRef.current
      if (!currentService) throw new Error('Sign in to sync before sharing an image.')
      if (authRef.current.status !== 'signed_in') throw new Error('Sign in first to share this image.')
      if (!snapshot) throw new Error('Local data is still loading.')
      const attachment = snapshot.attachments.find((item) => item.id === attachmentId)
      if (!attachment) throw new Error('That attachment could not be found.')
      if (attachment.sharedAcrossDevices && attachment.storagePath) return attachment
      if (!attachment.localUri) {
        throw new Error('This image is only stored on another device right now. Download it first.')
      }
      if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(attachment.mimeType)) {
        throw new Error('Only JPEG, PNG, and WebP images can be shared.')
      }
      if (attachment.fileSize > MAX_ATTACHMENT_BYTES) throw new Error('Images must be 25 MB or smaller.')
      const bytes = await readImageBytes(attachment.localUri)
      const shared = await currentService.shareAttachment(attachment, bytes, {
        confirmed: true,
        filename: attachment.filename
      })
      const updated: UiAttachment = {
        ...attachment,
        storagePath: shared.storagePath ?? attachment.storagePath,
        sharedAcrossDevices: true
      }
      update((previous) => ({
        ...previous,
        attachments: previous.attachments.map((item) =>
          item.id === attachmentId
            ? { ...item, storagePath: updated.storagePath, sharedAcrossDevices: true }
            : item
        )
      }))
      return updated
    },
    [update]
  )

  /**
   * Cross-device handoff: push conversation text, upload only the attachments
   * the user explicitly selected in the confirmation sheet, then create the
   * handoff record for the chosen paired device.
   */
  const sendHandoffToDevice = useCallback(
    async (conversationId: string, targetDeviceId: string, shareIds: string[]): Promise<Handoff> => {
      const currentService = serviceRef.current
      const snapshot = dataRef.current
      if (!currentService || authRef.current.status !== 'signed_in' || !snapshot) {
        throw new Error('Sign in and configure sync before sending a handoff.')
      }
      if (!snapshot.settings.syncEnabled) {
        throw new Error('Turn on session sync in Settings before sending a handoff.')
      }
      const conversation = snapshot.conversations.find((item) => item.id === conversationId)
      if (!conversation) throw new Error('That session could not be found.')
      if (!targetDeviceId) throw new Error('Choose a paired device to receive this conversation.')
      for (const attachmentId of shareIds) {
        await shareAttachment(attachmentId)
      }
      const synced = await syncConversationNow(conversationId, { silent: true })
      if (!synced) {
        throw new Error('Could not sync this session yet. Check your connection and try again.')
      }
      const handoff = await currentService.createHandoff({
        conversationId,
        sourceDeviceId: snapshot.deviceId,
        targetDeviceId,
        attachmentIdsShared: shareIds
      })
      pushToast('success', 'Session sent to your other device. Open LocalPilot Vision there to continue.')
      return handoff
    },
    [pushToast, shareAttachment, syncConversationNow]
  )

  const downloadSharedAttachment = useCallback(
    async (attachmentId: string): Promise<string> => {
      const currentService = serviceRef.current
      const snapshot = dataRef.current
      if (!currentService) throw new Error('Sync is not configured.')
      if (authRef.current.status !== 'signed_in') throw new Error('Sign in to download a shared image.')
      const attachment = snapshot?.attachments.find((item) => item.id === attachmentId)
      if (!attachment) throw new Error('That attachment is not available.')
      if (attachment.localUri) return attachment.localUri
      if (!attachment.storagePath) throw new Error('This image has not been shared by its source device.')
      const signedUrl = await currentService.getAttachmentSignedUrl(attachmentId)
      const downloaded = await downloadSharedImage(
        signedUrl,
        attachment.conversationId,
        attachment.id,
        attachment.mimeType
      )
      update((previous) => ({
        ...previous,
        attachments: previous.attachments.map((item) =>
          item.id === attachmentId
            ? { ...item, localUri: downloaded.uri, fileSize: item.fileSize || downloaded.size }
            : item
        )
      }))
      return downloaded.uri
    },
    [update]
  )

  // --- Analysis runs ---------------------------------------------------------
  const [activeRun, setActiveRun] = useState<ActiveRun | null>(null)
  const activeRunRef = useRef<ActiveRun | null>(null)
  activeRunRef.current = activeRun
  const abortControllerRef = useRef<AbortController | null>(null)
  const [runError, setRunError] = useState<RunError | null>(null)

  const recordRemoteRun = useCallback((input: ModelRunCreate) => {
    const currentService = serviceRef.current
    if (!currentService || authRef.current.status !== 'signed_in') return
    if (!dataRef.current?.settings.syncEnabled) return
    void currentService.recordModelRun(input).catch(() => undefined)
  }, [])

  const runAnalysis = useCallback(
    async (input: RunAnalysisInput): Promise<void> => {
      if (activeRunRef.current) {
        pushToast('warning', 'LocalPilot Vision is already analysing an image. Wait for it to finish or cancel it.')
        if (input.overlay) {
          void updateScreenOrbOverlay({
            state: 'error',
            text: 'Still finishing the last scan. Drag down to close, then try again.'
          }).catch(() => undefined)
        }
        return
      }
      const requestId = newId()
      const startedAt = Date.now()
      const controller = new AbortController()
      abortControllerRef.current = controller
      const startedRun: ActiveRun = {
        requestId,
        conversationId: input.conversationId,
        userMessageId: input.userMessageId,
        question: input.question,
        preset: input.preset,
        text: '',
        startedAt
      }
      activeRunRef.current = startedRun
      setActiveRun(startedRun)
      setRunError(null)
      let streamedText = ''
      if (input.overlay) {
        void updateScreenOrbOverlay({
          state: 'loading',
          detail: isVisionReady() ? 'Understanding image…' : 'Getting ready…',
          sessionId: input.conversationId
        }).catch(() => undefined)
      }
      try {
        const vision = getVisionService()
        const result = await vision.analyze({
          preset: input.preset,
          question: `${input.question}\n\n${CONCISE_ANSWER_INSTRUCTION}`,
          imageUris: input.imagePaths,
          conversationHistory: input.history,
          signal: controller.signal,
          onToken: (token) => {
            streamedText += token
            const nextText = streamedText
            setActiveRun((previous) => {
              if (!previous || previous.requestId !== requestId) return previous
              const next = { ...previous, text: nextText }
              activeRunRef.current = next
              return next
            })
            if (input.overlay) {
              void updateScreenOrbOverlay({
                state: 'streaming',
                text: nextText,
                sessionId: input.conversationId
              }).catch(() => undefined)
            }
          }
        })
        if (input.overlay) {
          void updateScreenOrbOverlay({
            state: 'complete',
            text: result.text,
            sessionId: input.conversationId
          }).catch(() => undefined)
        }
        const finishedAt = new Date().toISOString()
        const snapshot = dataRef.current
        if (!snapshot) return
        const assistant = createMessage(
          {
            conversationId: input.conversationId,
            role: 'assistant',
            content: result.text,
            originalContent: result.text,
            preset: input.preset,
            modelId: result.modelId,
            runtime: result.runtime,
            durationMs: result.durationMs
          },
          { id: newId(), userId: LOCAL_USER_ID, deviceId: snapshot.deviceId, now: finishedAt }
        )
        const run: ModelRun = {
          id: newId(),
          userId: LOCAL_USER_ID,
          conversationId: input.conversationId,
          messageId: assistant.id,
          deviceId: snapshot.deviceId,
          modelId: result.modelId,
          runtimeVersion: result.runtime,
          devicePlatform: devicePlatform(),
          deviceModel: result.device,
          durationMs: result.durationMs,
          success: true,
          errorCode: null,
          createdAt: finishedAt
        }
        update((previous) => ({
          ...previous,
          conversations: previous.conversations.map((conversation) =>
            conversation.id === input.conversationId ? { ...conversation, updatedAt: finishedAt } : conversation
          ),
          messages: [...previous.messages, assistant],
          runs: [...previous.runs.slice(-99), run]
        }))
        recordRemoteRun({
          conversationId: run.conversationId,
          messageId: run.messageId,
          deviceId: run.deviceId,
          modelId: run.modelId,
          runtimeVersion: run.runtimeVersion,
          devicePlatform: run.devicePlatform,
          deviceModel: run.deviceModel,
          durationMs: run.durationMs,
          success: true,
          errorCode: null
        })
        if (authRef.current.status === 'signed_in' && dataRef.current?.settings.syncEnabled) {
          void syncConversationNow(input.conversationId, { silent: true })
        }
      } catch (error) {
        const info = errorInfo(error)
        const code = info.code ?? 'INFERENCE_FAILED'
        const finishedAt = new Date().toISOString()
        const snapshot = dataRef.current
        if (snapshot) {
          const run: ModelRun = {
            id: newId(),
            userId: LOCAL_USER_ID,
            conversationId: input.conversationId,
            messageId: null,
            deviceId: snapshot.deviceId,
            modelId: 'VisionPsy2-850M',
            runtimeVersion: '@qvac/sdk@0.27.0+expo',
            devicePlatform: devicePlatform(),
            deviceModel: `${Platform.OS}-local`,
            durationMs: Math.max(0, Date.now() - startedAt),
            success: false,
            errorCode: code,
            createdAt: finishedAt
          }
          update((previous) => ({ ...previous, runs: [...previous.runs.slice(-99), run] }))
          recordRemoteRun({
            conversationId: run.conversationId,
            messageId: null,
            deviceId: run.deviceId,
            modelId: run.modelId,
            runtimeVersion: run.runtimeVersion,
            devicePlatform: run.devicePlatform,
            deviceModel: run.deviceModel,
            durationMs: run.durationMs,
            success: false,
            errorCode: code
          })
        }
        setRunError({
          conversationId: input.conversationId,
          userMessageId: input.userMessageId,
          question: input.question,
          imagePaths: input.imagePaths,
          history: input.history,
          preset: input.preset,
          code,
          message: code === 'INFERENCE_CANCELLED' ? 'Analysis was cancelled. You can retry the same question.' : info.message,
          retryable: code === 'INFERENCE_CANCELLED' ? true : info.retryable !== false
        })
        if (input.overlay) {
          void updateScreenOrbOverlay({
            state: 'error',
            text: code === 'INFERENCE_CANCELLED' ? 'Analysis was stopped.' : info.message,
            sessionId: input.conversationId
          }).catch(() => undefined)
        }
      } finally {
        if (abortControllerRef.current === controller) abortControllerRef.current = null
        if (activeRunRef.current?.requestId === requestId) {
          activeRunRef.current = null
          setActiveRun((previous) => (previous?.requestId === requestId ? null : previous))
        }
      }
    },
    [pushToast, recordRemoteRun, syncConversationNow, update]
  )

  const cancelAnalysis = useCallback(() => {
    abortControllerRef.current?.abort()
  }, [])

  const retryAnalysis = useCallback(() => {
    if (!runError || activeRunRef.current) return
    const retry = runError
    setRunError(null)
    void runAnalysis({
      conversationId: retry.conversationId,
      userMessageId: retry.userMessageId,
      question: retry.question,
      imagePaths: retry.imagePaths,
      history: retry.history,
      preset: retry.preset
    })
  }, [runAnalysis, runError])

  const dismissRunError = useCallback(() => setRunError(null), [])

  // --- Drafts + sending ------------------------------------------------------
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const draftsRef = useRef<Record<string, Draft>>({})
  const sendInFlightRef = useRef(false)

  const commitDrafts = useCallback((updater: (previous: Record<string, Draft>) => Record<string, Draft>) => {
    const next = updater(draftsRef.current)
    if (next === draftsRef.current) return
    draftsRef.current = next
    setDrafts(next)
  }, [])

  const setDraftQuestion = useCallback(
    (conversationId: string, question: string) => {
      commitDrafts((previous) => ({
        ...previous,
        [conversationId]: { ...(previous[conversationId] ?? { question: '', images: [] }), question }
      }))
    },
    [commitDrafts]
  )

  const addPendingImages = useCallback(
    (conversationId: string, images: PendingImage[]) => {
      if (images.length === 0) return
      const current = draftsRef.current[conversationId] ?? { question: '', images: [] }
      const room = MAX_IMAGES_PER_QUESTION - current.images.length
      if (room <= 0) {
        pushToast('warning', 'You can attach up to 4 images per question.')
        return
      }
      const accepted = images.slice(0, room)
      if (images.length > room) {
        pushToast('warning', `Only ${room} more image(s) fit — LocalPilot Vision analyses up to 4 images per question.`)
      }
      commitDrafts((previous) => {
        const latest = previous[conversationId] ?? { question: '', images: [] }
        return {
          ...previous,
          [conversationId]: { ...latest, images: [...latest.images, ...accepted].slice(0, MAX_IMAGES_PER_QUESTION) }
        }
      })
    },
    [commitDrafts, pushToast]
  )

  const removePendingImage = useCallback(
    (conversationId: string, imageId: string) => {
      commitDrafts((previous) => {
        const current = previous[conversationId]
        if (!current) return previous
        return {
          ...previous,
          [conversationId]: { ...current, images: current.images.filter((image) => image.id !== imageId) }
        }
      })
    },
    [commitDrafts]
  )

  const clearDraft = useCallback(
    (conversationId: string) => {
      commitDrafts((previous) => {
        if (!(conversationId in previous)) return previous
        const next = { ...previous }
        delete next[conversationId]
        return next
      })
    },
    [commitDrafts]
  )

  const pickImages = useCallback(
    async (conversationId: string): Promise<boolean> => {
      try {
        const current = draftsRef.current[conversationId] ?? { question: '', images: [] }
        const remaining = MAX_IMAGES_PER_QUESTION - current.images.length
        if (remaining <= 0) {
          pushToast('warning', 'You can attach up to 4 images per question.')
          return false
        }
        const picked = await pickImagesFromLibrary(remaining)
        if (picked.length === 0) return false
        addPendingImages(conversationId, picked)
        return true
      } catch (error) {
        pushToast('error', errorInfo(error).message)
        return false
      }
    },
    [addPendingImages, pushToast]
  )

  const takePhoto = useCallback(
    async (conversationId: string): Promise<boolean> => {
      try {
        const current = draftsRef.current[conversationId] ?? { question: '', images: [] }
        if (current.images.length >= MAX_IMAGES_PER_QUESTION) {
          pushToast('warning', 'You can attach up to 4 images per question.')
          return false
        }
        const photo = await capturePhoto()
        if (!photo) return false
        addPendingImages(conversationId, [photo])
        return true
      } catch (error) {
        pushToast('error', errorInfo(error).message)
        return false
      }
    },
    [addPendingImages, pushToast]
  )

  const sendMessage = useCallback(
    async (conversationId: string, options?: { overlay?: boolean }): Promise<boolean> => {
      const snapshot = dataRef.current
      const overlay = Boolean(options?.overlay)
      const overlayError = (text: string) => {
        if (!overlay) return
        void updateScreenOrbOverlay({ state: 'error', text, sessionId: conversationId }).catch(() => undefined)
      }
      if (!snapshot) return false
      if (sendInFlightRef.current) {
        pushToast('warning', 'LocalPilot Vision is still preparing the last image. Wait a moment.')
        overlayError('Still preparing the last image. Try again in a moment.')
        return false
      }
      if (activeRunRef.current) {
        pushToast('warning', 'LocalPilot Vision is still analysing an image. Wait for it to finish or cancel it.')
        overlayError('Still finishing the last scan. Drag down to close, then try again.')
        return false
      }
      const conversation = snapshot.conversations.find((item) => item.id === conversationId && !item.deletedAt)
      if (!conversation) {
        overlayError('That scan is no longer available.')
        return false
      }
      const draft = draftsRef.current[conversationId] ?? { question: '', images: [] }
      const question = draft.question.trim() || (draft.images.length > 0 ? defaultQuestionForPreset(conversation.activePreset) : '')
      if (!question) {
        pushToast('warning', 'Add a photo or type a question first.')
        overlayError('Add an image before asking LocalPilot Vision.')
        return false
      }
      if (question.length > MAX_QUESTION_LENGTH) {
        pushToast('warning', 'Keep the question under 4000 characters.')
        overlayError('That question is too long.')
        return false
      }
      if (draft.images.length > MAX_IMAGES_PER_QUESTION) {
        pushToast('warning', 'Attach up to 4 images per question.')
        overlayError('Attach up to 4 images at a time.')
        return false
      }

      sendInFlightRef.current = true
      try {
        const conversationMessages = sortMessages(
          snapshot.messages.filter((message) => message.conversationId === conversationId)
        )
        let imagePaths: string[] = []
        const persisted: Attachment[] = []
        if (draft.images.length > 0) {
          try {
            for (const pending of draft.images) {
              persisted.push(await persistImage(pending, conversationId, LOCAL_USER_ID))
            }
          } catch (error) {
            const createdUris = persisted.map((item) => item.localUri ?? '').filter(Boolean)
            if (createdUris.length > 0) await deleteLocalFiles(createdUris)
            pushToast('error', errorInfo(error).message)
            overlayError(errorInfo(error).message)
            return false
          }
          imagePaths = persisted.map((item) => item.localUri ?? '').filter(Boolean)
        } else {
          // Follow-up questions reuse the most recent locally attached image(s).
          for (let index = conversationMessages.length - 1; index >= 0 && imagePaths.length === 0; index -= 1) {
            const message = conversationMessages[index]
            if (!message || message.role !== 'user') continue
            const paths = (message.attachmentIds ?? [])
              .map((id) => snapshot.attachments.find((attachment) => attachment.id === id)?.localUri)
              .filter((value): value is string => Boolean(value))
            if (paths.length > 0) imagePaths = paths
          }
        }
        if (imagePaths.length === 0) {
          pushToast('warning', 'Add, capture, or pick an image before asking LocalPilot Vision.')
          overlayError('Add an image before asking LocalPilot Vision.')
          return false
        }

        // A new photo starts a fresh visual question; only a follow-up reuses the
        // last exchange, within a tiny text budget so CPU prefill stays fast.
        const history =
          draft.images.length > 0
            ? []
            : buildModelHistory(conversationMessages, {
                maxMessages: MOBILE_HISTORY_LIMITS.maxMessages,
                maxChars: MOBILE_HISTORY_LIMITS.maxChars
              })
        const now = new Date().toISOString()
        const userMessage = createMessage(
          {
            conversationId,
            role: 'user',
            content: question,
            preset: conversation.activePreset,
            ...(persisted.length > 0 ? { attachmentIds: persisted.map((attachment) => attachment.id) } : {})
          },
          { id: newId(), userId: LOCAL_USER_ID, deviceId: snapshot.deviceId, now }
        )
        const isUntitled =
          conversation.title === 'New conversation' ||
          conversation.title === 'New chat' ||
          conversation.title === 'New capture'
        const shouldTitle = isUntitled && conversationMessages.length === 0
        const nextConversation = updateConversation(conversation, {
          ...(shouldTitle ? { title: deriveConversationTitle(question) } : {}),
          updatedAt: now
        })

        update((previous) => ({
          ...previous,
          conversations: previous.conversations.map((item) =>
            item.id === conversationId ? nextConversation : item
          ),
          messages: [...previous.messages, userMessage],
          attachments: [...previous.attachments, ...persisted],
          settings: { ...previous.settings, onboarded: true }
        }))
        clearDraft(conversationId)
        setRunError(null)
        void runAnalysis({
          conversationId,
          userMessageId: userMessage.id,
          question,
          imagePaths,
          history,
          preset: conversation.activePreset,
          overlay
        })
        return true
      } finally {
        sendInFlightRef.current = false
      }
    },
    [clearDraft, pushToast, runAnalysis, update]
  )

  // --- Conversation + settings actions ---------------------------------------
  const startConversation = useCallback(
    (preset: CapabilityPreset, title?: string): string | null => {
      const snapshot = dataRef.current
      if (!snapshot) return null
      const now = new Date().toISOString()
      const created: Conversation = {
        id: newId(),
        userId: LOCAL_USER_ID,
        title: title ?? 'New capture',
        activePreset: preset,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        sourceDeviceId: snapshot.deviceId
      }
      update((previous) => ({
        ...previous,
        conversations: [created, ...previous.conversations],
        settings: { ...previous.settings, onboarded: true }
      }))
      setRunError(null)
      return created.id
    },
    [update]
  )

  /**
   * Capture-first new scan: wait for the camera/library, then create a fresh
   * conversation carrying that image. Avoids a blank holder conversation and
   * guarantees the session opened after capture is brand new.
   */
  const startCapture = useCallback(
    async (preset: CapabilityPreset, capture: 'camera' | 'library'): Promise<string | null> => {
      let images: PendingImage[] = []
      try {
        if (capture === 'camera') {
          const photo = await capturePhoto()
          if (!photo) return null
          images = [photo]
        } else {
          images = await pickImagesFromLibrary(MAX_IMAGES_PER_QUESTION)
          if (images.length === 0) return null
        }
      } catch (error) {
        pushToast('error', errorInfo(error).message)
        return null
      }
      const id = startConversation(preset)
      if (!id) return null
      addPendingImages(id, images)
      return id
    },
    [addPendingImages, pushToast, startConversation]
  )

  const pendingImageFromScan = (scan: PendingScreenScan) => ({
    id: newId(),
    uri: scan.uri,
    name: scan.name,
    mimeType: 'image/jpeg',
    size: scan.size,
    width: scan.width,
    height: scan.height
  })

  // A capture launched from Assistant creates a holder record first; if the
  // camera/library is cancelled, remove that empty record so History/local data
  // never collects junk "New capture" rows.
  const discardNewConversation = useCallback(
    (conversationId: string): void => {
      const snapshot = dataRef.current
      if (!snapshot) return
      if (activeRunRef.current?.conversationId === conversationId) return
      if (snapshot.messages.some((message) => message.conversationId === conversationId)) return
      if (snapshot.attachments.some((attachment) => attachment.conversationId === conversationId)) return
      if (!snapshot.conversations.some((conversation) => conversation.id === conversationId)) return
      update((previous) => ({
        ...previous,
        conversations: previous.conversations.filter((conversation) => conversation.id !== conversationId)
      }))
      commitDrafts((previous) => {
        if (!(conversationId in previous)) return previous
        const next = { ...previous }
        delete next[conversationId]
        return next
      })
    },
    [commitDrafts, update]
  )

  // Legacy path for 0.3.0 binaries whose service opens LocalPilot Vision directly.
  const startScreenScan = useCallback(
    (scan: PendingScreenScan): string | null => {
      if (!dataRef.current) return null
      if (activeRunRef.current) {
        pushToast('warning', 'LocalPilot Vision is still analysing an image. Wait for it to finish or cancel it.')
        return null
      }
      const id = startConversation('work', 'Screen scan')
      if (!id) return null
      addPendingImages(id, [pendingImageFromScan(scan)])
      void sendMessage(id).then((sent) => {
        if (!sent) discardNewConversation(id)
      })
      return id
    },
    [addPendingImages, discardNewConversation, pushToast, sendMessage, startConversation]
  )

  // 0.4.0+ path: run locally while the native result sheet stays over the current app.
  const startScreenOrbScan = useCallback(
    (scan: PendingScreenScan): string | null => {
      if (!dataRef.current) {
        void updateScreenOrbOverlay({
          state: 'error',
          text: 'LocalPilot Vision is still opening. Tap the orb again in a moment.'
        }).catch(() => undefined)
        return null
      }
      if (activeRunRef.current || sendInFlightRef.current) {
        void updateScreenOrbOverlay({
          state: 'error',
          text: 'Still finishing the last scan. Drag down to close, then tap the orb again.'
        }).catch(() => undefined)
        return null
      }
      const id = startConversation('work', 'Screen scan')
      if (!id) return null
      addPendingImages(id, [pendingImageFromScan(scan)])
      void sendMessage(id, { overlay: true }).then((sent) => {
        if (!sent) discardNewConversation(id)
      })
      return id
    },
    [addPendingImages, discardNewConversation, sendMessage, startConversation]
  )

  const changePreset = useCallback(
    (conversationId: string, preset: CapabilityPreset) => {
      const now = new Date().toISOString()
      update((previous) => ({
        ...previous,
        conversations: previous.conversations.map((conversation) =>
          conversation.id === conversationId
            ? updateConversation(conversation, { activePreset: preset, updatedAt: now })
            : conversation
        )
      }))
    },
    [update]
  )

  const saveMessageEdit = useCallback(
    (message: Message, content: string): void => {
      const snapshot = dataRef.current
      if (!snapshot) return
      const trimmed = content.trim()
      if (!trimmed) {
        pushToast('warning', 'An edited answer cannot be empty.')
        return
      }
      if (trimmed === message.content) return
      const now = new Date().toISOString()
      const edited = editMessage(message, {
        content: trimmed,
        editedAt: now,
        editedByDeviceId: snapshot.deviceId
      })
      update((previous) => ({
        ...previous,
        messages: previous.messages.map((item) => (item.id === message.id ? edited : item)),
        conversations: previous.conversations.map((conversation) =>
          conversation.id === message.conversationId ? { ...conversation, updatedAt: now } : conversation
        )
      }))
      pushToast('success', 'Answer edited. The original is kept.')
      if (authRef.current.status === 'signed_in' && dataRef.current?.settings.syncEnabled) {
        void syncConversationNow(message.conversationId, { silent: true })
      }
    },
    [pushToast, syncConversationNow, update]
  )

  const deleteConversation = useCallback(
    async (conversationId: string): Promise<void> => {
      const snapshot = dataRef.current
      if (!snapshot) return
      if (activeRunRef.current?.conversationId === conversationId) {
        throw new Error('Cancel the running analysis before deleting this session.')
      }
      const target = snapshot.conversations.find((item) => item.id === conversationId)
      if (!target) return
      const localPaths = snapshot.attachments
        .filter((attachment) => attachment.conversationId === conversationId)
        .map((attachment) => attachment.localUri ?? '')
        .filter(Boolean)

      update((previous) => ({
        ...previous,
        conversations: previous.conversations.filter((conversation) => conversation.id !== conversationId),
        messages: previous.messages.filter((message) => message.conversationId !== conversationId),
        attachments: previous.attachments.filter((attachment) => attachment.conversationId !== conversationId)
      }))
      commitDrafts((previous) => {
        if (!(conversationId in previous)) return previous
        const next = { ...previous }
        delete next[conversationId]
        return next
      })
      if (runError?.conversationId === conversationId) setRunError(null)
      await deleteLocalFiles(localPaths)
      await deleteConversationFiles(conversationId)

      if (authRef.current.status === 'signed_in' && snapshot.settings.syncEnabled && serviceRef.current) {
        try {
          await serviceRef.current.deleteConversation(conversationId)
          pushToast('success', 'Session deleted on this phone and removed from your account.')
        } catch (error) {
          pushToast(
            'warning',
            `Deleted on this phone, but the account copy could not be removed: ${errorInfo(error).message}`
          )
        }
      } else {
        pushToast('success', 'Session deleted from this phone.')
      }
    },
    [commitDrafts, pushToast, runError?.conversationId, update]
  )

  const setSyncEnabled = useCallback(
    (enabled: boolean) => {
      update((previous) => ({ ...previous, settings: { ...previous.settings, syncEnabled: enabled } }))
    },
    [update]
  )

  const clearLocalData = useCallback(async (): Promise<void> => {
    if (activeRunRef.current) {
      throw new Error('Cancel the running analysis before clearing local data.')
    }
    await signOut().catch(() => undefined)
    if (saveTimer.current) {
      clearTimeout(saveTimer.current)
      saveTimer.current = null
    }
    await clearLocalFiles()
    const fresh = createDefaultStore(dataRef.current?.deviceName ?? deviceNameForPlatform())
    await saveStore(fresh)
    dataRef.current = fresh
    setData(fresh)
    draftsRef.current = {}
    setDrafts({})
    setRunError(null)
    setSaveError(null)
    pushToast('success', 'All local data was cleared and you are signed out.')
  }, [pushToast, signOut])

  const markOnboarded = useCallback(() => {
    update((previous) =>
      previous.settings.onboarded ? previous : { ...previous, settings: { ...previous.settings, onboarded: true } }
    )
  }, [update])

  // --- Derived values --------------------------------------------------------
  const conversations = useMemo(() => (data ? sortConversations(data.conversations) : []), [data])
  const attachmentMap = useMemo(() => {
    const map: Record<string, UiAttachment> = {}
    for (const attachment of data?.attachments ?? []) map[attachment.id] = attachment
    return map
  }, [data])

  return {
    // boot
    loading,
    loadError,
    saveError,
    data,
    // toasts
    toasts,
    pushToast,
    dismissToast,
    // vision
    visionStatus,
    visionReady,
    visionError,
    prepareLocalModel,
    // sync config + auth
    syncConfigured,
    syncEnvConfigured: envConfigured,
    syncServiceUrl: syncConfigured ? effectiveSync.url : null,
    auth,
    configureSync,
    clearSyncConfig,
    signIn,
    signUp,
    signOut,
    // devices + pairing + handoffs
    devices,
    devicesLoading,
    deviceError,
    refreshDevices,
    retryRegistration,
    revokeDevice,
    redeemPairing,
    handoffs,
    handoffsLoading,
    handoffError,
    refreshHandoffs,
    openHandoff,
    revokeHandoff,
    // conversation sync
    syncError,
    syncingConversationId,
    syncConversationNow,
    pullRemote,
    shareAttachment,
    sendHandoffToDevice,
    downloadSharedAttachment,
    // analysis
    activeRun,
    runError,
    cancelAnalysis,
    retryAnalysis,
    dismissRunError,
    // drafts
    drafts,
    setDraftQuestion,
    removePendingImage,
    pickImages,
    takePhoto,
    sendMessage,
    // conversation data + actions
    conversations,
    attachmentMap,
    startConversation,
    startCapture,
    discardNewConversation,
    startScreenScan,
    startScreenOrbScan,
    changePreset,
    saveMessageEdit,
    deleteConversation,
    setSyncEnabled,
    clearLocalData,
    markOnboarded
  }
}

export type AuraMobileController = ReturnType<typeof useAuraMobile>
