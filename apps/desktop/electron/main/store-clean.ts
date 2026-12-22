import type { LocalStoreData } from '../shared/ipc'

/**
 * Drop session rows that have no message and no attachment. Those are only
 * left over from an interrupted capture flow and should not collect in History.
 */
export function pruneEmptyConversations(data: LocalStoreData): LocalStoreData {
  const usedConversationIds = new Set<string>([
    ...data.messages.map((message) => message.conversationId),
    ...data.attachments.map((attachment) => attachment.conversationId)
  ])
  const conversations = data.conversations.filter((conversation) => usedConversationIds.has(conversation.id))
  if (conversations.length === data.conversations.length) return data
  return { ...data, conversations }
}
