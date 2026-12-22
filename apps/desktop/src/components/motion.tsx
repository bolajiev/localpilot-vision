import type { CSSProperties, ReactNode } from 'react'

/**
 * Calm entrance for content revealed after an action. Motion is expressed in
 * CSS so the OS reduced-motion preference disables it without JS timing.
 */
export function Reveal({
  children,
  delay = 0,
  className = '',
  style
}: {
  children: ReactNode
  delay?: number
  className?: string
  style?: CSSProperties
}) {
  return (
    <div
      className={`lp-reveal${className ? ` ${className}` : ''}`}
      style={{ ...style, animationDelay: `${delay}ms` }}
    >
      {children}
    </div>
  )
}

/** Keyed view wrapper that eases in on navigation instead of snapping. */
export function ScreenView({
  screenKey,
  children,
  className = ''
}: {
  screenKey: string
  children: ReactNode
  className?: string
}) {
  return (
    <div key={screenKey} className={`lp-screen${className ? ` ${className}` : ''}`}>
      {children}
    </div>
  )
}
