import { Platform } from 'react-native'
import { NativeModule, requireOptionalNativeModule } from 'expo'

export interface ScreenOrbStatus {
  supported: boolean
  overlayPermission: boolean
  orbActive: boolean
  projectionActive: boolean
  overlayResultSupported: boolean
}

export interface OrbOverlayUpdate {
  state: 'loading' | 'streaming' | 'complete' | 'error'
  text?: string
  detail?: string
  sessionId?: string | null
}

export interface ScreenOrbResult extends ScreenOrbStatus {
  cancelled: boolean
  error: string | null
}

export interface PendingScreenScan {
  uri: string
  name: string
  mimeType: string
  size: number
  width?: number
  height?: number
  capturedAt: number
}

interface NativeScreenOrbStatus {
  overlayPermission?: boolean
  orbActive?: boolean
  projectionActive?: boolean
  overlayResultSupported?: boolean
  cancelled?: boolean
  error?: string | null
}

interface RawPendingScan {
  uri?: string
  name?: string
  mimeType?: string
  size?: number
  width?: number
  height?: number
  capturedAt?: number
}

type ScreenOrbEvents = {
  onScreenOrbStateChanged: (payload: NativeScreenOrbStatus) => void
  onScreenScanReady: (payload: Record<string, never>) => void
}

declare class NativeScreenOrbModule extends NativeModule<ScreenOrbEvents> {
  getStatusAsync(): Promise<NativeScreenOrbStatus>
  openOverlaySettingsAsync(): Promise<NativeScreenOrbStatus>
  requestEnableAsync(): Promise<NativeScreenOrbStatus>
  disableAsync(): Promise<NativeScreenOrbStatus>
  consumePendingScanAsync(): Promise<RawPendingScan | null>
  updateResultOverlayAsync?(update: OrbOverlayUpdate): Promise<boolean>
  consumePendingOpenSessionAsync?(): Promise<string | null>
}

const UNSUPPORTED: ScreenOrbStatus = {
  supported: false,
  overlayPermission: false,
  orbActive: false,
  projectionActive: false,
  overlayResultSupported: false
}

const UNSUPPORTED_RESULT: ScreenOrbResult = {
  ...UNSUPPORTED,
  cancelled: true,
  error: 'UNAVAILABLE'
}

let cachedModule: NativeScreenOrbModule | null | undefined

function getNativeScreenOrb(): NativeScreenOrbModule | null {
  if (Platform.OS !== 'android') return null
  if (cachedModule !== undefined) return cachedModule
  try {
    cachedModule = requireOptionalNativeModule<NativeScreenOrbModule>('AuraScreenOrb')
  } catch {
    cachedModule = null
  }
  return cachedModule
}

function toStatus(raw: NativeScreenOrbStatus): ScreenOrbStatus {
  return {
    supported: true,
    overlayPermission: Boolean(raw.overlayPermission),
    orbActive: Boolean(raw.orbActive),
    projectionActive: Boolean(raw.projectionActive),
    overlayResultSupported: Boolean(raw.overlayResultSupported)
  }
}

function toResult(raw: NativeScreenOrbStatus): ScreenOrbResult {
  return {
    ...toStatus(raw),
    cancelled: Boolean(raw.cancelled),
    error: typeof raw.error === 'string' && raw.error.length > 0 ? raw.error : null
  }
}

export function isScreenOrbNativeAvailable(): boolean {
  return Boolean(getNativeScreenOrb())
}

export async function fetchScreenOrbStatus(): Promise<ScreenOrbStatus> {
  const native = getNativeScreenOrb()
  if (!native) return { ...UNSUPPORTED }
  return toStatus(await native.getStatusAsync())
}

export async function openOverlayPermissionSettings(): Promise<ScreenOrbResult> {
  const native = getNativeScreenOrb()
  if (!native) return { ...UNSUPPORTED_RESULT }
  return toResult(await native.openOverlaySettingsAsync())
}

export async function requestEnableScreenOrb(): Promise<ScreenOrbResult> {
  const native = getNativeScreenOrb()
  if (!native) return { ...UNSUPPORTED_RESULT }
  return toResult(await native.requestEnableAsync())
}

export async function disableScreenOrb(): Promise<ScreenOrbResult> {
  const native = getNativeScreenOrb()
  if (!native) return { ...UNSUPPORTED_RESULT }
  return toResult(await native.disableAsync())
}

export function addScreenOrbListeners(
  onState: (status: ScreenOrbStatus) => void,
  onScanReady: () => void
): () => void {
  const native = getNativeScreenOrb()
  if (!native) return () => undefined
  const stateSubscription = native.addListener('onScreenOrbStateChanged', (payload) => {
    onState(toStatus(payload))
  })
  const scanSubscription = native.addListener('onScreenScanReady', () => {
    onScanReady()
  })
  return () => {
    stateSubscription.remove()
    scanSubscription.remove()
  }
}

/**
 * Returns the screenshot captured when the user tapped the Android overlay orb.
 * The native service deletes the pending marker as soon as it is consumed, so a
 * scan runs at most once even if the activity is recreated.
 */
export async function consumePendingScreenScan(): Promise<PendingScreenScan | null> {
  const native = getNativeScreenOrb()
  if (!native) return null
  const raw = await native.consumePendingScanAsync()
  if (!raw || typeof raw.uri !== 'string' || raw.uri.length === 0) return null
  const size = typeof raw.size === 'number' && raw.size > 0 ? raw.size : 0
  const width = typeof raw.width === 'number' && raw.width > 0 ? raw.width : undefined
  const height = typeof raw.height === 'number' && raw.height > 0 ? raw.height : undefined
  const capturedAt = typeof raw.capturedAt === 'number' && raw.capturedAt > 0 ? raw.capturedAt : Date.now()
  return {
    uri: raw.uri,
    name: typeof raw.name === 'string' && raw.name.length > 0 ? raw.name : `screen-${capturedAt}.jpg`,
    mimeType: typeof raw.mimeType === 'string' && raw.mimeType.length > 0 ? raw.mimeType : 'image/jpeg',
    size,
    width,
    height,
    capturedAt
  }
}

/** Updates the native Android result sheet shown over the current app. */
export async function updateScreenOrbOverlay(update: OrbOverlayUpdate): Promise<void> {
  const native = getNativeScreenOrb()
  if (!native || typeof native.updateResultOverlayAsync !== 'function') return
  await native.updateResultOverlayAsync(update)
}

/** Returns a session id requested by the overlay's Open action, at most once. */
export async function consumePendingOpenScreenSession(): Promise<string | null> {
  const native = getNativeScreenOrb()
  if (!native || typeof native.consumePendingOpenSessionAsync !== 'function') return null
  const sessionId = await native.consumePendingOpenSessionAsync()
  return typeof sessionId === 'string' && sessionId.length > 0 ? sessionId : null
}
