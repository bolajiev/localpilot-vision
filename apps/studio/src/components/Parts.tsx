import type { ReactNode } from 'react'
import { Editable } from './Editable'
import { Icon } from './Icon'
import type { ScreenDef, ScreenDraft } from '../screens'

export interface ScreenCtx {
  edit: boolean
  screen: ScreenDef
  draft: ScreenDraft
  setText: (key: string, value: string) => void
  hidePart: (partId: string) => void
}

export function Part({
  id,
  ctx,
  className,
  children
}: {
  id: string
  ctx: ScreenCtx
  className?: string
  children: ReactNode
}) {
  if (ctx.draft.hidden[id]) return null
  return (
    <div className={`part${className ? ` ${className}` : ''}`} data-part={id}>
      {ctx.edit ? (
        <button
          type="button"
          className="part-remove edit-ui"
          data-export-ignore="true"
          contentEditable={false}
          aria-label={`Remove ${id}`}
          title="Remove component"
          onClick={() => ctx.hidePart(id)}
        >
          <Icon name="close" size={11} />
        </button>
      ) : null}
      {children}
    </div>
  )
}

export function T({
  ctx,
  k,
  as = 'span',
  className,
  multiline = false
}: {
  ctx: ScreenCtx
  k: string
  as?: 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'div' | 'strong'
  className?: string
  multiline?: boolean
}) {
  const value = ctx.draft.texts[k] ?? ctx.screen.texts[k] ?? ''
  return (
    <Editable
      value={value}
      onChange={(next) => ctx.setText(k, next)}
      editing={ctx.edit}
      as={as}
      className={className}
      multiline={multiline}
      ariaLabel={k}
    />
  )
}
