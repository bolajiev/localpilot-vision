import { app, BrowserWindow, Menu, Tray, globalShortcut, nativeImage, shell } from 'electron'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import { loadAppConfig, repositoryRoot, resolveModelId } from './config'
import { registerIpcHandlers } from './ipc'
import { ModelManager } from './model-manager'
import { QUICK_SHORTCUT, QuickAssistant } from './quick-assistant'
import { SessionStore } from './session-store'
import { LocalStore, ensureDir, tempDir } from './store'
import { TRAY_ICON_PNG_BASE64 } from './tray-icon'
import { UpdateManager } from './update-manager'
import { VisionEngine } from './vision-engine'

const here = dirname(fileURLToPath(import.meta.url))
const preloadPath = join(here, 'preload.cjs')

// Keep internal data/model-cache paths stable under `aura` even though the
// packaged visible product name is LocalPilot Vision.
if (app.isPackaged) {
  app.setPath('userData', join(app.getPath('appData'), 'aura'))
}

// Use the slim local worker (llama.cpp completion plugin only) so the desktop
// package does not need the unused audio/image/OCR native engines.
{
  // Works in dev (apps/desktop/dist-electron) and packaged asar:false builds
  // (resources/app/dist-electron), where bare-sidecar/native binaries must be
  // real files rather than paths inside an asar archive.
  const workerEntry = join(app.getAppPath(), 'dist-electron', 'qvac-worker.mjs')
  if (existsSync(workerEntry)) process.env.QVAC_WORKER_PATH = workerEntry
}

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let trayAvailable = false
let trayMenuOrbEnabled: boolean | null = null
let quickAssistant: QuickAssistant | null = null
let engine: VisionEngine | null = null
let isQuitting = false

function sendToWindow(win: BrowserWindow | null, channel: string, payload: unknown): void {
  if (!win || win.isDestroyed()) return
  const contents = win.webContents
  if (contents.isDestroyed() || contents.isLoadingMainFrame()) return
  contents.send(channel, payload)
}

function sendToMain(channel: string, payload: unknown): void {
  sendToWindow(mainWindow, channel, payload)
}

function sendToPopup(channel: string, payload: unknown): void {
  sendToWindow(quickAssistant?.getPopupWindow() ?? null, channel, payload)
}

/** Runtime/model events go to the workspace and the floating answer card. */
function broadcast(channel: string, payload: unknown): void {
  sendToMain(channel, payload)
  sendToPopup(channel, payload)
}

function shortcutLabel(): string {
  return process.platform === 'darwin' ? 'Cmd+Shift+Space' : 'Ctrl+Shift+Space'
}

function showMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (quickAssistant?.getState().popupVisible) void quickAssistant.collapse()
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
  quickAssistant?.syncMainWindowState()
}

function refreshTrayMenu(): void {
  if (!tray) return
  const orbEnabled = quickAssistant?.getState().orbEnabled ?? true
  if (trayMenuOrbEnabled === orbEnabled) return
  trayMenuOrbEnabled = orbEnabled
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: `Quick scan (${shortcutLabel()})`,
        click: () => {
          void quickAssistant?.triggerScan()
        }
      },
      { label: 'Show LocalPilot Vision', click: () => showMainWindow() },
      { type: 'separator' },
      {
        label: 'Floating scan orb',
        type: 'checkbox',
        checked: orbEnabled,
        click: (item) => {
          quickAssistant?.setOrbEnabled(item.checked)
        }
      },
      { type: 'separator' },
      { label: 'Quit LocalPilot Vision', click: () => app.quit() }
    ])
  )
}

function createTray(): void {
  try {
    const icon = nativeImage.createFromBuffer(Buffer.from(TRAY_ICON_PNG_BASE64, 'base64'))
    if (process.platform === 'darwin') icon.setTemplateImage(true)
    tray = new Tray(icon)
    tray.setToolTip('LocalPilot Vision — quick screen scan')
    tray.on('click', () => showMainWindow())
    tray.on('double-click', () => showMainWindow())
    trayAvailable = true
    refreshTrayMenu()
  } catch {
    trayAvailable = false
    tray = null
  }
}

function loadSurface(win: BrowserWindow, surface: 'orb' | 'popup'): void {
  const devServer = process.env.VITE_DEV_SERVER_URL
  if (devServer) {
    const url = new URL(devServer)
    url.searchParams.set('surface', surface)
    void win.loadURL(url.toString())
  } else {
    const indexFile = join(app.getAppPath(), 'dist', 'index.html')
    void win.loadFile(indexFile, { query: { surface } })
  }
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 1000,
    minHeight: 660,
    show: false,
    title: 'LocalPilot Vision',
    backgroundColor: '#0a0b0d',
    autoHideMenuBar: process.platform !== 'darwin',
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: true
    }
  })

  win.once('ready-to-show', () => {
    win.show()
    win.focus()
    quickAssistant?.syncMainWindowState()
  })

  win.on('close', (event) => {
    if (isQuitting) return
    event.preventDefault()
    win.hide()
    quickAssistant?.syncMainWindowState()
  })

  const syncOrb = () => quickAssistant?.syncMainWindowState()
  win.on('focus', () => {
    if (quickAssistant?.getState().popupVisible) void quickAssistant.collapse()
    syncOrb()
  })
  win.on('blur', syncOrb)
  win.on('show', syncOrb)
  win.on('hide', syncOrb)
  win.on('minimize', syncOrb)
  win.on('restore', syncOrb)

  win.webContents.on('did-start-loading', () => {
    quickAssistant?.setAppReady(false)
  })

  win.webContents.on('render-process-gone', () => {
    quickAssistant?.setAppReady(false)
  })

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  win.webContents.on('will-navigate', (event, url) => {
    const devServer = process.env.VITE_DEV_SERVER_URL
    if (devServer && url.startsWith(devServer)) return
    event.preventDefault()
  })

  win.webContents.on('will-attach-webview', (event) => {
    event.preventDefault()
  })

  const devServer = process.env.VITE_DEV_SERVER_URL
  if (devServer) {
    void win.loadURL(devServer)
  } else {
    const indexFile = join(app.getAppPath(), 'dist', 'index.html')
    void win.loadFile(indexFile)
  }

  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null
  })

  return win
}

function configureMenu(): void {
  const isDev = !app.isPackaged && Boolean(process.env.VITE_DEV_SERVER_URL)
  const template: Electron.MenuItemConstructorOptions[] = [
    ...(process.platform === 'darwin'
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' as const },
              { type: 'separator' as const },
              { role: 'hide' as const },
              { role: 'hideOthers' as const },
              { type: 'separator' as const },
              { role: 'quit' as const }
            ]
          }
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'New Conversation',
          accelerator: 'CmdOrCtrl+N',
          click: () => sendToMain('menu:new-conversation', null)
        },
        {
          label: `Quick screen scan (${shortcutLabel()})`,
          click: () => {
            void quickAssistant?.triggerScan()
          }
        },
        { type: 'separator' },
        process.platform === 'darwin' ? { role: 'close' } : { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        ...(isDev ? [{ role: 'toggleDevTools' as const }] : []),
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Window',
      submenu: [{ role: 'minimize' }, { role: 'close' }]
    }
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

async function start(): Promise<void> {
  const envFile = join(repositoryRoot(), '.env')
  if (existsSync(envFile)) {
    dotenv.config({ path: envFile, quiet: true })
  }

  ensureDir(tempDir())

  const sessionStore = new SessionStore()
  const modelManager = new ModelManager({
    modelId: resolveModelId(),
    userDataDir: app.getPath('userData'),
    resourcesDir: app.isPackaged ? process.resourcesPath : null,
    devDirs: app.isPackaged
      ? []
      : [
          join(repositoryRoot(), '.models'),
          resolve(process.cwd(), '.models'),
          resolve(process.cwd(), '../../.models')
        ],
    broadcast
  })
  const buildConfig = () =>
    loadAppConfig({
      secureStorageAvailable: sessionStore.secureStorageAvailable(),
      resolvedModel: modelManager.getResolvedPaths()
    })
  const config = buildConfig()
  const localStore = new LocalStore()
  engine = new VisionEngine(config, broadcast, () => modelManager.getResolvedPaths())
  const updates = new UpdateManager({
    currentVersion: config.appVersion,
    isPackaged: app.isPackaged,
    updateUrl: process.env.AURA_UPDATE_URL,
    resourcesDir: app.isPackaged ? process.resourcesPath : null,
    broadcast
  })

  const assistant = new QuickAssistant({
    preloadPath,
    prefsFile: join(app.getPath('userData'), 'orb-prefs.json'),
    loadSurface,
    getMainWindow: () => mainWindow,
    isTrayAvailable: () => trayAvailable,
    isEngineBusy: () => engine?.isBusy() ?? false,
    cancelEngine: () => engine?.cancel(),
    showMainWindow,
    onState: (state) => {
      sendToMain('quick:state', state)
      refreshTrayMenu()
    },
    onOverlay: (state) => {
      sendToPopup('quick:overlay', state)
    },
    onContext: (payload) => sendToPopup('quick:context', payload),
    onScanCaptured: (payload) => sendToMain('quick:scan-captured', payload),
    onFollowUp: (payload) => sendToMain('quick:follow-up', payload),
    onRetry: (payload) => sendToMain('quick:retry-request', payload),
    onOpenConversation: (payload) => sendToMain('quick:open-conversation', payload)
  })
  quickAssistant = assistant

  registerIpcHandlers({
    getConfig: buildConfig,
    vision: engine,
    store: localStore,
    session: sessionStore,
    models: modelManager,
    updates,
    quick: {
      getState: () => assistant.getState(),
      getOverlay: () => assistant.getOverlay(),
      getContext: () => assistant.getContext(),
      triggerScan: () => assistant.triggerScan(),
      collapse: () => assistant.collapse(),
      retry: () => assistant.retry(),
      ask: (question) => assistant.ask(question),
      openInApp: () => assistant.openInApp(),
      copy: (text) => assistant.copy(text),
      resizePopup: (height) => assistant.resizePopup(height),
      setOrbEnabled: (enabled) => assistant.setOrbEnabled(enabled),
      beginOrbDrag: () => assistant.beginOrbDrag(),
      endOrbDrag: () => assistant.endOrbDrag(),
      beginPopupDrag: () => assistant.beginPopupDrag(),
      endPopupDrag: () => assistant.endPopupDrag(),
      updateOverlay: (patch) => assistant.updateOverlay(patch),
      claimScan: (scanId) => assistant.claimScan(scanId),
      isScanActive: (scanId) => assistant.isScanActive(scanId),
      setAppReady: (ready) => assistant.setAppReady(ready)
    }
  })

  configureMenu()
  mainWindow = createMainWindow()
  assistant.createWindows()
  createTray()

  let shortcutRegistered = false
  try {
    shortcutRegistered = globalShortcut.register(QUICK_SHORTCUT, () => {
      void quickAssistant?.triggerScan()
    })
  } catch {
    shortcutRegistered = false
  }
  assistant.setShortcutInfo(shortcutRegistered)
  assistant.syncMainWindowState()
  updates.scheduleAutoCheck()
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    showMainWindow()
  })

  void app.whenReady().then(start)

  app.on('activate', () => {
    if (!engine) return
    if (mainWindow && !mainWindow.isDestroyed()) showMainWindow()
    else if (BrowserWindow.getAllWindows().length === 0) mainWindow = createMainWindow()
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  app.on('will-quit', () => {
    quickAssistant?.dispose()
    tray?.destroy()
    tray = null
    globalShortcut.unregisterAll()
  })

  app.on('before-quit', (event) => {
    if (isQuitting || !engine) return
    event.preventDefault()
    isQuitting = true
    const activeEngine = engine
    const deadline = new Promise<void>((resolve) => setTimeout(resolve, 8000))
    void Promise.race([activeEngine.dispose().catch(() => undefined), deadline]).finally(() => {
      app.quit()
    })
  })
}
