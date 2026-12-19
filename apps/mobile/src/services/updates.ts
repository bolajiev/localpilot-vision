import * as Updates from 'expo-updates'

export interface MobileUpdateInfo {
  enabled: boolean
  channel: string | null
  runtimeVersion: string | null
  updateId: string | null
  createdAt: string | null
  isEmbeddedLaunch: boolean
}

export type OtaCheckStatus = 'disabled' | 'up-to-date' | 'downloaded' | 'error'

export interface OtaCheckResult {
  status: OtaCheckStatus
  message: string
  info: MobileUpdateInfo
}

export function getUpdateInfo(): MobileUpdateInfo {
  try {
    return {
      enabled: Boolean(Updates.isEnabled),
      channel: Updates.channel ?? null,
      runtimeVersion: Updates.runtimeVersion ?? null,
      updateId: Updates.updateId ?? null,
      createdAt: Updates.createdAt ? Updates.createdAt.toISOString() : null,
      isEmbeddedLaunch: Boolean(Updates.isEmbeddedLaunch)
    }
  } catch {
    return {
      enabled: false,
      channel: null,
      runtimeVersion: null,
      updateId: null,
      createdAt: null,
      isEmbeddedLaunch: true
    }
  }
}

/**
 * Manual EAS Update check (JS/UI-only over-the-air update).
 * Downloads the new bundle but waits for an explicit reload so an analysis is
 * never interrupted. App documents (including the cached QVAC model) stay.
 */
export async function checkForOtaUpdate(
  onStatus?: (status: 'checking' | 'downloading') => void
): Promise<OtaCheckResult> {
  const info = getUpdateInfo()
  if (!info.enabled) {
    return {
      status: 'disabled',
      message:
        'Over-the-air updates are not configured in this build. EAS builds with an update channel receive JS updates automatically.',
      info
    }
  }
  try {
    onStatus?.('checking')
    const check = await Updates.checkForUpdateAsync()
    if (!check.isAvailable) {
      return { status: 'up-to-date', message: 'You are running the latest update.', info }
    }
    onStatus?.('downloading')
    const fetched = await Updates.fetchUpdateAsync()
    if (!fetched.isNew) {
      return { status: 'up-to-date', message: 'You are running the latest update.', info }
    }
    return {
      status: 'downloaded',
      message:
        'A new update was downloaded. Reload to apply it — your conversations and cached VisionPsy2 model are kept.',
      info: getUpdateInfo()
    }
  } catch (error) {
    return {
      status: 'error',
      message: error instanceof Error ? error.message : 'Could not check for updates. Check your connection and try again.',
      info
    }
  }
}

export async function reloadAfterUpdate(): Promise<void> {
  if (!Updates.isEnabled) return
  await Updates.reloadAsync()
}
