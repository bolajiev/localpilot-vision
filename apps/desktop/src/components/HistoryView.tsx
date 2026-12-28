import type { ReactNode } from 'react'
import type { Attachment, Conversation, Message } from '@aura/schemas'
import { formatRelative } from '../lib/format'
import { ApertureMark, Icon } from './Icons'
import { ScreenView } from './motion'

function cleanSnippet(text: string | undefined, limit = 120): string {
  if (!text) return ''
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > limit ? `${clean.slice(0, limit - 1)}…` : clean
}

export function HistoryView({
  conversations,
  messages,
  attachmentMap,
  imageUrls,
  activeId,
  onSelect,
  onDelete,
  onContinue,
  workspace
}: {
  conversations: Conversation[]
  messages: Message[]
  attachmentMap: Record<string, Attachment>
  imageUrls: Record<string, string>
  activeId: string | null
  onSelect: (id: string) => void
  onDelete: (conversation: Conversation) => void
  onContinue: (conversation: Conversation) => void
  workspace?: ReactNode
}) {
  return (
    <div className="lp-history">
      <aside className="lp-history-list" aria-label="Conversation history">
        <header className="lp-history-head">
          <div>
            <p className="lp-eyebrow">Contact sheet</p>
            <div className="lp-history-title-row">
              <h1>Sessions</h1>
              {conversations.length > 0 ? (
                <span className="lp-count" aria-label={`${conversations.length} sessions`}>
                  {conversations.length}
                </span>
              ) : null}
            </div>
          </div>
          <p className="lp-history-lede">Every observed frame and answer, kept on this computer.</p>
        </header>

        {conversations.length === 0 ? (
          <div className="lp-history-empty">
            <span className="lp-history-empty-mark" aria-hidden="true">
              <ApertureMark size={46} />
            </span>
            <p>Screen scans and analyzed captures appear here on this computer.</p>
          </div>
        ) : (
          <nav className="lp-contact-sheet" aria-label="Saved conversations">
            {conversations.map((conversation, index) => {
              const active = conversation.id === activeId
              const thread = messages
                .filter((message) => message.conversationId === conversation.id)
                .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
              const latestMessage = thread[thread.length - 1]
              const latestAssistant = [...thread].reverse().find((message) => message.role === 'assistant')
              const latestUser = [...thread].reverse().find((message) => message.role === 'user')
              const snippet = cleanSnippet(latestAssistant?.content ?? latestUser?.content) || 'Capture saved'
              const firstUserWithImage = thread.find(
                (message) =>
                  message.role === 'user' && (message.attachmentIds ?? []).length > 0
              )
              const thumbAttachment = firstUserWithImage
                ? (firstUserWithImage.attachmentIds ?? [])
                    .map((id) => attachmentMap[id])
                    .find((attachment): attachment is Attachment => Boolean(attachment))
                : undefined
              const thumbUrl = thumbAttachment ? imageUrls[thumbAttachment.id] : undefined
              return (
                <article
                  key={conversation.id}
                  className={`lp-contact-card${active ? ' lp-contact-card-active' : ''}`}
                >
                  <button
                    type="button"
                    className="lp-contact-main"
                    onClick={() => onSelect(conversation.id)}
                    aria-current={active ? 'page' : undefined}
                  >
                    <span className={`lp-contact-print${thumbUrl ? ' has-image' : ''}`} aria-hidden="true">
                      {thumbUrl ? (
                        <img src={thumbUrl} alt="" draggable={false} />
                      ) : (
                        <ApertureMark size={38} />
                      )}
                      <span className="lp-contact-pin" />
                      <span className="lp-contact-index">{String(index + 1).padStart(2, '0')}</span>
                    </span>
                    <span className="lp-contact-caption">
                      <span className="lp-history-row-title">{conversation.title}</span>
                      <span className="lp-history-snippet">{snippet}</span>
                      <span className="lp-history-meta">
                        {formatRelative(conversation.updatedAt)}
                        <span aria-hidden="true"> · </span>
                        {latestMessage?.role === 'assistant' ? 'Answer ready' : 'Incomplete'}
                      </span>
                    </span>
                  </button>
                  <div className="lp-history-actions">
                    <button
                      type="button"
                      className="lp-icon-btn"
                      title="Send to phone"
                      aria-label={`Send ${conversation.title} to phone`}
                      onClick={() => onContinue(conversation)}
                    >
                      <Icon name="phone" size={15} />
                    </button>
                    <button
                      type="button"
                      className="lp-icon-btn lp-icon-btn-danger"
                      title="Delete session"
                      aria-label={`Delete ${conversation.title}`}
                      onClick={() => onDelete(conversation)}
                    >
                      <Icon name="trash" size={15} />
                    </button>
                  </div>
                </article>
              )
            })}
          </nav>
        )}
      </aside>

      <div className="lp-history-workspace">
        <ScreenView screenKey={activeId ?? 'none'} className="lp-history-workspace-inner">
          {workspace ?? (
            <div className="lp-history-empty-workspace">
              <span className="lp-history-empty-art" aria-hidden="true">
                <ApertureMark size={96} />
              </span>
              <p className="lp-eyebrow">Observation sheet</p>
              <h2>Select a session</h2>
              <p>
                Open a saved screen scan or capture to review the evidence, instruction and answer. New
                captures start from Assistant.
              </p>
            </div>
          )}
        </ScreenView>
      </div>
    </div>
  )
}
