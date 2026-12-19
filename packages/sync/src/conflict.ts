import type { Conversation, Message } from '@aura/schemas'

export interface MessageConflict {
  messageId: string
  localContent: string
  remoteContent: string
  resolution: 'remote_kept' | 'local_kept'
}

export interface MergeMessagesResult {
  messages: Message[]
  conflicts: MessageConflict[]
}

function revisionTime(message: Message): number {
  const stamp = message.editedAt ?? message.createdAt
  return new Date(stamp).getTime()
}

/**
 * Append-only merge for messages with deterministic conflict handling:
 * - Messages only present on one side are kept (nothing is dropped).
 * - For the same message ID, the newer edit wins (using editedAt/createdAt).
 * - If two versions have equal timestamps but different content, the server
 *   copy is kept and a conflict is reported so the UI can show it.
 */
export function mergeMessages(local: Message[], remote: Message[]): MergeMessagesResult {
  const byId = new Map<string, Message>()
  const conflicts: MessageConflict[] = []

  for (const message of local) byId.set(message.id, message)

  for (const remoteMessage of remote) {
    const localMessage = byId.get(remoteMessage.id)
    if (!localMessage) {
      byId.set(remoteMessage.id, remoteMessage)
      continue
    }
    if (localMessage.content === remoteMessage.content) {
      // Keep whichever record has newer metadata, without losing originalContent.
      byId.set(
        remoteMessage.id,
        revisionTime(remoteMessage) >= revisionTime(localMessage) ? remoteMessage : localMessage
      )
      continue
    }
    const localTime = revisionTime(localMessage)
    const remoteTime = revisionTime(remoteMessage)
    if (remoteTime > localTime) {
      byId.set(remoteMessage.id, remoteMessage)
      conflicts.push({
        messageId: remoteMessage.id,
        localContent: localMessage.content,
        remoteContent: remoteMessage.content,
        resolution: 'remote_kept'
      })
    } else if (localTime > remoteTime) {
      conflicts.push({
        messageId: remoteMessage.id,
        localContent: localMessage.content,
        remoteContent: remoteMessage.content,
        resolution: 'local_kept'
      })
    } else {
      byId.set(remoteMessage.id, remoteMessage)
      conflicts.push({
        messageId: remoteMessage.id,
        localContent: localMessage.content,
        remoteContent: remoteMessage.content,
        resolution: 'remote_kept'
      })
    }
  }

  const messages = [...byId.values()].sort((a, b) => {
    const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    return diff !== 0 ? diff : a.id.localeCompare(b.id)
  })
  return { messages, conflicts }
}

export interface MergeConversationResult {
  conversation: Conversation
  messages: Message[]
  conflicts: MessageConflict[]
  /** True when the local conversation record was older than the remote record. */
  tookRemoteConversation: boolean
}

/**
 * Merge a local conversation snapshot with a remote snapshot. An older local
 * snapshot never overwrites newer remote title/preset metadata, and messages
 * are merged append-only.
 */
export function mergeConversation(
  local: Conversation,
  remote: Conversation,
  localMessages: Message[],
  remoteMessages: Message[]
): MergeConversationResult {
  const localUpdated = new Date(local.updatedAt).getTime()
  const remoteUpdated = new Date(remote.updatedAt).getTime()
  const tookRemoteConversation = remoteUpdated >= localUpdated
  const base = tookRemoteConversation ? remote : local
  const conversation: Conversation = {
    ...base,
    // Never adopt a remote soft-delete over an active local record that is newer.
    deletedAt: tookRemoteConversation ? (remote.deletedAt ?? null) : (local.deletedAt ?? null),
    updatedAt: tookRemoteConversation ? remote.updatedAt : local.updatedAt
  }
  const { messages, conflicts } = mergeMessages(localMessages, remoteMessages)
  return { conversation, messages, conflicts, tookRemoteConversation }
}
