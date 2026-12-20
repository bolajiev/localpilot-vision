import type { ReactNode } from 'react'
import { CAPABILITIES } from '@aura/core'
import type { Conversation } from '@aura/schemas'
import { formatRelative } from '../lib/format'
import { Icon } from './Icons'

export function HistoryView({
  conversations,
  activeId,
  onSelect,
  onDelete,
  onContinue,
  workspace
}: {
  conversations: Conversation[]
  activeId: string | null
  onSelect: (id: string) => void
  onDelete: (conversation: Conversation) => void
  onContinue: (conversation: Conversation) => void
  workspace?: ReactNode
}) {
  return (
    <div className="history-view">
      <aside className="history-list-pane" aria-label="Conversation history">
        <header className="panel-head">
          <div>
            <span className="panel-kicker">History</span>
            <h2>Conversations</h2>
          </div>
          <span className="panel-meta">{conversations.length}</span>
        </header>

        {conversations.length === 0 ? (
          <div className="panel-empty history-empty">
            <span className="panel-empty-mark" aria-hidden="true">
              <Icon name="history" size={22} />
            </span>
            <p>Completed tasks and conversations will be listed here as a secondary history.</p>
          </div>
        ) : (
          <nav className="history-list" aria-label="Saved conversations">
            {conversations.map((conversation) => {
              const active = conversation.id === activeId
              const capability = CAPABILITIES[conversation.activePreset]
              return (
                <div key={conversation.id} className={`history-row${active ? ' history-row-active' : ''}`}>
                  <button
                    type="button"
                    className="history-row-main"
                    onClick={() => onSelect(conversation.id)}
                    aria-current={active ? 'page' : undefined}
                  >
                    <span className="history-row-title">{conversation.title}</span>
                    <span className="history-row-meta">
                      {capability?.label ?? conversation.activePreset} · {formatRelative(conversation.updatedAt)}
                    </span>
                  </button>
                  <div className="history-row-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Send to phone"
                      aria-label={`Send ${conversation.title} to phone`}
                      onClick={() => onContinue(conversation)}
                    >
                      <Icon name="phone" size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-danger"
                      title="Delete conversation"
                      aria-label={`Delete ${conversation.title}`}
                      onClick={() => onDelete(conversation)}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>
              )
            })}
          </nav>
        )}
      </aside>

      <div className="history-workspace">
        {workspace ?? (
          <div className="history-empty-state">
            <span className="panel-empty-mark" aria-hidden="true">
              <Icon name="history" size={24} />
            </span>
            <h2>Select a conversation</h2>
            <p>
              Open a previous session to inspect the full request, evidence image, and result. New work
              starts from the Control Centre.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
