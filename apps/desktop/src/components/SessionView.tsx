import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import type { Attachment, Conversation, Message } from '@aura/schemas'
import type { VisionStatusPayload } from '../../electron/shared/ipc'
import { formatBytes } from '../lib/format'
import type { ActiveRun, Draft, RunErrorState, SafeActionRequest } from '../types'
import { ApertureMark, Icon } from './Icons'
import { ImagePreviewDialog } from './ImagePreviewDialog'
import { MessageItem } from './MessageItem'

export interface SessionViewProps {
  conversation: Conversation
  messages: Message[]
  attachmentMap: Record<string, Attachment>
  imageUrls: Record<string, string>
  draft: Draft
  activeRun: ActiveRun | null
  runError: RunErrorState | null
  visionStatus: VisionStatusPayload | null
  onDraftQuestionChange: (value: string) => void
  onRemovePending: (id: string) => void
  onAttachImage: () => void
  onPasteImage: (dataUrl: string, filename: string) => void
  onSend: () => void
  onRetry: () => void
  onCancel: () => void
  onDismissError: () => void
  onSafeAction: (request: SafeActionRequest) => void
  onShareAttachment: (attachment: Attachment) => void
  onDownloadAttachment: (attachment: Attachment) => void
  sharingId: string | null
  downloadingId: string | null
}

function Elapsed({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1000))
  return <span>{seconds}s</span>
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
  onDraftQuestionChange,
  onRemovePending,
  onAttachImage,
  onPasteImage,
  onSend,
  onRetry,
  onCancel,
  onDismissError,
  onSafeAction,
  onShareAttachment,
  onDownloadAttachment,
  sharingId,
  downloadingId
}: SessionViewProps) {
  const activeHere = activeRun?.conversationId === conversation.id
  const busyElsewhere = Boolean(activeRun) && !activeHere
  const status = visionStatus
  const [preview, setPreview] = useState<{ src: string; title: string } | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)

  useEffect(() => {
    stickToBottom.current = true
    setPreview(null)
  }, [conversation.id])

  useEffect(() => {
    const node = scrollRef.current
    if (!node || !stickToBottom.current) return
    node.scrollTop = node.scrollHeight
  }, [messages.length, activeRun?.text, activeHere, runError])

  const handleScroll = () => {
    const node = scrollRef.current
    if (!node) return
    stickToBottom.current = node.scrollHeight - node.scrollTop - node.clientHeight < 120
  }

  const showLoadingStrip = status?.phase === 'loading' && !activeHere
  const showErrorStrip = status?.phase === 'error' && Boolean(status.errorCode) && !activeRun

  const canSend =
    !activeHere &&
    !busyElsewhere &&
    draft.images.length <= 4 &&
    (draft.question.trim().length > 0 || draft.images.length > 0)

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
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

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      if (canSend) onSend()
    }
  }

  return (
    <section className="v2-session" aria-label={`Conversation: ${conversation.title}`}>
      <div className="v2-chat-scroll" ref={scrollRef} onScroll={handleScroll}>
        <div className="v2-chat-inner">
          {showLoadingStrip ? (
            <p className="v2-inline-status" role="status">
              <span className="spinner spinner-small" aria-hidden="true" />
              {status?.message || 'Getting the local model ready…'}
            </p>
          ) : null}
          {showErrorStrip ? (
            <div className="v2-inline-error" role="alert">
              <Icon name="alert" size={16} />
              <span>{status?.message}</span>
            </div>
          ) : null}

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
            <article className="v2-msg v2-msg-assistant v2-msg-live" aria-live="polite" aria-label="LocalPilot Vision answer">
              <div className="v2-msg-author-row">
                <ApertureMark size={28} />
                <span className="v2-msg-author">LocalPilot</span>
                <span className="v2-msg-answered">
                  {status?.phase === 'loading'
                    ? 'Getting ready…'
                    : activeRun.text
                      ? 'Writing on this computer…'
                      : 'Reading the image…'}
                </span>
              </div>
              {activeRun.text ? (
                <div className="v2-msg-answer">{activeRun.text}</div>
              ) : (
                <div className="v2-waiting" role="status">
                  <span className="spinner spinner-small" aria-hidden="true" />
                  <span>
                    {status?.phase === 'loading'
                      ? status?.message || 'Loading the local model…'
                      : 'Understanding the image locally…'}
                  </span>
                </div>
              )}
              <div className="v2-live-bar">
                <span className="v2-live-meta">
                  <Elapsed startedAt={activeRun.startedAt} /> · Runs on this computer
                </span>
                <button type="button" className="v2-pill-btn" onClick={onCancel}>
                  <Icon name="stop" size={13} />
                  Stop
                </button>
              </div>
            </article>
          ) : null}

          {runError && !activeHere ? (
            <div className="v2-error-card" role="alert">
              <div className="v2-error-head">
                <Icon name={runError.code === 'INFERENCE_CANCELLED' ? 'stop' : 'alert'} size={18} />
                <strong>
                  {runError.code === 'INFERENCE_CANCELLED' ? 'Run stopped' : 'Could not finish'}
                </strong>
              </div>
              <p>{runError.message}</p>
              <div className="v2-btn-row">
                {runError.retryable ? (
                  <button type="button" className="v2-pill-btn" onClick={onRetry} disabled={Boolean(activeRun)}>
                    <Icon name="refresh" size={14} />
                    Try again
                  </button>
                ) : null}
                <button type="button" className="v2-pill-btn" onClick={onDismissError}>
                  Dismiss
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="v2-chat-bottom">
        <div className="v2-composer-wrap">
          {draft.images.length > 0 ? (
            <div className="v2-pending-row" aria-label="Images ready to attach">
              {draft.images.map((image) => (
                <div key={image.id} className="v2-pending-chip">
                  <button
                    type="button"
                    className="v2-pending-open"
                    aria-label={`Preview ${image.name}`}
                    onClick={() => setPreview({ src: image.dataUrl, title: image.name })}
                  >
                    <img src={image.dataUrl} alt="" draggable={false} />
                  </button>
                  <span className="v2-pending-name" title={image.name}>
                    {image.name} · {formatBytes(image.size)}
                  </span>
                  <button
                    type="button"
                    className="v2-pending-remove"
                    aria-label={`Remove ${image.name}`}
                    onClick={() => onRemovePending(image.id)}
                  >
                    <Icon name="close" size={13} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          <form
            className="v2-composer"
            onSubmit={(event) => {
              event.preventDefault()
              if (canSend) onSend()
            }}
          >
            <button
              type="button"
              className="v2-composer-plus"
              aria-label="Attach image"
              title="Attach image"
              onClick={onAttachImage}
              disabled={busyElsewhere || draft.images.length >= 4}
            >
              <Icon name="plus" size={20} />
            </button>
            <input
              type="text"
              className="v2-composer-input"
              aria-label="Ask a follow-up"
              placeholder={busyElsewhere ? 'Another capture is finishing…' : 'Ask a follow-up'}
              value={draft.question}
              onChange={(event) => onDraftQuestionChange(event.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              maxLength={4000}
              disabled={busyElsewhere}
            />
            <button
              type="submit"
              className="v2-composer-send"
              aria-label="Send follow-up"
              disabled={!canSend}
            >
              <Icon name="arrowUp" size={20} />
            </button>
          </form>
        </div>
      </div>

      {preview ? (
        <ImagePreviewDialog src={preview.src} title={preview.title} onClose={() => setPreview(null)} />
      ) : null}
    </section>
  )
}
