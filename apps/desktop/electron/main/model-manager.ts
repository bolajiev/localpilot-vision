import { createHash } from 'node:crypto'
import { createWriteStream, mkdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { AuraError } from '@aura/core'
import { getModelSpec, type AuraModelId, type ModelSpec } from '@aura/ai'
import type { ModelDownloadProgress, ModelFileState, ModelSourceKind, ModelStatePayload } from '../shared/ipc'

export interface ResolvedModelPaths {
  modelPath: string | null
  projectionPath: string | null
  source: ModelSourceKind
}

export interface ModelManagerOptions {
  modelId: AuraModelId
  /** Base user-data directory; models are kept in `<userDataDir>/models`. */
  userDataDir: string
  /** Packaged resources dir (legacy bundled `resources/models` is read-only fallback). */
  resourcesDir?: string | null
  /** Read-only development model directories (repo `.models`, cwd `.models`). */
  devDirs?: string[]
  env?: NodeJS.ProcessEnv
  broadcast?: (channel: string, payload: unknown) => void
  fetchImpl?: typeof fetch
  now?: () => number
  /** Test seam: override the model spec with tiny files. */
  spec?: ModelSpec
}

interface FileDefinition {
  role: 'model' | 'projector'
  filename: string
  url: string
  expectedBytes: number
  expectedSha256: string
  envVar: 'AURA_MODEL_PATH' | 'AURA_MMPROJ_PATH'
}

interface ResolvedFile {
  path: string | null
  source: ModelSourceKind
  bytes: number | null
}

const PROGRESS_THROTTLE_MS = 150

/**
 * Owns one-time model downloads and resolves the active GGUF files.
 *
 * Downloaded models live in `<userData>/models`, outside the app installation,
 * so desktop app updates (which replace the install directory) never re-fetch
 * or re-bundle the ~577 MB model files. Existing `.models/` folders (dev) and
 * env overrides keep working, and environment paths take precedence.
 */
export class ModelManager {
  private readonly spec: ModelSpec
  private readonly env: NodeJS.ProcessEnv
  private readonly broadcast: ((channel: string, payload: unknown) => void) | undefined
  private readonly fetchImpl: typeof fetch
  private readonly now: () => number
  private readonly cacheDirectory: string
  private readonly readOnlyDirs: Array<{ dir: string; source: ModelSourceKind }>
  private downloadPromise: Promise<ModelStatePayload> | null = null
  private abortController: AbortController | null = null
  private downloading = false
  private progress: ModelDownloadProgress | null = null
  private lastError: string | null = null

  constructor(options: ModelManagerOptions) {
    this.spec = options.spec ?? getModelSpec(options.modelId)
    this.env = options.env ?? process.env
    this.broadcast = options.broadcast
    this.fetchImpl = options.fetchImpl ?? fetch
    this.now = options.now ?? (() => Date.now())
    this.cacheDirectory = join(options.userDataDir, 'models')
    const dirs: Array<{ dir: string; source: ModelSourceKind }> = []
    if (options.resourcesDir) dirs.push({ dir: join(options.resourcesDir, 'models'), source: 'resources' })
    for (const dir of options.devDirs ?? []) dirs.push({ dir, source: 'development' })
    const seen = new Set<string>()
    this.readOnlyDirs = dirs.filter((entry) => {
      const key = resolve(entry.dir)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }

  private fileDefinitions(): FileDefinition[] {
    return [
      {
        role: 'model',
        filename: this.spec.modelFilename,
        url: this.spec.modelUrl,
        expectedBytes: this.spec.modelBytes,
        expectedSha256: this.spec.modelSha256,
        envVar: 'AURA_MODEL_PATH'
      },
      {
        role: 'projector',
        filename: this.spec.projectionFilename,
        url: this.spec.projectionUrl,
        expectedBytes: this.spec.projectionBytes,
        expectedSha256: this.spec.projectionSha256,
        envVar: 'AURA_MMPROJ_PATH'
      }
    ]
  }

  private isValidFile(path: string, definition: FileDefinition): boolean {
    try {
      const stats = statSync(path)
      return stats.isFile() && stats.size === definition.expectedBytes
    } catch {
      return false
    }
  }

  private resolveFile(definition: FileDefinition): ResolvedFile {
    const envPath = this.env[definition.envVar]?.trim()
    if (envPath) {
      const candidate = resolve(envPath)
      if (this.isValidFile(candidate, definition)) {
        return { path: candidate, source: 'env', bytes: statSync(candidate).size }
      }
    }
    const cacheCandidate = join(this.cacheDirectory, definition.filename)
    if (this.isValidFile(cacheCandidate, definition)) {
      return { path: cacheCandidate, source: 'userData', bytes: statSync(cacheCandidate).size }
    }
    for (const entry of this.readOnlyDirs) {
      const candidate = join(entry.dir, definition.filename)
      if (this.isValidFile(candidate, definition)) {
        return { path: candidate, source: entry.source, bytes: statSync(candidate).size }
      }
    }
    return { path: null, source: 'missing', bytes: null }
  }

  private resolveAll(): Array<{ definition: FileDefinition; resolved: ResolvedFile }> {
    return this.fileDefinitions().map((definition) => ({ definition, resolved: this.resolveFile(definition) }))
  }

  private summarizeSource(resolvedFiles: ResolvedFile[]): ModelSourceKind {
    if (!resolvedFiles.every((file) => file.path)) return 'missing'
    const sources = resolvedFiles.map((file) => file.source)
    for (const kind of ['env', 'userData', 'resources', 'development'] as const) {
      if (sources.every((source) => source === kind)) return kind
    }
    if (sources.includes('userData')) return 'userData'
    if (sources.includes('env')) return 'env'
    if (sources.includes('resources')) return 'resources'
    return 'development'
  }

  /** Paths used by the vision engine and app config (both needed for local loading). */
  getResolvedPaths(): ResolvedModelPaths {
    const [model, projector] = this.resolveAll()
    const modelPath = model?.resolved.path ?? null
    const projectionPath = projector?.resolved.path ?? null
    return {
      modelPath,
      projectionPath,
      source: this.summarizeSource([model?.resolved ?? { path: null, source: 'missing', bytes: null }, projector?.resolved ?? { path: null, source: 'missing', bytes: null }])
    }
  }

  getStatus(): ModelStatePayload {
    const resolved = this.resolveAll()
    const files: ModelFileState[] = resolved.map(({ definition, resolved: file }) => ({
      role: definition.role,
      filename: definition.filename,
      url: definition.url,
      cachePath: join(this.cacheDirectory, definition.filename),
      activePath: file.path,
      source: file.source,
      expectedBytes: definition.expectedBytes,
      expectedSha256: definition.expectedSha256,
      present: Boolean(file.path),
      bytes: file.bytes
    }))
    return {
      modelId: this.spec.id,
      ready: files.every((file) => file.present),
      source: this.summarizeSource(resolved.map((item) => item.resolved)),
      cacheDirectory: this.cacheDirectory,
      totalBytes: files.reduce((sum, file) => sum + file.expectedBytes, 0),
      cachedBytes: files.reduce((sum, file) => sum + (file.bytes ?? 0), 0),
      downloading: this.downloading,
      progress: this.progress,
      error: this.lastError,
      files
    }
  }

  private broadcastState(): void {
    this.broadcast?.('models:state', this.getStatus())
  }

  private emitProgress(definition: FileDefinition, receivedBytes: number, force = false): void {
    const percent = Math.max(0, Math.min(100, (receivedBytes / definition.expectedBytes) * 100))
    const next: ModelDownloadProgress = {
      role: definition.role,
      filename: definition.filename,
      receivedBytes,
      totalBytes: definition.expectedBytes,
      percent
    }
    this.progress = next
    if (force) this.broadcastState()
  }

  cancelDownload(): void {
    this.abortController?.abort()
  }

  /**
   * Downloads missing model files into the persistent user-data cache once.
   * SHA-256 and byte length are verified before a file is atomically promoted.
   */
  download(): Promise<ModelStatePayload> {
    if (this.downloadPromise) return this.downloadPromise
    const current = this.getStatus()
    if (current.ready) return Promise.resolve(current)

    this.lastError = null
    this.progress = null
    this.downloading = true
    const controller = new AbortController()
    this.abortController = controller
    const task = this.performDownload(controller.signal)
      .catch((error: unknown) => {
        const cancelled = controller.signal.aborted
        const auraError =
          error instanceof AuraError
            ? error
            : new AuraError(
                'MODEL_LOAD_FAILED',
                error instanceof Error ? error.message : String(error),
                'The local model could not be downloaded. Check your internet connection and try again.',
                { retryable: true, cause: error }
              )
        this.lastError = cancelled ? null : auraError.userMessage
        throw auraError
      })
      .finally(() => {
        this.downloading = false
        this.progress = null
        this.downloadPromise = null
        this.abortController = null
        this.broadcastState()
      })
      .then(() => this.getStatus())
    this.downloadPromise = task
    this.broadcastState()
    return task
  }

  private async performDownload(signal: AbortSignal): Promise<void> {
    mkdirSync(this.cacheDirectory, { recursive: true })
    for (const definition of this.fileDefinitions()) {
      if (signal.aborted) throw this.cancelledError()
      // Never re-download a file that already resolves from env, cache, resources or dev.
      if (this.resolveFile(definition).path) continue
      await this.downloadFile(definition, signal)
    }
  }

  private cancelledError(): AuraError {
    return new AuraError('INFERENCE_CANCELLED', 'Model download cancelled', 'Model download cancelled.')
  }

  private async downloadFile(definition: FileDefinition, signal: AbortSignal): Promise<void> {
    const destination = join(this.cacheDirectory, definition.filename)
    const tempPath = `${destination}.part`
    rmSync(tempPath, { force: true })
    this.emitProgress(definition, 0, true)

    let response: Response
    try {
      response = await this.fetchImpl(definition.url, {
        redirect: 'follow',
        signal,
        headers: { 'User-Agent': 'AURA-model-cache/0.1' }
      })
    } catch (error) {
      if (signal.aborted) throw this.cancelledError()
      throw new AuraError(
        'MODEL_LOAD_FAILED',
        error instanceof Error ? error.message : String(error),
        'The local model could not be downloaded. Check your internet connection and try again.',
        { retryable: true, cause: error }
      )
    }
    if (!response.ok || !response.body) {
      throw new AuraError(
        'MODEL_LOAD_FAILED',
        `Model download failed with HTTP ${response.status}`,
        `The local model download failed (HTTP ${response.status}). Check your connection and try again.`,
        { retryable: true }
      )
    }

    const hash = createHash('sha256')
    let received = 0
    let lastEmit = 0
    const meter = new Transform({
      transform: (chunk: Buffer | Uint8Array, _encoding, callback) => {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
        hash.update(buffer)
        received += buffer.length
        const now = this.now()
        if (now - lastEmit >= PROGRESS_THROTTLE_MS) {
          lastEmit = now
          this.progress = {
            role: definition.role,
            filename: definition.filename,
            receivedBytes: received,
            totalBytes: definition.expectedBytes,
            percent: Math.max(0, Math.min(100, (received / definition.expectedBytes) * 100))
          }
          this.broadcastState()
        }
        callback(null, buffer)
      }
    })

    try {
      await pipeline(Readable.fromWeb(response.body as never), meter, createWriteStream(tempPath, { mode: 0o600 }))
    } catch (error) {
      rmSync(tempPath, { force: true })
      if (signal.aborted) throw this.cancelledError()
      throw new AuraError(
        'MODEL_LOAD_FAILED',
        error instanceof Error ? error.message : String(error),
        'The model download was interrupted. Check your connection and try again.',
        { retryable: true, cause: error }
      )
    }

    const digest = hash.digest('hex')
    if (received !== definition.expectedBytes || digest !== definition.expectedSha256) {
      rmSync(tempPath, { force: true })
      throw new AuraError(
        'MODEL_LOAD_FAILED',
        `Checksum or size mismatch for ${definition.filename}`,
        'The downloaded model file was incomplete or did not match its checksum. It was discarded; please try again.',
        { retryable: true }
      )
    }

    mkdirSync(dirname(destination), { recursive: true })
    rmSync(destination, { force: true })
    renameSync(tempPath, destination)
    this.progress = null
    this.lastError = null
    this.broadcastState()
  }

  dispose(): void {
    this.cancelDownload()
  }
}

export function modelCacheDirectory(userDataDir: string): string {
  return join(userDataDir, 'models')
}
