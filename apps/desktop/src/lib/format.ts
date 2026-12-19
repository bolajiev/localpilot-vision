export function uiId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  const random = Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, '0')
  return `${random}-0000-4000-8000-${Date.now().toString(16).padStart(12, '0').slice(-12)}`
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '—'
  if (ms < 1000) return `${Math.round(ms)} ms`
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`
  const minutes = Math.floor(ms / 60_000)
  const seconds = Math.round((ms % 60_000) / 1000)
  return `${minutes}m ${seconds}s`
}

export function formatClock(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function formatRelative(iso: string): string {
  const date = new Date(iso)
  const diff = Date.now() - date.getTime()
  if (Number.isNaN(diff)) return ''
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} d ago`
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

interface AuraErrorInfo {
  code?: string
  userMessage?: string
  message?: string
  retryable?: boolean
}

export function getErrorInfo(error: unknown): { message: string; code?: string; retryable?: boolean } {
  if (error && typeof error === 'object') {
    const candidate = error as {
      aura?: AuraErrorInfo
      __auraError?: boolean
      error?: AuraErrorInfo
      message?: string
    }
    // Preload rejections carry the shared IpcErrorEnvelope because custom
    // properties on Error objects do not survive Electron's contextBridge.
    const aura = candidate.aura ?? (candidate.__auraError ? candidate.error : undefined)
    if (aura) {
      return {
        code: aura.code,
        message: aura.userMessage || aura.message || 'Something went wrong.',
        retryable: aura.retryable
      }
    }
    if (typeof candidate.message === 'string') return { message: candidate.message }
  }
  if (typeof error === 'string') return { message: error }
  return { message: 'Something went wrong. Please try again.' }
}

export function extractSuggestedCommands(text: string): string[] {
  const candidates: string[] = []
  const fence = /```(?:[a-zA-Z0-9_-]+)?\n([\s\S]*?)```/g
  let match: RegExpExecArray | null
  while ((match = fence.exec(text)) !== null) {
    for (const line of (match[1] ?? '').split('\n')) {
      const trimmed = line.trim()
      if (trimmed && !trimmed.startsWith('#')) candidates.push(trimmed.replace(/^\$\s+/, ''))
    }
  }
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (/^(?:\$|>)\s+\S/.test(trimmed)) {
      candidates.push(trimmed.replace(/^[$>]\s+/, ''))
    }
  }
  return [...new Set(candidates)].filter((line) => line.length > 0 && line.length <= 240).slice(0, 3)
}

export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const match = /^data:image\/(?:png|jpeg|webp);base64,(.+)$/.exec(dataUrl)
  if (!match?.[1]) throw new Error('Unsupported image data URL')
  const binary = atob(match[1])
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('Could not read image'))
    reader.readAsDataURL(blob)
  })
}
