import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { SnipState } from '../../electron/shared/ipc'

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export function SnipOverlay() {
  const [snip, setSnip] = useState<SnipState | null>(null)
  const [drag, setDrag] = useState<{ startX: number; startY: number } | null>(null)
  const [rect, setRect] = useState<Rect | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const busyRef = useRef(false)

  const load = useCallback(() => {
    void window.aura.helper
      .getSnip()
      .then((next) => {
        setSnip(next)
        setRect(null)
        setDrag(null)
        busyRef.current = false
      })
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    load()
    window.addEventListener('focus', load)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        void window.aura.helper.cancelSnip()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('focus', load)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [load])

  const pointFromEvent = (event: ReactPointerEvent<HTMLDivElement>) => {
    const bounds = rootRef.current?.getBoundingClientRect()
    const left = bounds?.left ?? 0
    const top = bounds?.top ?? 0
    return {
      x: Math.max(0, Math.min(window.innerWidth, event.clientX - left)),
      y: Math.max(0, Math.min(window.innerHeight, event.clientY - top))
    }
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!snip || busyRef.current || event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    const point = pointFromEvent(event)
    setDrag({ startX: point.x, startY: point.y })
    setRect({ x: point.x, y: point.y, width: 0, height: 0 })
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag) return
    const point = pointFromEvent(event)
    const x = Math.min(drag.startX, point.x)
    const y = Math.min(drag.startY, point.y)
    const width = Math.abs(point.x - drag.startX)
    const height = Math.abs(point.y - drag.startY)
    setRect({ x, y, width, height })
  }

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    const point = pointFromEvent(event)
    const x = Math.min(drag.startX, point.x)
    const y = Math.min(drag.startY, point.y)
    const width = Math.abs(point.x - drag.startX)
    const height = Math.abs(point.y - drag.startY)
    setDrag(null)
    if (width < 8 || height < 8) {
      setRect(null)
      return
    }
    busyRef.current = true
    const finalRect = { x, y, width, height }
    setRect(finalRect)
    void window.aura.helper
      .finishSnip(finalRect)
      .catch(() => {
        busyRef.current = false
        setRect(null)
      })
  }

  if (!snip) {
    return <div className="snip-root snip-empty" />
  }

  const activeRect = rect && rect.width >= 1 && rect.height >= 1 ? rect : null
  return (
    <div
      ref={rootRef}
      className="snip-root"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={() => {
        setDrag(null)
        setRect(null)
      }}
      onContextMenu={(event) => {
        event.preventDefault()
        void window.aura.helper.cancelSnip()
      }}
    >
      <img
        className="snip-screen"
        src={snip.imageDataUrl}
        alt=""
        draggable={false}
        style={{ width: `${snip.displayWidth}px`, height: `${snip.displayHeight}px` }}
      />
      <div className={`snip-dim${activeRect ? ' is-selecting' : ''}`} />
      {activeRect ? (
        <div
          className="snip-selection"
          style={{
            left: activeRect.x,
            top: activeRect.y,
            width: activeRect.width,
            height: activeRect.height,
            backgroundImage: `url(${snip.imageDataUrl})`,
            backgroundSize: `${snip.displayWidth}px ${snip.displayHeight}px`,
            backgroundPosition: `${-activeRect.x}px ${-activeRect.y}px`
          }}
        >
          <span className="snip-size">
            {Math.round(activeRect.width)} × {Math.round(activeRect.height)}
          </span>
        </div>
      ) : null}
      <div className="snip-hint" role="status">
        Drag to select an area
        <span>Esc to cancel</span>
      </div>
    </div>
  )
}
