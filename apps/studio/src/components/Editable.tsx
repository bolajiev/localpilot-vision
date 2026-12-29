import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FocusEvent,
  type KeyboardEvent
} from 'react'

interface EditableProps {
  value: string
  onChange: (value: string) => void
  editing?: boolean
  as?: 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'div' | 'strong'
  className?: string
  multiline?: boolean
  ariaLabel?: string
}

/**
 * Click-to-edit text. Commits on blur so typing never fights React, strips
 * pasted formatting, and leaves the DOM untouched during export/preview.
 */
export function Editable({
  value,
  onChange,
  editing = true,
  as: Tag = 'span',
  className,
  multiline = false,
  ariaLabel
}: EditableProps) {
  const ref = useRef<HTMLElement | null>(null)
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || focused) return
    if (el.innerText !== value) el.innerText = value
  }, [value, focused])

  useEffect(() => {
    if (!editing && ref.current && document.activeElement === ref.current) {
      ;(ref.current as HTMLElement).blur()
    }
  }, [editing])

  const commit = (el: HTMLElement) => {
    const raw = (el.innerText ?? '').replace(/\r\n/g, '\n')
    const cleaned = multiline
      ? raw.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
      : raw.replace(/\s+/g, ' ').trim()
    if (cleaned !== value) onChange(cleaned)
    else el.innerText = value
  }

  return (
    <Tag
      ref={ref as never}
      className={className ? `editable ${className}` : 'editable'}
      contentEditable={editing}
      suppressContentEditableWarning
      spellCheck={false}
      role={editing ? 'textbox' : undefined}
      aria-label={editing ? (ariaLabel ?? 'Edit text') : undefined}
      aria-multiline={editing && multiline ? true : undefined}
      data-editable="true"
      onFocus={() => setFocused(true)}
      onBlur={(event: FocusEvent<HTMLElement>) => {
        setFocused(false)
        commit(event.currentTarget)
      }}
      onKeyDown={(event: KeyboardEvent<HTMLElement>) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.currentTarget.innerText = value
          event.currentTarget.blur()
          return
        }
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
          if (!multiline) {
            event.preventDefault()
            event.currentTarget.blur()
          } else if (event.metaKey || event.ctrlKey) {
            event.preventDefault()
            event.currentTarget.blur()
          }
        }
      }}
      onPaste={(event: ClipboardEvent<HTMLElement>) => {
        event.preventDefault()
        const text = event.clipboardData.getData('text/plain')
        const clean = multiline ? text.replace(/\r\n/g, '\n') : text.replace(/\s+/g, ' ')
        document.execCommand('insertText', false, clean)
      }}
    >
      {value}
    </Tag>
  )
}
