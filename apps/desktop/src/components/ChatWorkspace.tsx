import { useEffect, useRef } from 'react'
import { CAPABILITIES, CAPABILITY_ORDER } from '@aura/core'
import type { Attachment, CapabilityPreset, Conversation, Message } from '@aura/schemas'
import type { VisionController } from '../hooks/useVision'
import type { SyncController } from '../hooks/useSync'
import type { ActiveRun, Draft, RunErrorState, SafeActionRequest } from '../types'
import { Composer } from './Composer'
import { Icon } from './Icons'
import { MessageItem } from './MessageItem'

interface ChatWorkspaceProps {
  conversation: Conversation
  messages: Message[]
  attachmentMap: Record<string, Attachment>
  imageUrls: Record<string, string>
  draft: Draft
  syncEnabled: boolean
  onDraftQuestionChange: (value: string) => void
  onRemovePending: (id: string) => void
  onAttachImage: () => void
  onPasteImage: (dataUrl: string, filename: string) => void
  onCaptureScreen: () => void
  onSend: () => void
  onRetry: () => void
  onCancel: () => void
  onDismissError: () => void
  onSaveEdit: (message: Message, content: string) => void
  onSafeAction: (request: SafeActionRequest) => void
  onShareAttachment: (attachment: Attachment) => void
  onDownloadAttachment: (attachment: Attachment) => void
  sharingId: string | null
  downloadingId: string | null
  onPresetChange: (preset: CapabilityPreset) => void
  activeRun: ActiveRun | null
  runError: RunErrorState | null
  vision: VisionController
  sync: SyncController
  onContinueOnPhone: () => void
  onOpenSettings: () => void
}

export function ChatWorkspace({
  conversation,
  messages,
  attachmentMap,
  imageUrls,
  draft,
  syncEnabled,
  onDraftQuestionChange,
  onRemovePending,
  onAttachImage,
  onPasteImage,
  onCaptureScreen,
  onSend,
  onRetry,
  onCancel,
  onDismissError,
  onSaveEdit,
  onSafeAction,
  onShareAttachment,
  onDownloadAttachment,
  sharingId,
  downloadingId,
  onPresetChange,
  activeRun,
  runError,
  vision,
  sync,
  onContinueOnPhone,
  onOpenSettings
}: ChatWorkspaceProps) {
  const capability = CAPABILITIES[conversation.activePreset]
  const activeHere = activeRun?.conversationId === conversation.id
  const busyElsewhere = Boolean(activeRun) && !activeHere
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)

  const hasConversationImages = messages.some(
    (message) =>
      message.role === 'user' &&
      (message.attachmentIds ?? []).some((id) => Boolean(attachmentMap[id]?.localUri))
  )

  useEffect(() => {
    stickToBottom.current = true
  }, [conversation.id])

  useEffect(() => {
    const node = scrollRef.current
    if (!node || !stickToBottom.current) return
    node.scrollTop = node.scrollHeight
  }, [messages.length, activeRun?.text, activeHere, runError])

  const handleScroll = () => {
    const node = scrollRef.current
    if (!node) return
    stickToBottom.current = node.scrollHeight - node.scrollTop - node.clientHeight < 140
  }

  const status = vision.status
  const showLoadingStrip = status?.phase === 'loading'
  const showInferringStrip = status?.phase === 'inferring' && !activeHere
  const showErrorStrip = status?.phase === 'error' && Boolean(status.errorCode) && !activeRun

  const syncChip = !sync.configured
    ? { label: 'Sync not configured', icon: 'cloudOff' as const, tone: 'muted', onClick: onOpenSettings, title: 'Configure sync in settings' }
    : !sync.signedIn
      ? { label: 'Sign in to sync', icon: 'cloudOff' as const, tone: 'muted', onClick: onOpenSettings, title: 'Sign in to sync conversations' }
      : sync.syncingConversationId === conversation.id
        ? { label: 'Syncing…', icon: 'refresh' as const, tone: 'syncing', onClick: () => undefined, title: 'Syncing this conversation' }
        : !syncEnabled
          ? { label: 'Sync paused', icon: 'cloudOff' as const, tone: 'muted', onClick: onOpenSettings, title: 'Sync is paused in settings' }
          : {
              label: 'Sync now',
              icon: 'cloud' as const,
              tone: 'on',
              onClick: () => void sync.syncConversationNow(conversation.id),
              title: 'Sync conversation text (images stay local unless shared)'
            }

  return (
    <section className="chat" aria-label={`Conversation: ${conversation.title}`}>
      <header className="chat-header">
        <div className="chat-head-main">
          <h1 className="chat-title" title={conversation.title}>
            {conversation.title}
          </h1>
          <div className="preset-row">
            <div className="preset-switch" role="group" aria-label="Capability preset">
              {CAPABILITY_ORDER.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`preset-btn${conversation.activePreset === preset ? ' preset-btn-active' : ''}`}
                  aria-pressed={conversation.activePreset === preset}
                  onClick={() => onPresetChange(preset)}
                  title={CAPABILITIES[preset].tagline}
                >
                  {CAPABILITIES[preset].label}
                </button>
              ))}
            </div>
            <span className="preset-caption">{capability.tagline}</span>
          </div>
        </div>
        <div className="chat-head-actions">
          <button type="button" className="btn btn-secondary btn-small" onClick={onContinueOnPhone}>
            <Icon name="send" size={15} />
            Continue on phone
          </button>
          <button
            type="button"
            className={`sync-chip sync-chip-${syncChip.tone}`}
            onClick={syncChip.onClick}
            title={syncChip.title}
            disabled={syncChip.tone === 'syncing'}
          >
            <Icon name={syncChip.icon} size={15} />
            <span>{syncChip.label}</span>
          </button>
        </div>
      </header>

      {showLoadingStrip ? (
        <div className="vision-strip" role="status">
          <span className="spinner" aria-hidden="true" />
          <span className="vision-strip-text">
            {status?.message || 'Loading the vision model locally…'}
            {typeof status?.progress === 'number' && status.progress > 0 && status.progress < 100
              ? ` (${status.progress.toFixed(0)}%)`
              : ''}
          </span>
          <span className="strip-note">Runs on this computer — first load can take a moment.</span>
        </div>
      ) : null}

      {showInferringStrip ? (
        <div className="vision-strip" role="status">
          <span className="spinner" aria-hidden="true" />
          <span className="vision-strip-text">{status?.message || 'Analysing locally…'}</span>
        </div>
      ) : null}

      {showErrorStrip ? (
        <div className="vision-strip vision-strip-error" role="alert">
          <Icon name="alert" size={16} />
          <span className="vision-strip-text">{status?.message}</span>
          <button
            type="button"
            className="btn btn-secondary btn-tiny"
            onClick={() => void vision.prepare()}
            disabled={vision.status?.phase === 'loading'}
          >
            Retry loading
          </button>
        </div>
      ) : null}

      <div className="chat-scroll" ref={scrollRef} onScroll={handleScroll}>
        <div className="chat-messages">
          {messages.length === 0 && !activeHere ? (
            <div className="empty-conversation">
              <span className="empty-mark" aria-hidden="true">
                <Icon name="aura" size={26} />
              </span>
              <h2>{capability.tagline}</h2>
              <p>{capability.description}</p>
              <div className="example-list">
                {capability.exampleQuestions.map((example) => (
                  <button
                    key={example}
                    type="button"
                    className="example-chip"
                    onClick={() => onDraftQuestionChange(example)}
                  >
                    <Icon name="sparkle" size={14} />
                    <span>{example}</span>
                  </button>
                ))}
              </div>
              <p className="empty-note">
                <Icon name="shield" size={14} /> Local analysis. Add an image below to begin.
              </p>
            </div>
          ) : null}

          {messages.map((message) => (
            <MessageItem
              key={message.id}
              message={message}
              attachmentMap={attachmentMap}
              imageUrls={imageUrls}
              onSaveEdit={(content) => onSaveEdit(message, content)}
              onSafeAction={onSafeAction}
              onShareAttachment={onShareAttachment}
              onDownloadAttachment={onDownloadAttachment}
              sharingId={sharingId}
              downloadingId={downloadingId}
            />
          ))}

          {activeHere && activeRun ? (
            <article className="message message-assistant message-streaming" aria-live="polite">
              <header className="message-head">
                <span className="avatar avatar-assistant" aria-hidden="true">
                  <Icon name="aura" size={15} />
                </span>
                <span className="message-author">LocalPilot Vision</span>
                <span className="badge badge-local">
                  <span className="badge-dot" aria-hidden="true" />
                  Local
                </span>
                <span className="meta-chip">VisionPsy2</span>
                <span className="meta-chip meta-chip-live">
                  <span className="spinner spinner-small" aria-hidden="true" />
                  {status?.phase === 'loading' ? 'Loading model' : 'Analysing'}
                </span>
              </header>
              <div className="stream-text">
                {activeRun.text ? (
                  activeRun.text
                ) : (
                  <span className="thinking">
                    {status?.phase === 'loading'
                      ? 'Loading the local model and reading the image'
                      : 'Reading the image locally'}
                    <span className="thinking-dots" aria-hidden="true">
                      …
                    </span>
                  </span>
                )}
              </div>
              <p className="stream-note">Streaming from the local model on this computer.</p>
            </article>
          ) : null}

          {runError && !activeHere ? (
            <div className="run-error" role="alert">
              <span className="run-error-icon" aria-hidden="true">
                <Icon name={runError.code === 'INFERENCE_CANCELLED' ? 'stop' : 'alert'} size={18} />
              </span>
              <div className="run-error-body">
                <strong>
                  {runError.code === 'INFERENCE_CANCELLED'
                    ? 'Analysis cancelled'
                    : 'The answer did not finish'}
                </strong>
                <p>{runError.message}</p>
                <div className="run-error-actions">
                  {runError.retryable ? (
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={onRetry}
                      disabled={Boolean(activeRun)}
                    >
                      <Icon name="refresh" size={14} />
                      Retry
                    </button>
                  ) : null}
                  <button type="button" className="btn btn-ghost btn-small" onClick={onDismissError}>
                    Dismiss
                  </button>
                  {runError.code ? <span className="meta-chip">{runError.code}</span> : null}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <Composer
        preset={conversation.activePreset}
        question={draft.question}
        onQuestionChange={onDraftQuestionChange}
        images={draft.images}
        onRemoveImage={onRemovePending}
        onAttachImage={onAttachImage}
        onPasteImage={onPasteImage}
        onCaptureScreen={onCaptureScreen}
        onSend={onSend}
        onCancel={onCancel}
        activeHere={activeHere}
        busyElsewhere={busyElsewhere}
        hasConversationImages={hasConversationImages}
        visionStatus={status}
        visionReady={vision.ready}
      />
    </section>
  )
}
