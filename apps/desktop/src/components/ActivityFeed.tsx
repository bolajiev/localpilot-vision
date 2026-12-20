import type { ModelRun } from '@aura/schemas'
import { formatClock, formatDuration } from '../lib/format'
import type { ActivityEvent, ActivityKind } from '../types'
import { Icon, type IconName } from './Icons'

const KIND_ICONS: Record<ActivityKind, IconName> = {
  capture: 'scan',
  context: 'screen',
  task: 'sparkle',
  action: 'check',
  system: 'activity',
  error: 'alert'
}

function clockFor(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function ActivityList({
  events,
  limit,
  detailed = false
}: {
  events: ActivityEvent[]
  limit?: number
  detailed?: boolean
}) {
  const visible = limit ? events.slice(0, limit) : events
  if (visible.length === 0) {
    return (
      <div className="activity-empty">
        <Icon name="activity" size={18} />
        <span>No activity yet. Observe the screen or send an instruction to start.</span>
      </div>
    )
  }
  return (
    <ol className={`activity-list${detailed ? ' activity-list-detailed' : ''}`}>
      {visible.map((event) => (
        <li key={event.id} className={`activity-row activity-${event.tone}`}>
          <span className="activity-icon" aria-hidden="true">
            <Icon name={KIND_ICONS[event.kind]} size={14} />
          </span>
          <span className="activity-copy">
            <strong>{event.title}</strong>
            {event.detail ? <span>{event.detail}</span> : null}
          </span>
          <time className="activity-time" dateTime={new Date(event.at).toISOString()}>
            {clockFor(event.at)}
          </time>
        </li>
      ))}
    </ol>
  )
}

export function ActivityFeed({
  events,
  limit = 6,
  onViewAll
}: {
  events: ActivityEvent[]
  limit?: number
  onViewAll?: () => void
}) {
  return (
    <section className="context-panel activity-panel" aria-label="Recent activity">
      <header className="panel-head">
        <div>
          <span className="panel-kicker">Session</span>
          <h2>Recent activity</h2>
        </div>
        {onViewAll ? (
          <button type="button" className="btn btn-ghost btn-tiny" onClick={onViewAll}>
            View all
          </button>
        ) : null}
      </header>
      <ActivityList events={events} limit={limit} />
    </section>
  )
}

export function ActivityView({
  events,
  runs
}: {
  events: ActivityEvent[]
  runs: ModelRun[]
}) {
  const recentRuns = [...runs].reverse().slice(0, 30)
  return (
    <div className="activity-view">
      <section className="workspace-panel">
        <header className="panel-head">
          <div>
            <span className="panel-kicker">Live session</span>
            <h2>Assistant activity</h2>
          </div>
          <span className="panel-meta">{events.length} event{events.length === 1 ? '' : 's'}</span>
        </header>
        <ActivityList events={events} detailed />
      </section>

      <section className="workspace-panel">
        <header className="panel-head">
          <div>
            <span className="panel-kicker">Local runtime</span>
            <h2>Model executions</h2>
          </div>
          <span className="panel-meta">{recentRuns.length} recent</span>
        </header>
        {recentRuns.length === 0 ? (
          <div className="activity-empty">
            <Icon name="activity" size={18} />
            <span>No saved model runs yet. Completed and failed analyses are recorded here.</span>
          </div>
        ) : (
          <div className="run-list">
            {recentRuns.map((run) => (
              <article key={run.id} className={`run-row${run.success ? '' : ' run-row-error'}`}>
                <span className={`run-state ${run.success ? 'run-state-ok' : 'run-state-error'}`}>
                  <Icon name={run.success ? 'check' : 'alert'} size={14} />
                </span>
                <div className="run-main">
                  <div className="run-title-row">
                    <strong>{run.success ? 'Analysis completed' : 'Analysis failed'}</strong>
                    <span className="mono-chip">{run.modelId}</span>
                    {run.errorCode ? <span className="mono-chip">{run.errorCode}</span> : null}
                  </div>
                  <span className="run-meta">
                    {run.devicePlatform} · {run.deviceModel} · {formatDuration(run.durationMs)}
                  </span>
                </div>
                <time className="activity-time" dateTime={run.createdAt}>
                  {formatClock(run.createdAt)}
                </time>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
