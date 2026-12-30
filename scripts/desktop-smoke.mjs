#!/usr/bin/env node
/**
 * LocalPilot Vision desktop helper smoke test.
 *
 * Launches the built Electron app under Xvfb and verifies the invisible-helper
 * architecture: Setup-only main window, optional orb off by default, tiny
 * capture bar, screenshot snip overlay, window picker, waiting answer panel
 * (nothing runs until asked), tray/hotkey plumbing, helper independence from
 * the Setup window, and security/preload invariants.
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
  statSync
} from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DESKTOP_DIR = join(ROOT, 'apps/desktop')
const OUT_DIR = join(ROOT, 'evaluation/outputs')

if (process.platform === 'linux' && !process.env.DISPLAY && !process.env.AURA_SMOKE_IN_XVFB) {
  const result = spawnSync(
    'xvfb-run',
    ['-a', '-s', '-screen 0 1440x900x24', process.execPath, fileURLToPath(import.meta.url), ...process.argv.slice(2)],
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
  while (Date.now() < deadline) {
    try {
      const value = await predicate()
      if (value) return value
    } catch {
      // keep polling until the deadline
    }
    await sleep(100)
  }
  throw new Error(`Timed out waiting for ${label}`)
}

async function main() {
  for (const file of ['dist-electron/main.mjs', 'dist-electron/preload.cjs', 'dist/index.html']) {
    assert.ok(existsSync(join(DESKTOP_DIR, file)), `Missing build artifact ${file}. Run "npm run build" first.`)
  }
  const packageJson = JSON.parse(readFileSync(join(DESKTOP_DIR, 'package.json'), 'utf8'))
  mkdirSync(OUT_DIR, { recursive: true })
  const { _electron: electron } = await import('playwright-core')
  const xdgConfig = mkdtempSync(join(tmpdir(), 'aura-helper-smoke-'))
  const userDataDir = join(xdgConfig, '@aura', 'desktop')
  const screenshots = {
    setup: join(OUT_DIR, 'helper-setup.png'),
    captureBar: join(OUT_DIR, 'helper-capture-bar.png'),
    panelWaiting: join(OUT_DIR, 'helper-panel-waiting.png'),
    panelArea: join(OUT_DIR, 'helper-panel-area-waiting.png'),
    windowPicker: join(OUT_DIR, 'helper-window-picker.png'),
    snip: join(OUT_DIR, 'helper-snip.png'),
    panelHistory: join(OUT_DIR, 'helper-panel-history.png')
  }
  const checks = []
  const consoleErrors = []
  const pageErrors = []
  const trackedPages = new WeakSet()
  const startedAt = new Date().toISOString()
  let electronApp = null
  let mainPage = null
  let captureBarPage = null
  let panelPage = null
  let pickerPage = null
  let snipPage = null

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

  const screenshot = async (target, path) => {
    await target.waitForTimeout(250)
    await target.screenshot({ path })
    console.log(`  screenshot ${path}`)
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

  const reopenBar = async () => {
    await mainPage.evaluate(() => window.aura.helper.openCaptureBar())
    await captureBarPage.locator('.capture-bar').waitFor({ state: 'visible', timeout: 5000 })
    await captureBarPage.waitForTimeout(200)
  }

  const closePanel = async () => {
    await panelPage.getByRole('button', { name: 'Close panel' }).click()
    await waitFor(
      async () => !(await electronApp.evaluate(({ BrowserWindow }) => {
        const w = BrowserWindow.getAllWindows().find((win) => win.webContents.getURL().includes('surface=panel'))
        return Boolean(w?.isVisible())
      })),
      4000,
      'panel hidden'
    )
  }

  try {
    const env = {
      ...process.env,
      XDG_CONFIG_HOME: xdgConfig,
      AURA_APP_ENV: 'smoke',
      ELECTRON_DISABLE_SANDBOX: '1'
    }
    const launchArgs = [DESKTOP_DIR]
    if (typeof process.getuid === 'function' && process.getuid() === 0) launchArgs.push('--no-sandbox')

    electronApp = await electron.launch({
      executablePath: createRequire(import.meta.url)('electron'),
      args: launchArgs,
      env,
      timeout: 30_000
    })
    await electronApp.firstWindow({ timeout: 20_000 })
    mainPage = await findPage('main')
    captureBarPage = await findPage('capture-bar')
    panelPage = await findPage('panel')
    await mainPage.waitForLoadState('domcontentloaded')

    await check('first run opens only the Setup window with model, capture and optional phone link', async () => {
      await mainPage.getByRole('heading', { name: 'Set up LocalPilot Vision' }).waitFor({ timeout: 20_000 })
      assert.equal(await mainPage.title(), 'LocalPilot Vision — Setup & Settings')
      assert.equal(await mainPage.getByText('Local AI', { exact: true }).isVisible(), true)
      assert.equal(await mainPage.getByText('Capture from anywhere', { exact: true }).isVisible(), true)
      assert.equal(await mainPage.getByText('Phone link', { exact: false }).first().isVisible(), true)
      assert.equal(await mainPage.getByRole('switch', { name: 'Floating orb' }).getAttribute('aria-checked'), 'false')
      assert.equal(await mainPage.getByRole('button', { name: 'Finish setup' }).isVisible(), true)
      assert.equal(await mainPage.getByText(/Runs quietly from your tray/i).isVisible(), true)
      const visibleWindows = await electronApp.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows().filter((win) => win.isVisible()).map((win) => win.getTitle())
      )
      assert.deepEqual(visibleWindows, ['LocalPilot Vision — Setup & Settings'])
      await mainPage.evaluate(() => document.fonts.ready)
      await screenshot(mainPage, screenshots.setup)
      return { setupOnlyVisible: true, orbOffByDefault: true }
    })

    await check('preload bridge is isolated and exposes only the narrow helper/setup API', async () => {
      const surface = await mainPage.evaluate(() => ({
        aura: typeof window.aura,
        keys: Object.keys(window.aura ?? {}).sort(),
        helperKeys: Object.keys(window.aura?.helper ?? {}).sort(),
        requireType: typeof window.require,
        processType: typeof window.process,
        ipcRendererType: typeof window.ipcRenderer
      }))
      assert.equal(surface.aura, 'object')
      assert.deepEqual(surface.keys, [
        'capture',
        'clearLocalData',
        'files',
        'getConfig',
        'helper',
        'models',
        'onMenuNewConversation',
        'quick',
        'safe',
        'session',
        'setup',
        'store',
        'updates',
        'vision'
      ])
      for (const key of ['openCaptureBar', 'startArea', 'finishSnip', 'ask', 'closePanel', 'getRecent', 'openRecent']) {
        assert.ok(surface.helperKeys.includes(key), key)
      }
      assert.equal(surface.requireType, 'undefined')
      assert.equal(surface.processType, 'undefined')
      assert.equal(surface.ipcRendererType, 'undefined')
      return surface
    })

    await check('config resolves local VisionPsy2-850M with QVAC 0.27 runtime', async () => {
      const config = await mainPage.evaluate(() => window.aura.getConfig())
      assert.equal(config.vision.local, true)
      assert.equal(config.vision.modelId, 'VisionPsy2-850M')
      assert.equal(config.vision.device, 'gpu')
      assert.match(config.vision.runtime, /@qvac\/sdk@0\.27\.0/)
      assert.equal(config.vision.license, 'Apache-2.0')
      return { modelId: config.vision.modelId, device: config.vision.device, runtime: config.vision.runtime }
    })

    await check('model cache state and dev auto-update state are real', async () => {
      const runtime = await mainPage.evaluate(async () => ({
        models: await window.aura.models.getState(),
        updates: await window.aura.updates.getState()
      }))
      assert.equal(runtime.models.modelId, 'VisionPsy2-850M')
      assert.equal(runtime.models.ready, true)
      assert.equal(runtime.models.downloading, false)
      assert.equal(runtime.updates.currentVersion, packageJson.version)
      assert.equal(runtime.updates.enabled, false)
      assert.equal(runtime.updates.status, 'disabled')
      return { modelCached: runtime.models.ready, updateEnabled: runtime.updates.enabled }
    })

    await check('IPC rejects unauthorized paths and malformed analysis requests without loading the model', async () => {
      const result = await mainPage.evaluate(async () => {
        const analyze = await window.aura.vision
          .analyze({
            requestId: 'smoke-unauthorized',
            preset: 'understand',
            question: 'What is shown?',
            imagePaths: ['/etc/hostname'],
            history: []
          })
          .then(() => ({ rejected: false }))
          .catch((error) => ({ rejected: true, envelope: error }))
        const status = await window.aura.vision.getStatus()
        return { analyze, status }
      })
      assert.equal(result.analyze.rejected, true)
      assert.equal(result.analyze.envelope?.__auraError, true)
      assert.equal(result.analyze.envelope?.error?.code, 'INVALID_IMAGE')
      assert.equal(result.status.ready, false)
      return { invalidPathRejected: true, modelStillUnloaded: true }
    })

    await check('explicit safe actions write only a note inside app data and reject multiline commands', async () => {
      const result = await mainPage.evaluate(async () => {
        const note = await window.aura.safe.saveNote(
          'Helper smoke note.\nWritten only after explicit request.',
          'Helper Smoke Note'
        )
        const bad = await window.aura.safe
          .copySuggestedCommand('echo one\necho two')
          .then(() => ({ rejected: false }))
          .catch((error) => ({ rejected: true, code: error?.error?.code }))
        return { note, bad }
      })
      assert.ok(result.note.path.startsWith(join(userDataDir, 'notes')))
      assert.match(readFileSync(result.note.path, 'utf8'), /^# Helper Smoke Note\n/)
      assert.equal(statSync(result.note.path).mode & 0o777, 0o600)
      assert.equal(result.bad.rejected, true)
      assert.equal(result.bad.code, 'VALIDATION_FAILED')
      return { noteMode: '0600', multilineCommandCode: result.bad.code }
    })

    await check('floating orb is optional and off by default; tray/hotkey state is real', async () => {
      const state = await mainPage.evaluate(() => window.aura.quick.getState())
      assert.equal(state.orbEnabled, false)
      assert.equal(state.shortcut, 'Ctrl+Shift+Space')
      assert.equal(state.shortcutRegistered, true)
      assert.equal(state.trayAvailable, true)
      const orbWindowVisible = await electronApp.evaluate(({ BrowserWindow }) => {
        const orb = BrowserWindow.getAllWindows().find((win) => win.webContents.getURL().includes('surface=orb'))
        return orb ? orb.isVisible() : false
      })
      assert.equal(orbWindowVisible, false)
      const enabled = await mainPage.evaluate(() => window.aura.quick.setOrbEnabled(true))
      assert.equal(enabled.orbEnabled, true)
      const disabled = await mainPage.evaluate(() => window.aura.quick.setOrbEnabled(false))
      assert.equal(disabled.orbEnabled, false)
      return { orbOffByDefault: true, shortcutRegistered: true, trayAvailable: true }
    })

    await check('capture bar -> whole screen -> waiting panel (nothing runs until the user asks)', async () => {
      await reopenBar()
      const labels = await captureBarPage.locator('.capture-action').allInnerTexts()
      assert.deepEqual(labels.map((text) => text.trim()), ['Screen', 'Window', 'Area', 'Image'])
      await screenshot(captureBarPage, screenshots.captureBar)
      await captureBarPage.getByRole('button', { name: 'Capture the whole display' }).click()
      await panelPage.locator('.helper-panel.phase-waiting').waitFor({ timeout: 12_000 })
      assert.equal(await panelPage.getByPlaceholder('Ask about this…').isVisible(), true)
      for (const chip of ['Explain this', 'Read the text', 'What’s wrong?']) {
        assert.equal(await panelPage.getByRole('button', { name: chip }).isVisible(), true)
      }
      assert.equal(await panelPage.locator('.helper-capture-preview img').isVisible(), true)
      const capture = (await mainPage.evaluate(() => window.aura.helper.getPanel())).capture
      assert.ok(capture && capture.width > 0 && capture.height > 0)
      assert.equal(
        await panelPage.getByText(`${capture.sourceName} · ${capture.width}×${capture.height}`).isVisible(),
        true
      )
      const state = await mainPage.evaluate(async () => ({
        status: await window.aura.vision.getStatus(),
        store: await window.aura.store.load()
      }))
      assert.equal(state.status.ready, false)
      assert.equal(state.store.conversations.length, 0)
      await screenshot(panelPage, screenshots.panelWaiting)
      await closePanel()
      return { captureBarActions: 4, waitingForQuestion: true, conversationsCreated: 0 }
    })

    await check('Window option opens a picker for real open windows and can be cancelled', async () => {
      await reopenBar()
      await captureBarPage.getByRole('button', { name: 'Pick one open window' }).click()
      pickerPage = await findPage('window-picker')
      await pickerPage.locator('.picker').waitFor({ state: 'visible', timeout: 5000 })
      await pickerPage.getByText('Choose a window', { exact: true }).waitFor({ timeout: 5000 })
      assert.equal(await pickerPage.locator('.picker-card').count() > 0, true)
      await screenshot(pickerPage, screenshots.windowPicker)
      await pickerPage.keyboard.press('Escape')
      await waitFor(
        async () => !(await electronApp.evaluate(({ BrowserWindow }) => {
          const w = BrowserWindow.getAllWindows().find((win) => win.webContents.getURL().includes('surface=window-picker'))
          return Boolean(w?.isVisible())
        })),
        4000,
        'picker hidden'
      )
      return { pickerSources: await pickerPage.locator('.picker-card').count() }
    })

    await check('screenshot-snipping crops a selected area and sends it to the waiting panel', async () => {
      await reopenBar()
      await captureBarPage.getByRole('button', { name: 'Drag to crop an area' }).click()
      snipPage = await findPage('snip')
      await snipPage.locator('.snip-root').waitFor({ state: 'visible', timeout: 8000 })
      await snipPage.locator('.snip-screen').waitFor({ timeout: 5000 })
      await snipPage.waitForTimeout(350)
      await snipPage.mouse.move(220, 150)
      await snipPage.mouse.down()
      await snipPage.mouse.move(700, 450, { steps: 8 })
      await snipPage.getByText('480 × 300').waitFor({ timeout: 3000 })
      await screenshot(snipPage, screenshots.snip)
      await snipPage.mouse.up()
      await panelPage.locator('.helper-panel.phase-waiting').waitFor({ timeout: 10_000 })
      assert.equal(await panelPage.getByText(/Selected area · 480×300/).isVisible(), true)
      await screenshot(panelPage, screenshots.panelArea)
      await closePanel()
      return { area: '480x300', croppedPreview: true }
    })

    await check('Finish setup hides the Setup window and marks onboarding complete', async () => {
      await mainPage.getByRole('button', { name: 'Finish setup' }).click()
      await waitFor(
        async () => !(await electronApp.evaluate(({ BrowserWindow }) => {
          const w = BrowserWindow.getAllWindows().find((win) => !win.webContents.getURL().includes('surface='))
          return Boolean(w?.isVisible())
        })),
        5000,
        'setup window hidden'
      )
      const stored = JSON.parse(readFileSync(join(userDataDir, 'aura-store.json'), 'utf8'))
      assert.equal(stored.settings.onboarded, true)
      assert.equal(stored.settings.theme, 'dark')
      const setupStillAlive = await electronApp.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows().some((win) => !win.webContents.getURL().includes('surface='))
      )
      assert.equal(setupStillAlive, true)
      return { setupHidden: true, onboarded: true, processAlive: true }
    })

    await check('helper still works with Setup hidden; recent scans come from the main-process store', async () => {
      await mainPage.evaluate(async () => {
        const data = await window.aura.store.load()
        const now = new Date().toISOString()
        const answeredAt = new Date(Date.now() + 1000).toISOString()
        const conversationId = crypto.randomUUID()
        const userId = '00000000-0000-4000-8000-000000000000'
        const conversation = {
          id: conversationId,
          userId,
          title: 'Review status panel',
          activePreset: 'understand',
          createdAt: now,
          updatedAt: answeredAt,
          deletedAt: null,
          sourceDeviceId: data.deviceId
        }
        const userMessage = {
          id: crypto.randomUUID(),
          conversationId,
          userId,
          deviceId: data.deviceId,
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
          deviceId: data.deviceId,
          role: 'assistant',
          content: 'The screen shows the helper setup page with local AI and capture controls.',
          originalContent: 'The screen shows the helper setup page with local AI and capture controls.',
          preset: 'understand',
          modelId: 'VisionPsy2-850M',
          runtime: '@qvac/sdk@0.27.0+smoke',
          durationMs: 4200,
          createdAt: answeredAt,
          editedAt: null,
          attachmentIds: []
        }
        await window.aura.store.save({
          ...data,
          conversations: [conversation, ...data.conversations],
          messages: [...data.messages, userMessage, assistantMessage],
          settings: { ...data.settings, onboarded: true }
        })
      })
      const recent = await mainPage.evaluate(() => window.aura.helper.getRecent())
      assert.equal(recent.length, 1)
      assert.equal(recent[0].title, 'Review status panel')
      assert.equal(recent[0].ready, true)
      await mainPage.evaluate((id) => window.aura.helper.openRecent(id), recent[0].id)
      await panelPage.locator('.helper-panel.phase-complete').waitFor({ timeout: 5000 })
      assert.equal(await panelPage.getByText('Explain what this screen shows.').isVisible(), true)
      assert.equal(await panelPage.getByText('The screen shows the helper setup page with local AI and capture controls.').isVisible(), true)
      assert.equal(await panelPage.getByRole('button', { name: 'Copy' }).isVisible(), true)
      assert.equal(await panelPage.getByRole('button', { name: 'Save note' }).isVisible(), true)
      assert.equal(await panelPage.getByPlaceholder('Ask a follow-up…').isVisible(), true)
      await screenshot(panelPage, screenshots.panelHistory)
      await closePanel()
      await reopenBar()
      await captureBarPage.getByRole('button', { name: 'Cancel capture' }).click()
      return { recent: recent.length, openedWithSetupHidden: true }
    })

    await check('all helper windows reported no uncaught errors or console errors', async () => {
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
    const { writeFileSync } = await import('node:fs')
    writeFileSync(join(OUT_DIR, 'desktop-smoke.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8')
    console.log(`Smoke passed (${checks.length} checks). Report: evaluation/outputs/desktop-smoke.json`)
  } catch (error) {
    const { writeFileSync } = await import('node:fs')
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
    console.error(error)
    process.exitCode = 1
  } finally {
    if (electronApp) await electronApp.close().catch(() => undefined)
    rmSync(xdgConfig, { recursive: true, force: true })
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
