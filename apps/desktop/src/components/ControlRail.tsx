import type { VisionStatusPayload } from '../../electron/shared/ipc'
import type { SaveState } from '../hooks/useLocalStore'
import type { AppView, WindowMode } from '../types'
import { Icon } from './Icons'

interface ControlRailProps {
  view: AppView
  onSelectView: (view: AppView) => void
  onNewTask: () => void
  onLinkPhone: () => void
  onOpenInbox: () => void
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
  windowMode: WindowMode
}

function modelStatusText(status: VisionStatusPayload | null, ready: boolean): string {
  if (status?.phase === 'loading') return 'Loading model'
  if (status?.phase === 'inferring') return 'Analysing locally'
  if (status?.phase === 'error' && status.errorCode) return 'Needs attention'
  if (ready) return `${status?.modelId ?? 'VisionPsy2-850M'} ready`
  return 'Loaded on first request'
}

export function ControlRail({
  view,
  onSelectView,
  onNewTask,
  onLinkPhone,
  onOpenInbox,
  onOpenSettings,
  handoffCount,
  visionStatus,
  visionReady,
  saveState,
  sync,
  windowMode
}: ControlRailProps) {
  const linkReady = sync.configured && sync.signedIn
  const linkText = linkReady
    ? sync.enabled
      ? 'Phone link ready · text sync on'
      : 'Phone link ready · sync paused'
    : sync.configured
      ? 'Sign in on this PC to link your phone.'
      : 'Connect sync once, then link in one scan.'
  const modelTone =
    visionStatus?.phase === 'error'
      ? 'status-dot-error'
      : visionReady || visionStatus?.phase === 'inferring'
        ? 'status-dot-on'
        : visionStatus?.phase === 'loading'
          ? 'status-dot-pulse'
          : 'status-dot-idle'

  return (
    <aside className="control-rail" aria-label="LocalPilot Vision navigation">
      <div className="rail-brand">
        <span className="rail-brand-mark" aria-hidden="true">
          <Icon name="scan" size={20} />
        </span>
        <div className="rail-brand-text">
          <strong>LocalPilot</strong>
          <span>Vision desktop</span>
        </div>
      </div>

      <button type="button" className="btn btn-primary rail-new-task" onClick={onNewTask}>
        <Icon name="plus" size={16} />
        <span>New task</span>
        <kbd className="kbd">Ctrl N</kbd>
      </button>

      <nav className="rail-nav" aria-label="Primary workspace">
        <button
          type="button"
          className={`rail-nav-btn${view === 'control' ? ' rail-nav-active' : ''}`}
          aria-current={view === 'control' ? 'page' : undefined}
          onClick={() => onSelectView('control')}
        >
          <Icon name="layout" size={17} />
          <span>Control Centre</span>
        </button>
        <button
          type="button"
          className={`rail-nav-btn${view === 'activity' ? ' rail-nav-active' : ''}`}
          aria-current={view === 'activity' ? 'page' : undefined}
          onClick={() => onSelectView('activity')}
        >
          <Icon name="activity" size={17} />
          <span>Activity</span>
        </button>
        <button
          type="button"
          className={`rail-nav-btn${view === 'history' ? ' rail-nav-active' : ''}`}
          aria-current={view === 'history' ? 'page' : undefined}
          onClick={() => onSelectView('history')}
        >
          <Icon name="history" size={17} />
          <span>Conversations</span>
        </button>
      </nav>

      <div className="rail-link-card">
        <div className="rail-card-head">
          <Icon name="link" size={15} />
          <span>Companion link</span>
        </div>
        <p>{linkText}</p>
        <button type="button" className="btn btn-secondary btn-small" onClick={onLinkPhone}>
          <Icon name="qr" size={14} />
          {linkReady ? 'Link phone' : 'Set up linking'}
        </button>
      </div>

      <div className="rail-spacer" />

      <nav className="rail-utility" aria-label="Devices and settings">
        <button type="button" className="rail-utility-btn" onClick={onOpenInbox}>
          <Icon name="inbox" size={16} />
          <span>Handoff inbox</span>
          {handoffCount > 0 ? (
            <span className="count-badge" aria-label={`${handoffCount} waiting`}>
              {handoffCount}
            </span>
          ) : null}
        </button>
        <button type="button" className="rail-utility-btn" onClick={onOpenSettings}>
          <Icon name="settings" size={16} />
          <span>Settings</span>
          {saveState === 'saving' ? <span className="save-dot" title="Saving locally" /> : null}
          {saveState === 'error' ? (
            <span className="save-dot save-dot-error" title="Local save failed" />
          ) : null}
        </button>
      </nav>

      <div className="rail-status">
        <button
          type="button"
          className="rail-status-line"
          onClick={onOpenSettings}
          title="Open local model settings"
        >
          <span className={`status-dot ${modelTone}`} aria-hidden="true" />
          <span className="rail-status-text">
            <strong>Local model</strong>
            <small>{modelStatusText(visionStatus, visionReady)}</small>
          </span>
        </button>
        <p className="rail-save-line" aria-live="polite">
          {saveState === 'error'
            ? 'Local save failed'
            : saveState === 'saving'
              ? 'Saving locally…'
              : windowMode === 'compact'
                ? 'Compact mode · Ctrl+Shift+Space'
                : 'Saved on this computer'}
        </p>
      </div>
    </aside>
  )
}
