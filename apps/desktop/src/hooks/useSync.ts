import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import QRCode from 'qrcode'
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_ATTACHMENT_BYTES,
  type Attachment,
  type Conversation,
  type Device,
  type Handoff,
  type Message,
  type ModelRunCreate,
  type PairingPayload,
  type PairingSession,
  type RemoteAttachment
} from '@aura/schemas'
import {
  createSupabaseClient,
  mergeConversation,
  updateMessageContent,
  SupabaseSyncService,
  type MessageConflict
} from '@aura/sync'
import type { AppConfig, LocalStoreData } from '../../electron/shared/ipc'
import { blobToDataUrl, dataUrlToBytes, getErrorInfo } from '../lib/format'

export interface SyncOverride {
  url: string
  anonKey: string
}

export interface AuthView {
  status: 'loading' | 'signed_out' | 'signed_in'
  userId: string | null
  email: string | null
}

export interface PairingView {
  session: PairingSession
  payload: PairingPayload
  url: string
  qrDataUrl: string
  status: 'waiting' | 'paired' | 'expired'
  pairedDevice: Device | null
}

export interface SyncDeps {
  config: AppConfig | null
  data: LocalStoreData | null
  update: (updater: (previous: LocalStoreData) => LocalStoreData) => LocalStoreData | null
  dataRef: { current: LocalStoreData | null }
  pushToast: (kind: 'info' | 'success' | 'warning' | 'error', message: string) => void
}

const OVERRIDE_KEY = 'aura.sync.override'

function readOverride(): SyncOverride | null {
  try {
    const raw = localStorage.getItem(OVERRIDE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<SyncOverride>
    if (typeof parsed.url !== 'string' || typeof parsed.anonKey !== 'string') return null
    if (!parsed.url || !parsed.anonKey) return null
    return { url: parsed.url, anonKey: parsed.anonKey }
  } catch {
    return null
  }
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

function byCreatedAt(a: Message, b: Message): number {
  const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  return diff !== 0 ? diff : a.id.localeCompare(b.id)
}

function newestFirst(a: Conversation, b: Conversation): number {
  return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
}

export function useSync(deps: SyncDeps) {
  const { config, data, update, dataRef, pushToast } = deps
  const [override, setOverride] = useState<SyncOverride | null>(() => readOverride())
  const [auth, setAuth] = useState<AuthView>({ status: 'loading', userId: null, email: null })
  const authRef = useRef(auth)
  authRef.current = auth
  const [sessionPersisted, setSessionPersisted] = useState<boolean | null>(null)
  const [devices, setDevices] = useState<Device[]>([])
  const [devicesLoading, setDevicesLoading] = useState(false)
  const [deviceError, setDeviceError] = useState<string | null>(null)
  const [pairing, setPairing] = useState<PairingView | null>(null)
  const [handoffs, setHandoffs] = useState<Handoff[]>([])
  const [handoffsLoading, setHandoffsLoading] = useState(false)
  const [handoffError, setHandoffError] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [syncingConversationId, setSyncingConversationId] = useState<string | null>(null)
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null)
  const [lastSyncError, setLastSyncError] = useState<string | null>(null)
  const registeredKeyRef = useRef<string | null>(null)

  const envConfigured = Boolean(config?.sync.configured)
  const effective = useMemo(() => {
    if (envConfigured && config) {
      return { url: config.sync.url, anonKey: config.sync.anonKey, source: 'env' as const }
    }
    if (override) return { url: override.url, anonKey: override.anonKey, source: 'override' as const }
    return { url: '', anonKey: '', source: 'none' as const }
  }, [envConfigured, config, override])

  const syncConfigured = Boolean(effective.url && effective.anonKey)

  const client = useMemo(() => {
    if (!effective.url || !effective.anonKey) return null
    try {
      return createSupabaseClient({ url: effective.url, anonKey: effective.anonKey })
    } catch {
      return null
    }
  }, [effective.url, effective.anonKey])

  const service = useMemo(() => (client ? new SupabaseSyncService(client) : null), [client])

  const configureSync = useCallback((url: string, anonKey: string) => {
    if (envConfigured) throw new Error('Sync is configured by environment variables for this build.')
    const normalized = validateSyncUrl(url)
    const key = anonKey.trim()
    if (key.length < 20) throw new Error('Enter the Supabase anon/public key.')
    const next = { url: normalized, anonKey: key }
    localStorage.setItem(OVERRIDE_KEY, JSON.stringify(next))
    setOverride(next)
  }, [envConfigured])

  const clearSyncConfig = useCallback(() => {
    localStorage.removeItem(OVERRIDE_KEY)
    setOverride(null)
  }, [])

  // --- Auth bootstrap + secure session persistence -------------------------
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
        void window.aura.session
          .save({
            accessToken: session.access_token,
            refreshToken: session.refresh_token,
            userId: session.user.id
          })
          .then((result) => {
            if (active) setSessionPersisted(result.persisted)
          })
          .catch(() => undefined)
      } else if (event === 'SIGNED_OUT') {
        setAuth({ status: 'signed_out', userId: null, email: null })
        void window.aura.session.clear().catch(() => undefined)
      }
    })

    void (async () => {
      try {
        const stored = await window.aura.session.load()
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
        // Keep stored tokens so the next launch can retry (for example after
        // being offline). A genuinely invalid session is cleared by Supabase's
        // SIGNED_OUT auth event.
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
        return { needsConfirmation: false }
      }
      return { needsConfirmation: true }
    },
    [client]
  )

  const signOut = useCallback(async (): Promise<void> => {
    if (service) {
      await service.signOut().catch(() => undefined)
    }
    await window.aura.session.clear().catch(() => undefined)
    registeredKeyRef.current = null
    setAuth({ status: 'signed_out', userId: null, email: null })
    setDevices([])
    setPairing(null)
    setHandoffs([])
    setDeviceError(null)
    setHandoffError(null)
    setSessionPersisted(null)
  }, [service])

  // --- Device registration + pairing ---------------------------------------
  const refreshDevices = useCallback(async (): Promise<void> => {
    if (!service || authRef.current.status !== 'signed_in') return
    setDevicesLoading(true)
    try {
      const list = await service.listDevices()
      setDevices(list)
      setDeviceError(null)
    } catch (error) {
      setDeviceError(getErrorInfo(error).message)
    } finally {
      setDevicesLoading(false)
    }
  }, [service])

  const ensureRegistered = useCallback(async (): Promise<void> => {
    if (!service || !config) return
    const snapshot = dataRef.current
    if (!snapshot) return
    const userId = authRef.current.userId
    if (!userId) return
    const key = `${userId}:${effective.url}:${snapshot.deviceId}`
    if (registeredKeyRef.current === key) return
    registeredKeyRef.current = key
    setDeviceError(null)
    try {
      await service.registerDevice({
        id: snapshot.deviceId,
        deviceName: config.deviceName,
        platform: config.devicePlatform,
        appVersion: config.appVersion
      })
      const list = await service.listDevices()
      setDevices(list)
    } catch (error) {
      registeredKeyRef.current = null
      setDeviceError(getErrorInfo(error).message)
    }
  }, [service, config, dataRef, effective.url])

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
      if (!service) throw new Error('Sync is not configured.')
      await service.revokeDevice(deviceId)
      const now = new Date().toISOString()
      setDevices((previous) => previous.map((device) => (device.id === deviceId ? { ...device, revokedAt: now } : device)))
      if (dataRef.current?.deviceId === deviceId) {
        setDeviceError('This desktop was revoked. It can no longer sync until you pair it again from an active device.')
      }
    },
    [service, dataRef]
  )

  const startPairing = useCallback(async (): Promise<void> => {
    if (!service) throw new Error('Sign in to sync before pairing a device.')
    if (authRef.current.status !== 'signed_in') throw new Error('Sign in first, then pair your phone.')
    const snapshot = dataRef.current
    if (!snapshot) throw new Error('Local data is still loading.')
    await ensureRegistered()
    const created = await service.createPairingSession(snapshot.deviceId)
    const qrDataUrl = await QRCode.toDataURL(created.url, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 340,
      color: { dark: '#080808', light: '#ffffff' }
    })
    setPairing({
      session: created.session,
      payload: created.payload,
      url: created.url,
      qrDataUrl,
      status: 'waiting',
      pairedDevice: null
    })
  }, [service, dataRef, ensureRegistered])

  const cancelPairing = useCallback(() => {
    setPairing(null)
  }, [])

  useEffect(() => {
    if (!pairing || pairing.status !== 'waiting' || !service) return
    const sessionId = pairing.session.id
    let cancelled = false
    const checkExpiry = () => new Date(pairing.session.expiresAt).getTime() <= Date.now()
    if (checkExpiry()) {
      setPairing((current) =>
        current && current.session.id === sessionId ? { ...current, status: 'expired' } : current
      )
      return
    }
    const timer = setInterval(() => {
      void (async () => {
        if (cancelled) return
        if (checkExpiry()) {
          if (!cancelled) {
            setPairing((current) =>
              current && current.session.id === sessionId ? { ...current, status: 'expired' } : current
            )
          }
          return
        }
        try {
          const latest = await service.getPairingSession(sessionId)
          if (cancelled || !latest) return
          if (latest.usedAt || latest.targetDeviceId) {
            const list = await service.listDevices().catch(() => [] as Device[])
            if (cancelled) return
            if (list.length > 0) setDevices(list)
            const paired = latest.targetDeviceId ? list.find((device) => device.id === latest.targetDeviceId) ?? null : null
            setPairing((current) =>
              current && current.session.id === sessionId
                ? { ...current, status: 'paired', pairedDevice: paired }
                : current
            )
          }
        } catch {
          // Keep polling while the network is transiently unavailable.
        }
      })()
    }, 2000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [pairing, service])

  // --- Explicit attachment sharing + handoffs ------------------------------
  const shareAttachment = useCallback(
    async (attachmentId: string): Promise<Attachment> => {
      if (!service) throw new Error('Sign in to sync before sharing an image.')
      if (authRef.current.status !== 'signed_in') throw new Error('Sign in first to share this image.')
      const snapshot = dataRef.current
      if (!snapshot) throw new Error('Local data is still loading.')
      const attachment = snapshot.attachments.find((item) => item.id === attachmentId)
      if (!attachment) throw new Error('That attachment could not be found.')
      if (attachment.sharedAcrossDevices && attachment.storagePath) return attachment
      if (!attachment.localUri) {
        throw new Error('This image is only stored on another device right now. Download it first.')
      }
      const dataUrl = await window.aura.files.readImageDataUrl(attachment.localUri)
      const bytes = dataUrlToBytes(dataUrl)
      const shared = await service.shareAttachment(attachment, bytes, {
        confirmed: true,
        filename: attachment.filename
      })
      update((previous) => ({
        ...previous,
        attachments: previous.attachments.map((item) =>
          item.id === attachmentId
            ? { ...item, storagePath: shared.storagePath ?? item.storagePath, sharedAcrossDevices: true }
            : item
        )
      }))
      return { ...attachment, storagePath: shared.storagePath, sharedAcrossDevices: true }
    },
    [service, dataRef, update]
  )

  const downloadSharedAttachment = useCallback(
    async (attachmentId: string): Promise<string> => {
      if (!service) throw new Error('Sync is not configured.')
      if (authRef.current.status !== 'signed_in') throw new Error('Sign in to download a shared image.')
      const snapshot = dataRef.current
      const attachment = snapshot?.attachments.find((item) => item.id === attachmentId)
      if (!attachment) throw new Error('That attachment is not available locally or in the cloud.')
      if (attachment.localUri) return attachment.localUri
      if (!attachment.storagePath) throw new Error('This image has not been shared by its source device.')
      const signedUrl = await service.getAttachmentSignedUrl(attachmentId)
      const response = await fetch(signedUrl)
      if (!response.ok) throw new Error(`Image download failed (${response.status}). Try again.`)
      const blob = await response.blob()
      if (blob.size <= 0) throw new Error('The shared image came back empty.')
      if (blob.size > MAX_ATTACHMENT_BYTES) throw new Error('The shared image is larger than the 25 MB limit.')
      const dataUrl = await blobToDataUrl(blob)
      const mime = dataUrl.slice(5, dataUrl.indexOf(';'))
      if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mime)) {
        throw new Error('The shared attachment is not a supported image type.')
      }
      const temp = await window.aura.files.saveTempImage(dataUrl, attachment.filename)
      const persisted = await window.aura.files.persistImage(temp.path, attachment.conversationId)
      update((previous) => ({
        ...previous,
        attachments: previous.attachments.map((item) =>
          item.id === attachmentId ? { ...item, localUri: persisted.path } : item
        )
      }))
      return persisted.path
    },
    [service, dataRef, update]
  )

  const syncConversationNow = useCallback(
    async (
      conversationId: string,
      options: { silent?: boolean } = {}
    ): Promise<{ conflicts: MessageConflict[]; messages: Message[] } | null> => {
      if (!service || authRef.current.status !== 'signed_in') return null
      const snapshot = dataRef.current
      if (!snapshot) return null
      const conversation = snapshot.conversations.find((item) => item.id === conversationId)
      if (!conversation) return null
      const messages = snapshot.messages.filter((item) => item.conversationId === conversationId).sort(byCreatedAt)
      const attachments = snapshot.attachments.filter((item) => item.conversationId === conversationId)
      setSyncing(true)
      setSyncingConversationId(conversationId)
      try {
        const result = await service.syncConversation(conversation, messages, attachments)
        update((previous) => {
          const localConv = previous.conversations.find((item) => item.id === conversationId)
          if (!localConv) return previous
          const localMessages = previous.messages
            .filter((item) => item.conversationId === conversationId)
            .sort(byCreatedAt)
          const remoteConv = result.conversation
          const remoteIsNewer =
            new Date(remoteConv.updatedAt).getTime() > new Date(localConv.updatedAt).getTime()
          const nextConv = remoteIsNewer ? remoteConv : localConv
          const merged = mergeConversation(nextConv, remoteConv, localMessages, result.messages)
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
        // Push human edits through the append-only edit RPC (retried on every sync).
        for (const message of messages) {
          if (message.editedAt && message.role === 'assistant') {
            await updateMessageContent(
              service.client,
              message.id,
              message.content,
              message.editedAt,
              snapshot.deviceId
            ).catch(() => undefined)
          }
        }
        setLastSyncAt(new Date().toISOString())
        setLastSyncError(null)
        if (result.conflicts.length > 0) {
          const details = result.conflicts
            .map((conflict) => `${conflict.resolution === 'local_kept' ? 'kept local' : 'kept server'} version`)
            .join(', ')
          pushToast('warning', `Sync conflict resolved for ${result.conflicts.length} message(s): ${details}.`)
        } else if (!options.silent) {
          pushToast('success', 'Conversation synced (text only — images stay local unless you share them).')
        }
        return { conflicts: result.conflicts, messages: result.messages }
      } catch (error) {
        const message = getErrorInfo(error).message
        setLastSyncError(message)
        if (!options.silent) pushToast('error', message)
        return null
      } finally {
        setSyncing(false)
        setSyncingConversationId(null)
      }
    },
    [service, dataRef, update, pushToast]
  )

  const applyRemoteConversations = useCallback(
    (
      remote: Array<{ conversation: Conversation; messages: Message[] }>,
      remoteAttachments: RemoteAttachment[][]
    ): void => {
      update((previous) => {
        let conversations = [...previous.conversations]
        let messages = [...previous.messages]
        const attachmentMap = new Map(previous.attachments.map((item) => [item.id, item]))
        remote.forEach((item, index) => {
          const existing = conversations.find((entry) => entry.id === item.conversation.id)
          const localMessages = messages.filter((message) => message.conversationId === item.conversation.id)
          const merged = existing
            ? mergeConversation(existing, item.conversation, localMessages, item.messages)
            : { conversation: item.conversation, messages: item.messages }
          if (existing) {
            conversations = conversations.map((entry) =>
              entry.id === merged.conversation.id ? merged.conversation : entry
            )
          } else {
            conversations.push(merged.conversation)
          }
          messages = [
            ...messages.filter((message) => message.conversationId !== item.conversation.id),
            ...merged.messages
          ]
          for (const remoteAttachment of remoteAttachments[index] ?? []) {
            const existingAttachment = attachmentMap.get(remoteAttachment.id)
            if (!existingAttachment) {
              attachmentMap.set(remoteAttachment.id, remoteAttachment)
            } else {
              attachmentMap.set(remoteAttachment.id, {
                ...existingAttachment,
                storagePath: remoteAttachment.storagePath ?? existingAttachment.storagePath,
                sharedAcrossDevices:
                  existingAttachment.sharedAcrossDevices || remoteAttachment.sharedAcrossDevices
              })
            }
          }
        })
        conversations.sort(newestFirst)
        return {
          ...previous,
          conversations,
          messages,
          attachments: [...attachmentMap.values()]
        }
      })
    },
    [update]
  )

  const pullRemote = useCallback(
    async (options: { silent?: boolean } = {}): Promise<number> => {
      if (!service || authRef.current.status !== 'signed_in') return 0
      try {
        const remote = await service.pullConversations()
        const attachmentLists = await Promise.all(
          remote.map((item) => service.listConversationAttachments(item.conversation.id).catch(() => []))
        )
        applyRemoteConversations(remote, attachmentLists)
        setLastSyncAt(new Date().toISOString())
        setLastSyncError(null)
        if (!options.silent) {
          pushToast(
            'success',
            remote.length > 0
              ? `Pulled ${remote.length} conversation(s) from your account.`
              : 'No conversations are stored in your account yet.'
          )
        }
        return remote.length
      } catch (error) {
        const message = getErrorInfo(error).message
        setLastSyncError(message)
        if (!options.silent) pushToast('error', message)
        return 0
      }
    },
    [service, applyRemoteConversations, pushToast]
  )

  const syncNowAll = useCallback(async (): Promise<void> => {
    if (!service || authRef.current.status !== 'signed_in') return
    await pullRemote({ silent: true })
    const snapshot = dataRef.current
    if (!snapshot) return
    const ids = snapshot.conversations.filter((item) => !item.deletedAt).map((item) => item.id)
    for (const id of ids) {
      await syncConversationNow(id, { silent: true })
    }
    setLastSyncAt(new Date().toISOString())
    pushToast('success', ids.length > 0 ? `Synced ${ids.length} conversation(s).` : 'Signed in and ready to sync.')
  }, [service, dataRef, pullRemote, syncConversationNow, pushToast])

  const createHandoff = useCallback(
    async (
      conversationId: string,
      targetDeviceId: string | null,
      attachmentIdsToShare: string[]
    ): Promise<Handoff> => {
      if (!service) throw new Error('Sync is not configured, so handoff is unavailable.')
      if (authRef.current.status !== 'signed_in') throw new Error('Sign in to send a handoff.')
      const snapshot = dataRef.current
      if (!snapshot) throw new Error('Local data is still loading.')
      const sharedIds: string[] = []
      for (const attachmentId of attachmentIdsToShare) {
        await shareAttachment(attachmentId)
        sharedIds.push(attachmentId)
      }
      const synced = await syncConversationNow(conversationId, { silent: true })
      if (!synced) {
        throw new Error('Could not sync the conversation before handoff. Check your connection and try again.')
      }
      const handoff = await service.createHandoff({
        conversationId,
        sourceDeviceId: snapshot.deviceId,
        ...(targetDeviceId ? { targetDeviceId } : {}),
        attachmentIdsShared: sharedIds
      })
      pushToast(
        'success',
        targetDeviceId
          ? 'Handoff sent. Open it on your phone under Devices to continue.'
          : 'Handoff is ready. Open it on your paired phone to continue.'
      )
      return handoff
    },
    [service, dataRef, shareAttachment, syncConversationNow, pushToast]
  )

  const openHandoff = useCallback(
    async (handoff: Handoff): Promise<string> => {
      if (!service) throw new Error('Sync is not configured.')
      const remote = await service.pullConversations()
      const target = remote.find((item) => item.conversation.id === handoff.conversationId)
      if (!target) throw new Error('That conversation is no longer available in your account.')
      const remoteAttachments = await service
        .listConversationAttachments(handoff.conversationId)
        .catch(() => [] as RemoteAttachment[])
      applyRemoteConversations([target], [remoteAttachments])
      if (handoff.status !== 'opened') {
        await service.markHandoffOpened(handoff.id).catch(() => undefined)
      }
      setHandoffs((previous) =>
        previous.map((item) =>
          item.id === handoff.id ? { ...item, status: 'opened', openedAt: new Date().toISOString() } : item
        )
      )
      return target.conversation.id
    },
    [service, applyRemoteConversations]
  )

  const revokeHandoff = useCallback(
    async (handoffId: string): Promise<void> => {
      if (!service) throw new Error('Sync is not configured.')
      await service.revokeHandoff(handoffId)
      setHandoffs((previous) => previous.filter((item) => item.id !== handoffId))
    },
    [service]
  )

  const refreshHandoffs = useCallback(async (): Promise<void> => {
    if (!service || authRef.current.status !== 'signed_in') return
    const snapshot = dataRef.current
    if (!snapshot) return
    setHandoffsLoading(true)
    try {
      const list = await service.listIncomingHandoffs(snapshot.deviceId)
      setHandoffs(list)
      setHandoffError(null)
    } catch (error) {
      setHandoffError(getErrorInfo(error).message)
    } finally {
      setHandoffsLoading(false)
    }
  }, [service, dataRef])

  const syncEnabled = Boolean(data?.settings.syncEnabled)
  const signedIn = auth.status === 'signed_in'

  useEffect(() => {
    if (!signedIn || !service || !syncEnabled) return
    const deviceId = dataRef.current?.deviceId
    if (!deviceId) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | null = null
    const poll = async () => {
      try {
        const list = await service.listIncomingHandoffs(deviceId)
        if (!cancelled) {
          setHandoffs(list)
          setHandoffError(null)
        }
      } catch (error) {
        if (!cancelled) setHandoffError(getErrorInfo(error).message)
      } finally {
        if (!cancelled) timer = setTimeout(poll, 6000)
      }
    }
    void poll()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [signedIn, service, syncEnabled, data?.deviceId, dataRef])

  const recordRun = useCallback(
    (run: ModelRunCreate): void => {
      if (!service || authRef.current.status !== 'signed_in') return
      void service.recordModelRun(run).catch(() => undefined)
    },
    [service]
  )

  const deleteRemoteConversation = useCallback(
    async (conversationId: string): Promise<void> => {
      if (!service || authRef.current.status !== 'signed_in') return
      await service.deleteConversation(conversationId)
    },
    [service]
  )

  return {
    auth,
    signedIn,
    sessionPersisted,
    configured: syncConfigured,
    configSource: effective.source,
    serviceUrl: syncConfigured ? effective.url : null,
    envConfigured,
    syncConfiguredByEnv: envConfigured,
    configureSync,
    clearSyncConfig,
    signIn,
    signUp,
    signOut,
    devices,
    devicesLoading,
    deviceError,
    refreshDevices,
    retryRegistration,
    revokeDevice,
    pairing,
    startPairing,
    cancelPairing,
    handoffs,
    handoffsLoading,
    handoffError,
    refreshHandoffs,
    openHandoff,
    revokeHandoff,
    createHandoff,
    shareAttachment,
    downloadSharedAttachment,
    syncConversationNow,
    syncNowAll,
    pullRemote,
    syncing,
    syncingConversationId,
    lastSyncAt,
    lastSyncError,
    recordRun,
    deleteRemoteConversation
  }
}

export type SyncController = ReturnType<typeof useSync>
