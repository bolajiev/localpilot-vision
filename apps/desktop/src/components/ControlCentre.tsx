import { CAPABILITIES, CAPABILITY_ORDER } from '@aura/core'
import type { Attachment, CapabilityPreset, Conversation, Message } from '@aura/schemas'
import type { AppConfig, ScreenObservation } from '../../electron/shared/ipc'
import type { ModelsController } from '../hooks/useRuntime'
import type { VisionController } from '../hooks/useVision'
import { formatClock, formatDuration } from '../lib/format'
import type {
  ActiveRun,
  ActivityEvent,
  Draft,
  RunErrorState,
  SafeActionRequest
} from '../types'
import { ActivityFeed } from './ActivityFeed'
import { Composer } from './Composer'
import { RuntimePanel, ScreenContextPanel } from './ContextPanels'
import { Icon } from './Icons'
import { MessageItem } from './MessageItem'

interface ControlCentreProps {
  config: AppConfig
  models: ModelsController
  vision: VisionController
  onLinkPhone: () => void
  screenContext: ScreenObservation | null
  observingScreen: boolean
  screenError: string | null
  onObserveScreen: () => void
  onChooseWindow: () => void
  onClearScreenContext: () => void
  activities: ActivityEvent[]
  onViewActivity: () => void
  conversation: Conversation | null
  messages: Message[]
  attachmentMap: Record<string, Attachment>
  imageUrls: Record<string, string>
  draft: Draft
  preset: CapabilityPreset
  onPresetChange: (preset: CapabilityPreset) => void
  activeRun: ActiveRun | null
  runError: RunErrorState | null
  onQuestionChange: (value: string) => void
  onRemovePending: (id: string) => void
  onAttachImage: () => void
  onPasteImage: (dataUrl: string, filename: string) => void
  onSend: () => void
  onRetry: () => void
  onCancel: () => void
  onDismissError: () => void
  onSaveEdit: (message: Message, content: string) => void
  onSafeAction: (request: SafeActionRequest) => void
  onShareAttachment: (attachment: Attachment) => void
  onDownloadAttachment: (attachment: Attachment) => void
  onContinueOnPhone: () => void
  sharingId: string | null
  downloadingId: string | null
}

const QUICK_PROMPTS = [
  "Explain what's on my screen",
  'Summarise the important details',
  'What should I check next?'
]

export function ControlCentre({
  config,
  models,
  vision,
  onLinkPhone,
  screenContext,
  observingScreen,
  screenError,
  onObserveScreen,
  onChooseWindow,
  onClearScreenContext,
  activities,
  onViewActivity,
  conversation,
  messages,
  attachmentMap,
  imageUrls,
  draft,
  preset,
  onPresetChange,
  activeRun,
  runError,
  onQuestionChange,
  onRemovePending,
  onAttachImage,
  onPasteImage,
  onSend,
  onRetry,
  onCancel,
  onDismissError,
  onSaveEdit,
  onSafeAction,
  onShareAttachment,
  onDownloadAttachment,
  onContinueOnPhone,
  sharingId,
  downloadingId
}: ControlCentreProps) {
  const status = vision.status
  const modelLoading = status?.phase === 'loading'
  const latestAssistant = [...messages].reverse().find((message) => message.role === 'assistant') ?? null
  const latestUser = [...messages].reverse().find((message) => message.role === 'user') ?? null

  const hasPriorImage = messages.some(
    (message) =>
      message.role === 'user' &&
      (message.attachmentIds ?? []).some((id) => Boolean(attachmentMap[id]?.localUri))
  )
  const latestUserAttachments = (latestUser?.attachmentIds ?? [])
    .map((id) => attachmentMap[id])
    .filter((attachment): attachment is Attachment => Boolean(attachment))

  type Stage = 'idle' | 'observing' | 'context' | 'loading' | 'understanding' | 'result' | 'error'
  let stage: Stage = 'idle'
  if (observingScreen) stage = 'observing'
  else if (activeRun) stage = modelLoading ? 'loading' : 'understanding'
  else if (runError) stage = 'error'
  else if (latestAssistant) stage = 'result'
  else if (screenContext) stage = 'context'

  const stageLabel: Record<Stage, string> = {
    idle: 'Standing by',
    observing: 'Observing screen',
    context: 'Context ready',
    loading: 'Preparing local model',
    understanding: 'Understanding screen',
    result: 'Result ready',
    error: 'Needs attention'
  }
  const stageDetail: Record<Stage, string> = {
    idle: 'Observe your screen or attach an image. Nothing runs until you ask.',
    observing: 'Capturing a fresh frame and comparing it with the cached screen context.',
    context: 'Screen context is cached. Ask a question or give an instruction below.',
    loading: status?.message || 'Loading the local vision model on this computer.',
    understanding: activeRun?.text
      ? 'Streaming the answer from the local model.'
      : 'Reading the visual context with the local model.',
    result: latestAssistant
      ? `Completed at ${formatClock(latestAssistant.createdAt)}${
          typeof latestAssistant.durationMs === 'number'
            ? ` · ${formatDuration(latestAssistant.durationMs)}`
            : ''
        }`
      : 'The result is ready for review.',
    error: runError?.message ?? 'The task did not finish.'
  }

  const taskQuestion =
    activeRun?.question ??
    latestUser?.content ??
    (screenContext ? 'Screen observed — ready for your instruction' : 'No active task')

  const observeDone = Boolean(screenContext) && !observingScreen
  const understandActive = stage === 'loading' || stage === 'understanding'
  const understandDone = stage === 'result'
  const resultActive = stage === 'result'
  const resultError = stage === 'error'

  const steps = [
    {
      id: 'observe',
      label: 'Observe screen',
      detail: observeDone ? 'Frame captured or cached' : observingScreen ? 'Capturing frame' : 'Waiting for screen context',
      className: observingScreen ? 'step-active' : observeDone ? 'step-done' : 'step-idle'
    },
    {
      id: 'understand',
      label: 'Understand',
      detail: understandActive
        ? modelLoading
          ? 'Loading local model'
          : 'Reading with local vision'
        : understandDone
          ? 'Analysis completed'
          : 'Waiting for instruction',
      className: understandActive ? 'step-active' : understandDone ? 'step-done' : 'step-idle'
    },
    {
      id: 'result',
      label: 'Result',
      detail: resultError ? 'Stopped with an issue' : resultActive ? 'Ready for review' : 'Awaiting completion',
      className: resultError ? 'step-error' : resultActive ? 'step-done' : 'step-idle'
    }
  ]

  const showEmptyPrompts = messages.length === 0 && !activeRun && !runError

  return (
    <div className="control-centre">
      <div className="control-grid">
        <div className="control-primary">
          <div className="control-primary-scroll">
            <section className={`task-panel task-${stage}`} aria-label="Active task" aria-live="polite">
              <header className="task-head">
                <div className="task-head-main">
                  <span className="panel-kicker">Active task</span>
                  <h2>{taskQuestion}</h2>
                  <p>{stageDetail[stage]}</p>
                </div>
                <span className={`state-chip state-chip-stage state-chip-${stage}`}>
                  {stage === 'observing' || stage === 'loading' || stage === 'understanding' ? (
                    <span className="spinner spinner-tiny" aria-hidden="true" />
                  ) : (
                    <span className={`status-dot ${stage === 'error' ? 'status-dot-error' : stage === 'idle' ? 'status-dot-idle' : 'status-dot-on'}`} aria-hidden="true" />
                  )}
                  {stageLabel[stage]}
                </span>
              </header>

              <ol className="stage-rail" aria-label="Task progress">
                {steps.map((step, index) => (
                  <li key={step.id} className={`stage-step ${step.className}`}>
                    <span className="stage-index" aria-hidden="true">
                      {step.className === 'step-done' ? <Icon name="check" size={13} /> : index + 1}
                    </span>
                    <span className="stage-copy">
                      <strong>{step.label}</strong>
                      <small>{step.detail}</small>
                    </span>
                  </li>
                ))}
              </ol>

              {activeRun ? (
                activeRun.text ? (
                  <div className="task-stream-text">{activeRun.text}</div>
                ) : (
                  <div className="task-waiting" role="status">
                    <span className="spinner" aria-hidden="true" />
                    <span>
                      {modelLoading
                        ? status?.message || 'Loading the local model…'
                        : 'Reading the visual context locally…'}
                    </span>
                    <button type="button" className="btn btn-secondary btn-small task-stop" onClick={onCancel}>
                      <Icon name="stop" size={14} /> Stop
                    </button>
                  </div>
                )
              ) : null}

              {modelLoading && typeof status?.progress === 'number' && status.progress > 0 && status.progress < 100 ? (
                <div className="task-progress">
                  <div className="progress" aria-label="Model loading progress">
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.max(0, Math.min(100, status.progress))}%` }}
                    />
                  </div>
                  <span>{Math.round(status.progress)}%</span>
                </div>
              ) : null}

              {runError && !activeRun ? (
                <div className="task-error-box" role="alert">
                  <div className="task-error-head">
                    <Icon name="alert" size={17} />
                    <strong>
                      {runError.code === 'INFERENCE_CANCELLED' ? 'Task stopped' : 'Task did not finish'}
                    </strong>
                  </div>
                  <p>{runError.message}</p>
                  <div className="panel-actions">
                    {runError.retryable ? (
                      <button type="button" className="btn btn-secondary btn-small" onClick={onRetry}>
                        <Icon name="refresh" size={14} /> Try again
                      </button>
                    ) : null}
                    <button type="button" className="btn btn-ghost btn-small" onClick={onDismissError}>
                      Dismiss
                    </button>
                  </div>
                </div>
              ) : null}
            </section>

            {showEmptyPrompts ? (
              <section className="control-empty">
                <div className="control-empty-copy">
                  <span className="panel-kicker">LocalPilot Vision</span>
                  <h2>Your screen, understood locally.</h2>
                  <p>
                    Observe your screen or attach an image. Ask for an explanation, a summary, or a safe
                    next step. Analysis runs on this computer and nothing is sent anywhere.
                  </p>
                </div>
                <div className="quick-prompt-grid">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="quick-prompt"
                      onClick={() => onQuestionChange(prompt)}
                    >
                      <Icon name="arrowRight" size={14} />
                      <span>{prompt}</span>
                    </button>
                  ))}
                </div>
                <div className="control-empty-actions">
                  <button type="button" className="btn btn-primary btn-small" onClick={onObserveScreen} disabled={observingScreen}>
                    <Icon name="scan" size={14} />
                    {observingScreen ? 'Observing…' : 'Observe screen'}
                  </button>
                  <button type="button" className="btn btn-secondary btn-small" onClick={onChooseWindow}>
                    <Icon name="layout" size={14} />
                    Choose window
                  </button>
                  <button type="button" className="btn btn-ghost btn-small" onClick={onLinkPhone}>
                    <Icon name="phone" size={14} />
                    Link phone
                  </button>
                </div>
              </section>
            ) : null}

            {latestAssistant && !activeRun ? (
              <section className="result-panel" aria-label="Latest result">
                <header className="panel-head result-head">
                  <div>
                    <span className="panel-kicker">Output</span>
                    <h2>Latest result</h2>
                  </div>
                  {conversation ? (
                    <button type="button" className="btn btn-secondary btn-small" onClick={onContinueOnPhone}>
                      <Icon name="phone" size={14} /> Send to phone
                    </button>
                  ) : null}
                </header>

                {latestUser ? (
                  <div className="request-recap">
                    <div className="request-recap-head">
                      <span className="panel-kicker">Instruction</span>
                      <span className="request-recap-meta">
                        {formatClock(latestUser.createdAt)}
                        {latestUserAttachments.length > 0
                          ? ` · ${latestUserAttachments.length} image${latestUserAttachments.length === 1 ? '' : 's'}`
                          : ''}
                      </span>
                    </div>
                    <p>{latestUser.content}</p>
                    {latestUserAttachments.length > 0 ? (
                      <div className="request-thumbs">
                        {latestUserAttachments.map((attachment) => {
                          const url = imageUrls[attachment.id]
                          return attachment.localUri && url ? (
                            <img
                              key={attachment.id}
                              src={url}
                              alt={`Attached context: ${attachment.filename}`}
                              draggable={false}
                            />
                          ) : (
                            <span key={attachment.id} className="request-thumb-placeholder">
                              <Icon name="image" size={16} />
                            </span>
                          )
                        })}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <MessageItem
                  message={latestAssistant}
                  attachmentMap={attachmentMap}
                  imageUrls={imageUrls}
                  onSaveEdit={(content) => onSaveEdit(latestAssistant, content)}
                  onSafeAction={onSafeAction}
                  onShareAttachment={onShareAttachment}
                  onDownloadAttachment={onDownloadAttachment}
                  sharingId={sharingId}
                  downloadingId={downloadingId}
                />
              </section>
            ) : null}
          </div>

          <div className="command-dock">
            <div className="command-dock-head">
              <div className="command-dock-title">
                <span className="panel-kicker">Instruction</span>
                <span className="command-dock-sub">
                  {screenContext
                    ? screenContext.reused
                      ? 'Cached screen context attached'
                      : 'New screen capture attached'
                    : 'Observe the screen or attach an image'}
                </span>
              </div>
              <div className="command-preset" role="group" aria-label="Task focus">
                {CAPABILITY_ORDER.map((item) => {
                  const active = item === preset
                  return (
                    <button
                      key={item}
                      type="button"
                      className={`command-preset-btn${active ? ' command-preset-active' : ''}`}
                      aria-pressed={active}
                      title={CAPABILITIES[item].tagline}
                      onClick={() => onPresetChange(item)}
                    >
                      {CAPABILITIES[item].label}
                    </button>
                  )
                })}
              </div>
            </div>
            <Composer
              preset={preset}
              question={draft.question}
              onQuestionChange={onQuestionChange}
              images={draft.images}
              onRemoveImage={onRemovePending}
              onAttachImage={onAttachImage}
              onPasteImage={onPasteImage}
              onObserveScreen={onObserveScreen}
              observingScreen={observingScreen}
              onSend={onSend}
              onCancel={onCancel}
              activeHere={Boolean(activeRun)}
              busyElsewhere={false}
              hasConversationImages={hasPriorImage}
              hasExternalImage={Boolean(screenContext?.capture)}
              externalImageLabel={
                screenContext
                  ? `Using screen context · ${screenContext.sourceName} · ${screenContext.reused ? 'cached frame' : 'new capture'}`
                  : undefined
              }
              placeholderOverride="Ask about this screen, or give an instruction…"
              inputLabel="Ask LocalPilot Vision about the screen"
              visionStatus={status}
              visionReady={vision.ready}
            />
          </div>
        </div>

        <aside className="context-column" aria-label="Screen context and runtime">
          <ScreenContextPanel
            context={screenContext}
            observing={observingScreen}
            error={screenError}
            onObserve={onObserveScreen}
            onChooseWindow={onChooseWindow}
            onClear={onClearScreenContext}
          />
          <RuntimePanel config={config} vision={vision} models={models} />
          <ActivityFeed events={activities} limit={6} onViewAll={onViewActivity} />
        </aside>
      </div>
    </div>
  )
}
