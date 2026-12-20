import { useCallback, useEffect, useState } from 'react'
import { AppState } from 'react-native'
import {
  addScreenOrbListeners,
  disableScreenOrb,
  fetchScreenOrbStatus,
  isScreenOrbNativeAvailable,
  openOverlayPermissionSettings,
  requestEnableScreenOrb,
  type ScreenOrbResult
} from '../services/screen-orb'

export type ScreenOrbBusyAction = 'overlay' | 'enable' | 'disable' | null

export interface ScreenOrbController {
  supported: boolean
  overlayPermission: boolean
  orbActive: boolean
  projectionActive: boolean
  overlayResultSupported: boolean
  busy: ScreenOrbBusyAction
  error: string | null
  appActive: boolean
  /** Increments on native orb events and whenever the app returns to foreground. */
  signal: number
  refresh: () => Promise<void>
  openOverlaySettings: () => Promise<void>
  enable: () => Promise<void>
  disable: () => Promise<void>
  clearError: () => void
}

const FRIENDLY_ERRORS: Record<string, string> = {
  OVERLAY_PERMISSION_REQUIRED: 'Allow display over other apps first, then turn the orb on.',
  SETUP_IN_PROGRESS: 'Screen orb setup is already open. Finish that step first.',
  SCREEN_CAPTURE_UNAVAILABLE: 'Screen capture is not available on this phone.',
  UNAVAILABLE: 'Screen orb is not available in this build.'
}

function friendlyError(code: string | null, cancelled: boolean): string | null {
  if (code) {
    if (FRIENDLY_ERRORS[code]) return FRIENDLY_ERRORS[code]
    if (/^[A-Z0-9_]+$/.test(code)) return 'Screen orb could not start. Try again.'
    return code
  }
  if (cancelled) return "Screen capture wasn't allowed. Turn it on when you're ready."
  return null
}

type OrbStatusFields = Pick<
  ScreenOrbController,
  'supported' | 'overlayPermission' | 'orbActive' | 'projectionActive' | 'overlayResultSupported'
>

function initialStatus(): OrbStatusFields {
  return {
    supported: isScreenOrbNativeAvailable(),
    overlayPermission: false,
    orbActive: false,
    projectionActive: false,
    overlayResultSupported: false
  }
}

export function useScreenOrb(): ScreenOrbController {
  const [status, setStatus] = useState(initialStatus)
  const [busy, setBusy] = useState<ScreenOrbBusyAction>(null)
  const [error, setError] = useState<string | null>(null)
  const [appActive, setAppActive] = useState(AppState.currentState === 'active')
  const [signal, setSignal] = useState(0)

  const applyStatus = useCallback((next: OrbStatusFields) => {
    setStatus({
      supported: next.supported,
      overlayPermission: next.overlayPermission,
      orbActive: next.orbActive,
      projectionActive: next.projectionActive,
      overlayResultSupported: next.overlayResultSupported
    })
  }, [])

  const refresh = useCallback(async () => {
    try {
      const next = await fetchScreenOrbStatus()
      applyStatus(next)
    } catch {
      // Keep the last known state; the next foreground refresh will retry.
    }
  }, [applyStatus])

  useEffect(() => {
    void refresh()
    const unsubscribe = addScreenOrbListeners(
      (next) => {
        applyStatus(next)
        setSignal((value) => value + 1)
      },
      () => setSignal((value) => value + 1)
    )
    const subscription = AppState.addEventListener('change', (nextState) => {
      const active = nextState === 'active'
      setAppActive(active)
      if (active) {
        setSignal((value) => value + 1)
        void refresh()
      }
    })
    return () => {
      unsubscribe()
      subscription.remove()
    }
  }, [applyStatus, refresh])

  const runAction = useCallback(
    async (
      action: Exclude<ScreenOrbBusyAction, null>,
      execute: () => Promise<ScreenOrbResult>
    ) => {
      setBusy(action)
      setError(null)
      try {
        const result = await execute()
        applyStatus(result)
        const message = friendlyError(result.error, result.cancelled)
        if (message) setError(message)
      } catch (thrown) {
        const message =
          thrown instanceof Error && thrown.message
            ? thrown.message
            : 'Screen orb could not be updated. Try again.'
        setError(message)
      } finally {
        setBusy(null)
      }
    },
    [applyStatus]
  )

  const openOverlaySettings = useCallback(async () => {
    await runAction('overlay', openOverlayPermissionSettings)
  }, [runAction])

  const enable = useCallback(async () => {
    await runAction('enable', requestEnableScreenOrb)
  }, [runAction])

  const disable = useCallback(async () => {
    await runAction('disable', disableScreenOrb)
  }, [runAction])

  const clearError = useCallback(() => setError(null), [])

  return {
    ...status,
    busy,
    error,
    appActive,
    signal,
    refresh,
    openOverlaySettings,
    enable,
    disable,
    clearError
  }
}
