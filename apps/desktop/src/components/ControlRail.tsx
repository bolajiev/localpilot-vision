import type { VisionStatusPayload } from '../../electron/shared/ipc'
import type { SaveState } from '../hooks/useLocalStore'
import type { AppView } from '../types'
import { ApertureMark, Icon } from './Icons'

interface ControlRailProps {
  view: AppView
  onSelectView: (view: AppView) => void
  onNewCapture: () => void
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
}

function modelStatusText(status: VisionStatusPayload | null, ready: boolean): string {
  if (status?.phase === 'loading') return 'Loading model'
  if (status?.phase === 'inferring') return 'Analysing locally'
  if (status?.phase === 'error' && status.errorCode) return 'Needs attention'
  if (ready) return `${status?.modelId ?? 'VisionPsy2-850M'} ready`
  return 'Loads on first use'
}

export function ControlRail({
  view,
  onSelectView,
  onNewCapture,
  onLinkPhone,
  onOpenInbox,
  onOpenSettings,
  handoffCount,
  visionStatus,
  visionReady,
  saveState,
  sync
}: ControlRailProps) {
  const linkReady = sync.configured && sync.signedIn
  const linkShort = linkReady
    ? sync.enabled
      ? 'Linked · text sync on'
      : 'Linked · sync paused'
    : sync.configured
      ? 'Sign in to link'
      : 'Set up linking'
  const modelTone =
    visionStatus?.phase === 'error'
      ? 'lp-dot-error'
      : visionReady || visionStatus?.phase === 'inferring'
        ? 'lp-dot-on'
        : visionStatus?.phase === 'loading'
          ? 'lp-dot-pulse'
          : ''

  const navItems: Array<{ view: AppView; label: string; icon: 'aura' | 'history' | 'activity' }> = [
    { view: 'control', label: 'Assistant', icon: 'aura' },
    { view: 'history', label: 'History', icon: 'history' },
    { view: 'activity', label: 'Activity', icon: 'activity' }
  ]

  return (
    <aside className="lp-rail" aria-label="LocalPilot Vision navigation">
      <button type="button" className="lp-rail-brand" onClick={onNewCapture} title="LocalPilot Vision home">
        <ApertureMark size={38} />
        <span className="lp-rail-brand-copy">
          <strong>LocalPilot Vision</strong>
          <small>Private visual instrument</small>
        </span>
      </button>

      <button type="button" className="lp-rail-new" onClick={onNewCapture} aria-label="New capture">
        <span className="lp-rail-new-sun" aria-hidden="true" />
        <span>New capture</span>
        <kbd>Ctrl N</kbd>
      </button>

      <p className="lp-rail-label">Workspace</p>
      <nav className="lp-rail-nav" aria-label="Primary workspace">
        {navItems.map((item) => {
          const active = view === item.view
          return (
            <button
              key={item.view}
              type="button"
              className={`lp-rail-nav-btn${active ? ' lp-rail-nav-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelectView(item.view)}
            >
              <span className="lp-rail-nav-mark" aria-hidden="true" />
              <Icon name={item.icon} size={17} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="lp-rail-spacer" />

      <p className="lp-rail-label">Connections</p>
      <nav className="lp-rail-utility" aria-label="Devices and settings">
        <button type="button" className="lp-rail-row" onClick={onLinkPhone} title="Link your phone or open devices" aria-label="Phone link">
          <Icon name="link" size={16} />
          <span className="lp-rail-row-copy">
            <strong>Phone link</strong>
            <small>{linkShort}</small>
          </span>
        </button>
        <button type="button" className="lp-rail-row" onClick={onOpenInbox} aria-label="Handoff inbox">
          <Icon name="inbox" size={16} />
          <span className="lp-rail-row-copy">
            <strong>Handoff inbox</strong>
            <small>From your phone</small>
          </span>
          {handoffCount > 0 ? (
            <span className="lp-count" aria-label={`${handoffCount} waiting`}>
              {handoffCount}
            </span>
          ) : null}
        </button>
        <button type="button" className="lp-rail-row" onClick={onOpenSettings} aria-label="Settings">
          <Icon name="settings" size={16} />
          <span className="lp-rail-row-copy">
            <strong>Settings</strong>
            <small>Model, sync, storage</small>
          </span>
          {saveState === 'saving' ? <span className="lp-save-dot" title="Saving locally" /> : null}
          {saveState === 'error' ? (
            <span className="lp-save-dot lp-save-dot-error" title="Local save failed" />
          ) : null}
        </button>
      </nav>

      <div className="lp-rail-foot">
        <div className="lp-rail-seal">
          <span className="lp-seal-stamp" aria-hidden="true">
            <ApertureMark size={26} />
          </span>
          <span className="lp-rail-row-copy">
            <strong>Kept on this device</strong>
            <small>{saveState === 'error' ? 'Local save failed' : saveState === 'saving' ? 'Saving locally…' : 'Saved locally'}</small>
          </span>
        </div>
        <div className="lp-rail-model">
          <span className={`lp-dot ${modelTone}`} aria-hidden="true" />
          <span className="lp-rail-row-copy">
            <strong>Local model</strong>
            <small>{modelStatusText(visionStatus, visionReady)}</small>
          </span>
        </div>
        <p className="lp-rail-save" aria-live="polite">
          {saveState === 'error'
            ? 'Local save failed'
            : saveState === 'saving'
              ? 'Saving locally…'
              : 'Saved on this computer'}
        </p>
      </div>
    </aside>
  )
}
