import { describe, expect, it } from 'vitest'
import {
  ALLOWED_IMAGE_MIME_TYPES,
  AttachmentSchema,
  AuraErrorShapeSchema,
  CAPABILITY_PRESETS,
  ConversationSchema,
  HandoffCreateSchema,
  MAX_ATTACHMENT_BYTES,
  MessageEditSchema,
  MessageSchema,
  PairingPayloadSchema,
  RemoteAttachmentSchema,
  createPairingUrl,
  isPairingExpired,
  parsePairingUrl
} from '@aura/schemas'

const USER = '11111111-1111-4111-8111-111111111111'
const CONVERSATION = '22222222-2222-4222-8222-222222222222'
const DEVICE = '33333333-3333-4333-8333-333333333333'
const OTHER_DEVICE = '44444444-4444-4444-8444-444444444444'
const SESSION = '55555555-5555-4555-8555-555555555555'
const NOW = '2026-12-19T10:00:00.000Z'

describe('shared schemas', () => {
  it('exposes exactly the three product capability presets', () => {
    expect(CAPABILITY_PRESETS).toEqual(['understand', 'read', 'work'])
  })

  it('validates a conversation and a message with stable IDs', () => {
    const conversation = ConversationSchema.parse({
      id: CONVERSATION,
      userId: USER,
      title: 'Read this label',
      activePreset: 'read',
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null
    })
    expect(conversation.activePreset).toBe('read')

    const message = MessageSchema.parse({
      id: DEVICE,
      conversationId: CONVERSATION,
      userId: USER,
      deviceId: DEVICE,
      role: 'assistant',
      content: 'A visible label reads NOVA.',
      originalContent: 'A visible label reads NOVA.',
      modelId: 'VisionPsy2-850M',
      durationMs: 1200,
      createdAt: NOW,
      editedAt: null,
      attachmentIds: [OTHER_DEVICE]
    })
    expect(message.role).toBe('assistant')
    expect(() => MessageEditSchema.parse({ content: '   ', editedAt: NOW })).toThrow()
    expect(() =>
      ConversationSchema.parse({ ...conversation, activePreset: 'summarise' })
    ).toThrow()
  })

  it('rejects non-UUID identifiers and invalid timestamps', () => {
    const base = {
      id: CONVERSATION,
      userId: USER,
      title: 'Valid',
      activePreset: 'understand',
      createdAt: NOW,
      updatedAt: NOW
    }
    expect(() => ConversationSchema.parse({ ...base, id: 'conversation-1' })).toThrow()
    expect(() => ConversationSchema.parse({ ...base, updatedAt: 'yesterday' })).toThrow()
  })

  it('accepts only JPEG, PNG and WebP attachments up to 25 MB', () => {
    expect(ALLOWED_IMAGE_MIME_TYPES).toEqual(['image/jpeg', 'image/png', 'image/webp'])
    const attachment = {
      id: OTHER_DEVICE,
      conversationId: CONVERSATION,
      userId: USER,
      filename: 'label.png',
      mimeType: 'image/png',
      fileSize: 1024,
      createdAt: NOW,
      sharedAcrossDevices: false
    }
    expect(AttachmentSchema.parse(attachment).mimeType).toBe('image/png')
    expect(() => AttachmentSchema.parse({ ...attachment, mimeType: 'image/gif' })).toThrow()
    expect(() => AttachmentSchema.parse({ ...attachment, mimeType: 'application/pdf' })).toThrow()
    expect(() => AttachmentSchema.parse({ ...attachment, fileSize: 0 })).toThrow()
    expect(() => AttachmentSchema.parse({ ...attachment, fileSize: MAX_ATTACHMENT_BYTES + 1 })).toThrow()
    expect(AttachmentSchema.parse({ ...attachment, fileSize: MAX_ATTACHMENT_BYTES }).fileSize).toBe(
      MAX_ATTACHMENT_BYTES
    )
  })

  it('keeps local paths out of the remote attachment shape', () => {
    const remote = RemoteAttachmentSchema.parse({
      id: OTHER_DEVICE,
      conversationId: CONVERSATION,
      userId: USER,
      filename: 'photo.jpg',
      mimeType: 'image/jpeg',
      fileSize: 2048,
      localUri: '/Users/alice/private/photo.jpg',
      storagePath: null,
      sharedAcrossDevices: false,
      createdAt: NOW
    })
    expect('localUri' in remote).toBe(false)
  })

  it('round-trips the pairing URL and contains no permanent credentials', () => {
    const token = 'a'.repeat(64)
    const payload = PairingPayloadSchema.parse({
      sessionId: SESSION,
      token,
      sourceDeviceId: DEVICE,
      expiresAt: '2026-12-19T10:05:00.000Z'
    })
    const url = createPairingUrl(payload)
    expect(url.startsWith('aura://pair?')).toBe(true)
    expect(parsePairingUrl(url)).toEqual(payload)
    expect(url).not.toContain('password')
    expect(url).not.toContain('access_token')
    expect(parsePairingUrl('https://evil.example/pair?token=' + token)).toBeNull()
    expect(parsePairingUrl('aura://pair?session=not-a-uuid')).toBeNull()
    expect(isPairingExpired(payload, new Date('2026-12-19T10:04:59.000Z'))).toBe(false)
    expect(isPairingExpired(payload, new Date('2026-12-19T10:05:00.000Z'))).toBe(true)
  })

  it('defaults optional handoff attachment IDs and validates error shapes', () => {
    const handoff = HandoffCreateSchema.parse({
      conversationId: CONVERSATION,
      sourceDeviceId: DEVICE,
      targetDeviceId: OTHER_DEVICE
    })
    expect(handoff.attachmentIdsShared).toEqual([])
    expect(
      AuraErrorShapeSchema.parse({
        code: 'ATTACHMENT_CONSENT_REQUIRED',
        message: 'missing consent',
        userMessage: 'Confirm before uploading this image.',
        retryable: false
      }).code
    ).toBe('ATTACHMENT_CONSENT_REQUIRED')
    expect(() =>
      AuraErrorShapeSchema.parse({ code: 'NOT_REAL', message: 'x', userMessage: 'x', retryable: false })
    ).toThrow()
  })
})
