import type { Conversation } from '@aura/schemas'
import type { VisionStatusPayload } from '../../electron/shared/ipc'
import type { SaveState } from '../hooks/useLocalStore'
import { formatRelative } from '../lib/format'
import { Icon } from './Icons'

interface SidebarProps {
  conversations: Conversation[]
  activeId: string | null
  onSelect: (id: string) => void
  onNew: () => void
  onDelete: (conversation: Conversation) => void
  onContinue: (conversation: Conversation) => void
  onOpenInbox: () => void
  onOpenPair: () => void
  onOpenSettings: () => void
  handoffCount: number
  visionStatus: VisionStatusPayload | null
  visionReady: boolean
  saveState: SaveState
  sync: {
    configured: boolean
    signedIn: boolean
    enabled: boolean
    lastError: string | null
  }
}

const PRESET_LABELS: Record<string, string> = {
  understand: 'Understand',
  read: 'Read',
  work: 'Work'
}

function localStatusText(status: VisionStatusPayload | null, ready: boolean): string {
  if (status?.phase === 'loading') return 'Loading model locally…'
  if (status?.phase === 'inferring') return 'Analysing locally…'
  if (status?.phase === 'error' && status.errorCode) return 'Model needs attention'
  if (ready) return `${status?.modelId ?? 'VisionPsy2'} ready`
  return 'Loads locally on first question'
}

export function Sidebar({
  conversations,
  activeId,
  onSelect,
  onNew,
  onDelete,
  onContinue,
  onOpenInbox,
  onOpenPair,
  onOpenSettings,
  handoffCount,
  visionStatus,
  visionReady,
  saveState,
  sync
}: SidebarProps) {
  const syncText = !sync.configured
    ? 'Sync not configured'
    : !sync.signedIn
      ? 'Sync signed out'
      : sync.enabled
        ? 'Sync on · text only'
        : 'Sync paused'
  const syncTone = !sync.configured || !sync.signedIn || !sync.enabled ? 'muted' : 'on'

  return (
    <aside className="sidebar" aria-label="Conversations and navigation">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <Icon name="aura" size={22} />
        </span>
        <div className="brand-text">
          <span className="brand-name">AURA</span>
          <span className="brand-sub">Local-first visual assistant</span>
        </div>
      </div>

      <button type="button" className="btn btn-primary new-chat-btn" onClick={onNew}>
        <Icon name="plus" size={17} />
        <span>New conversation</span>
        <kbd className="kbd">Ctrl N</kbd>
      </button>

      <div className="sidebar-section-head">
        <span>Conversations</span>
        <span className="count-pill">{conversations.length}</span>
      </div>

      <nav className="conversation-list" aria-label="Conversations">
        {conversations.length === 0 ? (
          <p className="sidebar-empty">No conversations yet. Start one with a photo or a screenshot.</p>
        ) : (
          conversations.map((conversation) => {
            const active = conversation.id === activeId
            return (
              <div key={conversation.id} className={`conv-row${active ? ' conv-row-active' : ''}`}>
                <button
                  type="button"
                  className="conv-main"
                  onClick={() => onSelect(conversation.id)}
                  aria-current={active ? 'page' : undefined}
                >
                  <span className="conv-title">{conversation.title}</span>
                  <span className="conv-meta">
                    <span className="conv-preset">{PRESET_LABELS[conversation.activePreset] ?? conversation.activePreset}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelative(conversation.updatedAt)}</span>
                  </span>
                </button>
                <div className="conv-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    title="Continue on phone"
                    aria-label={`Continue “${conversation.title}” on phone`}
                    onClick={() => onContinue(conversation)}
                  >
                    <Icon name="send" size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn-danger"
                    title="Delete conversation"
                    aria-label={`Delete “${conversation.title}”`}
                    onClick={() => onDelete(conversation)}
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              </div>
            )
          })
        )}
      </nav>

      <nav className="sidebar-utility" aria-label="Devices and settings">
        <button type="button" className="utility-btn" onClick={onOpenInbox}>
          <Icon name="inbox" size={17} />
          <span>Handoff inbox</span>
          {handoffCount > 0 ? (
            <span className="badge badge-accent" aria-label={`${handoffCount} waiting handoff${handoffCount === 1 ? '' : 's'}`}>
              {handoffCount}
            </span>
          ) : null}
        </button>
        <button type="button" className="utility-btn" onClick={onOpenPair}>
          <Icon name="devices" size={17} />
          <span>Devices &amp; pairing</span>
        </button>
        <button type="button" className="utility-btn" onClick={onOpenSettings}>
          <Icon name="settings" size={17} />
          <span>Settings &amp; diagnostics</span>
          {saveState === 'saving' ? <span className="save-dot" title="Saving locally" /> : null}
          {saveState === 'error' ? <span className="save-dot save-dot-error" title="Local save failed" /> : null}
        </button>
      </nav>

      <div className="sidebar-status">
        <button type="button" className="status-line" onClick={onOpenSettings} title="Open local AI settings">
          <span
            className={`status-dot ${
              visionStatus?.phase === 'error' ? 'status-dot-error' : visionReady || visionStatus?.phase === 'inferring' ? 'status-dot-on' : 'status-dot-idle'
            }`}
            aria-hidden="true"
          />
          <span className="status-text">
            <strong>Local inference</strong>
            <span>{localStatusText(visionStatus, visionReady)}</span>
          </span>
        </button>
        <button type="button" className="status-line" onClick={onOpenSettings} title="Open sync settings">
          <span className={`status-dot ${syncTone === 'on' ? 'status-dot-cloud' : 'status-dot-idle'}`} aria-hidden="true" />
          <span className="status-text">
            <strong>Cross-device</strong>
            <span>{syncText}</span>
          </span>
        </button>
        <p className="save-line" aria-live="polite">
          {saveState === 'error'
            ? 'Local save failed — retrying on next change'
            : saveState === 'saving'
              ? 'Saving locally…'
              : 'Saved on this computer'}
        </p>
      </div>
    </aside>
  )
}
