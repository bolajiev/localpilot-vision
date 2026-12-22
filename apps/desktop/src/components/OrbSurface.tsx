import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Icon } from './Icons'

/**
 * Floating desktop quick-scan orb. Pointer events move the frameless always-on-top
 * window through the main process; a tap without movement starts one screen scan.
 */
export function OrbSurface() {
  useEffect(() => {
    document.title = 'LocalPilot Vision orb'
  }, [])
  const dragRef = useRef<{ x: number; y: number; moved: boolean; active: boolean } | null>(null)
  const [pressed, setPressed] = useState(false)
  const [dragging, setDragging] = useState(false)

  const begin = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { x: event.screenX, y: event.screenY, moved: false, active: true }
    setPressed(true)
    setDragging(false)
    void window.aura.quick.beginOrbDrag()
  }

  const move = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current
    if (!drag?.active) return
    if (!drag.moved && Math.hypot(event.screenX - drag.x, event.screenY - drag.y) > 4) {
      drag.moved = true
      setDragging(true)
    }
  }

  const finish = (event: ReactPointerEvent<HTMLButtonElement>, cancelled = false) => {
    const drag = dragRef.current
    if (!drag?.active) return
    drag.active = false
    setPressed(false)
    setDragging(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    void window.aura.quick.endOrbDrag()
    if (!drag.moved && !cancelled) {
      void window.aura.quick.scan()
    }
  }

  return (
    <div className="orb-surface">
      <button
        type="button"
        className={`scan-orb${pressed ? ' scan-orb-pressed' : ''}${dragging ? ' scan-orb-dragging' : ''}`}
        aria-label="Quick scan this screen with LocalPilot Vision. Drag to move."
        title="Quick scan · drag to move"
        onPointerDown={begin}
        onPointerMove={move}
        onPointerUp={(event) => finish(event)}
        onPointerCancel={(event) => finish(event, true)}
        onContextMenu={(event) => event.preventDefault()}
      >
        <span className="scan-orb-ring" aria-hidden="true" />
        <span className="scan-orb-core" aria-hidden="true">
          <Icon name="scan" size={19} />
        </span>
      </button>
    </div>
  )
}
