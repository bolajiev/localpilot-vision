import { app } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { hostname } from 'node:os'
import { join, resolve } from 'node:path'
import { getModelSpec } from '@aura/ai'
import { QVAC_SDK_VERSION } from '@aura/ai'
import type { AppConfig, PickedImage } from '../shared/ipc'

export function repositoryRoot(): string {
  if (app.isPackaged) return process.resourcesPath
  return resolve(app.getAppPath(), '../..')
}

function modelSearchDirs(): string[] {
  const dirs: string[] = []
  if (app.isPackaged) dirs.push(join(process.resourcesPath, 'models'))
  dirs.push(join(repositoryRoot(), '.models'))
  dirs.push(resolve(process.cwd(), '.models'))
  dirs.push(resolve(process.cwd(), '../../.models'))
  return [...new Set(dirs.map((dir) => resolve(dir)))]
}

export function resolveModelFile(envPath: string | undefined, filename: string): string | null {
  if (envPath) {
    const candidate = resolve(envPath)
    if (existsSync(candidate)) return candidate
  }
  for (const dir of modelSearchDirs()) {
    const candidate = join(dir, filename)
    if (existsSync(candidate)) return candidate
  }
  return null
}

export function resolveModelId(): 'VisionPsy2-850M' | 'VisionPsy2-490M' {
  const raw = (process.env.AURA_MODEL_ID ?? '').trim()
  if (raw === 'VisionPsy2-490M') return 'VisionPsy2-490M'
  return 'VisionPsy2-850M'
}

function backendPreferenceFile(): string | null {
  try {
    return join(app.getPath('userData'), 'backend.json')
  } catch {
    return null
  }
}

export function readBackendPreference(): 'cpu' | 'gpu' | null {
  const file = backendPreferenceFile()
  if (!file || !existsSync(file)) return null
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as { device?: unknown }
    return parsed.device === 'cpu' || parsed.device === 'gpu' ? parsed.device : null
  } catch {
    return null
  }
}

export function saveBackendPreference(device: 'cpu' | 'gpu'): void {
  const file = backendPreferenceFile()
  if (!file) return
  try {
    writeFileSync(file, JSON.stringify({ device, savedAt: new Date().toISOString() }, null, 2), { mode: 0o600 })
  } catch {
    // Best effort; the current session still uses the resolved backend.
  }
}

export function resolveDevice(): 'cpu' | 'gpu' {
  const raw = (process.env.AURA_MODEL_DEVICE ?? '').trim().toLowerCase()
  if (raw === 'cpu') return 'cpu'
  if (raw === 'gpu') return 'gpu'
  // Reuse the last working backend so a failed GPU attempt does not repeat on
  // every launch. QvacVisionProvider still retries CPU automatically on a new
  // GPU failure and reports the resolved backend back here.
  return readBackendPreference() ?? 'gpu'
}

export function platformLabel(): 'windows' | 'macos' | 'linux' {
  if (process.platform === 'win32') return 'windows'
  if (process.platform === 'darwin') return 'macos'
  return 'linux'
}

export function loadAppConfig(options: {
  secureStorageAvailable: boolean
  resolvedModel?: { modelPath: string | null; projectionPath: string | null }
}): AppConfig {
  const modelId = resolveModelId()
  const spec = getModelSpec(modelId)
  const modelPath = options.resolvedModel
    ? options.resolvedModel.modelPath
    : resolveModelFile(process.env.AURA_MODEL_PATH, spec.modelFilename)
  const projectionPath = options.resolvedModel
    ? options.resolvedModel.projectionPath
    : resolveModelFile(process.env.AURA_MMPROJ_PATH, spec.projectionFilename)
  const url = (process.env.SUPABASE_URL ?? '').trim()
  const anonKey = (process.env.SUPABASE_ANON_KEY ?? '').trim()
  const platform = platformLabel()
  const devicePlatformName = platform === 'windows' ? 'Windows' : platform === 'macos' ? 'macOS' : 'Linux'
  const host = hostname()
  const deviceName = (process.env.AURA_DEVICE_NAME ?? `${devicePlatformName} Desktop (${host})`).slice(0, 80)

  return {
    appVersion: app.getVersion(),
    appEnv: process.env.AURA_APP_ENV ?? (app.isPackaged ? 'production' : 'development'),
    platform: process.platform,
    devicePlatform: platform,
    hostname: host,
    deviceName,
    isPackaged: app.isPackaged,
    secureStorageAvailable: options.secureStorageAvailable,
    sync: {
      configured: Boolean(url && anonKey),
      url,
      anonKey
    },
    vision: {
      modelId: spec.id,
      quantization: spec.quantization,
      runtime: `@qvac/sdk@${QVAC_SDK_VERSION} (llama.cpp local)`,
      device: resolveDevice(),
      local: true,
      modelSource: modelPath && projectionPath ? 'local' : 'registry',
      license: spec.license,
      source: spec.source,
      modelFilename: spec.modelFilename,
      modelPath,
      projectionPath
    }
  }
}

export function mimeToExtension(mimeType: PickedImage['mimeType']): string {
  if (mimeType === 'image/png') return 'png'
  if (mimeType === 'image/webp') return 'webp'
  return 'jpg'
}
