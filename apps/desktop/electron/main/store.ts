import { app } from 'electron'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { z } from 'zod'
import {
  AttachmentSchema,
  ConversationSchema,
  IdSchema,
  MessageSchema,
  ModelRunSchema
} from '@aura/schemas'
import type { LocalStoreData } from '../shared/ipc'
import { pruneEmptyConversations } from './store-clean'

const LocalSettingsSchema = z.object({
  syncEnabled: z.boolean().catch(false).default(false),
  theme: z.enum(['dark', 'light']).catch('dark').default('dark'),
  onboarded: z.boolean().catch(false).default(false)
})

export const LocalStoreSchema = z.object({
  version: z.literal(1),
  deviceId: IdSchema,
  conversations: z.array(ConversationSchema).catch([]).default([]),
  messages: z.array(MessageSchema).catch([]).default([]),
  attachments: z.array(AttachmentSchema).catch([]).default([]),
  runs: z.array(ModelRunSchema).catch([]).default([]),
  settings: LocalSettingsSchema
})

export function userDataDir(): string {
  return app.getPath('userData')
}

export function attachmentsDir(): string {
  return join(userDataDir(), 'attachments')
}

export function tempDir(): string {
  return join(app.getPath('temp'), 'aura-desktop-temp')
}

export function notesDir(): string {
  return join(userDataDir(), 'notes')
}

function storeFile(): string {
  return join(userDataDir(), 'aura-store.json')
}

export function ensureDir(dir: string): void {
  mkdirSync(dir, { recursive: true })
}

export function isWithin(parent: string, child: string): boolean {
  const rel = relative(resolve(parent), resolve(child))
  return rel !== '' && !rel.startsWith('..') && !rel.startsWith('/') && !/^[a-zA-Z]:/.test(rel)
}

export function createDefaultStore(deviceId?: string): LocalStoreData {
  return {
    version: 1,
    deviceId: deviceId ?? crypto.randomUUID(),
    conversations: [],
    messages: [],
    attachments: [],
    runs: [],
    settings: { syncEnabled: false, theme: 'dark', onboarded: false }
  }
}

export class LocalStore {
  private readonly file = storeFile()
  private defaultDeviceId: string | null = null

  load(): LocalStoreData {
    ensureDir(userDataDir())
    if (!existsSync(this.file)) {
      const fresh = createDefaultStore()
      this.defaultDeviceId = fresh.deviceId
      this.save(fresh)
      return fresh
    }
    try {
      const raw = JSON.parse(readFileSync(this.file, 'utf8')) as unknown
      const parsed = LocalStoreSchema.safeParse(raw)
      if (parsed.success) {
        this.defaultDeviceId = parsed.data.deviceId
        const themed: LocalStoreData =
          parsed.data.settings.theme === 'dark'
            ? parsed.data
            : { ...parsed.data, settings: { ...parsed.data.settings, theme: 'dark' } }
        // A session row with no message or image is only left over from an
        // interrupted capture. Drop it so History and local data stay clean.
        const cleaned = pruneEmptyConversations(themed)
        if (cleaned !== parsed.data) {
          this.save(cleaned)
          return cleaned
        }
        return cleaned
      }
      this.quarantineCorruptFile()
    } catch {
      this.quarantineCorruptFile()
    }
    const fresh = createDefaultStore(this.defaultDeviceId ?? undefined)
    this.defaultDeviceId = fresh.deviceId
    this.save(fresh)
    return fresh
  }

  save(data: LocalStoreData): LocalStoreData {
    const parsed = LocalStoreSchema.parse(data)
    ensureDir(dirname(this.file))
    const tmp = `${this.file}.${process.pid}.tmp`
    writeFileSync(tmp, JSON.stringify(parsed, null, 2), { mode: 0o600 })
    renameSync(tmp, this.file)
    this.defaultDeviceId = parsed.deviceId
    return parsed
  }

  clearLocalData(): LocalStoreData {
    const deviceId = this.defaultDeviceId ?? this.load().deviceId
    for (const file of [this.file, `${this.file}.tmp`]) {
      rmSync(file, { force: true })
    }
    for (const dir of [attachmentsDir(), notesDir(), tempDir()]) {
      try {
        rmSync(dir, { recursive: true, force: true })
      } catch {
        // A file still open by another process must not block clearing local records.
      }
    }
    const fresh = createDefaultStore(deviceId)
    this.save(fresh)
    return fresh
  }

  private quarantineCorruptFile(): void {
    try {
      if (existsSync(this.file)) {
        renameSync(this.file, `${this.file}.corrupt-${Date.now()}`)
      }
    } catch {
      // If the corrupt file cannot be moved, it will be overwritten by a clean store.
    }
  }
}
