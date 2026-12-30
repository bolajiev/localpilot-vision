import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import type { Attachment, Conversation, Message } from '@aura/schemas'
import type { VisionStatusPayload } from '../../electron/shared/ipc'
import { formatBytes } from '../lib/format'
import type { ActiveRun, Draft, RunErrorState, SafeActionRequest } from '../types'
import { ApertureMark, Icon } from './Icons'
import { MessageItem } from './MessageItem'
import { ImagePreviewDialog } from './ImagePreviewDialog'

export interface SessionSyncInfo {
  configured: boolean
  signedIn: boolean
  syncingConversationId: string | null
  onSyncNow: () => void
  onOpenSettings: () => void
}

export interface SessionViewProps {
  conversation: Conversation
  messages: Message[]
  attachmentMap: Record<string, Attachment>
  imageUrls: Record<string, string>
  draft: Draft
  activeRun: ActiveRun | null
  runError: RunErrorState | null
  visionStatus: VisionStatusPayload | null
  onPrepareVision: () => void
  onDraftQuestionChange: (value: string) => void
  onRemovePending: (id: string) => void
  onAttachImage: () => void
  onPasteImage: (dataUrl: string, filename: string) => void
  onCaptureScreen: () => void
  onSend: () => void
  onRetry: () => void
  onCancel: () => void
  onDismissError: () => void
  onSafeAction: (request: SafeActionRequest) => void
  onShareAttachment: (attachment: Attachment) => void
  onDownloadAttachment: (attachment: Attachment) => void
  sharingId: string | null
  downloadingId: string | null
  sync: SessionSyncInfo
  onContinueOnPhone: () => void
}

function Elapsed({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1000))
  return <span>{seconds}s elapsed</span>
}

export function SessionView({
  conversation,
  messages,
  attachmentMap,
  imageUrls,
  draft,
  activeRun,
  runError,
  visionStatus,
  onPrepareVision,
  onDraftQuestionChange,
  onRemovePending,
  onAttachImage,
  onPasteImage,
  onCaptureScreen,
  onSend,
  onRetry,
  onCancel,
  onDismissError,
  onSafeAction,
  onShareAttachment,
  onDownloadAttachment,
  sharingId,
  downloadingId,
  sync,
  onContinueOnPhone
}: SessionViewProps) {
  const activeHere = activeRun?.conversationId === conversation.id
  const busyElsewhere = Boolean(activeRun) && !activeHere
  const status = visionStatus
  const [followUpOpen, setFollowUpOpen] = useState(false)
  const [preview, setPreview] = useState<{ src: string; title: string } | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)

  const hasConversationImages = messages.some(
    (message) =>
      message.role === 'user' &&
      (message.attachmentIds ?? []).some((id) => Boolean(attachmentMap[id]?.localUri))
  )

  useEffect(() => {
    stickToBottom.current = true
    setFollowUpOpen(false)
  }, [conversation.id])

  useEffect(() => {
    if (activeHere) setFollowUpOpen(false)
  }, [activeHere])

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

  let syncLabel: string
  let syncAction = sync.onSyncNow
  let syncTitle = 'Sync conversation text (images stay local unless shared)'
  let syncDisabled = false
  if (!sync.configured) {
    syncLabel = 'Set up sync'
    syncAction = sync.onOpenSettings
    syncTitle = 'Set up sync in settings'
  } else if (!sync.signedIn) {
    syncLabel = 'Sign in'
    syncAction = sync.onOpenSettings
    syncTitle = 'Sign in to sync sessions'
  } else if (sync.syncingConversationId === conversation.id) {
    syncLabel = 'Syncing…'
    syncDisabled = true
    syncTitle = 'Syncing this session'
  } else {
    syncLabel = 'Sync now'
  }

  const showLoadingStrip = status?.phase === 'loading' && !activeHere
  const showInferringStrip = status?.phase === 'inferring' && !activeHere
  const showErrorStrip = status?.phase === 'error' && Boolean(status.errorCode) && !activeRun

  const canSendFollowUp =
    !activeHere &&
    !busyElsewhere &&
    draft.images.length <= 4 &&
    (draft.question.trim().length > 0 || draft.images.length > 0)

  const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = event.clipboardData?.items
    if (!items) return
    for (const item of items) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile()
        if (!file) continue
        event.preventDefault()
        const reader = new FileReader()
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            onPasteImage(reader.result, file.name || 'pasted-image.png')
          }
        }
        reader.readAsDataURL(file)
        return
      }
    }
  }

  const submitFollowUp = () => {
    if (!canSendFollowUp) return
    onSend()
  }

  const handleFollowUpKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submitFollowUp()
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      setFollowUpOpen(false)
    }
  }

  return (
    <section className="lp-session" aria-label={`Conversation: ${conversation.title}`}>
      <header className="lp-session-head">
        <div className="lp-session-title">
          <span className="lp-eyebrow">Chat</span>
          <h1 title={conversation.title}>{conversation.title}</h1>
        </div>
        <div className="lp-session-actions">
          <button type="button" className="lp-quiet-btn" onClick={onContinueOnPhone}>
            <Icon name="phone" size={15} />
            Send to phone
          </button>
          <button
            type="button"
            className="lp-quiet-btn"
            onClick={syncAction}
            disabled={syncDisabled}
            title={syncTitle}
          >
            <Icon
              name={sync.configured && sync.signedIn ? 'cloud' : 'cloudOff'}
              size={15}
            />
            {syncLabel}
          </button>
        </div>
      </header>

      {showLoadingStrip ? (
        <p className="lp-inline-status" role="status">
          <span className="spinner spinner-small" aria-hidden="true" />
          {status?.message || 'Loading the vision model locally…'}
        </p>
      ) : null}
      {showInferringStrip ? (
        <p className="lp-inline-status" role="status">
          <span className="spinner spinner-small" aria-hidden="true" />
          {status?.message || 'Analysing locally…'}
        </p>
      ) : null}
      {showErrorStrip ? (
        <div className="lp-inline-error" role="alert">
          <Icon name="alert" size={16} />
          <span>{status?.message}</span>
          <button
            type="button"
            className="lp-quiet-btn"
            onClick={onPrepareVision}
            disabled={status?.phase === 'loading'}
          >
            Retry loading
          </button>
        </div>
      ) : null}

      <div className="lp-session-scroll" ref={scrollRef} onScroll={handleScroll}>
        <div className="lp-session-body">
          {messages.map((message) => (
            <MessageItem
              key={message.id}
              message={message}
              attachmentMap={attachmentMap}
              imageUrls={imageUrls}
              onSafeAction={onSafeAction}
              onShareAttachment={onShareAttachment}
              onDownloadAttachment={onDownloadAttachment}
              sharingId={sharingId}
              downloadingId={downloadingId}
            />
          ))}

          {activeHere && activeRun ? (
            <article className="lp-msg lp-msg-assistant lp-msg-live" aria-live="polite">
              <header className="lp-msg-head">
                <span className="lp-msg-mark" aria-hidden="true">
                  <ApertureMark size={19} />
                </span>
                <span className="lp-msg-author">LocalPilot Vision</span>
                <span className="lp-msg-meta lp-live-status">
                  <span className="spinner spinner-small" aria-hidden="true" />
                  {status?.phase === 'loading'
                    ? 'Getting ready'
                    : activeRun.text
                      ? 'Writing the answer locally'
                      : 'Understanding image'}
                </span>
              </header>
              {activeRun.text ? (
                <div className="lp-answer-text">{activeRun.text}</div>
              ) : (
                <div className="lp-waiting" role="status">
                  <strong>
                    {status?.phase === 'loading'
                      ? status?.message || 'Loading the local model…'
                      : 'Understanding the image locally…'}
                  </strong>
                  {status?.phase === 'loading' &&
                  typeof status.progress === 'number' &&
                  status.progress > 0 &&
                  status.progress < 100 ? (
                    <div className="lp-progress" aria-label="Model loading progress">
                      <div className="progress">
                        <div
                          className="progress-fill"
                          style={{ width: `${Math.max(0, Math.min(100, status.progress))}%` }}
                        />
                      </div>
                      <span>{Math.round(status.progress)}%</span>
                    </div>
                  ) : null}
                </div>
              )}
              <div className="lp-live-bar">
                <span className="lp-live-meta">
                  <Elapsed startedAt={activeRun.startedAt} /> · Runs on this computer
                </span>
                <button type="button" className="lp-quiet-btn" onClick={onCancel}>
                  <Icon name="stop" size={14} />
                  Stop
                </button>
              </div>
            </article>
          ) : null}

          {runError && !activeHere ? (
            <div className="lp-error-block" role="alert">
              <div className="lp-error-head">
                <Icon name={runError.code === 'INFERENCE_CANCELLED' ? 'stop' : 'alert'} size={18} />
                <strong>
                  {runError.code === 'INFERENCE_CANCELLED' ? 'Analysis cancelled' : 'Task did not finish'}
                </strong>
              </div>
              <p>{runError.message}</p>
              <div className="lp-error-actions">
                {runError.retryable ? (
                  <button type="button" className="lp-quiet-btn" onClick={onRetry} disabled={Boolean(activeRun)}>
                    <Icon name="refresh" size={14} />
                    Try again
                  </button>
                ) : null}
                <button type="button" className="lp-quiet-btn" onClick={onDismissError}>
                  Dismiss
                </button>
                {runError.code ? <span className="lp-error-code">{runError.code}</span> : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {!activeHere && !followUpOpen ? (
        <div className="lp-session-foot">
          <button
            type="button"
            className="lp-followup-trigger"
            onClick={() => setFollowUpOpen(true)}
            disabled={busyElsewhere}
            title={busyElsewhere ? 'Another analysis is finishing.' : undefined}
          >
            <span className="lp-followup-plus" aria-hidden="true">
              <Icon name="plus" size={15} />
            </span>
            Follow up on this capture
          </button>
          <span className="lp-foot-note">Saved in History on this computer</span>
        </div>
      ) : null}

      {!activeHere && followUpOpen ? (
        <form
          className="lp-followup"
          onSubmit={(event) => {
            event.preventDefault()
            submitFollowUp()
          }}
        >
          {draft.images.length > 0 ? (
            <div className="lp-pending-row" aria-label="Images ready to attach">
              {draft.images.map((image) => (
                <div key={image.id} className="lp-pending-chip">
                  <button
                    type="button"
                    className="lp-pending-open"
                    aria-label={`Preview ${image.name}`}
                    onClick={() => setPreview({ src: image.dataUrl, title: image.name })}
                  >
                    <img src={image.dataUrl} alt="" draggable={false} />
                  </button>
                  <span className="lp-pending-name" title={image.name}>
                    {image.name}
                  </span>
                  <span className="lp-pending-meta">{formatBytes(image.size)}</span>
                  <button
                    type="button"
                    className="lp-icon-btn"
                    aria-label={`Remove ${image.name}`}
                    onClick={() => onRemovePending(image.id)}
                  >
                    <Icon name="close" size={14} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          <label htmlFor={`followup-${conversation.id}`} className="sr-only">
            Ask a follow-up about this capture
          </label>
          <textarea
            id={`followup-${conversation.id}`}
            value={draft.question}
            onChange={(event) => onDraftQuestionChange(event.target.value)}
            onKeyDown={handleFollowUpKeyDown}
            onPaste={handlePaste}
            placeholder="Ask a follow-up about this capture…"
            rows={2}
            maxLength={4000}
            disabled={busyElsewhere}
            autoFocus
          />
          <div className="lp-followup-actions">
            <div className="lp-followup-tools">
              <button
                type="button"
                className="lp-quiet-btn"
                onClick={onAttachImage}
                disabled={busyElsewhere || draft.images.length >= 4}
              >
                <Icon name="paperclip" size={14} />
                Add image
              </button>
              <button
                type="button"
                className="lp-quiet-btn"
                onClick={onCaptureScreen}
                disabled={busyElsewhere || draft.images.length >= 4}
              >
                <Icon name="screen" size={14} />
                Capture screen
              </button>
              {hasConversationImages ? (
                <span className="lp-foot-note">Reuses this capture by default</span>
              ) : null}
              {busyElsewhere ? (
                <span className="lp-foot-note">Another analysis is finishing.</span>
              ) : null}
            </div>
            <div className="lp-followup-submit">
              <button
                type="button"
                className="lp-text-action"
                onClick={() => setFollowUpOpen(false)}
                disabled={busyElsewhere}
              >
                Cancel
              </button>
              <button type="submit" className="lp-solid-btn" disabled={!canSendFollowUp}>
                <Icon name="send" size={14} />
                Send
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {preview ? (
        <ImagePreviewDialog src={preview.src} title={preview.title} onClose={() => setPreview(null)} />
      ) : null}
    </section>
  )
}
