import {
  ConversationCreateSchema,
  ConversationSchema,
  MessageCreateSchema,
  MessageEditSchema,
  MessageSchema,
  type CapabilityPreset,
  type Conversation,
  type ConversationCreate,
  type Message,
  type MessageCreate,
  type MessageEdit
} from '@aura/schemas'

let fallbackCounter = 0

export function newId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  fallbackCounter += 1
  const hex = fallbackCounter.toString(16).padStart(12, '0')
  return `00000000-0000-4000-8000-${hex}`
}

export function nowIso(): string {
  return new Date().toISOString()
}

export interface CreateConversationContext {
  id: string
  userId: string
  sourceDeviceId?: string
  now?: string
}

export function createConversation(
  input: ConversationCreate,
  ctx: CreateConversationContext
): Conversation {
  const parsed = ConversationCreateSchema.parse(input)
  const now = ctx.now ?? nowIso()
  return ConversationSchema.parse({
    id: parsed.id ?? ctx.id,
    userId: ctx.userId,
    title: parsed.title,
    activePreset: parsed.activePreset,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    sourceDeviceId: ctx.sourceDeviceId
  })
}

export interface CreateMessageContext {
  id: string
  userId: string
  deviceId: string
  now?: string
}

export function createMessage(input: MessageCreate, ctx: CreateMessageContext): Message {
  const parsed = MessageCreateSchema.parse(input)
  const now = ctx.now ?? nowIso()
  return MessageSchema.parse({
    ...parsed,
    id: parsed.id ?? ctx.id,
    userId: parsed.userId ?? ctx.userId,
    deviceId: parsed.deviceId ?? ctx.deviceId,
    originalContent: parsed.role === 'assistant' ? (parsed.originalContent ?? parsed.content) : parsed.originalContent,
    createdAt: now,
    editedAt: null
  })
}

/**
 * Apply a human edit to a message while preserving the original generated text
 * for review and evaluation. This is the only supported way to change message text.
 */
export function editMessage(message: Message, edit: MessageEdit): Message {
  const parsedEdit = MessageEditSchema.parse(edit)
  const original = message.originalContent ?? message.content
  return MessageSchema.parse({
    ...message,
    content: parsedEdit.content,
    originalContent: original,
    editedAt: parsedEdit.editedAt,
    editedByDeviceId: parsedEdit.editedByDeviceId ?? message.editedByDeviceId
  })
}

export function updateConversation(
  conversation: Conversation,
  patch: { title?: string; activePreset?: CapabilityPreset; updatedAt?: string }
): Conversation {
  return ConversationSchema.parse({
    ...conversation,
    ...(patch.title !== undefined ? { title: patch.title } : {}),
    ...(patch.activePreset !== undefined ? { activePreset: patch.activePreset } : {}),
    updatedAt: patch.updatedAt ?? nowIso()
  })
}

export function deriveConversationTitle(question: string): string {
  const clean = question.replace(/\s+/g, ' ').trim()
  if (!clean) return 'New conversation'
  return clean.length > 48 ? `${clean.slice(0, 47).trimEnd()}…` : clean
}

export interface HistoryMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface HistoryOptions {
  maxMessages?: number
  maxChars?: number
}

/**
 * Keep a bounded recent text history for follow-up questions. Attachment bytes
 * are never included here and must be supplied explicitly by the caller.
 */
export function buildModelHistory(messages: Message[], options: HistoryOptions = {}): HistoryMessage[] {
  const maxMessages = options.maxMessages ?? 12
  const maxChars = options.maxChars ?? 6000
  const candidates = messages
    .filter((message) => message.role === 'user' || message.role === 'assistant')
    .slice(-maxMessages)

  const selected: HistoryMessage[] = []
  let usedChars = 0
  for (let index = candidates.length - 1; index >= 0; index -= 1) {
    const message = candidates[index]
    if (!message) continue
    const content = message.content.trim()
    if (!content) continue
    if (usedChars + content.length > maxChars) break
    selected.unshift({ role: message.role as 'user' | 'assistant', content })
    usedChars += content.length
  }
  return selected
}
