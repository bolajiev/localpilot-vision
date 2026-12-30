import { app, ipcMain } from 'electron'
import { ZodError } from 'zod'
import { AuraError, isAuraError } from '@aura/core'
import type {
  IpcErrorEnvelope,
  LocalStoreData,
  QuickContextPayload,
  QuickOverlayState,
  QuickOverlayUpdate,
  QuickUiState,
  StoredSession
} from '../shared/ipc'
import type { AppConfig } from '../shared/ipc'
import { discardCaptureFile, listCaptureSources, observeScreen, resetCaptureCache, saveCaptureSource } from './capture'
import {
  authorizeStoreAttachments,
  deleteLocalAttachments,
  discardTempFile,
  persistCapture,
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
import type { HelperAssistant } from './helper-assistant'

interface IpcDependencies {
  getConfig: () => AppConfig
  vision: VisionEngine
  store: LocalStore
  session: SessionStore
  models: ModelManager
  updates: UpdateManager
  helper: HelperAssistant
  finishSetup: () => void
  quick: {
    getState: () => QuickUiState
    getOverlay: () => QuickOverlayState
    getContext: () => QuickContextPayload
    triggerScan: () => Promise<QuickUiState>
    collapse: () => Promise<QuickUiState>
    retry: () => void
    ask: (question: string) => void
    openInApp: () => void
    copy: (text: string) => void
    resizePopup: (height: number) => void
    setOrbEnabled: (enabled: boolean) => QuickUiState
    beginOrbDrag: () => void
    endOrbDrag: () => void
    beginPopupDrag: () => void
    endPopupDrag: () => void
    updateOverlay: (patch: QuickOverlayUpdate) => void
    claimScan: (scanId: string) => boolean
    isScanActive: (scanId: string) => boolean
    setAppReady: (ready: boolean) => void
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
  const { getConfig, vision, store, session, models, updates, helper, finishSetup, quick } = deps

  register('app:get-config', () => getConfig())

  register('models:get-state', () => models.getStatus())
  register('models:download', async () => {
    const state = await models.download()
    if (state.ready) void vision.prepare().catch(() => undefined)
    return state
  })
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
  register('vision:analyze', (request) => {
    if (request && typeof request === 'object') {
      const scanId = (request as { quickScanId?: unknown }).quickScanId
      if (typeof scanId === 'string' && scanId.length > 0 && !quick.isScanActive(scanId)) {
        throw new AuraError('INFERENCE_CANCELLED', 'Screen scan was cancelled', 'Analysis was cancelled.')
      }
    }
    return vision.analyze(request)
  })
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

  register('setup:finish', () => {
    finishSetup()
  })
  register('helper:open-capture-bar', () => helper.openCaptureBar())
  register('helper:capture-whole', () => helper.captureWhole())
  register('helper:pick-image', () => helper.pickImage())
  register('helper:show-window-picker', () => helper.showWindowPicker())
  register('helper:list-targets', () => helper.listTargets())
  register('helper:capture-target', (sourceId) => helper.captureTarget(asString(sourceId, 'Source id')))
  register('helper:start-area', () => helper.startArea())
  register('helper:get-snip', () => helper.getSnipState())
  register('helper:finish-snip', (rect) => {
    if (!rect || typeof rect !== 'object' || Array.isArray(rect)) {
      throw new AuraError('VALIDATION_FAILED', 'Invalid capture area', 'Drag a larger area to capture.')
    }
    const candidate = rect as Record<string, unknown>
    const x = Number(candidate.x)
    const y = Number(candidate.y)
    const width = Number(candidate.width)
    const height = Number(candidate.height)
    if (![x, y, width, height].every((value) => Number.isFinite(value)) || width <= 0 || height <= 0) {
      throw new AuraError('VALIDATION_FAILED', 'Invalid capture area', 'Drag a larger area to capture.')
    }
    return helper.finishSnip({ x, y, width, height })
  })
  register('helper:cancel-snip', () => helper.cancelSnip())
  register('helper:cancel-capture', () => helper.cancelCapture())
  register('helper:get-panel', () => helper.getPanelState())
  register('helper:ask', (question) => helper.ask(asString(question, 'Question')))
  register('helper:retry', () => helper.retry())
  register('helper:stop', () => helper.stop())
  register('helper:close-panel', () => helper.closePanel())
  register('helper:copy', (text) => helper.copy(asString(text, 'Text')))
  register('helper:save-note', (text, title) =>
    helper.saveNote(asString(text, 'Text'), typeof title === 'string' ? title : undefined)
  )
  register('helper:resize-panel', (height) => {
    if (typeof height !== 'number' || !Number.isFinite(height) || height <= 0 || height > 4000) {
      throw new AuraError('VALIDATION_FAILED', 'Invalid panel height', 'The panel could not be sized.')
    }
    helper.resizePanel(height)
  })
  register('helper:get-recent', () => helper.getRecentScans())
  register('helper:open-recent', (conversationId) => helper.openRecent(asString(conversationId, 'Conversation id')))

  register('quick:get-state', () => quick.getState())
  register('quick:get-overlay', () => quick.getOverlay())
  register('quick:get-context', () => quick.getContext())
  register('quick:scan', () => quick.triggerScan())
  register('quick:collapse', () => quick.collapse())
  register('quick:retry', () => {
    quick.retry()
  })
  register('quick:ask', (question) => {
    quick.ask(asString(question, 'Question'))
  })
  register('quick:open-in-app', () => {
    quick.openInApp()
  })
  register('quick:copy', (text) => {
    quick.copy(asString(text, 'Text'))
  })
  register('quick:resize-popup', (height) => {
    if (typeof height !== 'number' || !Number.isFinite(height) || height <= 0 || height > 4000) {
      throw new AuraError('VALIDATION_FAILED', 'Invalid popup height', 'The result window could not be sized.')
    }
    quick.resizePopup(height)
  })
  register('quick:set-orb-enabled', (enabled) => {
    if (typeof enabled !== 'boolean') {
      throw new AuraError('VALIDATION_FAILED', 'Invalid orb state', 'The floating orb could not be updated.')
    }
    return quick.setOrbEnabled(enabled)
  })
  register('quick:orb-drag-start', () => {
    quick.beginOrbDrag()
  })
  register('quick:orb-drag-end', () => {
    quick.endOrbDrag()
  })
  register('quick:popup-drag-start', () => {
    quick.beginPopupDrag()
  })
  register('quick:popup-drag-end', () => {
    quick.endPopupDrag()
  })
  register('quick:update-overlay', (patch) => {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      throw new AuraError('VALIDATION_FAILED', 'Invalid overlay state', 'The screen result could not be updated.')
    }
    const candidate = patch as Record<string, unknown>
    const allowed: QuickOverlayUpdate = {}
    if ('phase' in candidate) allowed.phase = candidate.phase as QuickOverlayUpdate['phase']
    if ('question' in candidate) allowed.question = typeof candidate.question === 'string' ? candidate.question : null
    if ('text' in candidate) allowed.text = typeof candidate.text === 'string' ? candidate.text : ''
    if ('error' in candidate) allowed.error = typeof candidate.error === 'string' ? candidate.error : null
    if ('errorCode' in candidate)
      allowed.errorCode = typeof candidate.errorCode === 'string' ? candidate.errorCode : null
    if ('conversationId' in candidate)
      allowed.conversationId = typeof candidate.conversationId === 'string' ? candidate.conversationId : null
    if ('requestId' in candidate)
      allowed.requestId = typeof candidate.requestId === 'string' ? candidate.requestId : null
    if ('modelId' in candidate) allowed.modelId = typeof candidate.modelId === 'string' ? candidate.modelId : null
    if ('durationMs' in candidate)
      allowed.durationMs = typeof candidate.durationMs === 'number' ? candidate.durationMs : null
    if ('startedAt' in candidate)
      allowed.startedAt = typeof candidate.startedAt === 'number' ? candidate.startedAt : null
    if ('theme' in candidate)
      allowed.theme = candidate.theme === 'light' ? 'light' : candidate.theme === 'dark' ? 'dark' : undefined
    quick.updateOverlay(allowed)
  })
  register('quick:claim-scan', (scanId) => quick.claimScan(asString(scanId, 'Scan id')))
  register('quick:set-ready', () => {
    quick.setAppReady(true)
  })

  register('files:pick-image', () => pickImageFile())
  register('files:read-image-data-url', (path) => readImageAsDataUrl(asString(path, 'Path')))
  register('files:persist-image', (sourcePath, conversationId) =>
    persistImage(asString(sourcePath, 'Path'), asString(conversationId, 'Conversation id'))
  )
  register('files:persist-capture', (sourcePath, conversationId) =>
    persistCapture(asString(sourcePath, 'Path'), asString(conversationId, 'Conversation id'))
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
    resetCaptureCache()
    return store.clearLocalData()
  })

  register('app:get-paths', () => ({
    userData: app.getPath('userData'),
    temp: app.getPath('temp')
  }))
}
