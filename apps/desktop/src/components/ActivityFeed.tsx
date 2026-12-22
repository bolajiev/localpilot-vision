import type { ModelRun } from '@aura/schemas'
import { formatClock, formatDuration } from '../lib/format'
import type { ActivityEvent, ActivityKind } from '../types'
import { Icon, type IconName } from './Icons'
import { Reveal } from './motion'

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
  detailed = false
}: {
  events: ActivityEvent[]
  detailed?: boolean
}) {
  if (events.length === 0) {
    return (
      <p className="lp-activity-empty">
        No activity yet. Observe or scan the screen and the real steps will appear here.
      </p>
    )
  }
  return (
    <ol className={`lp-activity-list${detailed ? ' lp-activity-list-detailed' : ''}`}>
      {events.map((event) => (
        <li key={event.id} className={`lp-activity-row lp-activity-${event.tone}`}>
          <span className="lp-activity-icon" aria-hidden="true">
            <Icon name={KIND_ICONS[event.kind]} size={15} />
          </span>
          <span className="lp-activity-copy">
            <strong>{event.title}</strong>
            {event.detail ? <span>{event.detail}</span> : null}
          </span>
          <time className="lp-activity-time" dateTime={new Date(event.at).toISOString()}>
            {clockFor(event.at)}
          </time>
        </li>
      ))}
    </ol>
  )
}

export function ActivityView({ events, runs }: { events: ActivityEvent[]; runs: ModelRun[] }) {
  const recentRuns = [...runs].reverse().slice(0, 30)
  return (
    <div className="lp-activity">
      <Reveal>
        <header className="lp-page-head">
          <span className="lp-kicker">Activity</span>
          <h1>What happened locally</h1>
          <p>Real session events and saved model runs from this computer.</p>
        </header>

        <section className="lp-activity-section" aria-label="Assistant activity">
          <div className="lp-section-head">
            <span className="lp-kicker">Live session</span>
            <span className="lp-section-count">
              {events.length} event{events.length === 1 ? '' : 's'}
            </span>
          </div>
          <ActivityList events={events} detailed />
        </section>

        <section className="lp-activity-section" aria-label="Model executions">
          <div className="lp-section-head">
            <span className="lp-kicker">Local runtime</span>
            <span className="lp-section-count">{recentRuns.length} recent</span>
          </div>
          {recentRuns.length === 0 ? (
            <p className="lp-activity-empty">
              No saved model runs yet. Completed and failed analyses are recorded here.
            </p>
          ) : (
            <div className="lp-run-list">
              {recentRuns.map((run) => (
                <article key={run.id} className={`lp-run-row${run.success ? '' : ' lp-run-row-error'}`}>
                  <span className={`lp-run-state${run.success ? ' lp-run-ok' : ' lp-run-error'}`}>
                    <Icon name={run.success ? 'check' : 'alert'} size={15} />
                  </span>
                  <div className="lp-run-copy">
                    <div className="lp-run-title">
                      <strong>{run.success ? 'Analysis completed' : 'Analysis failed'}</strong>
                      <span>{run.modelId}</span>
                      {run.errorCode ? <span>{run.errorCode}</span> : null}
                    </div>
                    <span className="lp-run-meta">
                      {run.durationMs !== null ? formatDuration(run.durationMs) : '—'} · {run.deviceModel} ·{' '}
                      {formatClock(run.createdAt)}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </Reveal>
    </div>
  )
}
