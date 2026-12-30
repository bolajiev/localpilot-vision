#!/usr/bin/env node
/**
 * LocalPilot Vision desktop smoke test.
 *
 * Launches the built Electron app (apps/desktop/dist + dist-electron) under
 * Xvfb on headless Linux (or the current display otherwise), then verifies:
 *   - the renderer loads the quick-scan Assistant shell with context isolation
 *   - the narrow preload API includes the quick orb/popup bridge
 *   - local config, model cache state, safe storage and IPC validation hold
 *   - real screen capture and screen-diff cache reuse work
 *   - the floating orb window appears when the main window hides, stays
 *     always-on-top, and its real click triggers a capture attempt
 *   - the floating answer popup shows the real error state, always-on-top,
 *     and Escape collapses it back to the orb with no junk session saved
 *   - a successful quick capture cancelled before inference leaves no session
 *   - local store persistence, History, the cardless result view, pairing,
 *     Settings and the LocalPilot Vision Home dark theme all work
 *
 * It does NOT run real model inference (loading the model takes minutes); the
 * real on-device inference evidence lives in evaluation/RESULTS.md.
 * Screenshots and a JSON report are written to evaluation/outputs/.
 *
 * Usage: npm run build && npm run smoke:desktop
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DESKTOP_DIR = join(ROOT, 'apps/desktop')
const OUT_DIR = join(ROOT, 'evaluation/outputs')
const require = createRequire(import.meta.url)

// Headless Linux: re-exec under a throwaway Xvfb server.
if (process.platform === 'linux' && !process.env.DISPLAY && !process.env.AURA_SMOKE_IN_XVFB) {
  const result = spawnSync(
    'xvfb-run',
    ['-a', '-s', '-screen 0 1440x960x24', process.execPath, fileURLToPath(import.meta.url), ...process.argv.slice(2)],
    { stdio: 'inherit', env: { ...process.env, AURA_SMOKE_IN_XVFB: '1' } }
  )
  if (result.error) {
    console.error(`Could not start xvfb-run: ${result.error.message}`)
    process.exit(1)
  }
  process.exit(result.status ?? 1)
}

function sleep(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms))
}

async function waitFor(predicate, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs
  let lastValue
  while (Date.now() < deadline) {
    try {
      lastValue = await predicate()
      if (lastValue) return lastValue
    } catch {
      // keep polling until the deadline
    }
    await sleep(100)
  }
  throw new Error(`Timed out waiting for ${label}`)
}

async function main() {
  const mainBundle = join(DESKTOP_DIR, 'dist-electron/main.mjs')
  const preloadBundle = join(DESKTOP_DIR, 'dist-electron/preload.cjs')
  const rendererIndex = join(DESKTOP_DIR, 'dist/index.html')
  for (const file of [mainBundle, preloadBundle, rendererIndex]) {
    assert.ok(existsSync(file), `Missing build artifact ${file}. Run "npm run build" first.`)
  }

  mkdirSync(OUT_DIR, { recursive: true })
  const { _electron: electron } = await import('playwright-core')
  const xdgConfig = mkdtempSync(join(tmpdir(), 'aura-smoke-xdg-'))
  const userDataDir = join(xdgConfig, '@aura', 'desktop')
  const screenshots = {
    control: join(OUT_DIR, 'desktop-control.png'),
    result: join(OUT_DIR, 'desktop-result.png'),
    history: join(OUT_DIR, 'desktop-history.png'),
    orb: join(OUT_DIR, 'desktop-orb.png'),
    popup: join(OUT_DIR, 'desktop-popup.png'),
    settings: join(OUT_DIR, 'desktop-settings.png'),
    night: join(OUT_DIR, 'desktop-night.png'),
    intake: join(OUT_DIR, 'desktop-intake.png'),
    preview: join(OUT_DIR, 'desktop-preview.png'),
    activity: join(OUT_DIR, 'desktop-activity.png'),
    historyEmpty: join(OUT_DIR, 'desktop-history-empty.png')
  }
  const checks = []
  const consoleErrors = []
  const pageErrors = []
  const trackedPages = new WeakSet()
  const startedAt = new Date().toISOString()
  let electronApp = null
  let page = null

  const trackPage = (target) => {
    if (!target || trackedPages.has(target)) return
    trackedPages.add(target)
    target.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(`${target.url()}: ${message.text()}`)
    })
    target.on('pageerror', (error) => pageErrors.push(`${target.url()}: ${error.message}`))
  }

  const findPage = async (surface) => {
    const found = await waitFor(
      () =>
        electronApp.windows().find((candidate) => {
          const url = candidate.url()
          if (surface === 'main') return !url.includes('surface=')
          return url.includes(`surface=${surface}`)
        }),
      15_000,
      `${surface} window`
    )
    trackPage(found)
    return found
  }

  const check = async (name, fn) => {
    try {
      const detail = await fn()
      checks.push({ name, ok: true, ...(detail === undefined ? {} : { detail }) })
      console.log(`  ok  ${name}`)
    } catch (error) {
      checks.push({ name, ok: false, error: error instanceof Error ? error.message : String(error) })
      console.error(`FAIL  ${name}: ${error instanceof Error ? error.message : String(error)}`)
      throw error
    }
  }

  try {
    const env = {
      ...process.env,
      XDG_CONFIG_HOME: xdgConfig,
      AURA_APP_ENV: 'smoke',
      ELECTRON_DISABLE_SANDBOX: '1'
    }
    const launchArgs = [DESKTOP_DIR]
    if (typeof process.getuid === 'function' && process.getuid() === 0) {
      launchArgs.push('--no-sandbox')
    }

    electronApp = await electron.launch({
      executablePath: require('electron'),
      args: launchArgs,
      env,
      timeout: 30_000
    })
    await electronApp.firstWindow({ timeout: 20_000 })
    page = await findPage('main')
    trackPage(page)

    await check('renderer loads the LocalPilot Vision Home dark desktop design', async () => {
      await page.getByRole('heading', { name: 'What do you see?' }).waitFor({ timeout: 20_000 })
      assert.equal(await page.title(), 'LocalPilot Vision')
      assert.equal(await page.getByText('Capture your screen, a window or an image, then ask.').isVisible(), true)
      assert.equal(await page.getByText('Quick scan', { exact: true }).first().isVisible(), true)
      assert.equal(await page.getByText('Capture the whole display').isVisible(), true)
      assert.equal(await page.getByText('Screen orb', { exact: true }).isVisible(), true)
      assert.equal(await page.getByText('Phone link', { exact: true }).first().isVisible(), true)
      assert.equal(await page.getByText('Local model', { exact: true }).first().isVisible(), true)
      assert.equal(await page.getByText('Runs on this computer.').isVisible(), true)
      assert.equal(await page.getByText('No cloud vision.').isVisible(), true)
      assert.equal(await page.getByRole('button', { name: /^(Understand|Read|Work)$/ }).count(), 0)
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark')
      const state = await waitFor(
        async () => {
          const next = await page.evaluate(() => window.aura.quick.getState())
          return next.appReady ? next : null
        },
        5000,
        'renderer ready handshake'
      )
      return { title: await page.title(), appReady: state.appReady, shortcut: state.shortcut }
    })

    await check('renderer is isolated from Node and exposes only the narrow preload API', async () => {
      const surface = await page.evaluate(() => ({
        aura: typeof window.aura,
        keys: Object.keys(window.aura ?? {}).sort(),
        quickKeys: Object.keys(window.aura?.quick ?? {}).sort(),
        requireType: typeof window.require,
        processType: typeof window.process,
        bufferType: typeof window.Buffer,
        ipcRendererType: typeof window.ipcRenderer
      }))
      assert.equal(surface.aura, 'object')
      assert.deepEqual(surface.keys, [
        'capture',
        'clearLocalData',
        'files',
        'getConfig',
        'models',
        'onMenuNewConversation',
        'quick',
        'safe',
        'session',
        'store',
        'updates',
        'vision'
      ])
      assert.ok(surface.quickKeys.includes('scan'))
      assert.ok(surface.quickKeys.includes('onOverlay'))
      assert.ok(surface.quickKeys.includes('getContext'))
      assert.ok(surface.quickKeys.includes('beginPopupDrag'))
      assert.equal(surface.requireType, 'undefined')
      assert.equal(surface.processType, 'undefined')
      assert.equal(surface.bufferType, 'undefined')
      assert.equal(surface.ipcRendererType, 'undefined')
      return surface
    })

    await page.evaluate(() => document.fonts?.ready)
    await page.screenshot({ path: screenshots.control })
    console.log(`  screenshot ${screenshots.control}`)

    await check('History empty state renders in the supplied dark design', async () => {
      await page.getByRole('button', { name: 'History', exact: true }).click()
      await page.getByPlaceholder('Search scans').waitFor({ timeout: 5000 })
      await page.getByText(/No scans yet/i).waitFor({ timeout: 5000 })
      await page.waitForTimeout(200)
      await page.screenshot({ path: screenshots.historyEmpty })
      console.log(`  screenshot ${screenshots.historyEmpty}`)
      await page.getByRole('button', { name: 'Home', exact: true }).click()
      await page.getByRole('heading', { name: 'What do you see?' }).waitFor({ timeout: 5000 })
      return { view: 'history-empty' }
    })

    let config
    await check('config resolves local VisionPsy2-850M with QVAC 0.27 runtime', async () => {
      config = await page.evaluate(() => window.aura.getConfig())
      assert.equal(config.vision.local, true)
      assert.equal(config.vision.modelId, 'VisionPsy2-850M')
      assert.equal(config.vision.device, 'gpu')
      assert.match(config.vision.runtime, /@qvac\/sdk@0\.27\.0/)
      assert.equal(config.vision.license, 'Apache-2.0')
      const localModelExpected = existsSync(join(ROOT, '.models/VisionPsy2-850M-q4_k_m-imat.gguf'))
      if (localModelExpected) {
        assert.equal(config.vision.modelSource, 'local')
        assert.ok(config.vision.modelPath && existsSync(config.vision.modelPath))
        assert.ok(config.vision.projectionPath && existsSync(config.vision.projectionPath))
      }
      return {
        modelId: config.vision.modelId,
        modelSource: config.vision.modelSource,
        runtime: config.vision.runtime,
        device: config.vision.device,
        local: config.vision.local,
        syncConfigured: config.sync.configured,
        secureStorageAvailable: config.secureStorageAvailable,
        platform: config.platform
      }
    })

    await check('model cache state is exposed and desktop auto-update is disabled in dev builds', async () => {
      const runtime = await page.evaluate(async () => ({
        models: await window.aura.models.getState(),
        updates: await window.aura.updates.getState()
      }))
      assert.equal(runtime.models.modelId, 'VisionPsy2-850M')
      assert.equal(runtime.models.ready, true)
      assert.equal(runtime.models.files.length, 2)
      assert.equal(runtime.models.files.every((file) => file.present), true)
      assert.ok(runtime.models.cacheDirectory.endsWith('/models'))
      assert.equal(runtime.updates.enabled, false)
      assert.equal(runtime.updates.configured, false)
      assert.equal(runtime.updates.status, 'disabled')
      assert.equal(runtime.updates.currentVersion, '0.1.3')
      return {
        modelReady: runtime.models.ready,
        modelSource: runtime.models.source,
        cacheDirectory: runtime.models.cacheDirectory.replace(/^.*(\/@aura\/desktop\/models)$/, '<userData>$1'),
        modelFiles: runtime.models.files.map((file) => file.role),
        totalBytes: runtime.models.totalBytes,
        updatesEnabled: runtime.updates.enabled,
        updatesStatus: runtime.updates.status
      }
    })

    await check('session tokens stay in memory when OS secure storage is unavailable', async () => {
      const result = await page.evaluate(async () => {
        const before = await window.aura.session.load()
        const saved = await window.aura.session.save({
          accessToken: 'smoke-access-token-not-real',
          refreshToken: 'smoke-refresh-token-not-real',
          userId: '00000000-0000-4000-8000-000000000000'
        })
        const loaded = await window.aura.session.load()
        await window.aura.session.clear()
        const cleared = await window.aura.session.load()
        return { before, saved, loaded, cleared }
      })
      assert.equal(result.before, null)
      assert.equal(result.saved.persisted, config.secureStorageAvailable)
      assert.equal(result.loaded?.userId, '00000000-0000-4000-8000-000000000000')
      assert.equal(result.cleared, null)
      await waitFor(() => existsSync(userDataDir), 5000, 'userData directory')
      const sessionFile = join(userDataDir, 'session.bin')
      assert.equal(existsSync(sessionFile), Boolean(config.secureStorageAvailable))
      return { persisted: result.saved.persisted, sessionFileExists: existsSync(sessionFile) }
    })

    await check('IPC rejects unauthorized paths and malformed analysis requests without loading the model', async () => {
      const result = await page.evaluate(async () => {
        const readFile = await window.aura.files
          .readImageDataUrl('/etc/hostname')
          .then(() => ({ rejected: false }))
          .catch((error) => ({ rejected: true, envelope: error }))
        const analyze = await window.aura.vision
          .analyze({
            requestId: 'smoke-unauthorized',
            preset: 'understand',
            question: 'What is shown in this image?',
            imagePaths: ['/etc/hostname'],
            history: []
          })
          .then(() => ({ rejected: false }))
          .catch((error) => ({ rejected: true, envelope: error }))
        const status = await window.aura.vision.getStatus()
        return { readFile, analyze, status }
      })
      assert.equal(result.readFile.rejected, true)
      assert.equal(result.readFile.envelope?.__auraError, true)
      assert.equal(result.readFile.envelope?.error?.code, 'INVALID_IMAGE')
      assert.ok(result.readFile.envelope?.error?.userMessage)
      assert.equal(result.analyze.rejected, true)
      assert.equal(result.analyze.envelope?.__auraError, true)
      assert.equal(result.analyze.envelope?.error?.code, 'INVALID_IMAGE')
      assert.ok(result.analyze.envelope?.error?.userMessage)
      assert.notEqual(result.analyze.envelope?.error?.userMessage, result.analyze.envelope?.error?.message)
      assert.equal(result.status.ready, false)
      assert.equal(result.status.status, null)
      return {
        readFileCode: result.readFile.envelope?.error?.code,
        analyzeCode: result.analyze.envelope?.error?.code,
        analyzeUserMessage: result.analyze.envelope?.error?.userMessage,
        modelStillUnloaded: !result.status.ready
      }
    })

    await check('explicit safe actions write only a note inside app data and reject multiline commands', async () => {
      const result = await page.evaluate(async () => {
        const note = await window.aura.safe.saveNote(
          'Visible label reads AURA DEV BOARD.\nSmoke note written after explicit request.',
          'Smoke Note'
        )
        const badCommand = await window.aura.safe
          .copySuggestedCommand('echo one\necho two')
          .then(() => ({ rejected: false }))
          .catch((error) => ({ rejected: true, code: error?.error?.code, message: error?.error?.userMessage }))
        return { note, badCommand }
      })
      assert.ok(result.note.path.startsWith(join(userDataDir, 'notes')), 'note must stay inside app data')
      const body = readFileSync(result.note.path, 'utf8')
      assert.match(body, /^# Smoke Note\n/)
      assert.match(body, /Smoke note written after explicit request\./)
      assert.equal(statSync(result.note.path).mode & 0o777, 0o600)
      assert.equal(result.badCommand.rejected, true)
      assert.equal(result.badCommand.code, 'VALIDATION_FAILED')
      return {
        notePath: result.note.path.replace(userDataDir, '<userData>'),
        noteMode: '0600',
        multilineCommandCode: result.badCommand.code
      }
    })

    await check('capture intake and full-size photo preview follow the supplied capture design', async () => {
      await page.getByRole('button', { name: /Observe screen/ }).click()
      await page.getByText('Ask about it', { exact: true }).waitFor({ timeout: 10000 })
      await page.waitForTimeout(300)
      await page.screenshot({ path: screenshots.intake })
      console.log(`  screenshot ${screenshots.intake}`)
      await page.getByRole('button', { name: 'Full size', exact: true }).click()
      const dialog = page.getByRole('dialog')
      await dialog.waitFor({ timeout: 5000 })
      await dialog.getByAltText(/Preview image:/).waitFor({ timeout: 5000 })
      await page.getByText('Photo preview', { exact: true }).waitFor({ timeout: 5000 })
      await page.waitForTimeout(250)
      await page.screenshot({ path: screenshots.preview })
      console.log(`  screenshot ${screenshots.preview}`)
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'detached', timeout: 5000 })
      // Home cancels the unsent intake draft and returns to the scanner.
      await page.getByRole('button', { name: 'Home', exact: true }).click()
      await page.getByRole('heading', { name: 'What do you see?' }).waitFor({ timeout: 5000 })
      return { intake: true, previewDialogOpened: true, returnedHome: true }
    })

    await check('screen observation detects real captures and reuses cached context when unchanged', async () => {
      const result = await page.evaluate(async () => {
        const first = await window.aura.capture.observe(undefined, { force: true })
        const second = await window.aura.capture.observe()
        return { first, second }
      })
      assert.equal(result.first.changed, true)
      assert.equal(result.first.reused, false)
      assert.ok(result.first.capture.path)
      assert.equal(result.second.sourceId, result.first.sourceId)
      assert.equal(result.second.reused, true)
      assert.equal(result.second.capture.path, result.first.capture.path)
      assert.ok(result.second.difference <= 0.03)
      return {
        source: result.first.sourceName,
        dimensions: `${result.first.capture.width}x${result.first.capture.height}`,
        reusedCachedPath: result.second.reused,
        difference: result.second.difference
      }
    })

    await check('floating orb window appears over other apps with shortcut and tray state', async () => {
      await electronApp.evaluate(({ BrowserWindow }) => {
        const main = BrowserWindow.getAllWindows().find((win) => !win.webContents.getURL().includes('surface='))
        if (main) main.hide()
      })
      const state = await waitFor(
        async () => {
          const next = await page.evaluate(() => window.aura.quick.getState())
          return next.orbVisible && !next.mainWindowVisible ? next : null
        },
        6000,
        'orb visible after main window hides'
      )
      assert.equal(state.orbEnabled, true)
      assert.equal(state.popupVisible, false)
      assert.equal(state.shortcut, 'Ctrl+Shift+Space')
      const shortcutRegistered = await electronApp.evaluate(({ globalShortcut }) =>
        globalShortcut.isRegistered('CommandOrControl+Shift+Space')
      )
      assert.equal(shortcutRegistered, true)
      assert.equal(state.trayAvailable, true)

      const orbPage = await findPage('orb')
      await orbPage.locator('.scan-orb').waitFor({ timeout: 5000 })
      assert.equal(await orbPage.title(), 'LocalPilot Vision orb')
      const orbWindow = await electronApp.evaluate(({ BrowserWindow }) => {
        const win = BrowserWindow.getAllWindows().find((candidate) =>
          candidate.webContents.getURL().includes('surface=orb')
        )
        return win
          ? { bounds: win.getBounds(), visible: win.isVisible(), alwaysOnTop: win.isAlwaysOnTop() }
          : null
      })
      assert.ok(orbWindow)
      assert.equal(orbWindow.visible, true)
      assert.equal(orbWindow.alwaysOnTop, true)
      assert.deepEqual([orbWindow.bounds.width, orbWindow.bounds.height], [64, 64])
      await orbPage.screenshot({ path: screenshots.orb, omitBackground: true })
      console.log(`  screenshot ${screenshots.orb}`)
      return {
        orbBounds: orbWindow.bounds,
        alwaysOnTop: orbWindow.alwaysOnTop,
        shortcutRegistered,
        trayAvailable: state.trayAvailable
      }
    })

    await check('orb capture attempt opens the floating popup and Escape collapses back to the orb', async () => {
      await electronApp.evaluate(({ desktopCapturer }) => {
        const original = desktopCapturer.getSources
        globalThis.__auraSmokeRestoreCapturer = () => {
          desktopCapturer.getSources = original
        }
        try {
          desktopCapturer.getSources = async () => {
            throw new Error('smoke capture unavailable')
          }
        } catch {
          Object.defineProperty(desktopCapturer, 'getSources', {
            configurable: true,
            writable: true,
            value: async () => {
              throw new Error('smoke capture unavailable')
            }
          })
        }
      })
      try {
        const orbPage = await findPage('orb')
        await orbPage.locator('.scan-orb').click()
        const loadingState = await waitFor(
          async () => {
            const next = await page.evaluate(() => window.aura.quick.getState())
            return next.popupVisible && next.phase === 'error' ? next : null
          },
          8000,
          'popup error state after failed capture'
        )
        assert.equal(loadingState.orbVisible, false)
        assert.equal(loadingState.scanInFlight, false)
        assert.equal(loadingState.mainWindowVisible, false)

        const popupPage = await findPage('popup')
        await popupPage.locator('.quick-popup-card').waitFor({ timeout: 5000 })
        assert.equal(await popupPage.title(), 'LocalPilot Vision quick scan')
        assert.equal(await popupPage.getByRole('heading', { name: 'Could not finish' }).isVisible(), true)
        assert.equal(await popupPage.getByText(/Screen capture is not available right now/i).isVisible(), true)
        const popupWindow = await electronApp.evaluate(({ BrowserWindow }) => {
          const win = BrowserWindow.getAllWindows().find((candidate) =>
            candidate.webContents.getURL().includes('surface=popup')
          )
          return win
            ? { bounds: win.getBounds(), visible: win.isVisible(), alwaysOnTop: win.isAlwaysOnTop() }
            : null
        })
        assert.ok(popupWindow)
        assert.equal(popupWindow.visible, true)
        assert.equal(popupWindow.alwaysOnTop, true)
        assert.equal(popupWindow.bounds.width, 436)
        const focusedAfterOpen = await electronApp.evaluate(({ BrowserWindow }) =>
          BrowserWindow.getFocusedWindow()?.getTitle() ?? null
        )
        assert.notEqual(focusedAfterOpen, 'LocalPilot Vision quick scan')
        await popupPage.waitForTimeout(200)
        await popupPage.screenshot({ path: screenshots.popup })
        console.log(`  screenshot ${screenshots.popup}`)

        await popupPage.keyboard.press('Escape')
        const collapsed = await waitFor(
          async () => {
            const next = await page.evaluate(() => window.aura.quick.getState())
            return !next.popupVisible && next.orbVisible ? next : null
          },
          5000,
          'Escape collapsing popup back to orb'
        )
        const stored = await page.evaluate(() => window.aura.store.load())
        assert.equal(stored.conversations.length, 0)
        assert.equal(stored.messages.length, 0)
        return {
          popupBounds: popupWindow.bounds,
          alwaysOnTop: popupWindow.alwaysOnTop,
          focusStolen: false,
          focusedAfterOpen,
          collapsedOrbVisible: collapsed.orbVisible,
          junkSessions: stored.conversations.length
        }
      } finally {
        await electronApp.evaluate(({ desktopCapturer }) => {
          if (typeof globalThis.__auraSmokeRestoreCapturer === 'function') {
            globalThis.__auraSmokeRestoreCapturer()
            delete globalThis.__auraSmokeRestoreCapturer
          }
        })
      }
    })

    await check('quick capture cancelled during hidden capture leaves no empty session or inference', async () => {
      const result = await page.evaluate(async () => {
        const scanPromise = window.aura.quick.scan()
        await new Promise((resolve) => setTimeout(resolve, 40))
        const during = await window.aura.quick.getState()
        const cancelled = await window.aura.quick.collapse()
        const settled = await scanPromise
        return { during, cancelled, settled }
      })
      assert.equal(result.during.scanInFlight, true)
      assert.equal(result.during.popupVisible, false)
      assert.equal(result.cancelled.popupVisible, false)
      assert.equal(result.settled.popupVisible, false)
      assert.equal(result.settled.orbVisible, true)
      assert.equal(result.settled.scanInFlight, false)
      await page.waitForTimeout(500)
      const status = await page.evaluate(() => window.aura.vision.getStatus())
      assert.equal(status.status, null)
      assert.equal(status.ready, false)
      const stored = await page.evaluate(() => window.aura.store.load())
      assert.equal(stored.conversations.length, 0)
      assert.equal(stored.messages.length, 0)
      assert.equal(stored.attachments.length, 0)
      return { cancelledDuringCapture: true, modelStillUnloaded: true, junkSessions: stored.conversations.length }
    })

    await check('main window returns and local store persists conversations and History renders the session', async () => {
      await electronApp.evaluate(({ BrowserWindow }) => {
        const main = BrowserWindow.getAllWindows().find((win) => !win.webContents.getURL().includes('surface='))
        if (main) {
          main.show()
          main.focus()
        }
      })
      await waitFor(
        async () => (await page.evaluate(() => window.aura.quick.getState())).mainWindowVisible,
        5000,
        'main window visible again'
      )
      await page.evaluate(async () => {
        const data = await window.aura.store.load()
        const now = new Date().toISOString()
        const answeredAt = new Date(Date.now() + 4200).toISOString()
        const conversationId = crypto.randomUUID()
        const userId = '00000000-0000-4000-8000-000000000000'
        const deviceId = data.deviceId
        const baseConversation = {
          id: conversationId,
          userId,
          title: 'Review desktop status panel',
          activePreset: 'understand',
          createdAt: now,
          updatedAt: answeredAt,
          deletedAt: null,
          sourceDeviceId: deviceId
        }
        const userMessage = {
          id: crypto.randomUUID(),
          conversationId,
          userId,
          deviceId,
          role: 'user',
          content: 'Explain what this screen shows.',
          preset: 'understand',
          createdAt: now,
          editedAt: null,
          attachmentIds: []
        }
        const assistantMessage = {
          id: crypto.randomUUID(),
          conversationId,
          userId,
          deviceId,
          role: 'assistant',
          content: 'The screen shows the LocalPilot Vision Assistant with quick scan, screen orb, phone link and local model status.',
          originalContent: 'The screen shows the LocalPilot Vision Assistant with quick scan, screen orb, phone link and local model status.',
          preset: 'understand',
          modelId: 'VisionPsy2-850M',
          runtime: '@qvac/sdk@0.27.0+smoke',
          durationMs: 4200,
          createdAt: answeredAt,
          editedAt: null,
          attachmentIds: []
        }
        const runRecord = {
          id: crypto.randomUUID(),
          userId,
          conversationId,
          messageId: assistantMessage.id,
          deviceId,
          modelId: 'VisionPsy2-850M',
          runtimeVersion: '@qvac/sdk@0.27.0+smoke',
          devicePlatform: 'linux',
          deviceModel: 'linux-cpu',
          durationMs: 4200,
          success: true,
          errorCode: null,
          createdAt: answeredAt
        }
        await window.aura.store.save({
          ...data,
          conversations: [baseConversation],
          messages: [userMessage, assistantMessage],
          runs: [runRecord],
          settings: { ...data.settings, onboarded: true }
        })
      })
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.getByRole('heading', { name: 'What do you see?' }).waitFor({ timeout: 15000 })
      await page.getByRole('button', { name: 'History', exact: true }).click()
      await page.getByPlaceholder('Search scans').waitFor({ timeout: 5000 })
      await page.getByRole('button', { name: /Review desktop status panel/i }).first().waitFor({ timeout: 5000 })
      await page.waitForTimeout(300)
      await page.screenshot({ path: screenshots.history })
      console.log(`  screenshot ${screenshots.history}`)
      const stored = JSON.parse(readFileSync(join(userDataDir, 'aura-store.json'), 'utf8'))
      assert.equal(stored.conversations.length, 1)
      assert.equal(stored.messages.length, 2)
      await page.getByRole('button', { name: /Review desktop status panel/i }).first().click()
      await page.getByRole('article', { name: 'LocalPilot Vision answer' }).waitFor({ timeout: 5000 })
      return { storedFile: 'aura-store.json', conversations: stored.conversations.length, messages: stored.messages.length }
    })

    await check('Chat result matches the supplied result design with Copy/Save note and no Edit', async () => {
      await page.locator('.v2-page-title').getByText('New capture').waitFor({ timeout: 5000 })
      const answer = page.getByRole('article', { name: 'LocalPilot Vision answer' })
      await answer.waitFor({ timeout: 5000 })
      assert.equal(await answer.getByText(/The screen shows the LocalPilot Vision Assistant/).isVisible(), true)
      assert.equal(await answer.getByRole('button', { name: /^Copy$/i }).isVisible(), true)
      assert.equal(await answer.getByRole('button', { name: /Save note/i }).isVisible(), true)
      assert.equal(await page.getByRole('button', { name: /Edit answer/i }).count(), 0)
      assert.equal(await page.getByRole('button', { name: /^(Understand|Read|Work)$/ }).count(), 0)
      assert.equal(await page.getByPlaceholder('Ask a follow-up').isVisible(), true)
      assert.equal(await page.getByRole('button', { name: 'Attach image', exact: true }).isVisible(), true)
      await page.waitForTimeout(300)
      await page.screenshot({ path: screenshots.result })
      console.log(`  screenshot ${screenshots.result}`)
      return { resultView: 'chat-result', composerAlwaysReady: true, editRemoved: true }
    })

    await check('Activity shows Events and Model runs in the supplied two-column design', async () => {
      await page.getByRole('button', { name: 'Activity', exact: true }).click()
      await page.getByText('Events', { exact: true }).waitFor({ timeout: 5000 })
      await page.getByText('Model runs', { exact: true }).waitFor({ timeout: 5000 })
      await page.getByText('Review desktop status panel', { exact: true }).waitFor({ timeout: 5000 })
      await page.waitForTimeout(250)
      await page.screenshot({ path: screenshots.activity })
      console.log(`  screenshot ${screenshots.activity}`)
      await page.getByRole('button', { name: 'Home', exact: true }).click()
      await page.getByRole('heading', { name: 'What do you see?' }).waitFor({ timeout: 5000 })
      return { view: 'activity' }
    })

    await check('Link phone opens the pairing flow from Settings', async () => {
      await page.getByRole('button', { name: 'Settings', exact: true }).click()
      await page.getByRole('button', { name: /Pair phone/i }).click()
      const dialog = page.getByRole('dialog')
      await dialog.waitFor({ timeout: 5000 })
      assert.equal(await dialog.getByText('Pair your phone').isVisible(), true)
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'detached', timeout: 5000 })
      return { dialogClosedWithEscape: true }
    })

    await check('Settings matches the supplied four-card design', async () => {
      assert.equal(await page.getByText('Local AI', { exact: true }).isVisible(), true)
      assert.equal(await page.getByText('Privacy', { exact: true }).isVisible(), true)
      assert.equal(await page.getByText('Diagnostics', { exact: true }).isVisible(), true)
      assert.equal(await page.getByText(/VisionPsy2-850M/).first().isVisible(), true)
      assert.equal(await page.getByText('Quick scan shortcut', { exact: true }).isVisible(), true)
      assert.equal(await page.getByText('Processing', { exact: true }).isVisible(), true)
      assert.equal(await page.getByRole('button', { name: /^Light$/i }).count(), 0)
      assert.equal(await page.getByRole('button', { name: /^Dark$/i }).count(), 0)
      await page.waitForTimeout(250)
      await page.screenshot({ path: screenshots.settings })
      console.log(`  screenshot ${screenshots.settings}`)
      return { view: 'settings-page', themeToggles: 0 }
    })

    await check('LocalPilot Vision Home dark is the single desktop theme and syncs to the popup', async () => {
      const initialTheme = await page.evaluate(() => document.documentElement.dataset.theme)
      assert.equal(initialTheme, 'dark')
      const palette = await page.evaluate(() => {
        const style = getComputedStyle(document.documentElement)
        return {
          theme: document.documentElement.dataset.theme,
          canvas: style.getPropertyValue('--aura-canvas').trim(),
          accent: style.getPropertyValue('--aura-accent').trim(),
          text: style.getPropertyValue('--aura-text').trim()
        }
      })
      assert.equal(palette.theme, 'dark')
      assert.equal(palette.canvas, '#0a0b0d')
      assert.equal(palette.accent, '#ff5a14')
      assert.equal(palette.text, '#f5f5f0')
      const overlayTheme = await waitFor(
        async () => {
          const overlay = await page.evaluate(() => window.aura.quick.getOverlay())
          return overlay.theme === 'dark' ? overlay.theme : null
        },
        3000,
        'popup theme synced to Home dark'
      )
      await page.getByRole('button', { name: 'Home', exact: true }).click()
      await page.getByRole('heading', { name: 'What do you see?' }).waitFor({ timeout: 5000 })
      await page.waitForTimeout(250)
      await page.screenshot({ path: screenshots.night })
      console.log(`  screenshot ${screenshots.night}`)
      return { initialTheme, palette, overlayTheme }
    })

    await check('closing the main window hides to tray and brings the floating orb back', async () => {
      await electronApp.evaluate(({ BrowserWindow }) => {
        const main = BrowserWindow.getAllWindows().find((win) => !win.webContents.getURL().includes('surface='))
        if (main) main.close()
      })
      const state = await waitFor(
        async () => {
          const next = await page.evaluate(() => window.aura.quick.getState())
          return !next.mainWindowVisible && next.orbVisible ? next : null
        },
        5000,
        'close-to-tray orb visible'
      )
      const stillAlive = await electronApp.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows().some((win) => !win.webContents.getURL().includes('surface='))
      )
      assert.equal(stillAlive, true)
      assert.equal(state.orbVisible, true)
      assert.equal(state.popupVisible, false)
      return { keptInTray: true, orbVisible: state.orbVisible }
    })

    await check('renderer reported no uncaught errors or console errors', async () => {
      for (const candidate of electronApp.windows()) trackPage(candidate)
      await sleep(250)
      assert.deepEqual(pageErrors, [])
      assert.deepEqual(consoleErrors, [])
      return { pageErrors: 0, consoleErrors: 0, windows: electronApp.windows().length }
    })

    const report = {
      generatedAt: new Date().toISOString(),
      startedAt,
      ok: true,
      mode: process.env.DISPLAY ? 'electron-playwright (xvfb or display)' : 'electron-playwright',
      environment: {
        platform: process.platform,
        arch: process.arch,
        display: process.env.DISPLAY ?? null,
        electron: await electronApp.evaluate(({ app }) => process.versions.electron),
        chrome: await electronApp.evaluate(({ app }) => process.versions.chrome),
        node: await electronApp.evaluate(({ app }) => process.versions.node),
        appVersion: await electronApp.evaluate(({ app }) => app.getVersion())
      },
      checks,
      screenshots: Object.fromEntries(
        Object.entries(screenshots).map(([key, file]) => [key, file.replace(`${ROOT}/`, '')])
      )
    }
    writeFileSync(join(OUT_DIR, 'desktop-smoke.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8')
    console.log(`Smoke passed (${checks.length} checks). Report: evaluation/outputs/desktop-smoke.json`)
  } catch (error) {
    if (page && !page.isClosed()) {
      await page.screenshot({ path: join(OUT_DIR, 'desktop-smoke-failure.png') }).catch(() => undefined)
    }
    for (const candidate of electronApp?.windows() ?? []) {
      if (candidate.url().includes('surface=')) {
        await candidate.screenshot({ path: join(OUT_DIR, `desktop-smoke-failure-${candidate.url().includes('orb') ? 'orb' : 'popup'}.png`) }).catch(() => undefined)
      }
    }
    const report = {
      generatedAt: new Date().toISOString(),
      startedAt,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      checks,
      consoleErrors,
      pageErrors
    }
    mkdirSync(OUT_DIR, { recursive: true })
    writeFileSync(join(OUT_DIR, 'desktop-smoke.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8')
    process.exitCode = 1
  } finally {
    if (electronApp) {
      await electronApp.close().catch(() => undefined)
    }
    rmSync(xdgConfig, { recursive: true, force: true })
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
