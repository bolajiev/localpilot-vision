import { describe, expect, it, vi } from 'vitest'
import { AuraError } from '@aura/core'
import { LOCAL_USER_ID, type Attachment, type Conversation, type Message } from '@aura/schemas'
import {
  ATTACHMENT_BUCKET,
  SyncOutbox,
  SupabaseSyncService,
  createSupabaseClient,
  createSyncEnvelope,
  mergeConversation,
  mergeMessages
} from '@aura/sync'
import type { SupabaseClient } from '@supabase/supabase-js'

const USER = '11111111-1111-4111-8111-111111111111'
const OTHER_USER = '99999999-9999-4999-8999-999999999999'
const CONVERSATION = '22222222-2222-4222-8222-222222222222'
const DEVICE = '33333333-3333-4333-8333-333333333333'
const OTHER_DEVICE = '44444444-4444-4444-8444-444444444444'
const MESSAGE_A = '55555555-5555-4555-8555-555555555555'
const MESSAGE_B = '66666666-6666-4666-8666-666666666666'
const ATTACHMENT = '77777777-7777-4777-8777-777777777777'

const NOW = '2026-12-19T10:00:00.000Z'
const LATER = '2026-12-19T10:05:00.000Z'

function conversation(overrides: Partial<Conversation> = {}): Conversation {
  return {
    id: CONVERSATION,
    userId: LOCAL_USER_ID,
    title: 'Board label',
    activePreset: 'understand',
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
    ...overrides
  }
}

function message(overrides: Partial<Message> = {}): Message {
  return {
    id: MESSAGE_A,
    conversationId: CONVERSATION,
    userId: LOCAL_USER_ID,
    deviceId: DEVICE,
    role: 'assistant',
    content: 'Visible label reads AURA.',
    originalContent: 'Visible label reads AURA.',
    preset: 'understand',
    modelId: 'VisionPsy2-850M',
    runtime: '@qvac/sdk@0.27.0+test',
    durationMs: 1200,
    createdAt: NOW,
    editedAt: null,
    attachmentIds: [ATTACHMENT],
    ...overrides
  }
}

function attachment(overrides: Partial<Attachment> = {}): Attachment {
  return {
    id: ATTACHMENT,
    conversationId: CONVERSATION,
    userId: LOCAL_USER_ID,
    filename: 'board.png',
    mimeType: 'image/png',
    fileSize: 128,
    localUri: '/home/alice/private/board.png',
    storagePath: null,
    sharedAcrossDevices: false,
    createdAt: NOW,
    deletedAt: null,
    ...overrides
  }
}

describe('sync envelope', () => {
  it('sends conversation text and attachment metadata without local paths or bytes', () => {
    const envelope = createSyncEnvelope(conversation(), [message()], [attachment()])
    const serialized = JSON.stringify(envelope)
    expect(serialized).not.toContain('/home/alice')
    expect(serialized).not.toContain('localUri')
    expect(serialized).not.toContain('base64')
    expect(envelope.messages[0]).toMatchObject({
      id: MESSAGE_A,
      originalContent: 'Visible label reads AURA.',
      modelId: 'VisionPsy2-850M',
      attachmentIds: [ATTACHMENT]
    })
    expect(envelope.attachmentRefs).toEqual([
      {
        id: ATTACHMENT,
        filename: 'board.png',
        mimeType: 'image/png',
        fileSize: 128,
        sharedAcrossDevices: false
      }
    ])
  })

  it('filters messages and attachments from other conversations', () => {
    const otherConversation = '88888888-8888-4888-8888-888888888888'
    const envelope = createSyncEnvelope(
      conversation(),
      [message(), message({ id: MESSAGE_B, conversationId: otherConversation })],
      [attachment(), attachment({ id: MESSAGE_B, conversationId: otherConversation })]
    )
    expect(envelope.messages.map((item) => item.id)).toEqual([MESSAGE_A])
    expect(envelope.attachmentRefs.map((item) => item.id)).toEqual([ATTACHMENT])
  })
})

describe('sync conflict resolution', () => {
  it('keeps messages that exist on only one side, ordered by creation time', () => {
    const local = [message()]
    const remote = [message({ id: MESSAGE_B, createdAt: LATER })]
    const merged = mergeMessages(local, remote)
    expect(merged.conflicts).toEqual([])
    expect(merged.messages.map((item) => item.id)).toEqual([MESSAGE_A, MESSAGE_B])
  })

  it('keeps the newer human edit and reports the conflict', () => {
    const local = message({
      content: 'Local human edit',
      originalContent: 'Raw model output',
      editedAt: '2026-12-19T10:02:00.000Z'
    })
    const remote = message({
      content: 'Remote older edit',
      originalContent: 'Raw model output',
      editedAt: '2026-12-19T10:01:00.000Z'
    })
    const localWins = mergeMessages([local], [remote])
    expect(localWins.messages[0]?.content).toBe('Local human edit')
    expect(localWins.messages[0]?.originalContent).toBe('Raw model output')
    expect(localWins.conflicts).toEqual([
      {
        messageId: MESSAGE_A,
        localContent: 'Local human edit',
        remoteContent: 'Remote older edit',
        resolution: 'local_kept'
      }
    ])

    const newerRemote = message({
      content: 'Remote newer edit',
      originalContent: 'Raw model output',
      editedAt: '2026-12-19T10:03:00.000Z'
    })
    const remoteWins = mergeMessages([local], [newerRemote])
    expect(remoteWins.messages[0]?.content).toBe('Remote newer edit')
    expect(remoteWins.conflicts[0]?.resolution).toBe('remote_kept')
  })

  it('deterministically keeps the server copy on equal timestamps with different content', () => {
    const local = message({ content: 'Local same-time edit', editedAt: LATER })
    const remote = message({ content: 'Server same-time edit', editedAt: LATER })
    const merged = mergeMessages([local], [remote])
    expect(merged.messages[0]?.content).toBe('Server same-time edit')
    expect(merged.conflicts[0]?.resolution).toBe('remote_kept')
  })

  it('does not clobber newer conversation metadata with an older snapshot', () => {
    const local = conversation({ title: 'Old local title', updatedAt: NOW })
    const remote = conversation({ title: 'Newer phone title', updatedAt: LATER, activePreset: 'read' })
    const result = mergeConversation(local, remote, [message()], [])
    expect(result.tookRemoteConversation).toBe(true)
    expect(result.conversation.title).toBe('Newer phone title')
    expect(result.conversation.activePreset).toBe('read')
    expect(result.messages).toHaveLength(1)
  })
})

describe('SyncOutbox', () => {
  it('deduplicates queued work and retries from the failed operation in order', async () => {
    const outbox = new SyncOutbox()
    const states: Array<{ state: string; pending: number }> = []
    const unsubscribe = outbox.subscribe((state, pending) => states.push({ state, pending }))
    outbox.enqueue({ id: 'a', description: 'Sync conversation A' })
    outbox.enqueue({ id: 'a', description: 'Duplicate ignored' })
    outbox.enqueue({ id: 'b', description: 'Sync conversation B' })
    expect(outbox.getState()).toEqual({ state: 'idle', pending: 2, lastError: null })

    const executed: string[] = []
    let failOnce = true
    const failing = await outbox.flush(async (operation) => {
      executed.push(operation.id)
      if (operation.id === 'b' && failOnce) {
        failOnce = false
        throw new AuraError('SYNC_FAILED', 'network down', 'Still offline. Your work is saved.')
      }
    })
    expect(failing).toEqual({ ok: false, pending: 1, error: 'Still offline. Your work is saved.' })
    expect(outbox.getState()).toMatchObject({ state: 'error', pending: 1 })
    expect(executed).toEqual(['a', 'b'])

    const recovered = await outbox.flush(async (operation) => {
      executed.push(operation.id)
      expect(operation.attempts).toBe(1)
    })
    expect(recovered).toEqual({ ok: true, pending: 0 })
    expect(executed).toEqual(['a', 'b', 'b'])
    expect(outbox.getState()).toEqual({ state: 'synced', pending: 0, lastError: null })
    expect(states.at(-1)).toEqual({ state: 'synced', pending: 0 })
    unsubscribe()
  })

  it('flushes an empty queue as synced', async () => {
    const outbox = new SyncOutbox()
    await expect(outbox.flush(async () => undefined)).resolves.toEqual({ ok: true, pending: 0 })
  })
})

describe('SupabaseSyncService client-side guards', () => {
  it('rejects an unconfigured client with a shared error code', () => {
    try {
      createSupabaseClient({ url: '', anonKey: '' })
      throw new Error('expected configuration error')
    } catch (error) {
      expect(error).toBeInstanceOf(AuraError)
      expect((error as AuraError).code).toBe('SYNC_NOT_CONFIGURED')
    }
  })

  it('refuses attachment upload without explicit confirmation and never touches storage', async () => {
    const upload = vi.fn()
    const fake = {
      auth: { getUser: vi.fn() },
      storage: { from: vi.fn(() => ({ upload })) },
      from: vi.fn()
    } as unknown as SupabaseClient
    const service = new SupabaseSyncService(fake)
    await expect(
      service.shareAttachment(attachment(), new Uint8Array([1, 2, 3]), { confirmed: false })
    ).rejects.toMatchObject({ code: 'ATTACHMENT_CONSENT_REQUIRED' })
    expect(upload).not.toHaveBeenCalled()
    expect(fake.from).not.toHaveBeenCalled()
  })

  it('uploads only the confirmed attachment under the signed-in user path', async () => {
    const upload = vi.fn().mockResolvedValue({ data: { path: 'x' }, error: null })
    const upsert = vi.fn().mockResolvedValue({ error: null })
    const fake = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER } }, error: null }) },
      storage: { from: vi.fn(() => ({ upload, remove: vi.fn() })) },
      from: vi.fn((table: string) => {
        expect(table).toBe('attachments')
        return { upsert }
      })
    } as unknown as SupabaseClient
    const service = new SupabaseSyncService(fake)
    const shared = await service.shareAttachment(attachment(), new Uint8Array([1, 2, 3]), {
      confirmed: true
    })
    expect(shared.sharedAcrossDevices).toBe(true)
    expect(shared.storagePath).toBe(`${USER}/${CONVERSATION}/${ATTACHMENT}`)
    expect(upload).toHaveBeenCalledWith(
      `${USER}/${CONVERSATION}/${ATTACHMENT}`,
      new Uint8Array([1, 2, 3]),
      { contentType: 'image/png', upsert: false }
    )
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        id: ATTACHMENT,
        user_id: USER,
        storage_path: `${USER}/${CONVERSATION}/${ATTACHMENT}`,
        shared_across_devices: true
      }),
      { onConflict: 'id' }
    )
  })

  it('rejects unsupported files before uploading', async () => {
    const fake = {
      auth: { getUser: vi.fn() },
      storage: { from: vi.fn() },
      from: vi.fn()
    } as unknown as SupabaseClient
    const service = new SupabaseSyncService(fake)
    await expect(
      service.shareAttachment(attachment({ mimeType: 'image/png', fileSize: 0 }), new Uint8Array(), {
        confirmed: true
      })
    ).rejects.toMatchObject({ code: 'INVALID_IMAGE' })
  })
})

describe('pairing and device RPC wrappers', () => {
  function fakeRpcClient(handler: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>) {
    return { rpc: vi.fn(handler) } as unknown as SupabaseClient
  }

  it('creates a pairing URL carrying only the one-time token payload', async () => {
    const expiresAt = '2099-01-01T00:05:00.000Z'
    const fake = fakeRpcClient(async (fn) => {
      expect(fn).toBe('create_pairing_session')
      return {
        data: [
          {
            session_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
            user_id: USER,
            source_device_id: DEVICE,
            target_device_id: null,
            expires_at: expiresAt,
            used_at: null,
            created_at: NOW,
            token: 'b'.repeat(64)
          }
        ],
        error: null
      }
    })
    const service = new SupabaseSyncService(fake)
    const created = await service.createPairingSession(DEVICE)
    expect(fake.rpc).toHaveBeenCalledWith('create_pairing_session', { p_source_device_id: DEVICE })
    expect(created.url).toMatch(/^aura:\/\/pair\?/)
    expect(created.url).not.toContain(USER)
    expect(created.payload.token).toBe('b'.repeat(64))
  })

  it('maps used/invalid and expired pairing errors to actionable codes', async () => {
    for (const [message, code] of [
      ['pairing token expired', 'PAIRING_EXPIRED'],
      ['invalid pairing token', 'PAIRING_INVALID']
    ] as const) {
      const service = new SupabaseSyncService(
        fakeRpcClient(async () => ({ data: null, error: { message } }))
      )
      await expect(
        service.redeemPairingSession(
          {
            sessionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
            token: 'b'.repeat(64),
            sourceDeviceId: DEVICE,
            expiresAt: '2099-01-01T00:05:00.000Z'
          },
          OTHER_DEVICE
        )
      ).rejects.toMatchObject({ code })
    }
  })

  it('rejects an already-expired pairing payload locally without calling the server', async () => {
    const client = fakeRpcClient(async () => ({ data: null, error: null }))
    const service = new SupabaseSyncService(client)
    await expect(
      service.redeemPairingSession(
        {
          sessionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          token: 'b'.repeat(64),
          sourceDeviceId: DEVICE,
          expiresAt: '2000-01-01T00:00:00.000Z'
        },
        OTHER_DEVICE
      )
    ).rejects.toMatchObject({ code: 'PAIRING_EXPIRED' })
    expect(client.rpc).not.toHaveBeenCalled()
  })

  it('refuses to un-revoke a device through re-registration', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: { id: DEVICE, created_at: NOW, revoked_at: LATER },
      error: null
    })
    const fake = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER } }, error: null }) },
      from: vi.fn(() => ({
        select: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle })) }))
      }))
    } as unknown as SupabaseClient
    const service = new SupabaseSyncService(fake)
    await expect(
      service.registerDevice({
        id: DEVICE,
        deviceName: 'Phone',
        platform: 'android',
        appVersion: '0.1.0'
      })
    ).rejects.toMatchObject({ code: 'DEVICE_REVOKED' })
  })

  it('ignores a mismatched user id and reports who is signed in', async () => {
    const fake = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: OTHER_USER } }, error: null })
      },
      from: vi.fn(() => {
        const chain = {
          select: vi.fn(() => chain),
          eq: vi.fn(() => chain),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: ATTACHMENT, storage_path: `${OTHER_USER}/${CONVERSATION}/${ATTACHMENT}` },
            error: null
          })
        }
        return chain
      }),
      storage: {
        from: vi.fn(() => ({
          createSignedUrl: vi.fn().mockResolvedValue({
            data: { signedUrl: `https://example.invalid/storage/${ATTACHMENT}` },
            error: null
          })
        }))
      }
    } as unknown as SupabaseClient
    const service = new SupabaseSyncService(fake)
    await expect(service.getAttachmentSignedUrl(ATTACHMENT)).resolves.toContain(ATTACHMENT)
    expect(ATTACHMENT_BUCKET).toBe('aura-attachments')
  })
})
