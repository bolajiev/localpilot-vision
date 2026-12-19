import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_ATTACHMENT_BYTES,
  type Attachment
} from '@aura/schemas'
import { AuraError } from './errors'

export interface AttachmentCandidate {
  filename: string
  mimeType: string
  fileSize: number
}

export function validateAttachmentCandidate(candidate: AttachmentCandidate): void {
  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(candidate.mimeType)) {
    throw new AuraError(
      'ATTACHMENT_UNSUPPORTED_TYPE',
      `Unsupported attachment type: ${candidate.mimeType}`,
      'AURA accepts JPEG, PNG and WebP images only.'
    )
  }
  if (!Number.isFinite(candidate.fileSize) || candidate.fileSize <= 0) {
    throw new AuraError('INVALID_IMAGE', 'Attachment is empty', 'The selected image is empty or unreadable.')
  }
  if (candidate.fileSize > MAX_ATTACHMENT_BYTES) {
    throw new AuraError(
      'ATTACHMENT_TOO_LARGE',
      `Attachment is ${candidate.fileSize} bytes; limit is ${MAX_ATTACHMENT_BYTES}`,
      'That image is larger than the 25 MB attachment limit.'
    )
  }
}

/**
 * Conversation sync never uploads attachment bytes. Uploading requires a
 * separate, explicit confirmation from the user for the exact attachment.
 */
export function assertAttachmentShareConsent(attachment: Pick<Attachment, 'id'>, confirmed: boolean): void {
  if (confirmed !== true) {
    throw new AuraError(
      'ATTACHMENT_CONSENT_REQUIRED',
      `Explicit confirmation was not given for attachment ${attachment.id}`,
      'Sharing this attachment uploads the image so your other device can open it. Confirm to continue.'
    )
  }
}
