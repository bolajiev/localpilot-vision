import { dialog } from 'electron'
import { readFileSync, rmSync, statSync, writeFileSync, closeSync, openSync, readSync, existsSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { AuraError, validateAttachmentCandidate } from '@aura/core'
import { ALLOWED_IMAGE_MIME_TYPES, MAX_ATTACHMENT_BYTES, type Attachment } from '@aura/schemas'
import type { LocalStoreData, PickedImage } from '../shared/ipc'
import { attachmentsDir, ensureDir, isWithin, tempDir } from './store'

export type AllowedMime = (typeof ALLOWED_IMAGE_MIME_TYPES)[number]

const allowedPaths = new Set<string>()

export function authorizePath(input: string): string {
  const resolved = resolve(input)
  allowedPaths.add(resolved)
  return resolved
}

export function authorizeStoreAttachments(data: LocalStoreData): void {
  for (const attachment of data.attachments) {
    if (attachment.localUri) authorizePath(attachment.localUri)
  }
}

export function isAllowedImagePath(input: string): boolean {
  const resolved = resolve(input)
  if (allowedPaths.has(resolved)) return true
  return isWithin(attachmentsDir(), resolved)
}

export function resetAllowedPaths(): void {
  allowedPaths.clear()
}

export function detectImageMime(buffer: Buffer): AllowedMime | null {
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return 'image/png'
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp'
  }
  return null
}

export function extensionForMime(mimeType: AllowedMime): string {
  if (mimeType === 'image/png') return 'png'
  if (mimeType === 'image/webp') return 'webp'
  return 'jpg'
}

function makeDataUrl(mimeType: AllowedMime, buffer: Buffer): string {
  return `data:${mimeType};base64,${buffer.toString('base64')}`
}

export interface ImageFileData {
  path: string
  name: string
  size: number
  mimeType: AllowedMime
  buffer: Buffer
}

export function readAuthorizedImage(input: string): ImageFileData {
  const resolved = resolve(input)
  if (!isAllowedImagePath(resolved)) {
    throw new AuraError(
      'INVALID_IMAGE',
      'Attempted to read an image path that was not selected by the user',
      'That image is not available to LocalPilot Vision. Choose or capture it again.'
    )
  }
  let stats
  try {
    stats = statSync(resolved)
  } catch {
    throw new AuraError('INVALID_IMAGE', 'Image file is missing', 'That image file could not be found. Choose it again.')
  }
  if (!stats.isFile() || stats.size <= 0) {
    throw new AuraError('INVALID_IMAGE', 'Image is not a readable file', 'That image is empty or unreadable. Choose another image.')
  }
  const name = basename(resolved)
  if (stats.size > MAX_ATTACHMENT_BYTES) {
    validateAttachmentCandidate({ filename: name, mimeType: 'image/png', fileSize: stats.size })
  }

  let mimeType: AllowedMime | null = null
  let fd: number | null = null
  try {
    fd = openSync(resolved, 'r')
    const header = Buffer.alloc(16)
    const bytesRead = readSync(fd, header, 0, header.length, 0)
    mimeType = detectImageMime(header.subarray(0, bytesRead))
  } catch {
    throw new AuraError('INVALID_IMAGE', 'Image header could not be read', 'That image could not be read. Choose another image.')
  } finally {
    if (fd !== null) closeSync(fd)
  }
  if (!mimeType) {
    throw new AuraError(
      'ATTACHMENT_UNSUPPORTED_TYPE',
      'File content is not PNG, JPEG, or WebP',
      'LocalPilot Vision accepts JPEG, PNG and WebP images only.'
    )
  }
  validateAttachmentCandidate({ filename: name, mimeType, fileSize: stats.size })
  const buffer = readFileSync(resolved)
  return { path: resolved, name, size: stats.size, mimeType, buffer }
}

export async function pickImageFile(): Promise<PickedImage | null> {
  const result = await dialog.showOpenDialog({
    title: 'Choose an image for LocalPilot Vision',
    properties: ['openFile'],
    filters: [
      { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }
    ]
  })
  if (result.canceled || result.filePaths.length === 0) return null
  const filePath = result.filePaths[0]
  if (!filePath) return null
  authorizePath(filePath)
  const file = readAuthorizedImage(filePath)
  return {
    path: file.path,
    name: file.name,
    size: file.size,
    mimeType: file.mimeType,
    dataUrl: makeDataUrl(file.mimeType, file.buffer)
  }
}

export function readImageAsDataUrl(input: string): string {
  const file = readAuthorizedImage(input)
  return makeDataUrl(file.mimeType, file.buffer)
}

function sanitizeFilename(filename: string, mimeType: AllowedMime): string {
  const base = basename(filename || 'image').replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 120)
  const extension = extensionForMime(mimeType)
  const stem = base.replace(/\.[a-zA-Z0-9]{1,5}$/, '') || 'image'
  return `${stem}.${extension}`
}

export function saveTempImageFromDataUrl(dataUrl: string, filename: string): PickedImage {
  if (typeof dataUrl !== 'string' || dataUrl.length > Math.ceil((MAX_ATTACHMENT_BYTES * 4) / 3) + 1024) {
    throw new AuraError('ATTACHMENT_TOO_LARGE', 'Pasted image payload is too large', 'That image is larger than the 25 MB attachment limit.')
  }
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl)
  if (!match) {
    throw new AuraError('INVALID_IMAGE', 'Data URL did not contain a supported image', 'Only PNG, JPEG and WebP images can be added.')
  }
  const declared = match[1] as AllowedMime
  const buffer = Buffer.from(match[2]!.replace(/\s+/g, ''), 'base64')
  const detected = detectImageMime(buffer)
  if (!detected || detected !== declared) {
    throw new AuraError('INVALID_IMAGE', 'Image content did not match its declared type', 'That image could not be read. Choose another image.')
  }
  validateAttachmentCandidate({
    filename: sanitizeFilename(filename, detected),
    mimeType: detected,
    fileSize: buffer.length
  })
  ensureDir(tempDir())
  const safeName = sanitizeFilename(filename, detected)
  const tempPath = resolve(tempDir(), `aura-${crypto.randomUUID()}-${safeName}`)
  writeFileSync(tempPath, buffer, { mode: 0o600 })
  authorizePath(tempPath)
  return {
    path: tempPath,
    name: safeName,
    size: buffer.length,
    mimeType: detected,
    dataUrl: makeDataUrl(detected, buffer)
  }
}

export function persistImage(sourcePath: string, conversationId: string): { path: string } {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(conversationId)) {
    throw new AuraError('VALIDATION_FAILED', 'Invalid conversation id for attachment persist', 'Could not save that image to the conversation.')
  }
  const file = readAuthorizedImage(sourcePath)
  const directory = join(attachmentsDir(), conversationId)
  ensureDir(directory)
  const destination = resolve(directory, `${crypto.randomUUID()}.${extensionForMime(file.mimeType)}`)
  writeFileSync(destination, file.buffer, { mode: 0o600 })
  authorizePath(destination)
  const resolvedSource = resolve(sourcePath)
  if (isWithin(tempDir(), resolvedSource)) {
    rmSync(resolvedSource, { force: true })
    allowedPaths.delete(resolvedSource)
  }
  return { path: destination }
}

function assertConversationId(conversationId: string): void {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(conversationId)) {
    throw new AuraError('VALIDATION_FAILED', 'Invalid conversation id for attachment persist', 'Could not save that image to the conversation.')
  }
}

/**
 * Copy an observed screen capture into an attachment. The cached temporary
 * frame stays owned by the screen-observation cache so an unchanged screen can
 * still be reused after the capture has been saved to a conversation.
 */
export function persistCapture(sourcePath: string, conversationId: string): { path: string } {
  assertConversationId(conversationId)
  const resolvedSource = resolve(sourcePath)
  if (!isWithin(tempDir(), resolvedSource)) {
    throw new AuraError('VALIDATION_FAILED', 'Refused to persist an image outside the capture cache', 'That capture is no longer available. Observe the screen again.')
  }
  const file = readAuthorizedImage(resolvedSource)
  const directory = join(attachmentsDir(), conversationId)
  ensureDir(directory)
  const destination = resolve(directory, `${crypto.randomUUID()}.${extensionForMime(file.mimeType)}`)
  writeFileSync(destination, file.buffer, { mode: 0o600 })
  authorizePath(destination)
  return { path: destination }
}

export function discardTempFile(input: string): void {
  if (typeof input !== 'string' || !input) return
  const resolved = resolve(input)
  if (!isWithin(tempDir(), resolved)) {
    throw new AuraError('VALIDATION_FAILED', 'Refused to delete a file outside the temp directory', 'Only temporary captures can be discarded here.')
  }
  rmSync(resolved, { force: true })
  allowedPaths.delete(resolved)
}

export function deleteLocalAttachments(paths: string[]): void {
  if (!Array.isArray(paths)) return
  for (const entry of paths.slice(0, 500)) {
    if (typeof entry !== 'string' || !entry) continue
    const resolved = resolve(entry)
    if (!isWithin(attachmentsDir(), resolved)) continue
    if (existsSync(resolved)) {
      try {
        rmSync(resolved, { force: true })
      } catch {
        // Ignore files that are locked; metadata is removed by the caller.
      }
    }
    allowedPaths.delete(resolved)
  }
}

export function attachmentLocalPath(attachment: Attachment): string | undefined {
  return attachment.localUri
}
