import { useState } from 'react'
import { describeSafeAction } from '@aura/core'
import type { Attachment, Message } from '@aura/schemas'
import {
  extractSuggestedCommands,
  formatBytes,
  formatClock,
  formatDuration
} from '../lib/format'
import type { SafeActionRequest } from '../types'
import { ApertureMark, Icon } from './Icons'

interface MessageItemProps {
  message: Message
  attachmentMap: Record<string, Attachment>
  imageUrls: Record<string, string>
  onSaveEdit: (content: string) => void
  onSafeAction: (request: SafeActionRequest) => void
  onShareAttachment: (attachment: Attachment) => void
  onDownloadAttachment: (attachment: Attachment) => void
  sharingId: string | null
  downloadingId: string | null
}

function previewText(text: string, limit = 180): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > limit ? `${clean.slice(0, limit - 1)}…` : clean
}

export function MessageItem({
  message,
  attachmentMap,
  imageUrls,
  onSaveEdit,
  onSafeAction,
  onShareAttachment,
  onDownloadAttachment,
  sharingId,
  downloadingId
}: MessageItemProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(message.content)
  const [showOriginal, setShowOriginal] = useState(false)
  const isAssistant = message.role === 'assistant'
  const attachmentIds = message.attachmentIds ?? []
  const commands = isAssistant ? extractSuggestedCommands(message.content) : []
  const wasEdited =
    isAssistant && Boolean(message.editedAt) && message.originalContent !== message.content

  const startEditing = () => {
    setDraft(message.content)
    setEditing(true)
  }

  const saveEdit = () => {
    const content = draft.trim()
    if (!content) return
    if (content !== message.content) onSaveEdit(content)
    setEditing(false)
  }

  const requestCopy = () => {
    onSafeAction({
      action: 'copy_text',
      label: 'Copy text',
      description: describeSafeAction('copy_text').description,
      preview: previewText(message.content),
      payload: message.content
    })
  }

  const requestNote = () => {
    onSafeAction({
      action: 'save_note',
      label: 'Save LocalPilot Vision note',
      description: describeSafeAction('save_note').description,
      preview: previewText(message.content),
      payload: message.content,
      title: 'LocalPilot Vision answer'
    })
  }

  const requestCopyCommand = (command: string) => {
    onSafeAction({
      action: 'copy_suggested_command',
      label: 'Copy suggested command',
      description: `${describeSafeAction('copy_suggested_command').description} It will not be executed.`,
      preview: command,
      payload: command
    })
  }

  return (
    <article
      className={`lp-msg ${isAssistant ? 'lp-msg-assistant' : 'lp-msg-user'}`}
      aria-label={isAssistant ? 'LocalPilot Vision answer' : 'Your instruction'}
    >
      <header className="lp-msg-head">
        {isAssistant ? (
          <>
            <span className="lp-msg-mark" aria-hidden="true">
              <ApertureMark size={21} />
            </span>
            <span className="lp-msg-author">LocalPilot Vision</span>
            <span className="lp-msg-local-seal">
              <Icon name="lock" size={11} />
              Local
            </span>
            {message.modelId ? <span className="lp-msg-meta">{message.modelId}</span> : null}
            {typeof message.durationMs === 'number' ? (
              <span className="lp-msg-meta" title="Time spent analysing locally">
                {formatDuration(message.durationMs)}
              </span>
            ) : null}
            {wasEdited ? <span className="lp-msg-edited">Edited · original kept</span> : null}
          </>
        ) : (
          <span className="lp-msg-kicker">You asked</span>
        )}
        <time className="lp-msg-time" dateTime={message.createdAt} title={new Date(message.createdAt).toLocaleString()}>
          {formatClock(message.createdAt)}
        </time>
      </header>

      {!isAssistant && attachmentIds.length > 0 ? (
        <div className="lp-attachments">
          {attachmentIds.map((id) => {
            const attachment = attachmentMap[id]
            if (!attachment) {
              return (
                <div key={id} className="lp-attachment-note">
                  <Icon name="image" size={18} />
                  <span>
                    <strong>Image not on this device</strong>
                    It stays on the device that added it unless that device shares it.
                  </span>
                </div>
              )
            }
            const url = imageUrls[attachment.id]
            if (attachment.localUri) {
              if (url === undefined) {
                return (
                  <div key={id} className="lp-attachment-note">
                    <Icon name="image" size={18} />
                    <span>Loading image preview…</span>
                  </div>
                )
              }
              if (url === '') {
                return (
                  <div key={id} className="lp-attachment-note">
                    <Icon name="alert" size={18} />
                    <span>
                      <strong>Image file is missing</strong>
                      {attachment.filename}
                    </span>
                  </div>
                )
              }
              return (
                <figure key={id} className="lp-attachment">
                  <img
                    src={url}
                    alt={`Attached image: ${attachment.filename}`}
                    loading="lazy"
                    draggable={false}
                  />
                  <figcaption>
                    <span className="lp-attachment-name" title={attachment.filename}>
                      {attachment.filename}
                    </span>
                    <span className="lp-attachment-meta">{formatBytes(attachment.fileSize)}</span>
                    {attachment.sharedAcrossDevices ? (
                      <span className="lp-attachment-shared">
                        <Icon name="cloud" size={12} /> Shared
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="lp-text-action"
                        onClick={() => onShareAttachment(attachment)}
                        disabled={sharingId === attachment.id}
                      >
                        <Icon name="share" size={13} />
                        {sharingId === attachment.id ? 'Sharing…' : 'Share image…'}
                      </button>
                    )}
                  </figcaption>
                </figure>
              )
            }
            if (attachment.sharedAcrossDevices && attachment.storagePath) {
              return (
                <div key={id} className="lp-attachment-note lp-attachment-remote">
                  <Icon name="download" size={18} />
                  <span>
                    <strong>{attachment.filename}</strong>
                    Shared from another device · {formatBytes(attachment.fileSize)}. Not downloaded to this computer
                    yet.
                  </span>
                  <button
                    type="button"
                    className="lp-quiet-btn"
                    onClick={() => onDownloadAttachment(attachment)}
                    disabled={downloadingId === attachment.id}
                  >
                    {downloadingId === attachment.id ? 'Downloading…' : 'Download image'}
                  </button>
                </div>
              )
            }
            return (
              <div key={id} className="lp-attachment-note">
                <Icon name="lock" size={18} />
                <span>
                  <strong>{attachment.filename}</strong>
                  Image stays on the device that added it. Share it from that device to open it here.
                </span>
              </div>
            )
          })}
        </div>
      ) : null}

      {editing ? (
        <div className="lp-edit-box">
          <label htmlFor={`edit-${message.id}`} className="sr-only">
            Edit answer text
          </label>
          <textarea
            id={`edit-${message.id}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={Math.min(12, Math.max(4, draft.split('\n').length + 1))}
            autoFocus
          />
          <p className="lp-edit-note">
            Editing changes the text on this device now. The original model output stays attached to this
            message for review.
          </p>
          <div className="lp-edit-actions">
            <button type="button" className="lp-quiet-btn" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="lp-solid-btn"
              onClick={saveEdit}
              disabled={!draft.trim() || draft.trim() === message.content}
            >
              Save edit
            </button>
          </div>
        </div>
      ) : isAssistant ? (
        <div className="lp-answer-text">{message.content}</div>
      ) : (
        <div className="lp-instruction-text">{message.content}</div>
      )}

      {wasEdited ? (
        <div className="lp-original">
          <button
            type="button"
            className="lp-link-btn"
            aria-expanded={showOriginal}
            onClick={() => setShowOriginal((value) => !value)}
          >
            <Icon name="eye" size={14} />
            {showOriginal ? 'Hide original model output' : 'View original model output'}
          </button>
          {showOriginal ? <pre className="lp-original-text">{message.originalContent}</pre> : null}
        </div>
      ) : null}

      {isAssistant && commands.length > 0 && !editing ? (
        <div className="lp-command" aria-label="Suggested commands">
          <div className="lp-command-head">
            <Icon name="terminal" size={15} />
            <span>Suggested command · copied only, never run</span>
          </div>
          {commands.map((command, index) => (
            <div key={`${command}-${index}`} className="lp-command-row">
              <code>{command}</code>
              <button
                type="button"
                className="lp-quiet-btn lp-quiet-small"
                onClick={() => requestCopyCommand(command)}
              >
                <Icon name="copy" size={13} />
                Copy command…
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {isAssistant && !editing ? (
        <footer className="lp-msg-actions">
          <button type="button" className="lp-text-action" onClick={requestCopy}>
            <Icon name="copy" size={14} /> Copy
          </button>
          <button type="button" className="lp-text-action" onClick={requestNote}>
            <Icon name="note" size={14} /> Save note
          </button>
          <button type="button" className="lp-text-action" onClick={startEditing}>
            <Icon name="pencil" size={14} /> Edit answer
          </button>
          {wasEdited ? (
            <span className="lp-msg-note">
              Original preserved{message.editedAt ? ` · ${formatClock(message.editedAt)}` : ''}
            </span>
          ) : null}
        </footer>
      ) : null}
    </article>
  )
}
