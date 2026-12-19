import { app, safeStorage } from 'electron'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { StoredSession } from '../shared/ipc'

function isStoredSession(value: unknown): value is StoredSession {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.accessToken === 'string' &&
    candidate.accessToken.length > 0 &&
    typeof candidate.refreshToken === 'string' &&
    candidate.refreshToken.length > 0 &&
    typeof candidate.userId === 'string' &&
    candidate.userId.length > 0
  )
}

/**
 * Securely persists the Supabase session tokens. On platforms where Electron's
 * safeStorage has a real OS-backed keychain/DPAPI backend, tokens are encrypted
 * at rest. Where it does not (for example Linux without a secret service),
 * tokens are kept in memory only and the UI is told they were not persisted.
 */
export class SessionStore {
  private readonly file = join(app.getPath('userData'), 'session.bin')
  private memory: StoredSession | null = null

  secureStorageAvailable(): boolean {
    try {
      if (!safeStorage.isEncryptionAvailable()) return false
      if (process.platform === 'linux') {
        const backend = safeStorage.getSelectedStorageBackend()
        // "basic_text" is a hardcoded-password fallback, not real encryption.
        return backend !== 'basic_text'
      }
      return true
    } catch {
      return false
    }
  }

  load(): StoredSession | null {
    if (this.memory) return this.memory
    if (!this.secureStorageAvailable()) return null
    if (!existsSync(this.file)) return null
    try {
      const encrypted = readFileSync(this.file)
      const decrypted = safeStorage.decryptString(encrypted)
      const parsed: unknown = JSON.parse(decrypted)
      if (!isStoredSession(parsed)) return null
      this.memory = parsed
      return parsed
    } catch {
      try {
        rmSync(this.file, { force: true })
      } catch {
        // Ignore cleanup errors for an unreadable session file.
      }
      return null
    }
  }

  save(session: StoredSession): { persisted: boolean } {
    if (!isStoredSession(session)) {
      throw new Error('Invalid session payload')
    }
    this.memory = {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      userId: session.userId
    }
    if (!this.secureStorageAvailable()) return { persisted: false }
    const encrypted = safeStorage.encryptString(JSON.stringify(this.memory))
    writeFileSync(this.file, encrypted, { mode: 0o600 })
    return { persisted: true }
  }

  clear(): void {
    this.memory = null
    rmSync(this.file, { force: true })
  }
}
