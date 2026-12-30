import { desktopCapturer, nativeImage, screen, type NativeImage } from 'electron'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { AuraError } from '@aura/core'
import { MAX_ATTACHMENT_BYTES } from '@aura/schemas'
import type { CaptureResult, ScreenObservation, ScreenSource, ScreenSourceType } from '../shared/ipc'
import { authorizePath, discardTempFile } from './file-access'
import {
  isSignificantScreenChange,
  luminanceSignatureFromBitmap,
  screenDifference,
  SCREEN_THUMB_HEIGHT,
  SCREEN_THUMB_WIDTH
} from './screen-diff'
import { ensureDir, tempDir } from './store'

interface CapturedFrame {
  sourceId: string
  sourceName: string
  sourceType: ScreenSourceType
  thumbnail: NativeImage
  signature: string
  capturedAt: string
}

interface CachedCapture {
  signature: string
  result: CaptureResult
}

const captureCache = new Map<string, CachedCapture>()
let lastObservedSourceId: string | null = null

function isCaptureSourceId(sourceId: string): boolean {
  return typeof sourceId === 'string' && sourceId.length > 0 && sourceId.length <= 200
}

function captureError(error: unknown): AuraError {
  if (error instanceof AuraError) return error
  return new AuraError(
    'UNSUPPORTED_PLATFORM',
    error instanceof Error ? error.message : String(error),
    'Screen capture is not available right now. Check your display or screen-recording permission and try again.',
    { cause: error }
  )
}

function captureBounds(): { width: number; height: number } {
  const display = screen.getPrimaryDisplay()
  const scale = display.scaleFactor || 1
  return {
    width: Math.min(3840, Math.max(1280, Math.round(display.size.width * scale))),
    height: Math.min(2160, Math.max(720, Math.round(display.size.height * scale)))
  }
}

async function captureFrame(sourceId?: string): Promise<CapturedFrame> {
  if (sourceId !== undefined && !isCaptureSourceId(sourceId)) {
    throw new AuraError('VALIDATION_FAILED', 'Invalid capture source id', 'Choose a screen or window to observe.')
  }
  const bounds = captureBounds()
  let sources: Electron.DesktopCapturerSource[]
  try {
    sources = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: bounds,
      fetchWindowIcons: false
    })
  } catch (error) {
    throw captureError(error)
  }

  const requested = sourceId ?? lastObservedSourceId ?? undefined
  let source = requested ? sources.find((candidate) => candidate.id === requested) : undefined
  if (!source && !requested) {
    source = sources.find((candidate) => candidate.id.startsWith('screen:')) ?? sources[0]
  }
  if (!source || source.thumbnail.isEmpty()) {
    throw new AuraError(
      'NOT_FOUND',
      'Capture source produced no image',
      'That screen or window could not be captured. Pick another source.'
    )
  }

  let bitmap: Buffer
  try {
    bitmap = source.thumbnail
      .resize({ width: SCREEN_THUMB_WIDTH, height: SCREEN_THUMB_HEIGHT, quality: 'good' })
      .toBitmap()
  } catch (error) {
    throw captureError(error)
  }
  const signature = luminanceSignatureFromBitmap(bitmap)
  const type: ScreenSourceType = source.id.startsWith('screen:') ? 'screen' : 'window'
  return {
    sourceId: source.id,
    sourceName: source.name || 'Selected screen',
    sourceType: type,
    thumbnail: source.thumbnail,
    signature,
    capturedAt: new Date().toISOString()
  }
}

function persistFrame(frame: CapturedFrame): CaptureResult {
  const png = frame.thumbnail.toPNG()
  if (png.length <= 0) {
    throw new AuraError('INVALID_IMAGE', 'Capture produced an empty image', 'The capture came back empty. Please try again.')
  }
  if (png.length > MAX_ATTACHMENT_BYTES) {
    throw new AuraError(
      'ATTACHMENT_TOO_LARGE',
      'Capture exceeds the attachment size limit',
      'That capture is too large. Try capturing a single window instead.'
    )
  }
  ensureDir(tempDir())
  const filePath = resolve(tempDir(), `capture-${crypto.randomUUID()}.png`)
  writeFileSync(filePath, png, { mode: 0o600 })
  authorizePath(filePath)
  const size = frame.thumbnail.getSize()
  return {
    path: filePath,
    name: `Screen capture — ${frame.sourceName}`.slice(0, 180),
    size: png.length,
    mimeType: 'image/png',
    dataUrl: frame.thumbnail.toDataURL(),
    width: size.width,
    height: size.height,
    capturedAt: frame.capturedAt,
    sourceId: frame.sourceId,
    sourceName: frame.sourceName,
    sourceType: frame.sourceType
  }
}

function disposeCachedFile(path: string): void {
  try {
    discardTempFile(path)
  } catch {
    // The temp capture may already have been discarded by the renderer.
  }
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
    throw captureError(error)
  }
}

/**
 * Capture the selected (or primary) screen/window and compare it with the last
 * cached frame for that source. Unchanged screens reuse the cached temp capture
 * instead of writing a new image; the vision model is never invoked here.
 */
export async function observeScreen(
  sourceId?: string,
  options: { force?: boolean } = {}
): Promise<ScreenObservation> {
  const frame = await captureFrame(sourceId)
  const cached = captureCache.get(frame.sourceId)
  const difference = cached ? screenDifference(cached.signature, frame.signature) : 1
  const changed = !cached || Boolean(options.force) || isSignificantScreenChange(cached.signature, frame.signature)
  const observedAt = new Date().toISOString()
  lastObservedSourceId = frame.sourceId

  if (!changed && cached) {
    return {
      sourceId: frame.sourceId,
      sourceName: frame.sourceName,
      sourceType: frame.sourceType,
      changed: false,
      reused: true,
      difference,
      hash: frame.signature,
      observedAt,
      cachedCaptureAt: cached.result.capturedAt,
      capture: cached.result
    }
  }

  const result = persistFrame(frame)
  if (cached && cached.result.path !== result.path) disposeCachedFile(cached.result.path)
  captureCache.set(frame.sourceId, { signature: frame.signature, result })
  return {
    sourceId: frame.sourceId,
    sourceName: frame.sourceName,
    sourceType: frame.sourceType,
    changed: true,
    reused: false,
    difference,
    hash: frame.signature,
    observedAt,
    cachedCaptureAt: result.capturedAt,
    capture: result
  }
}

/** Clear the in-memory screen-diff cache (used when local data is cleared). */
export function resetCaptureCache(): void {
  captureCache.clear()
  lastObservedSourceId = null
}

export async function saveCaptureSource(sourceId: string): Promise<CaptureResult> {
  if (!isCaptureSourceId(sourceId)) {
    throw new AuraError('VALIDATION_FAILED', 'Invalid capture source id', 'Choose a screen or window to capture.')
  }
  const observation = await observeScreen(sourceId, { force: true })
  return observation.capture
}

export function cropCaptureImage(
  sourcePath: string,
  rect: { x: number; y: number; width: number; height: number },
  displaySize: { width: number; height: number }
): CaptureResult {
  const image = nativeImage.createFromPath(sourcePath)
  if (image.isEmpty()) {
    throw new AuraError('INVALID_IMAGE', 'Captured frame could not be read for cropping', 'Capture the area again.')
  }
  const imageSize = image.getSize()
  const scaleX = imageSize.width / Math.max(1, displaySize.width)
  const scaleY = imageSize.height / Math.max(1, displaySize.height)
  const left = Math.max(0, Math.round(rect.x * scaleX))
  const top = Math.max(0, Math.round(rect.y * scaleY))
  const width = Math.min(imageSize.width - left, Math.round(rect.width * scaleX))
  const height = Math.min(imageSize.height - top, Math.round(rect.height * scaleY))
  if (width < 8 || height < 8) {
    throw new AuraError('VALIDATION_FAILED', 'Selected area is too small', 'Drag a larger area to capture.')
  }
  const cropped = image.crop({ x: left, y: top, width, height })
  const png = cropped.toPNG()
  if (png.length <= 0) {
    throw new AuraError('INVALID_IMAGE', 'Cropped capture produced an empty image', 'Capture the area again.')
  }
  if (png.length > MAX_ATTACHMENT_BYTES) {
    throw new AuraError('ATTACHMENT_TOO_LARGE', 'Cropped capture exceeds the attachment size limit', 'Select a smaller area.')
  }
  ensureDir(tempDir())
  const filePath = resolve(tempDir(), `area-${crypto.randomUUID()}.png`)
  writeFileSync(filePath, png, { mode: 0o600 })
  authorizePath(filePath)
  return {
    path: filePath,
    name: `Area capture — ${width}×${height}`,
    size: png.length,
    mimeType: 'image/png',
    dataUrl: cropped.toDataURL(),
    width,
    height,
    capturedAt: new Date().toISOString(),
    sourceName: 'Selected area',
    sourceType: 'screen'
  }
}

export function discardCaptureFile(path: string): void {
  for (const [sourceId, cached] of captureCache.entries()) {
    if (cached.result.path === path) captureCache.delete(sourceId)
  }
  discardTempFile(path)
}
