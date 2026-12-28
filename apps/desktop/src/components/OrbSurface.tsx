import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

/**
 * Floating desktop quick-scan orb — the Daylight aperture. A lens disc with an
 * open paper ring, an orange sun and a cobalt arc. Pointer events move the
 * frameless always-on-top window through the main process; a tap without
 * movement starts one screen scan.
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
        <span className="scan-orb-flare" aria-hidden="true" />
        <svg className="scan-orb-glyph" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
          <circle className="orb-disc" cx="32" cy="32" r="27" />
          <path className="orb-beam" d="M32 6v6M32 52v6M6 32h6M52 32h6" />
          <path className="orb-ring-open" d="M45.2 18.4A19 19 0 1 0 50.4 37.2" />
          <path className="orb-arc" d="M21.4 38.2A11.6 11.6 0 0 1 38.4 21.4" />
          <circle className="orb-sun" cx="46.8" cy="18.6" r="6.8" />
        </svg>
      </button>
    </div>
  )
}
