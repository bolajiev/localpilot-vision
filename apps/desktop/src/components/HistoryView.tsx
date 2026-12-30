import { useMemo, useState } from 'react'
import type { Attachment, Conversation, Message } from '@aura/schemas'
import { formatRelative } from '../lib/format'
import { ApertureMark, Icon } from './Icons'
import { Reveal } from './motion'

function cleanSnippet(text: string | undefined, limit = 120): string {
  if (!text) return ''
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > limit ? `${clean.slice(0, limit - 1)}…` : clean
}

function dayBucket(iso: string): 'Today' | 'Yesterday' | 'Earlier' {
  const date = new Date(iso)
  const today = new Date()
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  const time = date.getTime()
  if (time >= startToday) return 'Today'
  if (time >= startToday - 24 * 60 * 60 * 1000) return 'Yesterday'
  return 'Earlier'
}

export function HistoryView({
  conversations,
  messages,
  attachmentMap,
  imageUrls,
  onSelect,
  onDelete,
  onContinue,
  onClearAll
}: {
  conversations: Conversation[]
  messages: Message[]
  attachmentMap: Record<string, Attachment>
  imageUrls: Record<string, string>
  onSelect: (id: string) => void
  onDelete: (conversation: Conversation) => void
  onContinue: (conversation: Conversation) => void
  onClearAll: () => void
}) {
  const [query, setQuery] = useState('')

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return conversations
      .map((conversation) => {
        const thread = messages
          .filter((message) => message.conversationId === conversation.id)
          .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        const latestMessage = thread[thread.length - 1]
        const latestAssistant = [...thread].reverse().find((message) => message.role === 'assistant')
        const latestUser = [...thread].reverse().find((message) => message.role === 'user')
        const snippet =
          cleanSnippet(latestAssistant?.content ?? latestUser?.content) ||
          (latestUser ? 'Waiting for result' : 'Capture saved')
        const firstUserWithImage = thread.find(
          (message) => message.role === 'user' && (message.attachmentIds ?? []).length > 0
        )
        const thumbAttachment = firstUserWithImage
          ? (firstUserWithImage.attachmentIds ?? [])
              .map((id) => attachmentMap[id])
              .find((attachment): attachment is Attachment => Boolean(attachment))
          : undefined
        const thumbUrl = thumbAttachment ? imageUrls[thumbAttachment.id] : undefined
        const ready = latestMessage?.role === 'assistant'
        return {
          conversation,
          snippet,
          thumbUrl,
          ready,
          bucket: dayBucket(conversation.updatedAt)
        }
      })
      .filter((row) => {
        if (!needle) return true
        return (
          row.conversation.title.toLowerCase().includes(needle) ||
          row.snippet.toLowerCase().includes(needle)
        )
      })
  }, [attachmentMap, conversations, imageUrls, messages, query])

  const groups: Array<{ label: string; rows: typeof rows }> = ['Today', 'Yesterday', 'Earlier']
    .map((label) => ({ label, rows: rows.filter((row) => row.bucket === label) }))
    .filter((group) => group.rows.length > 0)

  return (
    <div className="v2-view v2-history">
      <Reveal>
        <div className="v2-history-tools">
          <input
            type="search"
            className="v2-search-input"
            aria-label="Search scans"
            placeholder="Search scans"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button
            type="button"
            className="v2-clear-history"
            onClick={onClearAll}
            disabled={conversations.length === 0}
          >
            Clear history
          </button>
        </div>

        {groups.length === 0 ? (
          <div className="v2-history-empty">
            <span className="v2-history-empty-mark" aria-hidden="true">
              <ApertureMark size={42} />
            </span>
            <p>
              {conversations.length === 0
                ? 'No scans yet. Capture your screen or attach an image to get started.'
                : 'No scans match that search.'}
            </p>
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.label} className="v2-history-group" aria-label={group.label}>
              <h2>{group.label}</h2>
              <div className="v2-history-list">
                {group.rows.map(({ conversation, snippet, thumbUrl, ready }) => (
                  <article key={conversation.id} className="v2-history-card">
                    <button
                      type="button"
                      className="v2-history-main"
                      onClick={() => onSelect(conversation.id)}
                    >
                      <span className={`v2-history-thumb${thumbUrl ? ' has-image' : ''}`} aria-hidden="true">
                        {thumbUrl ? <img src={thumbUrl} alt="" draggable={false} /> : <ApertureMark size={28} />}
                      </span>
                      <span className="v2-history-copy">
                        <strong>{conversation.title}</strong>
                        <small>{snippet}</small>
                      </span>
                      <span className="v2-history-time">{formatRelative(conversation.updatedAt)}</span>
                      <span className={`v2-history-status${ready ? ' is-ready' : ' is-incomplete'}`}>
                        {ready ? 'Ready' : 'Incomplete'}
                      </span>
                    </button>
                    <div className="v2-history-actions">
                      <button
                        type="button"
                        className="v2-icon-btn"
                        aria-label={`Send ${conversation.title} to phone`}
                        title="Send to phone"
                        onClick={() => onContinue(conversation)}
                      >
                        <Icon name="phone" size={15} />
                      </button>
                      <button
                        type="button"
                        className="v2-icon-btn is-danger"
                        aria-label={`Delete ${conversation.title}`}
                        title="Delete session"
                        onClick={() => onDelete(conversation)}
                      >
                        <Icon name="trash" size={15} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))
        )}
      </Reveal>
    </div>
  )
}
