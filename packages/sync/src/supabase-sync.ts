import { assertAttachmentShareConsent, AuraError, validateAttachmentCandidate } from '@aura/core'
import {
  createPairingUrl,
  isPairingExpired,
  type Attachment,
  type Conversation,
  type Device,
  type DeviceRegistration,
  type Handoff,
  type HandoffCreate,
  type Message,
  type ModelRunCreate,
  type PairingPayload,
  type RemoteAttachment,
  type PairingRedeemResult,
  type PairingSession
} from '@aura/schemas'
import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { mergeConversation, mergeMessages, type MessageConflict } from './conflict'

export const ATTACHMENT_BUCKET = 'aura-attachments'
export const SIGNED_URL_TTL_SECONDS = 60

export interface SupabaseSyncConfig {
  url: string
  anonKey: string
  /** Optional fetch implementation for tests. */
  fetch?: typeof fetch
}

export function createSupabaseClient(config: SupabaseSyncConfig): SupabaseClient {
  if (!config.url || !config.anonKey) {
    throw new AuraError('SYNC_NOT_CONFIGURED', 'Supabase URL or anon key missing', 'Sync is not configured for this build.')
  }
  return createSupabaseClientWith(config)
}

function createSupabaseClientWith(config: SupabaseSyncConfig): SupabaseClient {
  return createClient(config.url, config.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: config.fetch ? { fetch: config.fetch } : undefined
  })
}

function mapSupabaseError(error: unknown, message = 'Sync request failed'): AuraError {
  if (error instanceof AuraError) return error
  const detail = error && typeof error === 'object' && 'message' in error ? String((error as { message: unknown }).message) : String(error)
  return new AuraError('SYNC_FAILED', detail || message, 'Could not reach the sync service. Your work is saved on this device; try again when online.', {
    retryable: true
  })
}

function requireUserId(client: SupabaseClient): Promise<string> {
  return client.auth
    .getUser()
    .then(({ data, error }) => {
      if (error || !data.user) {
        throw new AuraError('UNAUTHORIZED', error?.message ?? 'Not signed in', 'Sign in to sync conversations across devices.')
      }
      return data.user.id
    })
    .catch((error) => {
      throw mapSupabaseError(error)
    })
}

/**
 * Supabase-backed sync service. Every operation is scoped by RLS on the server;
 * this client validates inputs and enforces explicit attachment-sharing consent.
 */
export class SupabaseSyncService {
  readonly client: SupabaseClient
  private readonly previousFetch: typeof fetch | undefined

  constructor(client: SupabaseClient, options: { fetch?: typeof fetch } = {}) {
    this.client = client
    this.previousFetch = options.fetch
  }

  async signInWithEmail(email: string, password: string): Promise<{ userId: string; accessToken: string }> {
    const { data, error } = await this.client.auth.signInWithPassword({ email, password })
    if (error || !data.session) {
      throw new AuraError('UNAUTHORIZED', error?.message ?? 'Sign-in failed', 'Email or password is incorrect.')
    }
    return { userId: data.session.user.id, accessToken: data.session.access_token }
  }

  async signOut(): Promise<void> {
    await this.client.auth.signOut()
  }

  async registerDevice(input: DeviceRegistration): Promise<Device> {
    const userId = await requireUserId(this.client)
    const now = new Date().toISOString()
    const id = input.id ?? crypto.randomUUID()
    const { data: existing, error: existingError } = await this.client
      .from('devices')
      .select('id, created_at, revoked_at')
      .eq('id', id)
      .maybeSingle()
    if (existingError) throw mapSupabaseError(existingError)
    if (existing?.revoked_at) {
      // A revoked device cannot silently un-revoke itself by re-registering.
      throw new AuraError(
        'DEVICE_REVOKED',
        'Device has been revoked',
        'This device was revoked from sync. Pair it again from an active device.'
      )
    }
    const row = {
      id,
      user_id: userId,
      device_name: input.deviceName,
      platform: input.platform,
      app_version: input.appVersion,
      last_seen_at: now,
      created_at: existing?.created_at ?? now,
      revoked_at: null
    }
    const { data, error } = await this.client.from('devices').upsert(row, { onConflict: 'id' }).select().single()
    if (error) throw mapSupabaseError(error)
    return deviceFromRow(data)
  }

  async listDevices(): Promise<Device[]> {
    const { data, error } = await this.client.from('devices').select('*').order('created_at', { ascending: true })
    if (error) throw mapSupabaseError(error)
    return (data ?? []).map(deviceFromRow)
  }

  async touchDevice(deviceId: string): Promise<void> {
    const { error } = await this.client.from('devices').update({ last_seen_at: new Date().toISOString() }).eq('id', deviceId)
    if (error) throw mapSupabaseError(error)
  }

  async revokeDevice(deviceId: string): Promise<void> {
    const { error } = await this.client.from('devices').update({ revoked_at: new Date().toISOString() }).eq('id', deviceId)
    if (error) throw mapSupabaseError(error)
  }

  /** Step 1-3 of pairing: desktop creates a short-lived, single-use pairing session. */
  async createPairingSession(sourceDeviceId: string): Promise<{ session: PairingSession; payload: PairingPayload; url: string }> {
    const { data, error } = await this.client.rpc('create_pairing_session', {
      p_source_device_id: sourceDeviceId
    })
    if (error) throw mapSupabaseError(error)
    const row = Array.isArray(data) ? data[0] : data
    if (!row || typeof row.token !== 'string') {
      throw new AuraError('SYNC_FAILED', 'Pairing RPC returned no token', 'Could not create a pairing code. Please try again.')
    }
    const session: PairingSession = {
      id: row.session_id,
      userId: row.user_id,
      sourceDeviceId: row.source_device_id,
      targetDeviceId: row.target_device_id ?? null,
      expiresAt: row.expires_at,
      usedAt: row.used_at ?? null,
      createdAt: row.created_at
    }
    const payload: PairingPayload = {
      sessionId: session.id,
      token: row.token,
      sourceDeviceId: session.sourceDeviceId,
      expiresAt: session.expiresAt
    }
    return { session, payload, url: createPairingUrl(payload) }
  }

  async getPairingSession(sessionId: string): Promise<PairingSession | null> {
    const { data, error } = await this.client.from('pairing_sessions').select('*').eq('id', sessionId).maybeSingle()
    if (error) throw mapSupabaseError(error)
    if (!data) return null
    return {
      id: data.id,
      userId: data.user_id,
      sourceDeviceId: data.source_device_id,
      targetDeviceId: data.target_device_id ?? null,
      expiresAt: data.expires_at,
      usedAt: data.used_at ?? null,
      createdAt: data.created_at
    }
  }

  /** Step 5-6: mobile redeems the one-time token for its own device. */
  async redeemPairingSession(payload: PairingPayload, targetDeviceId: string): Promise<PairingRedeemResult> {
    if (isPairingExpired(payload)) {
      throw new AuraError('PAIRING_EXPIRED', 'Pairing token expired', 'This pairing code has expired. Ask your other device for a new one.')
    }
    const { data, error } = await this.client.rpc('redeem_pairing_session', {
      p_token: payload.token,
      p_session_id: payload.sessionId,
      p_target_device_id: targetDeviceId
    })
    if (error) {
      const code = /expired/i.test(error.message)
        ? 'PAIRING_EXPIRED'
        : /invalid|used|not found/i.test(error.message)
          ? 'PAIRING_INVALID'
          : 'SYNC_FAILED'
      throw new AuraError(
        code,
        error.message,
        code === 'PAIRING_EXPIRED'
          ? 'This pairing code has expired. Ask your other device for a new one.'
          : 'This pairing code is invalid or was already used.'
      )
    }
    const row = Array.isArray(data) ? data[0] : data
    return {
      sessionId: row.session_id,
      sourceDeviceId: row.source_device_id,
      targetDeviceId: row.target_device_id,
      pairedAt: row.paired_at
    }
  }

  async syncConversation(conversation: Conversation, messages: Message[], localAttachments: Attachment[] = []): Promise<{
    conversation: Conversation
    messages: Message[]
    conflicts: MessageConflict[]
  }> {
    const userId = await requireUserId(this.client)
    const { data: remoteConversationRow, error: convError } = await this.client
      .from('conversations')
      .select('*')
      .eq('id', conversation.id)
      .maybeSingle()
    if (convError) throw mapSupabaseError(convError)

    const { data: remoteMessageRows, error: msgError } = await this.client
      .from('messages')
      .select('*')
      .eq('conversation_id', conversation.id)
      .order('created_at', { ascending: true })
    if (msgError) throw mapSupabaseError(msgError)

    const remoteMessages = (remoteMessageRows ?? []).map(messageFromRow)
    let merged = mergeMessages(messages, remoteMessages)
    let mergedConversation = conversation

    if (remoteConversationRow) {
      const remoteConversation = conversationFromRow(remoteConversationRow)
      const result = mergeConversation(conversation, remoteConversation, messages, remoteMessages)
      mergedConversation = result.conversation
      merged = { messages: result.messages, conflicts: result.conflicts }
    }

    const { error: upsertConvError } = await this.client.from('conversations').upsert(
      {
        id: mergedConversation.id,
        user_id: userId,
        title: mergedConversation.title,
        active_preset: mergedConversation.activePreset,
        created_at: mergedConversation.createdAt,
        updated_at: mergedConversation.updatedAt,
        deleted_at: mergedConversation.deletedAt ?? null
      },
      { onConflict: 'id' }
    )
    if (upsertConvError) throw mapSupabaseError(upsertConvError)

    // Append-only message creation. Existing messages are never overwritten here.
    const remoteIds = new Set(remoteMessages.map((message) => message.id))
    const newMessages = merged.messages.filter((message) => !remoteIds.has(message.id))
    if (newMessages.length > 0) {
      const { error } = await this.client.from('messages').upsert(
        newMessages.map((message) => ({
          id: message.id,
          conversation_id: message.conversationId,
          user_id: userId,
          device_id: message.deviceId,
          role: message.role,
          content: message.content,
          original_content: message.originalContent ?? null,
          preset: message.preset ?? mergedConversation.activePreset,
          model_id: message.modelId ?? null,
          runtime: message.runtime ?? null,
          duration_ms: message.durationMs ?? null,
          created_at: message.createdAt,
          edited_at: message.editedAt ?? null,
          extraction: message.extraction ?? null,
          extraction_warning: message.extractionWarning ?? null,
          attachment_ids: message.attachmentIds ?? []
        })),
        { onConflict: 'id', ignoreDuplicates: true }
      )
      if (error) throw mapSupabaseError(error)
    }

    // Attachment metadata rows are not uploaded here. Only already-shared attachments
    // have a storage_path and may be registered remotely.
    const shared = localAttachments.filter(
      (attachment) => attachment.sharedAcrossDevices && attachment.storagePath && attachment.conversationId === conversation.id
    )
    if (shared.length > 0) {
      const { error } = await this.client.from('attachments').upsert(
        shared.map((attachment) => ({
          id: attachment.id,
          conversation_id: attachment.conversationId,
          user_id: userId,
          storage_path: attachment.storagePath,
          filename: attachment.filename,
          mime_type: attachment.mimeType,
          file_size: attachment.fileSize,
          shared_across_devices: true,
          created_at: attachment.createdAt,
          deleted_at: attachment.deletedAt ?? null
        })),
        { onConflict: 'id', ignoreDuplicates: true }
      )
      if (error) throw mapSupabaseError(error)
    }

    return { conversation: mergedConversation, messages: merged.messages, conflicts: merged.conflicts }
  }

  /** Metadata for shared attachments in a conversation, including storage paths. */
  async listConversationAttachments(conversationId: string): Promise<RemoteAttachment[]> {
    const { data, error } = await this.client
      .from('attachments')
      .select('*')
      .eq('conversation_id', conversationId)
      .is('deleted_at', null)
    if (error) throw mapSupabaseError(error)
    return (data ?? []).map((row) => attachmentFromRow(row as Record<string, unknown>))
  }

  async pullConversations(): Promise<Array<{ conversation: Conversation; messages: Message[] }>> {
    const { data: convRows, error: convError } = await this.client
      .from('conversations')
      .select('*')
      .is('deleted_at', null)
      .order('updated_at', { ascending: false })
    if (convError) throw mapSupabaseError(convError)
    const conversations = (convRows ?? []).map(conversationFromRow)
    if (conversations.length === 0) return []
    const { data: msgRows, error: msgError } = await this.client
      .from('messages')
      .select('*')
      .in('conversation_id', conversations.map((item) => item.id))
      .order('created_at', { ascending: true })
    if (msgError) throw mapSupabaseError(msgError)
    const grouped = new Map<string, Message[]>()
    for (const row of msgRows ?? []) {
      const message = messageFromRow(row)
      const list = grouped.get(message.conversationId) ?? []
      list.push(message)
      grouped.set(message.conversationId, list)
    }
    return conversations.map((conversation) => ({
      conversation,
      messages: grouped.get(conversation.id) ?? []
    }))
  }

  /**
   * Explicit, consent-gated attachment upload. Conversation sync never calls
   * this; the user must confirm the exact attachment before its bytes leave
   * the device.
   */
  async shareAttachment(
    attachment: Attachment,
    fileData: ArrayBuffer | Uint8Array | Blob,
    options: { confirmed: boolean; filename?: string }
  ): Promise<Attachment> {
    assertAttachmentShareConsent(attachment, options.confirmed)
    validateAttachmentCandidate({
      filename: attachment.filename,
      mimeType: attachment.mimeType,
      fileSize: attachment.fileSize
    })
    const userId = await requireUserId(this.client)
    const storagePath = `${userId}/${attachment.conversationId}/${attachment.id}`
    const body = fileData instanceof Blob ? fileData : fileData instanceof Uint8Array ? new Uint8Array(fileData) : new Uint8Array(fileData)
    const { error: uploadError } = await this.client.storage.from(ATTACHMENT_BUCKET).upload(storagePath, body, {
      contentType: attachment.mimeType,
      upsert: false
    })
    if (uploadError) throw mapSupabaseError(uploadError, 'Attachment upload failed')

    const { error: rowError } = await this.client.from('attachments').upsert(
      {
        id: attachment.id,
        conversation_id: attachment.conversationId,
        user_id: userId,
        storage_path: storagePath,
        filename: attachment.filename,
        mime_type: attachment.mimeType,
        file_size: attachment.fileSize,
        shared_across_devices: true,
        created_at: attachment.createdAt,
        deleted_at: null
      },
      { onConflict: 'id' }
    )
    if (rowError) throw mapSupabaseError(rowError)
    return { ...attachment, storagePath, sharedAcrossDevices: true }
  }

  async getAttachmentSignedUrl(attachmentId: string): Promise<string> {
    const { data, error } = await this.client.from('attachments').select('storage_path').eq('id', attachmentId).maybeSingle()
    if (error) throw mapSupabaseError(error)
    if (!data?.storage_path) {
      throw new AuraError('NOT_FOUND', 'Attachment has no shared storage object', 'This attachment has not been shared to your other device yet.')
    }
    const { data: signed, error: signError } = await this.client.storage
      .from(ATTACHMENT_BUCKET)
      .createSignedUrl(data.storage_path, SIGNED_URL_TTL_SECONDS)
    if (signError || !signed?.signedUrl) throw mapSupabaseError(signError, 'Could not create signed URL')
    return signed.signedUrl
  }

  async createHandoff(input: HandoffCreate): Promise<Handoff> {
    const userId = await requireUserId(this.client)
    const now = new Date().toISOString()
    const { data, error } = await this.client
      .from('handoffs')
      .insert({
        user_id: userId,
        conversation_id: input.conversationId,
        source_device_id: input.sourceDeviceId,
        target_device_id: input.targetDeviceId ?? null,
        status: input.targetDeviceId ? 'available' : 'pending',
        attachment_ids_shared: input.attachmentIdsShared,
        created_at: now
      })
      .select()
      .single()
    if (error) throw mapSupabaseError(error)
    return handoffFromRow(data)
  }

  async listIncomingHandoffs(targetDeviceId: string): Promise<Handoff[]> {
    const { data, error } = await this.client
      .from('handoffs')
      .select('*')
      .or(`target_device_id.eq.${targetDeviceId},target_device_id.is.null`)
      .neq('status', 'revoked')
      .order('created_at', { ascending: false })
    if (error) throw mapSupabaseError(error)
    return (data ?? []).map(handoffFromRow)
  }

  async markHandoffOpened(handoffId: string): Promise<void> {
    const { error } = await this.client
      .from('handoffs')
      .update({ status: 'opened', opened_at: new Date().toISOString() })
      .eq('id', handoffId)
    if (error) throw mapSupabaseError(error)
  }

  async revokeHandoff(handoffId: string): Promise<void> {
    const { error } = await this.client
      .from('handoffs')
      .update({ status: 'revoked', revoked_at: new Date().toISOString() })
      .eq('id', handoffId)
    if (error) throw mapSupabaseError(error)
  }

  /**
   * Reliable polling fallback for environments where Realtime is unavailable.
   * Returns a stop function.
   */
  startHandoffPolling(
    targetDeviceId: string,
    onHandoffs: (handoffs: Handoff[]) => void,
    options: { intervalMs?: number; onError?: (error: Error) => void } = {}
  ): () => void {
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const interval = options.intervalMs ?? 5000
    const tick = async () => {
      if (stopped) return
      try {
        const handoffs = await this.listIncomingHandoffs(targetDeviceId)
        if (!stopped) onHandoffs(handoffs)
      } catch (error) {
        if (!stopped) options.onError?.(error instanceof Error ? error : new Error(String(error)))
      } finally {
        if (!stopped) timer = setTimeout(tick, interval)
      }
    }
    void tick()
    return () => {
      stopped = true
      if (timer) clearTimeout(timer)
    }
  }

  async recordModelRun(input: ModelRunCreate): Promise<void> {
    const userId = await requireUserId(this.client)
    const { error } = await this.client.from('model_runs').insert({
      id: input.id ?? crypto.randomUUID(),
      user_id: userId,
      conversation_id: input.conversationId,
      message_id: input.messageId,
      device_id: input.deviceId,
      model_id: input.modelId,
      runtime_version: input.runtimeVersion,
      device_platform: input.devicePlatform,
      device_model: input.deviceModel,
      duration_ms: input.durationMs,
      success: input.success,
      error_code: input.errorCode,
      created_at: input.createdAt ?? new Date().toISOString()
    })
    if (error) throw mapSupabaseError(error)
  }

  /** Delete a conversation, its attachment objects, and its metadata rows. */
  async deleteConversation(conversationId: string): Promise<void> {
    const { data: attachments, error: listError } = await this.client
      .from('attachments')
      .select('id, storage_path')
      .eq('conversation_id', conversationId)
    if (listError) throw mapSupabaseError(listError)
    const paths = (attachments ?? [])
      .map((row) => row.storage_path as string | null)
      .filter((path): path is string => typeof path === 'string' && path.length > 0)
    if (paths.length > 0) {
      const { error: removeError } = await this.client.storage.from(ATTACHMENT_BUCKET).remove(paths)
      if (removeError) throw mapSupabaseError(removeError, 'Could not remove attachment objects')
    }
    const now = new Date().toISOString()
    const { error: attError } = await this.client.from('attachments').update({ deleted_at: now }).eq('conversation_id', conversationId)
    if (attError) throw mapSupabaseError(attError)
    const { error: convError } = await this.client.from('conversations').update({ deleted_at: now }).eq('id', conversationId)
    if (convError) throw mapSupabaseError(convError)
  }
}

function deviceFromRow(row: Record<string, any>): Device {
  return {
    id: row.id,
    userId: row.user_id,
    deviceName: row.device_name,
    platform: row.platform,
    appVersion: row.app_version,
    lastSeenAt: row.last_seen_at,
    createdAt: row.created_at,
    revokedAt: row.revoked_at ?? null
  }
}

function conversationFromRow(row: Record<string, any>): Conversation {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    activePreset: row.active_preset,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at ?? null,
    ...(row.source_device_id ? { sourceDeviceId: row.source_device_id } : {})
  }
}

function messageFromRow(row: Record<string, any>): Message {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    userId: row.user_id,
    deviceId: row.device_id,
    role: row.role,
    content: row.content,
    originalContent: row.original_content ?? null,
    preset: row.preset ?? undefined,
    modelId: row.model_id ?? null,
    runtime: row.runtime ?? null,
    durationMs: row.duration_ms ?? null,
    createdAt: row.created_at,
    editedAt: row.edited_at ?? null,
    extraction: row.extraction ?? null,
    extractionWarning: row.extraction_warning ?? null,
    attachmentIds: row.attachment_ids ?? []
  }
}

/** Persist a human edit through the server-side append-only edit RPC. */
export async function updateMessageContent(
  client: SupabaseClient,
  messageId: string,
  content: string,
  editedAt: string,
  editedByDeviceId?: string
): Promise<Message> {
  const { data, error } = await client.rpc('update_message_content', {
    p_message_id: messageId,
    p_content: content,
    p_edited_at: editedAt,
    p_edited_by_device_id: editedByDeviceId ?? null
  })
  if (error) throw mapSupabaseError(error)
  return messageFromRow(Array.isArray(data) ? data[0] : data)
}

function attachmentFromRow(row: Record<string, any>): RemoteAttachment {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    userId: row.user_id,
    filename: row.filename,
    mimeType: row.mime_type,
    fileSize: row.file_size,
    storagePath: row.storage_path ?? null,
    sharedAcrossDevices: Boolean(row.shared_across_devices),
    createdAt: row.created_at,
    deletedAt: row.deleted_at ?? null
  }
}

function handoffFromRow(row: Record<string, any>): Handoff {
  return {
    id: row.id,
    userId: row.user_id,
    conversationId: row.conversation_id,
    sourceDeviceId: row.source_device_id,
    targetDeviceId: row.target_device_id ?? undefined,
    createdAt: row.created_at,
    openedAt: row.opened_at ?? null,
    revokedAt: row.revoked_at ?? null,
    attachmentIdsShared: row.attachment_ids_shared ?? [],
    status: row.status
  }
}
