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
import { ImagePreviewDialog } from './ImagePreviewDialog'

interface MessageItemProps {
  message: Message
  attachmentMap: Record<string, Attachment>
  imageUrls: Record<string, string>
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
  onSafeAction,
  onShareAttachment,
  onDownloadAttachment,
  sharingId,
  downloadingId
}: MessageItemProps) {
  const [showOriginal, setShowOriginal] = useState(false)
  const [preview, setPreview] = useState<{ src: string; title: string } | null>(null)
  const isAssistant = message.role === 'assistant'
  const attachmentIds = message.attachmentIds ?? []
  const commands = isAssistant ? extractSuggestedCommands(message.content) : []
  const wasEdited =
    isAssistant && Boolean(message.editedAt) && message.originalContent !== message.content
  const localMeta = [
    message.modelId,
    typeof message.durationMs === 'number' ? formatDuration(message.durationMs) : null
  ]
    .filter(Boolean)
    .join(' · ')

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
      className={`v2-msg ${isAssistant ? 'v2-msg-assistant' : 'v2-msg-user'}`}
      aria-label={isAssistant ? 'LocalPilot Vision answer' : 'Your instruction'}
    >
      {!isAssistant && attachmentIds.length > 0 ? (
        <div className="v2-msg-attachments">
          {attachmentIds.map((id) => {
            const attachment = attachmentMap[id]
            if (!attachment) {
              return (
                <div key={id} className="v2-attachment-note">
                  <Icon name="image" size={17} />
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
                  <div key={id} className="v2-attachment-note">
                    <Icon name="image" size={17} />
                    <span>Loading image preview…</span>
                  </div>
                )
              }
              if (url === '') {
                return (
                  <div key={id} className="v2-attachment-note">
                    <Icon name="alert" size={17} />
                    <span>
                      <strong>Image file is missing</strong>
                      {attachment.filename}
                    </span>
                  </div>
                )
              }
              return (
                <figure key={id} className="v2-msg-image">
                  <button
                    type="button"
                    className="v2-msg-image-open"
                    aria-label={`Preview image: ${attachment.filename}`}
                    onClick={() => setPreview({ src: url, title: attachment.filename })}
                  >
                    <img
                      src={url}
                      alt={`Attached image: ${attachment.filename}`}
                      loading="lazy"
                      draggable={false}
                    />
                  </button>
                  {!attachment.sharedAcrossDevices ? (
                    <button
                      type="button"
                      className="v2-msg-image-share"
                      aria-label={`Share image ${attachment.filename}`}
                      title={`Share ${attachment.filename} (${formatBytes(attachment.fileSize)})`}
                      onClick={() => onShareAttachment(attachment)}
                      disabled={sharingId === attachment.id}
                    >
                      <Icon name="share" size={14} />
                    </button>
                  ) : null}
                  <figcaption className="sr-only">
                    {attachment.filename}
                    {attachment.sharedAcrossDevices ? ' · Shared' : ''}
                  </figcaption>
                </figure>
              )
            }
            if (attachment.sharedAcrossDevices && attachment.storagePath) {
              return (
                <div key={id} className="v2-attachment-note">
                  <Icon name="download" size={17} />
                  <span>
                    <strong>{attachment.filename}</strong>
                    Shared from another device · {formatBytes(attachment.fileSize)}. Not downloaded to this computer yet.
                  </span>
                  <button
                    type="button"
                    className="v2-pill-btn"
                    onClick={() => onDownloadAttachment(attachment)}
                    disabled={downloadingId === attachment.id}
                  >
                    {downloadingId === attachment.id ? 'Downloading…' : 'Download image'}
                  </button>
                </div>
              )
            }
            return (
              <div key={id} className="v2-attachment-note">
                <Icon name="lock" size={17} />
                <span>
                  <strong>{attachment.filename}</strong>
                  Image stays on the device that added it. Share it from that device to open it here.
                </span>
              </div>
            )
          })}
        </div>
      ) : null}

      {!isAssistant && message.content ? <div className="v2-msg-bubble">{message.content}</div> : null}

      {isAssistant ? (
        <>
          <div className="v2-msg-author-row">
            <ApertureMark size={28} />
            <span className="v2-msg-author">LocalPilot</span>
            <span className="v2-msg-answered" title={localMeta || undefined}>
              Answered on this computer
            </span>
            {wasEdited ? <span className="v2-msg-edited">Edited · original kept</span> : null}
            <time className="sr-only" dateTime={message.createdAt}>
              {formatClock(message.createdAt)}
            </time>
          </div>

          <div className="v2-msg-answer">{message.content}</div>

          {wasEdited ? (
            <div className="v2-original">
              <button
                type="button"
                className="v2-link-btn"
                aria-expanded={showOriginal}
                onClick={() => setShowOriginal((value) => !value)}
              >
                <Icon name="eye" size={14} />
                {showOriginal ? 'Hide original model output' : 'View original model output'}
              </button>
              {showOriginal ? <pre className="v2-original-text">{message.originalContent}</pre> : null}
            </div>
          ) : null}

          {commands.length > 0 ? (
            <div className="v2-command" aria-label="Suggested commands">
              <div className="v2-command-head">
                <Icon name="terminal" size={15} />
                <span>Suggested command · copied only, never run</span>
              </div>
              {commands.map((command, index) => (
                <div key={`${command}-${index}`} className="v2-command-row">
                  <code>{command}</code>
                  <button
                    type="button"
                    className="v2-pill-btn v2-pill-small"
                    onClick={() => requestCopyCommand(command)}
                  >
                    <Icon name="copy" size={13} />
                    Copy command
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <footer className="v2-msg-actions">
            <button type="button" className="v2-pill-btn" onClick={requestCopy}>
              <Icon name="copy" size={16} /> Copy
            </button>
            <button type="button" className="v2-pill-btn" onClick={requestNote}>
              <Icon name="bookmark" size={16} /> Save note
            </button>
          </footer>
        </>
      ) : null}

      {preview ? (
        <ImagePreviewDialog src={preview.src} title={preview.title} onClose={() => setPreview(null)} />
      ) : null}
    </article>
  )
}
