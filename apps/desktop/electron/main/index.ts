import { app, BrowserWindow, Menu, globalShortcut, screen, shell } from 'electron'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import { loadAppConfig, repositoryRoot, resolveModelId } from './config'
import { registerIpcHandlers } from './ipc'
import { ModelManager } from './model-manager'
import { SessionStore } from './session-store'
import { LocalStore, ensureDir, tempDir } from './store'
import { UpdateManager } from './update-manager'
import { VisionEngine } from './vision-engine'
import type { WindowMode, WindowModeState } from '../shared/ipc'

const here = dirname(fileURLToPath(import.meta.url))
const preloadPath = join(here, 'preload.cjs')

let mainWindow: BrowserWindow | null = null
let engine: VisionEngine | null = null
let isQuitting = false
let windowMode: WindowMode = 'expanded'
let expandedBounds = { x: 100, y: 100, width: 1360, height: 880 }

function getWindowModeState(win: BrowserWindow | null): WindowModeState {
  if (!win || win.isDestroyed()) {
    return { mode: windowMode, alwaysOnTop: false, width: expandedBounds.width, height: expandedBounds.height }
  }
  const bounds = win.getBounds()
  return { mode: windowMode, alwaysOnTop: win.isAlwaysOnTop(), width: bounds.width, height: bounds.height }
}

function applyWindowMode(win: BrowserWindow, mode: WindowMode): WindowModeState {
  if (win.isDestroyed()) return getWindowModeState(null)
  if (mode === windowMode) return getWindowModeState(win)
  if (mode === 'compact') {
    expandedBounds = win.getBounds()
    const display = screen.getDisplayMatching(win.getBounds())
    const area = display.workArea
    const width = Math.min(430, Math.max(360, area.width - 32))
    const height = Math.min(680, Math.max(520, area.height - 32))
    win.setMinimumSize(360, 520)
    win.setBounds({
      x: area.x + area.width - width - 20,
      y: area.y + 20,
      width,
      height
    })
    win.setAlwaysOnTop(true, 'floating')
  } else {
    win.setAlwaysOnTop(false)
    win.setMinimumSize(1000, 660)
    win.setBounds(expandedBounds)
  }
  windowMode = mode
  const state = getWindowModeState(win)
  broadcast('window:mode', state)
  return state
}

function toggleWindowMode(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  applyWindowMode(mainWindow, windowMode === 'compact' ? 'expanded' : 'compact')
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function broadcast(channel: string, payload: unknown): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  const contents = mainWindow.webContents
  if (contents.isDestroyed()) return
  contents.send(channel, payload)
}

function createWindow(): BrowserWindow {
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
    if (windowMode === 'expanded') expandedBounds = win.getBounds()
    win.show()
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
      ? [{ label: app.name, submenu: [{ role: 'about' as const }, { type: 'separator' as const }, { role: 'hide' as const }, { role: 'hideOthers' as const }, { type: 'separator' as const }, { role: 'quit' as const }] }]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'New Conversation',
          accelerator: 'CmdOrCtrl+N',
          click: () => broadcast('menu:new-conversation', null)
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
        {
          label: 'Toggle Compact Assistant',
          click: () => toggleWindowMode()
        },
        { type: 'separator' },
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

  registerIpcHandlers({
    getConfig: buildConfig,
    vision: engine,
    store: localStore,
    session: sessionStore,
    models: modelManager,
    updates,
    windowMode: {
      getState: () => getWindowModeState(mainWindow),
      setMode: (mode) => {
        if (!mainWindow || mainWindow.isDestroyed()) return getWindowModeState(null)
        return applyWindowMode(mainWindow, mode)
      }
    }
  })

  configureMenu()
  mainWindow = createWindow()
  try {
    globalShortcut.register('CommandOrControl+Shift+Space', () => toggleWindowMode())
  } catch {
    // Global shortcut is optional; the in-app compact button always works.
  }
  updates.scheduleAutoCheck()
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  void app.whenReady().then(start)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && engine) {
      mainWindow = createWindow()
    }
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  app.on('will-quit', () => {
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
