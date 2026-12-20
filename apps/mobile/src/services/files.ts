import * as ImagePicker from 'expo-image-picker'
import { Directory, File, Paths } from 'expo-file-system'
import { newId } from '@aura/core'
import { ALLOWED_IMAGE_MIME_TYPES, MAX_ATTACHMENT_BYTES, type Attachment } from '@aura/schemas'
import { ensureDir } from './storage'
import type { PendingImage } from '../types'

const ROOT_DIR = 'aura'
const ATTACHMENTS_DIR = 'attachments'

type AllowedMime = (typeof ALLOWED_IMAGE_MIME_TYPES)[number]

const EXTENSION_BY_MIME: Record<AllowedMime, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
}

function normalizeMimeType(name: string, mimeType: string | undefined | null): AllowedMime {
  const lower = (mimeType ?? '').toLowerCase().trim()
  if ((ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(lower)) return lower as AllowedMime
  const ext = name.toLowerCase().split('.').pop() ?? ''
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg'
  if (ext === 'png') return 'image/png'
  if (ext === 'webp') return 'image/webp'
  throw new Error('LocalPilot Vision supports JPEG, PNG, and WebP images.')
}

function nameFromUri(uri: string): string {
  const segment = uri.split('/').pop() ?? ''
  const clean = segment.split('?')[0] ?? ''
  if (!clean) return 'image.jpg'
  return decodeURIComponent(clean)
}

function toPendingImage(asset: ImagePicker.ImagePickerAsset): PendingImage {
  const name = asset.fileName && asset.fileName.trim() ? asset.fileName.trim() : nameFromUri(asset.uri)
  const mimeType = normalizeMimeType(name, asset.mimeType)
  let size = typeof asset.fileSize === 'number' && asset.fileSize > 0 ? asset.fileSize : 0
  if (!size) {
    try {
      size = new File(asset.uri).size
    } catch {
      size = 0
    }
  }
  return {
    id: newId(),
    uri: asset.uri,
    name,
    mimeType,
    size,
    width: asset.width,
    height: asset.height
  }
}

/** Pick up to `remaining` images from the photo library. Permission is requested only here. */
export async function pickImagesFromLibrary(remaining: number): Promise<PendingImage[]> {
  if (remaining <= 0) return []
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
  if (!permission.granted) {
    throw new Error('Photo access is needed to attach an image. You can grant it in system settings.')
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: remaining,
    quality: 0.9,
    exif: false
  })
  if (result.canceled) return []
  return result.assets.slice(0, remaining).map(toPendingImage)
}

/** Take a photo. Camera permission is requested only when the user taps Capture. */
export async function capturePhoto(): Promise<PendingImage | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync()
  if (!permission.granted) {
    throw new Error('Camera access is needed to take a photo. You can grant it in system settings.')
  }
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    quality: 0.9,
    exif: false
  })
  if (result.canceled) return null
  const asset = result.assets[0]
  return asset ? toPendingImage(asset) : null
}

function attachmentDir(conversationId: string): Directory {
  return ensureDir(ATTACHMENTS_DIR, conversationId)
}

/**
 * Copy a picked/captured image into durable per-conversation app storage.
 * Nothing is uploaded; the file stays in the app's private document directory.
 */
export async function persistImage(
  image: PendingImage,
  conversationId: string,
  userId: string
): Promise<Attachment> {
  const mimeType = normalizeMimeType(image.name, image.mimeType)
  const extension = EXTENSION_BY_MIME[mimeType]
  const id = newId()
  let bytes: Uint8Array
  try {
    bytes = await new File(image.uri).bytes()
  } catch {
    throw new Error('That image could not be read on this device. Pick it again.')
  }
  if (bytes.byteLength <= 0) throw new Error('That image is empty. Pick another one.')
  if (bytes.byteLength > MAX_ATTACHMENT_BYTES) {
    throw new Error('Images must be 25 MB or smaller.')
  }
  const destination = new File(attachmentDir(conversationId), `${id}.${extension}`)
  try {
    if (!destination.exists) destination.create({ overwrite: true, intermediates: true })
    await destination.write(bytes)
  } catch {
    throw new Error('LocalPilot Vision could not save a local copy of that image.')
  }
  return {
    id,
    conversationId,
    userId,
    filename: image.name,
    mimeType,
    fileSize: bytes.byteLength,
    localUri: destination.uri,
    sharedAcrossDevices: false,
    createdAt: new Date().toISOString()
  }
}

function isWithinAppDocuments(uri: string): boolean {
  try {
    const root = new Directory(Paths.document, ROOT_DIR).uri
    return uri.startsWith(root)
  } catch {
    return false
  }
}

/** Delete local copies that live inside LocalPilot Vision's private attachments directory. */
export async function deleteLocalFiles(uris: string[]): Promise<void> {
  for (const uri of uris) {
    if (!uri || !isWithinAppDocuments(uri)) continue
    try {
      const file = new File(uri)
      if (file.exists) file.delete()
    } catch {
      // Best effort local cleanup.
    }
  }
}

export async function deleteConversationFiles(conversationId: string): Promise<void> {
  try {
    const dir = new Directory(ensureDir(ATTACHMENTS_DIR), conversationId)
    if (dir.exists) dir.delete()
  } catch {
    // Best effort local cleanup.
  }
}

export async function readImageDataUrl(uri: string, mimeType: string): Promise<string> {
  const file = new File(uri)
  if (!file.exists) throw new Error('This image is not stored on this device.')
  const base64 = await file.base64()
  return `data:${mimeType};base64,${base64}`
}

/** Read raw bytes for explicit upload after user confirmation. */
export async function readImageBytes(uri: string): Promise<Uint8Array> {
  const file = new File(uri)
  if (!file.exists) throw new Error('This image is not stored on this device.')
  return file.bytes()
}

/** Download a shared image from a short-lived signed URL into local storage. */
export async function downloadSharedImage(
  signedUrl: string,
  conversationId: string,
  attachmentId: string,
  mimeType: string
): Promise<{ uri: string; size: number }> {
  const allowed = normalizeMimeType('image', mimeType)
  const response = await fetch(signedUrl)
  if (!response.ok) throw new Error(`Image download failed (${response.status}). Try again.`)
  const buffer = await response.arrayBuffer()
  if (buffer.byteLength <= 0) throw new Error('The shared image came back empty.')
  if (buffer.byteLength > MAX_ATTACHMENT_BYTES) throw new Error('The shared image is larger than the 25 MB limit.')
  const destination = new File(attachmentDir(conversationId), `${attachmentId}.${EXTENSION_BY_MIME[allowed]}`)
  if (!destination.exists) destination.create({ overwrite: true, intermediates: true })
  await destination.write(new Uint8Array(buffer))
  return { uri: destination.uri, size: buffer.byteLength }
}
