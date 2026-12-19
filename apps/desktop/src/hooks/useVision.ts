import { useCallback, useEffect, useState } from 'react'
import type { VisionStatusPayload } from '../../electron/shared/ipc'
import { getErrorInfo } from '../lib/format'

export function useVision() {
  const [status, setStatus] = useState<VisionStatusPayload | null>(null)
  const [ready, setReady] = useState(false)
  const [prepareError, setPrepareError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const off = window.aura.vision.onStatus((next) => {
      if (!active) return
      setStatus(next)
      if (next.phase === 'ready') setReady(true)
      if (next.phase === 'error' && next.errorCode) setPrepareError(next.message)
    })
    window.aura.vision
      .getStatus()
      .then((result) => {
        if (!active) return
        setStatus(result.status)
        setReady(result.ready)
      })
      .catch(() => undefined)
    return () => {
      active = false
      off()
    }
  }, [])

  const refresh = useCallback(async () => {
    try {
      const result = await window.aura.vision.getStatus()
      setStatus(result.status)
      setReady(result.ready)
    } catch {
      // Status refresh is best-effort.
    }
  }, [])

  const prepare = useCallback(async (): Promise<boolean> => {
    setPrepareError(null)
    try {
      const next = await window.aura.vision.prepare()
      setStatus(next)
      setReady(true)
      return true
    } catch (error) {
      const info = getErrorInfo(error)
      setPrepareError(info.message)
      await refresh()
      return false
    }
  }, [refresh])

  return { status, ready, prepare, prepareError, refresh }
}

export type VisionController = ReturnType<typeof useVision>
