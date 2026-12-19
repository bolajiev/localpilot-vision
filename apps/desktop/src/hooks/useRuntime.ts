import { useCallback, useEffect, useState } from 'react'
import type { AppUpdateStatePayload, ModelStatePayload } from '../../electron/shared/ipc'
import { getErrorInfo } from '../lib/format'

export function useModelManager() {
  const [state, setState] = useState<ModelStatePayload | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const off = window.aura.models.onState((next) => {
      if (!active) return
      setState(next)
      if (!next.error) setError(null)
    })
    window.aura.models
      .getState()
      .then((next) => {
        if (active) setState(next)
      })
      .catch(() => undefined)
    return () => {
      active = false
      off()
    }
  }, [])

  const refresh = useCallback(async () => {
    try {
      const next = await window.aura.models.getState()
      setState(next)
    } catch {
      // Status refresh is best-effort.
    }
  }, [])

  const download = useCallback(async (): Promise<boolean> => {
    setError(null)
    try {
      const next = await window.aura.models.download()
      setState(next)
      return next.ready
    } catch (caught) {
      setError(getErrorInfo(caught).message)
      await refresh()
      return false
    }
  }, [refresh])

  const cancel = useCallback(async () => {
    try {
      await window.aura.models.cancel()
    } catch {
      // Cancellation is best-effort; the download promise settles separately.
    }
  }, [])

  return { state, error, refresh, download, cancel }
}

export type ModelsController = ReturnType<typeof useModelManager>

export function useAppUpdates() {
  const [state, setState] = useState<AppUpdateStatePayload | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const off = window.aura.updates.onState((next) => {
      if (active) setState(next)
    })
    window.aura.updates
      .getState()
      .then((next) => {
        if (active) setState(next)
      })
      .catch(() => undefined)
    return () => {
      active = false
      off()
    }
  }, [])

  const check = useCallback(async () => {
    setError(null)
    try {
      const next = await window.aura.updates.check()
      setState(next)
    } catch (caught) {
      setError(getErrorInfo(caught).message)
    }
  }, [])

  const download = useCallback(async () => {
    setError(null)
    try {
      const next = await window.aura.updates.download()
      setState(next)
    } catch (caught) {
      setError(getErrorInfo(caught).message)
    }
  }, [])

  const install = useCallback(async () => {
    setError(null)
    try {
      await window.aura.updates.install()
    } catch (caught) {
      setError(getErrorInfo(caught).message)
    }
  }, [])

  return { state, error, check, download, install }
}

export type AppUpdatesController = ReturnType<typeof useAppUpdates>
