import { desktopCapturer, screen } from 'electron'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { AuraError } from '@aura/core'
import { MAX_ATTACHMENT_BYTES } from '@aura/schemas'
import type { CaptureResult, ScreenSource } from '../shared/ipc'
import { authorizePath } from './file-access'
import { ensureDir, tempDir } from './store'

function isCaptureSourceId(sourceId: string): boolean {
  return typeof sourceId === 'string' && sourceId.length > 0 && sourceId.length <= 200
}

export async function listCaptureSources(): Promise<ScreenSource[]> {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: { width: 360, height: 220 },
      fetchWindowIcons: false
    })
    return sources
      .filter((source) => !source.thumbnail.isEmpty())
      .slice(0, 40)
      .map((source) => ({
        id: source.id,
        name: source.name || 'Untitled source',
        type: source.id.startsWith('screen:') ? ('screen' as const) : ('window' as const),
        thumbnailDataUrl: source.thumbnail.toDataURL()
      }))
  } catch (error) {
    throw new AuraError(
      'UNSUPPORTED_PLATFORM',
      error instanceof Error ? error.message : String(error),
      'Screen capture is not available right now. Check your display or screen-recording permission and try again.',
      { cause: error }
    )
  }
}

export async function saveCaptureSource(sourceId: string): Promise<CaptureResult> {
  if (!isCaptureSourceId(sourceId)) {
    throw new AuraError('VALIDATION_FAILED', 'Invalid capture source id', 'Choose a screen or window to capture.')
  }
  const display = screen.getPrimaryDisplay()
  const scale = display.scaleFactor || 1
  const width = Math.min(3840, Math.max(1280, Math.round(display.size.width * scale)))
  const height = Math.min(2160, Math.max(720, Math.round(display.size.height * scale)))

  let source
  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: { width, height },
      fetchWindowIcons: false
    })
    source = sources.find((candidate) => candidate.id === sourceId)
  } catch (error) {
    throw new AuraError(
      'UNSUPPORTED_PLATFORM',
      error instanceof Error ? error.message : String(error),
      'Screen capture is not available right now. Check your display or screen-recording permission and try again.',
      { cause: error }
    )
  }
  if (!source || source.thumbnail.isEmpty()) {
    throw new AuraError('NOT_FOUND', 'Capture source produced no image', 'That screen or window could not be captured. Pick another source.')
  }
  const png = source.thumbnail.toPNG()
  if (png.length <= 0) {
    throw new AuraError('INVALID_IMAGE', 'Capture produced an empty image', 'The capture came back empty. Please try again.')
  }
  if (png.length > MAX_ATTACHMENT_BYTES) {
    throw new AuraError('ATTACHMENT_TOO_LARGE', 'Capture exceeds the attachment size limit', 'That capture is too large. Try capturing a single window instead.')
  }
  ensureDir(tempDir())
  const filePath = resolve(tempDir(), `capture-${crypto.randomUUID()}.png`)
  writeFileSync(filePath, png, { mode: 0o600 })
  authorizePath(filePath)
  const size = source.thumbnail.getSize()
  return {
    path: filePath,
    name: `Screen capture — ${source.name || 'selected source'}`.slice(0, 180),
    size: png.length,
    mimeType: 'image/png',
    dataUrl: source.thumbnail.toDataURL(),
    width: size.width,
    height: size.height,
    capturedAt: new Date().toISOString()
  }
}
