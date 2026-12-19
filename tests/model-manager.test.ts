import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuraError } from '@aura/core'
import { ModelManager } from '../apps/desktop/electron/main/model-manager'
import type { ModelSpec } from '@aura/ai'

const MODEL_BYTES = Buffer.from('fake-model-weights-v1')
const PROJECTOR_BYTES = Buffer.from('fake-vision-projector-v1')
const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')

const TINY_SPEC: ModelSpec = {
  id: 'VisionPsy2-850M',
  sdkModelConstant: 'VISIONPSY2_850M_MULTIMODAL_Q4_K_M',
  sdkProjectionConstant: 'MMPROJ_VISIONPSY2_850M_MULTIMODAL_Q8_0',
  modelFilename: 'tiny-model.gguf',
  projectionFilename: 'tiny-mmproj.gguf',
  role: 'primary',
  quantization: 'test',
  license: 'Apache-2.0',
  source: 'https://example.invalid/model',
  modelUrl: 'https://models.example.invalid/tiny-model.gguf',
  projectionUrl: 'https://models.example.invalid/tiny-mmproj.gguf',
  modelSha256: sha256(MODEL_BYTES),
  projectionSha256: sha256(PROJECTOR_BYTES),
  modelBytes: MODEL_BYTES.length,
  projectionBytes: PROJECTOR_BYTES.length
}

const tempDirs: string[] = []

function tempDir(label: string): string {
  const dir = mkdtempSync(join(tmpdir(), `aura-model-test-${label}-`))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function fakeFetch(handler?: (url: string, init: RequestInit) => Promise<Response>) {
  const impl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (handler) return handler(url, init ?? {})
    const bytes = url === TINY_SPEC.modelUrl ? MODEL_BYTES : url === TINY_SPEC.projectionUrl ? PROJECTOR_BYTES : null
    if (!bytes) return new Response('not found', { status: 404 })
    return new Response(new Uint8Array(bytes), { status: 200 })
  })
  return { impl, fetchImpl: impl as unknown as typeof fetch }
}

describe('desktop ModelManager cache', () => {
  it('downloads missing models once into userData/models, verifies SHA-256 and reuses them afterwards', async () => {
    const userDataDir = tempDir('user')
    const { impl, fetchImpl } = fakeFetch()
    const events: Array<{ downloading: boolean; progress: unknown }> = []
    const manager = new ModelManager({
      modelId: 'VisionPsy2-850M',
      userDataDir,
      devDirs: [],
      fetchImpl,
      spec: TINY_SPEC,
      broadcast: (_channel, payload) => {
        const state = payload as { downloading: boolean; progress: unknown }
        events.push({ downloading: state.downloading, progress: state.progress })
      }
    })

    const initial = manager.getStatus()
    expect(initial.ready).toBe(false)
    expect(initial.source).toBe('missing')
    expect(initial.cacheDirectory).toBe(join(userDataDir, 'models'))
    expect(initial.totalBytes).toBe(MODEL_BYTES.length + PROJECTOR_BYTES.length)
    expect(initial.progress).toBeNull()

    const done = await manager.download()
    expect(done.ready).toBe(true)
    expect(done.source).toBe('userData')
    expect(done.downloading).toBe(false)
    expect(done.error).toBeNull()
    expect(impl).toHaveBeenCalledTimes(2)
    expect(impl.mock.calls.map(([url]) => String(url))).toEqual([TINY_SPEC.modelUrl, TINY_SPEC.projectionUrl])
    expect(events.some((event) => event.downloading)).toBe(true)

    const modelPath = join(userDataDir, 'models', TINY_SPEC.modelFilename)
    const projectorPath = join(userDataDir, 'models', TINY_SPEC.projectionFilename)
    expect(readFileSync(modelPath).equals(MODEL_BYTES)).toBe(true)
    expect(readFileSync(projectorPath).equals(PROJECTOR_BYTES)).toBe(true)
    expect(statSync(modelPath).mode & 0o777).toBe(0o600)
    expect(manager.getResolvedPaths()).toMatchObject({
      modelPath,
      projectionPath: projectorPath,
      source: 'userData'
    })

    // A later launch/update or repeated download() call must not re-fetch.
    const second = await manager.download()
    expect(second.ready).toBe(true)
    expect(impl).toHaveBeenCalledTimes(2)

    const afterUpdate = new ModelManager({
      modelId: 'VisionPsy2-850M',
      userDataDir,
      devDirs: [],
      fetchImpl,
      spec: TINY_SPEC
    })
    expect(afterUpdate.getStatus().ready).toBe(true)
    expect(afterUpdate.getResolvedPaths().source).toBe('userData')
  })

  it('reuses existing development .models files and never calls the network', async () => {
    const userDataDir = tempDir('user-dev')
    const devDir = tempDir('repo-models')
    writeFileSync(join(devDir, TINY_SPEC.modelFilename), MODEL_BYTES)
    writeFileSync(join(devDir, TINY_SPEC.projectionFilename), PROJECTOR_BYTES)
    const { impl, fetchImpl } = fakeFetch()
    const manager = new ModelManager({
      modelId: 'VisionPsy2-850M',
      userDataDir,
      devDirs: [devDir],
      fetchImpl,
      spec: TINY_SPEC
    })
    expect(manager.getStatus()).toMatchObject({ ready: true, source: 'development' })
    const status = await manager.download()
    expect(status.ready).toBe(true)
    expect(impl).not.toHaveBeenCalled()
    expect(existsSync(join(userDataDir, 'models', TINY_SPEC.modelFilename))).toBe(false)
  })

  it('prefers explicit environment paths over cache and dev folders', async () => {
    const userDataDir = tempDir('user-env')
    const envDir = tempDir('env-models')
    const devDir = tempDir('dev-models')
    mkdirSync(devDir, { recursive: true })
    writeFileSync(join(envDir, TINY_SPEC.modelFilename), MODEL_BYTES)
    writeFileSync(join(envDir, TINY_SPEC.projectionFilename), PROJECTOR_BYTES)
    const manager = new ModelManager({
      modelId: 'VisionPsy2-850M',
      userDataDir,
      devDirs: [devDir],
      env: {
        AURA_MODEL_PATH: join(envDir, TINY_SPEC.modelFilename),
        AURA_MMPROJ_PATH: join(envDir, TINY_SPEC.projectionFilename)
      },
      spec: TINY_SPEC
    })
    const status = manager.getStatus()
    expect(status.ready).toBe(true)
    expect(status.source).toBe('env')
    expect(status.files[0]?.activePath).toBe(join(envDir, TINY_SPEC.modelFilename))
  })

  it('discards a checksum-mismatched download, surfaces a friendly error and leaves no partial file', async () => {
    const userDataDir = tempDir('user-bad')
    const corrupt = Buffer.from('corrupt-model-bytes')
    const { fetchImpl } = fakeFetch(async (url) => {
      if (url === TINY_SPEC.modelUrl) return new Response(new Uint8Array(corrupt), { status: 200 })
      return new Response(new Uint8Array(PROJECTOR_BYTES), { status: 200 })
    })
    const manager = new ModelManager({
      modelId: 'VisionPsy2-850M',
      userDataDir,
      devDirs: [],
      fetchImpl,
      spec: TINY_SPEC
    })
    let thrown: unknown
    try {
      await manager.download()
    } catch (error) {
      thrown = error
    }
    expect(thrown).toBeInstanceOf(AuraError)
    expect((thrown as AuraError).code).toBe('MODEL_LOAD_FAILED')
    expect((thrown as AuraError).retryable).toBe(true)
    expect((thrown as AuraError).userMessage).toMatch(/checksum/i)
    const cacheDir = join(userDataDir, 'models')
    expect(existsSync(join(cacheDir, TINY_SPEC.modelFilename))).toBe(false)
    expect(existsSync(join(cacheDir, `${TINY_SPEC.modelFilename}.part`))).toBe(false)
    const state = manager.getStatus()
    expect(state.ready).toBe(false)
    expect(state.downloading).toBe(false)
    expect(state.error).toMatch(/checksum/i)
  })

  it('cancels an in-flight download cleanly without leaving an error state', async () => {
    const userDataDir = tempDir('user-cancel')
    const fetchImpl = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
        })
      })
    }) as unknown as typeof fetch
    const manager = new ModelManager({
      modelId: 'VisionPsy2-850M',
      userDataDir,
      devDirs: [],
      fetchImpl,
      spec: TINY_SPEC
    })
    const pending = manager.download()
    expect(manager.getStatus().downloading).toBe(true)
    manager.cancelDownload()
    await expect(pending).rejects.toMatchObject({ code: 'INFERENCE_CANCELLED' })
    const state = manager.getStatus()
    expect(state.downloading).toBe(false)
    expect(state.error).toBeNull()
    expect(state.ready).toBe(false)
  })
})
