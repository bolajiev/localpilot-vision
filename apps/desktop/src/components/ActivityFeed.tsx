import type { Conversation, ModelRun } from '@aura/schemas'
import { formatClock, formatDuration } from '../lib/format'
import type { ActivityEvent, ActivityKind } from '../types'
import { Icon, type IconName } from './Icons'
import { Reveal } from './motion'

const KIND_ICONS: Record<ActivityKind, IconName> = {
  capture: 'scan',
  context: 'screen',
  task: 'sparkle',
  action: 'copy',
  system: 'sliders',
  error: 'alert'
}

function clockFor(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function ActivityView({
  events,
  runs,
  conversations
}: {
  events: ActivityEvent[]
  runs: ModelRun[]
  conversations?: Conversation[]
}) {
  const recentRuns = [...runs].reverse().slice(0, 12)
  const titleFor = (conversationId: string): string => {
    const conversation = conversations?.find((item) => item.id === conversationId)
    return conversation?.title ?? 'Capture'
  }

  return (
    <div className="v2-view v2-activity">
      <Reveal className="v2-activity-grid">
        <section className="v2-activity-col" aria-label="Events">
          <h2>Events</h2>
          {events.length === 0 ? (
            <p className="v2-activity-empty">
              No events yet. Scan or attach an image and the real steps will appear here.
            </p>
          ) : (
            <ol className="v2-event-list">
              {events.map((event) => (
                <li key={event.id} className={`v2-event-card is-${event.tone}`}>
                  <span className="v2-event-icon" aria-hidden="true">
                    <Icon name={KIND_ICONS[event.kind]} size={19} />
                  </span>
                  <span className="v2-event-copy">
                    <strong>{event.title}</strong>
                    {event.detail ? <small>{event.detail}</small> : null}
                  </span>
                  <time className="v2-event-time" dateTime={new Date(event.at).toISOString()}>
                    {clockFor(event.at)}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="v2-activity-col" aria-label="Model runs">
          <h2>Model runs</h2>
          {recentRuns.length === 0 ? (
            <p className="v2-activity-empty">
              No saved model runs yet. Completed and stopped analyses are recorded here.
            </p>
          ) : (
            <div className="v2-run-list">
              {recentRuns.map((run) => (
                <article key={run.id} className={`v2-run-card${run.success ? '' : ' is-stopped'}`}>
                  <div className="v2-run-head">
                    <span className="v2-run-copy">
                      <strong>{titleFor(run.conversationId)}</strong>
                      <small>{run.modelId}</small>
                    </span>
                    <span className={`v2-run-status${run.success ? ' is-done' : ' is-stopped'}`}>
                      {run.success ? 'Done' : 'Stopped'}
                    </span>
                  </div>
                  <div className="v2-run-stats">
                    <div>
                      <strong>{run.durationMs !== null ? formatDuration(run.durationMs) : '—'}</strong>
                      <small>Total time</small>
                    </div>
                    <div>
                      <strong>—</strong>
                      <small>First token</small>
                    </div>
                    <div>
                      <strong>—</strong>
                      <small>Tokens</small>
                    </div>
                  </div>
                  <span className="v2-run-meta">
                    {run.deviceModel} · {formatClock(run.createdAt)}
                    {run.errorCode ? ` · ${run.errorCode}` : ''}
                  </span>
                </article>
              ))}
            </div>
          )}
        </section>
      </Reveal>
    </div>
  )
}
