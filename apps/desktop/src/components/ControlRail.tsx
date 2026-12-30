import type { VisionStatusPayload } from '../../electron/shared/ipc'
import type { AppView } from '../types'
import { ApertureMark, Icon, type IconName } from './Icons'

interface ControlRailProps {
  view: AppView
  onSelectView: (view: AppView) => void
  onQuickScan: () => void
  quickBusy: boolean
  visionStatus: VisionStatusPayload | null
  visionReady: boolean
}

const NAV_ITEMS: Array<{ view: AppView; label: string; icon: IconName }> = [
  { view: 'control', label: 'Home', icon: 'home' },
  { view: 'history', label: 'History', icon: 'history' },
  { view: 'activity', label: 'Activity', icon: 'activity' },
  { view: 'settings', label: 'Settings', icon: 'sliders' }
]

export function ControlRail({
  view,
  onSelectView,
  onQuickScan,
  quickBusy,
  visionStatus,
  visionReady
}: ControlRailProps) {
  return (
    <aside className="v2-rail" aria-label="LocalPilot Vision navigation">
      <button
        type="button"
        className="v2-rail-brand"
        onClick={() => onSelectView('control')}
        title="LocalPilot Vision Home"
      >
        <ApertureMark size={28} />
        <strong>LocalPilot Vision</strong>
      </button>

      <button
        type="button"
        className="v2-rail-quick"
        onClick={onQuickScan}
        disabled={quickBusy}
        title="Quick scan your screen"
      >
        <Icon name="scan" size={17} />
        <span>Quick scan</span>
      </button>

      <nav className="v2-rail-nav" aria-label="Primary workspace">
        {NAV_ITEMS.map((item) => {
          const active = view === item.view
          return (
            <button
              key={item.view}
              type="button"
              className={`v2-rail-nav-btn${active ? ' is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelectView(item.view)}
            >
              <Icon name={item.icon} size={20} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="v2-rail-spacer" />

      <div className="v2-rail-note" aria-label="Local privacy note">
        <Icon name="lock" size={18} />
        <span>
          Runs on this computer.
          <br />
          No cloud vision.
        </span>
      </div>
      <span className="sr-only" role="status">
        {visionReady
          ? 'Local model ready'
          : visionStatus?.phase === 'loading'
            ? 'Local model loading'
            : 'Local model waiting'}
      </span>
    </aside>
  )
}
