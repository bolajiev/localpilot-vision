import {
  RemoteAttachmentSchema,
  SyncEnvelopeSchema,
  type Attachment,
  type Conversation,
  type Message,
  type SyncEnvelope
} from '@aura/schemas'

/**
 * Build the syncable envelope for a conversation. Attachment bytes and local
 * paths are never included: only IDs, display metadata, and whether the user
 * explicitly shared each attachment are included.
 */
export function createSyncEnvelope(
  conversation: Conversation,
  messages: Message[],
  attachments: Attachment[]
): SyncEnvelope {
  return SyncEnvelopeSchema.parse({
    conversationId: conversation.id,
    title: conversation.title,
    activePreset: conversation.activePreset,
    updatedAt: conversation.updatedAt,
    messages: messages
      .filter((message) => message.conversationId === conversation.id)
      .map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        originalContent: message.originalContent ?? null,
        preset: message.preset,
        modelId: message.modelId ?? null,
        runtime: message.runtime ?? null,
        durationMs: message.durationMs ?? null,
        createdAt: message.createdAt,
        editedAt: message.editedAt ?? null,
        extraction: message.extraction ?? null,
        extractionWarning: message.extractionWarning ?? null,
        attachmentIds: message.attachmentIds ?? []
      })),
    attachmentRefs: attachments
      .filter((attachment) => attachment.conversationId === conversation.id)
      .map((attachment) => {
        const remote = RemoteAttachmentSchema.parse({
          id: attachment.id,
          conversationId: attachment.conversationId,
          userId: attachment.userId,
          filename: attachment.filename,
          mimeType: attachment.mimeType,
          fileSize: attachment.fileSize,
          storagePath: attachment.storagePath ?? null,
          sharedAcrossDevices: attachment.sharedAcrossDevices,
          createdAt: attachment.createdAt,
          deletedAt: attachment.deletedAt
        })
        return {
          id: remote.id,
          filename: remote.filename,
          mimeType: remote.mimeType,
          fileSize: remote.fileSize,
          sharedAcrossDevices: remote.sharedAcrossDevices
        }
      })
  })
}
