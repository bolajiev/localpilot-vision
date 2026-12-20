import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react'
import { CAPABILITIES } from '@aura/core'
import type { CapabilityPreset } from '@aura/schemas'
import type { VisionStatusPayload } from '../../electron/shared/ipc'
import { formatBytes } from '../lib/format'
import type { PendingImage } from '../types'
import { Icon } from './Icons'

interface ComposerProps {
  preset: CapabilityPreset
  question: string
  onQuestionChange: (value: string) => void
  images: PendingImage[]
  onRemoveImage: (id: string) => void
  onAttachImage: () => void
  onPasteImage: (dataUrl: string, filename: string) => void
  onCaptureScreen?: () => void
  onObserveScreen?: () => void
  observingScreen?: boolean
  onSend: () => void
  onCancel: () => void
  activeHere: boolean
  busyElsewhere: boolean
  hasConversationImages: boolean
  hasExternalImage?: boolean
  externalImageLabel?: string
  placeholderOverride?: string
  inputLabel?: string
  visionStatus: VisionStatusPayload | null
  visionReady: boolean
}

export function Composer({
  preset,
  question,
  onQuestionChange,
  images,
  onRemoveImage,
  onAttachImage,
  onPasteImage,
  onCaptureScreen,
  onObserveScreen,
  observingScreen = false,
  onSend,
  onCancel,
  activeHere,
  busyElsewhere,
  hasConversationImages,
  hasExternalImage = false,
  externalImageLabel,
  placeholderOverride,
  inputLabel,
  visionStatus,
  visionReady
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const capability = CAPABILITIES[preset]
  const trimmed = question.trim()
  const hasImageSource = images.length > 0 || hasConversationImages || hasExternalImage
  const canSend = (trimmed.length > 0 || images.length > 0 || hasExternalImage) && hasImageSource && !activeHere && !busyElsewhere

  useEffect(() => {
    const node = textareaRef.current
    if (!node) return
    node.style.height = 'auto'
    node.style.height = `${Math.min(190, Math.max(52, node.scrollHeight))}px`
  }, [question])

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      if (canSend) onSend()
    }
  }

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

  const statusLine = activeHere
    ? visionStatus?.phase === 'loading'
      ? 'Model is loading locally — analysis starts as soon as it is ready.'
      : 'Analysing locally. You can cancel while it runs.'
    : busyElsewhere
      ? 'Another analysis is finishing. This conversation can send once it completes.'
      : null

  return (
    <div className="composer-wrap">
      {images.length > 0 ? (
        <div className="pending-row" aria-label="Images ready to send">
          {images.map((image) => (
            <div key={image.id} className="pending-chip">
              <img src={image.dataUrl} alt="" draggable={false} />
              <div className="pending-meta">
                <span className="pending-name" title={image.name}>
                  {image.name}
                </span>
                <span className="pending-sub">
                  {image.kind === 'capture' ? 'Screen preview' : image.kind === 'paste' ? 'Pasted' : 'Attached'} ·{' '}
                  {formatBytes(image.size)}
                </span>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Remove ${image.name}`}
                onClick={() => onRemoveImage(image.id)}
                disabled={activeHere}
              >
                <Icon name="close" size={15} />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {images.some((image) => image.kind === 'capture') ? (
        <div className="capture-indicator" role="status">
          <span className="capture-rec-dot" aria-hidden="true" />
          Screen capture preview — nothing is sent until you press Send.
        </div>
      ) : null}

      {hasExternalImage ? (
        <div className="context-attached-strip" role="status">
          <Icon name="scan" size={14} />
          <span>{externalImageLabel ?? 'Current screen context will be used for this request.'}</span>
        </div>
      ) : null}

      <div className={`composer${activeHere ? ' composer-busy' : ''}`}>
        <label htmlFor="aura-composer-input" className="sr-only">
          {inputLabel ?? 'Ask LocalPilot Vision about an image'}
        </label>
        <textarea
          id="aura-composer-input"
          ref={textareaRef}
          value={question}
          onChange={(event) => onQuestionChange(event.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={placeholderOverride ?? capability.placeholder}
          rows={1}
          disabled={activeHere}
          aria-describedby="composer-hint"
        />
        <div className="composer-bar">
          <div className="composer-tools">
            <button
              type="button"
              className="tool-btn"
              onClick={onAttachImage}
              disabled={activeHere || images.length >= 4}
              title="Attach a JPEG, PNG or WebP image (up to 4)"
            >
              <Icon name="paperclip" size={16} />
              <span>Attach image</span>
            </button>
            {onObserveScreen ? (
              <button
                type="button"
                className="tool-btn"
                onClick={onObserveScreen}
                disabled={activeHere || observingScreen}
                title="Observe the current screen and reuse cached context when unchanged"
              >
                <Icon name="scan" size={16} />
                <span>{observingScreen ? 'Observing…' : 'Observe screen'}</span>
              </button>
            ) : onCaptureScreen ? (
              <button
                type="button"
                className="tool-btn"
                onClick={onCaptureScreen}
                disabled={activeHere || images.length >= 4}
                title="Choose a screen or window to capture"
              >
                <Icon name="screen" size={16} />
                <span>Capture screen</span>
              </button>
            ) : null}
            <span className="composer-hint" id="composer-hint">
              {images.length === 0 && hasExternalImage
                ? 'Screen context attached · Enter to send'
                : images.length === 0 && hasConversationImages
                  ? 'Follow-up reuses the latest image in this conversation.'
                  : images.length === 0
                    ? 'Attach or paste an image, or observe your screen.'
                    : images.length >= 4
                      ? 'Maximum of 4 images per question.'
                      : visionReady
                        ? 'Enter to send · Shift+Enter for a new line'
                        : 'Local model loads on first send'}
            </span>
          </div>
          <div className="composer-submit">
            {activeHere ? (
              <button type="button" className="btn btn-secondary" onClick={onCancel}>
                <Icon name="stop" size={15} />
                Stop
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                onClick={onSend}
                disabled={!canSend}
                title={
                  !hasImageSource
                    ? 'Observe the screen or attach an image first'
                    : !trimmed && images.length === 0 && !hasExternalImage
                      ? 'Type an instruction first'
                      : 'Send to local model'
                }
              >
                <Icon name="send" size={16} />
                Send
              </button>
            )}
          </div>
        </div>
      </div>
      {statusLine ? (
        <p className="composer-status" role="status">
          {statusLine}
        </p>
      ) : null}
    </div>
  )
}
