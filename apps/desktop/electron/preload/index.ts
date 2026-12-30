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
  QuickContextPayload,
  QuickFollowUpPayload,
  QuickOverlayState,
  QuickOverlayUpdate,
  QuickRetryPayload,
  QuickScanPayload,
  QuickUiState,
  HelperPanelState,
  HelperUiState,
  RecentScan,
  SnipRect,
  SnipState,
  ScreenSource,
  ScreenObservation,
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
    persistCapture: (sourcePath: string, conversationId: string) =>
      invoke<{ path: string }>('files:persist-capture', sourcePath, conversationId),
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
  setup: {
    finish: () => invoke<void>('setup:finish')
  },
  helper: {
    openCaptureBar: () => invoke<void>('helper:open-capture-bar'),
    captureWhole: () => invoke<void>('helper:capture-whole'),
    pickImage: () => invoke<void>('helper:pick-image'),
    showWindowPicker: () => invoke<void>('helper:show-window-picker'),
    listTargets: () => invoke<ScreenSource[]>('helper:list-targets'),
    captureTarget: (sourceId: string) => invoke<void>('helper:capture-target', sourceId),
    startArea: () => invoke<void>('helper:start-area'),
    getSnip: () => invoke<SnipState | null>('helper:get-snip'),
    finishSnip: (rect: SnipRect) => invoke<void>('helper:finish-snip', rect),
    cancelSnip: () => invoke<void>('helper:cancel-snip'),
    cancelCapture: () => invoke<void>('helper:cancel-capture'),
    getPanel: () => invoke<HelperPanelState>('helper:get-panel'),
    onPanel: (listener: (state: HelperPanelState) => void) =>
      subscribe<HelperPanelState>('helper:panel', listener),
    ask: (question: string) => invoke<void>('helper:ask', question),
    retry: () => invoke<void>('helper:retry'),
    stop: () => invoke<void>('helper:stop'),
    closePanel: () => invoke<void>('helper:close-panel'),
    copy: (text: string) => invoke<void>('helper:copy', text),
    saveNote: (text: string, title?: string) => invoke<{ path: string }>('helper:save-note', text, title),
    resizePanel: (height: number) => invoke<void>('helper:resize-panel', height),
    getRecent: () => invoke<RecentScan[]>('helper:get-recent'),
    openRecent: (conversationId: string) => invoke<void>('helper:open-recent', conversationId),
    onState: (listener: (state: HelperUiState) => void) =>
      subscribe<HelperUiState>('helper:state', listener)
  },
  quick: {
    getState: () => invoke<QuickUiState>('quick:get-state'),
    getOverlay: () => invoke<QuickOverlayState>('quick:get-overlay'),
    getContext: () => invoke<QuickContextPayload>('quick:get-context'),
    scan: () => invoke<QuickUiState>('quick:scan'),
    collapse: () => invoke<QuickUiState>('quick:collapse'),
    retry: () => invoke<void>('quick:retry'),
    ask: (question: string) => invoke<void>('quick:ask', question),
    openInApp: () => invoke<void>('quick:open-in-app'),
    copy: (text: string) => invoke<void>('quick:copy', text),
    resizePopup: (height: number) => invoke<void>('quick:resize-popup', height),
    setOrbEnabled: (enabled: boolean) => invoke<QuickUiState>('quick:set-orb-enabled', enabled),
    beginOrbDrag: () => invoke<void>('quick:orb-drag-start'),
    endOrbDrag: () => invoke<void>('quick:orb-drag-end'),
    beginPopupDrag: () => invoke<void>('quick:popup-drag-start'),
    endPopupDrag: () => invoke<void>('quick:popup-drag-end'),
    updateOverlay: (patch: QuickOverlayUpdate) => invoke<void>('quick:update-overlay', patch),
    claimScan: (scanId: string) => invoke<boolean>('quick:claim-scan', scanId),
    setReady: () => invoke<void>('quick:set-ready'),
    onState: (listener: (state: QuickUiState) => void) => subscribe<QuickUiState>('quick:state', listener),
    onOverlay: (listener: (state: QuickOverlayState) => void) =>
      subscribe<QuickOverlayState>('quick:overlay', listener),
    onContext: (listener: (payload: QuickContextPayload) => void) =>
      subscribe<QuickContextPayload>('quick:context', listener),
    onScan: (listener: (payload: QuickScanPayload) => void) =>
      subscribe<QuickScanPayload>('quick:scan-captured', listener),
    onFollowUp: (listener: (payload: QuickFollowUpPayload) => void) =>
      subscribe<QuickFollowUpPayload>('quick:follow-up', listener),
    onRetry: (listener: (payload: QuickRetryPayload) => void) =>
      subscribe<QuickRetryPayload>('quick:retry-request', listener),
    onOpenConversation: (listener: (payload: { conversationId: string | null }) => void) =>
      subscribe<{ conversationId: string | null }>('quick:open-conversation', listener)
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
