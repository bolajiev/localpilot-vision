import { contextBridge, ipcRenderer } from 'electron'
import type {
  AppConfig,
  AppUpdateStatePayload,
  CaptureResult,
  DesktopApi,
  ModelStatePayload,
  IpcResult,
  LocalStoreData,
  PickedImage,
  ScreenSource,
  ScreenObservation,
  WindowMode,
  WindowModeState,
  StoredSession,
  VisionAnalyzeRequest,
  VisionAnalyzeResponse,
  VisionStatusPayload,
  VisionTokenPayload
} from '../shared/ipc'

async function invoke<T>(channel: string, ...args: unknown[]): Promise<T> {
  const result = (await ipcRenderer.invoke(channel, ...args)) as IpcResult<T>
  if (result && typeof result === 'object' && '__auraError' in result) {
    // contextBridge only copies Error.message across isolated worlds, dropping
    // error codes and retryability. Rejecting with the plain envelope keeps the
    // structured error available to the renderer's getErrorInfo() helper.
    return Promise.reject(Object.freeze({ __auraError: true, error: result.error }))
  }
  return result as T
}

function subscribe<T>(channel: string, listener: (payload: T) => void): () => void {
  const wrapped = (_event: Electron.IpcRendererEvent, payload: T) => listener(payload)
  ipcRenderer.on(channel, wrapped)
  return () => ipcRenderer.removeListener(channel, wrapped)
}

const api: DesktopApi = {
  getConfig: () => invoke<AppConfig>('app:get-config'),
  vision: {
    getStatus: () => invoke<{ status: VisionStatusPayload | null; ready: boolean }>('vision:get-status'),
    prepare: () => invoke<VisionStatusPayload>('vision:prepare'),
    analyze: (request: VisionAnalyzeRequest) => invoke<VisionAnalyzeResponse>('vision:analyze', request),
    cancel: () => invoke<void>('vision:cancel'),
    onStatus: (listener: (status: VisionStatusPayload) => void) => subscribe<VisionStatusPayload>('vision:status', listener),
    onToken: (listener: (payload: VisionTokenPayload) => void) => subscribe<VisionTokenPayload>('vision:token', listener)
  },
  capture: {
    listSources: () => invoke<ScreenSource[]>('capture:list-sources'),
    saveSource: (sourceId: string) => invoke<CaptureResult>('capture:save-source', sourceId),
    observe: (sourceId?: string, options?: { force?: boolean }) =>
      invoke<ScreenObservation>('capture:observe', sourceId, options),
    discard: (path: string) => invoke<void>('capture:discard', path)
  },
  files: {
    pickImage: () => invoke<PickedImage | null>('files:pick-image'),
    readImageDataUrl: (path: string) => invoke<string>('files:read-image-data-url', path),
    persistImage: (sourcePath: string, conversationId: string) =>
      invoke<{ path: string }>('files:persist-image', sourcePath, conversationId),
    saveTempImage: (dataUrl: string, filename: string) =>
      invoke<PickedImage>('files:save-temp-image', dataUrl, filename),
    discardTemp: (path: string) => invoke<void>('files:discard-temp', path),
    deleteLocal: (paths: string[]) => invoke<void>('files:delete-local', paths)
  },
  safe: {
    copyText: (text: string) => invoke<void>('safe:copy-text', text),
    copySuggestedCommand: (command: string) => invoke<void>('safe:copy-command', command),
    saveNote: (text: string, title?: string) => invoke<{ path: string }>('safe:save-note', text, title)
  },
  session: {
    load: () => invoke<StoredSession | null>('session:load'),
    save: (session: StoredSession) => invoke<{ persisted: boolean }>('session:save', session),
    clear: () => invoke<void>('session:clear')
  },
  store: {
    load: () => invoke<LocalStoreData>('store:load'),
    save: (data: LocalStoreData) => invoke<void>('store:save', data)
  },
  clearLocalData: () => invoke<LocalStoreData>('app:clear-local-data'),
  onMenuNewConversation: (listener: () => void) => subscribe<null>('menu:new-conversation', () => listener()),
  windowMode: {
    getMode: () => invoke<WindowModeState>('window:get-mode'),
    setMode: (mode: WindowMode) => invoke<WindowModeState>('window:set-mode', mode),
    onMode: (listener: (state: WindowModeState) => void) => subscribe<WindowModeState>('window:mode', listener)
  },
  models: {
    getState: () => invoke<ModelStatePayload>('models:get-state'),
    download: () => invoke<ModelStatePayload>('models:download'),
    cancel: () => invoke<void>('models:cancel'),
    onState: (listener: (state: ModelStatePayload) => void) =>
      subscribe<ModelStatePayload>('models:state', listener)
  },
  updates: {
    getState: () => invoke<AppUpdateStatePayload>('updates:get-state'),
    check: () => invoke<AppUpdateStatePayload>('updates:check'),
    download: () => invoke<AppUpdateStatePayload>('updates:download'),
    install: () => invoke<void>('updates:install'),
    onState: (listener: (state: AppUpdateStatePayload) => void) =>
      subscribe<AppUpdateStatePayload>('updates:state', listener)
  }
}

contextBridge.exposeInMainWorld('aura', api)
