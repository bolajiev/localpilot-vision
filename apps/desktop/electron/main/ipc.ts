import { app, ipcMain } from 'electron'
import { ZodError } from 'zod'
import { AuraError, isAuraError } from '@aura/core'
import type {
  IpcErrorEnvelope,
  LocalStoreData,
  StoredSession
} from '../shared/ipc'
import type { AppConfig, WindowMode, WindowModeState } from '../shared/ipc'
import { discardCaptureFile, listCaptureSources, observeScreen, saveCaptureSource } from './capture'
import {
  authorizeStoreAttachments,
  deleteLocalAttachments,
  discardTempFile,
  persistImage,
  pickImageFile,
  readImageAsDataUrl,
  resetAllowedPaths,
  saveTempImageFromDataUrl
} from './file-access'
import {
  copySuggestedCommandAction,
  copyTextAction,
  saveNoteAction
} from './safe-actions'
import type { ModelManager } from './model-manager'
import type { SessionStore } from './session-store'
import type { LocalStore } from './store'
import type { UpdateManager } from './update-manager'
import type { VisionEngine } from './vision-engine'

interface IpcDependencies {
  getConfig: () => AppConfig
  vision: VisionEngine
  store: LocalStore
  session: SessionStore
  models: ModelManager
  updates: UpdateManager
  windowMode: {
    getState: () => WindowModeState
    setMode: (mode: WindowMode) => WindowModeState
  }
}

function errorEnvelope(error: unknown): IpcErrorEnvelope {
  let auraError: AuraError
  if (isAuraError(error)) {
    auraError = error
  } else if (error instanceof ZodError) {
    const issue = error.issues[0]
    auraError = new AuraError(
      'VALIDATION_FAILED',
      issue ? `${issue.path.join('.') || 'input'}: ${issue.message}` : 'Invalid input',
      'Some of the data was not valid. Please try again.'
    )
  } else {
    const message = error instanceof Error ? error.message : String(error)
    auraError = new AuraError('UNKNOWN', message || 'Unexpected error', 'Something went wrong. Please try again.')
  }
  return { __auraError: true, error: auraError.toShape() }
}

function register(
  channel: string,
  handler: (...args: unknown[]) => unknown | Promise<unknown>
): void {
  ipcMain.handle(channel, async (_event, ...args: unknown[]) => {
    try {
      return await handler(...args)
    } catch (error) {
      return errorEnvelope(error)
    }
  })
}

function asString(value: unknown, label: string): string {
  if (typeof value !== 'string') {
    throw new AuraError('VALIDATION_FAILED', `${label} must be a string`, 'Some of the data was not valid. Please try again.')
  }
  return value
}

export function registerIpcHandlers(deps: IpcDependencies): void {
  const { getConfig, vision, store, session, models, updates, windowMode } = deps

  register('app:get-config', () => getConfig())

  register('models:get-state', () => models.getStatus())
  register('models:download', () => models.download())
  register('models:cancel', () => {
    models.cancelDownload()
  })

  register('updates:get-state', () => updates.getState())
  register('updates:check', () => updates.check())
  register('updates:download', () => updates.download())
  register('updates:install', () => {
    updates.install()
  })

  register('vision:get-status', () => vision.getStatus())
  register('vision:prepare', () => vision.prepare())
  register('vision:analyze', (request) => vision.analyze(request))
  register('vision:cancel', () => {
    vision.cancel()
  })

  register('capture:list-sources', () => listCaptureSources())
  register('capture:save-source', (sourceId) => saveCaptureSource(asString(sourceId, 'Source id')))
  register('capture:observe', (sourceId, options) => {
    const normalizedSource = typeof sourceId === 'string' ? sourceId : undefined
    const force =
      Boolean(options) &&
      typeof options === 'object' &&
      (options as { force?: unknown }).force === true
    return observeScreen(normalizedSource, { force })
  })
  register('capture:discard', (path) => {
    discardCaptureFile(asString(path, 'Path'))
  })

  register('window:get-mode', () => windowMode.getState())
  register('window:set-mode', (mode) => {
    if (mode !== 'expanded' && mode !== 'compact') {
      throw new AuraError('VALIDATION_FAILED', 'Invalid window mode', 'That window layout is not available.')
    }
    return windowMode.setMode(mode)
  })

  register('files:pick-image', () => pickImageFile())
  register('files:read-image-data-url', (path) => readImageAsDataUrl(asString(path, 'Path')))
  register('files:persist-image', (sourcePath, conversationId) =>
    persistImage(asString(sourcePath, 'Path'), asString(conversationId, 'Conversation id'))
  )
  register('files:save-temp-image', (dataUrl, filename) =>
    saveTempImageFromDataUrl(asString(dataUrl, 'Image data'), asString(filename, 'Filename'))
  )
  register('files:discard-temp', (path) => {
    discardTempFile(asString(path, 'Path'))
  })
  register('files:delete-local', (paths) => {
    if (!Array.isArray(paths)) {
      throw new AuraError('VALIDATION_FAILED', 'Paths must be an array', 'Some of the data was not valid. Please try again.')
    }
    deleteLocalAttachments(paths.filter((item): item is string => typeof item === 'string'))
  })

  register('safe:copy-text', (text) => copyTextAction(asString(text, 'Text')))
  register('safe:copy-command', (command) => copySuggestedCommandAction(asString(command, 'Command')))
  register('safe:save-note', (text, title) =>
    saveNoteAction(asString(text, 'Text'), typeof title === 'string' ? title : undefined)
  )

  register('session:load', () => session.load())
  register('session:save', (payload) => {
    if (!payload || typeof payload !== 'object') {
      throw new AuraError('VALIDATION_FAILED', 'Invalid session payload', 'Could not save the session.')
    }
    const candidate = payload as Record<string, unknown>
    return session.save({
      accessToken: asString(candidate.accessToken, 'Access token'),
      refreshToken: asString(candidate.refreshToken, 'Refresh token'),
      userId: asString(candidate.userId, 'User id')
    } satisfies StoredSession)
  })
  register('session:clear', () => {
    session.clear()
  })

  register('store:load', () => {
    const data = store.load()
    authorizeStoreAttachments(data)
    return data
  })
  register('store:save', (payload) => {
    if (!payload || typeof payload !== 'object') {
      throw new AuraError('VALIDATION_FAILED', 'Invalid store payload', 'Could not save local data.')
    }
    const saved = store.save(payload as LocalStoreData)
    authorizeStoreAttachments(saved)
  })

  register('app:clear-local-data', () => {
    session.clear()
    resetAllowedPaths()
    return store.clearLocalData()
  })

  register('app:get-paths', () => ({
    userData: app.getPath('userData'),
    temp: app.getPath('temp')
  }))
}
