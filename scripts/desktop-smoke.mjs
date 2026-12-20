#!/usr/bin/env node
/**
 * AURA desktop smoke test.
 *
 * Launches the built Electron app (apps/desktop/dist + dist-electron) under
 * Xvfb on headless Linux (or the current display otherwise), then verifies:
 *   - the renderer loads with context isolation and no Node globals
 *   - the narrow preload API is exposed and config resolves the local model
 *   - session tokens are not persisted when OS secure storage is unavailable
 *   - IPC rejects unauthorized file paths and malformed requests with the
 *     shared error envelope, without loading the model
 *   - explicit safe actions (save note) write only inside app data
 *   - starting a conversation and switching preset persists to the local store
 *   - Settings shows the local model/runtime diagnostics
 *
 * It does NOT run real model inference (that would add minutes); the real
 * on-device inference evidence lives in evaluation/RESULTS.md. Screenshots and
 * a JSON report are written to evaluation/outputs/.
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
    history: join(OUT_DIR, 'desktop-history.png'),
    result: join(OUT_DIR, 'desktop-result.png'),
    compact: join(OUT_DIR, 'desktop-compact.png'),
    settings: join(OUT_DIR, 'desktop-settings.png'),
    light: join(OUT_DIR, 'desktop-light.png')
  }
  const checks = []
  const consoleErrors = []
  const pageErrors = []
  const startedAt = new Date().toISOString()
  let electronApp = null
  let page = null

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
    page = await electronApp.firstWindow({ timeout: 20_000 })
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text())
    })
    page.on('pageerror', (error) => pageErrors.push(error.message))

    await check('renderer loads the LocalPilot Vision Control Centre', async () => {
      await page.getByRole('heading', { name: 'Control Centre' }).waitFor({ timeout: 20_000 })
      assert.equal(await page.title(), 'LocalPilot Vision')
      assert.equal(await page.getByText('Screen awareness').isVisible(), true)
      assert.equal(await page.getByText('Local runtime').isVisible(), true)
      return { title: await page.title() }
    })

    await check('renderer is isolated from Node and exposes only the narrow preload API', async () => {
      const surface = await page.evaluate(() => ({
        aura: typeof window.aura,
        keys: Object.keys(window.aura ?? {}).sort(),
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
        'safe',
        'session',
        'store',
        'updates',
        'vision',
        'windowMode'
      ])
      assert.equal(surface.requireType, 'undefined')
      assert.equal(surface.processType, 'undefined')
      assert.equal(surface.bufferType, 'undefined')
      assert.equal(surface.ipcRendererType, 'undefined')
      return surface
    })

    await page.evaluate(() => document.fonts?.ready)
    await page.screenshot({ path: screenshots.control })
    console.log(`  screenshot ${screenshots.control}`)

    let config
    await check('config resolves local VisionPsy2-850M with QVAC 0.27 runtime', async () => {
      config = await page.evaluate(() => window.aura.getConfig())
      assert.equal(config.vision.local, true)
      assert.equal(config.vision.modelId, 'VisionPsy2-850M')
      assert.equal(config.vision.device, 'cpu')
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
      assert.equal(runtime.updates.currentVersion, '0.1.0')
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

    await check('screen observation detects real captures and reuses cached context when unchanged', async () => {
      const result = await page.evaluate(async () => {
        const first = await window.aura.capture.observe()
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

    await check('compact assistant resizes the Electron window and restores the expanded workspace', async () => {
      const compact = await page.evaluate(() => window.aura.windowMode.setMode('compact'))
      await page.locator('.app-shell-compact').waitFor({ timeout: 5000 })
      assert.equal(compact.mode, 'compact')
      assert.equal(compact.alwaysOnTop, true)
      assert.ok(compact.width <= 430 && compact.width >= 360)
      await page.waitForTimeout(350)
      await page.screenshot({ path: screenshots.compact })
      console.log(`  screenshot ${screenshots.compact}`)
      const expanded = await page.evaluate(() => window.aura.windowMode.setMode('expanded'))
      await page.waitForTimeout(350)
      assert.equal(expanded.mode, 'expanded')
      assert.equal(expanded.alwaysOnTop, false)
      assert.ok(expanded.width >= 1000)
      return { compact: `${compact.width}x${compact.height}`, expanded: `${expanded.width}x${expanded.height}` }
    })

    await check('local store persists conversations and History renders the transcript as a secondary view', async () => {
      await page.evaluate(async () => {
        const data = await window.aura.store.load()
        const now = new Date().toISOString()
        const conversationId = crypto.randomUUID()
        const userId = '00000000-0000-4000-8000-000000000000'
        const deviceId = data.deviceId
        const baseConversation = {
          id: conversationId,
          userId,
          title: 'Review desktop status panel',
          activePreset: 'work',
          createdAt: now,
          updatedAt: now,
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
          preset: 'work',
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
          content: 'The screen shows the LocalPilot Vision Control Centre with screen awareness, local runtime status and recent activity visible.',
          originalContent: 'The screen shows the LocalPilot Vision Control Centre with screen awareness, local runtime status and recent activity visible.',
          preset: 'work',
          modelId: 'VisionPsy2-850M',
          runtime: '@qvac/sdk@0.27.0+smoke',
          durationMs: 4200,
          createdAt: now,
          editedAt: null,
          attachmentIds: []
        }
        await window.aura.store.save({
          ...data,
          conversations: [baseConversation],
          messages: [userMessage, assistantMessage],
          settings: { ...data.settings, onboarded: true }
        })
      })
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.getByRole('heading', { name: 'Control Centre' }).waitFor({ timeout: 15000 })
      await page.getByRole('button', { name: 'Conversations', exact: true }).click()
      await page.getByRole('button', { name: /Review desktop status panel/i }).first().click()
      await page.getByRole('article', { name: 'LocalPilot Vision answer' }).waitFor({ timeout: 5000 })
      await page.waitForTimeout(300)
      await page.screenshot({ path: screenshots.history })
      console.log(`  screenshot ${screenshots.history}`)
      const stored = JSON.parse(readFileSync(join(userDataDir, 'aura-store.json'), 'utf8'))
      assert.equal(stored.conversations.length, 1)
      assert.equal(stored.messages.length, 2)
      return { storedFile: 'aura-store.json', conversations: stored.conversations.length, messages: stored.messages.length }
    })

    await check('Control Centre presents the latest result with structured request and output hierarchy', async () => {
      await page.getByRole('button', { name: 'Control Centre', exact: true }).click()
      await page.getByRole('article', { name: 'LocalPilot Vision answer' }).waitFor({ timeout: 5000 })
      assert.equal(await page.getByText('Latest result').isVisible(), true)
      assert.equal(await page.getByText('Instruction').first().isVisible(), true)
      await page.waitForTimeout(250)
      await page.screenshot({ path: screenshots.result })
      console.log(`  screenshot ${screenshots.result}`)
      return { resultView: 'structured' }
    })

    await check('Link phone opens the pairing flow', async () => {
      await page.getByRole('button', { name: /Link phone/i }).first().click()
      const dialog = page.getByRole('dialog')
      await dialog.waitFor({ timeout: 5000 })
      assert.equal(await dialog.getByText('Devices & pairing').isVisible(), true)
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'detached', timeout: 5000 })
      return { dialogClosedWithEscape: true }
    })

    await check('New task returns to the Control Centre', async () => {
      await page.getByRole('button', { name: /New task/i }).click()
      await page.getByRole('heading', { name: 'Control Centre' }).waitFor({ timeout: 5000 })
      await page.getByRole('heading', { name: /Your screen, understood locally/i }).waitFor({ timeout: 5000 })
      return { view: 'control' }
    })

    await check('Settings shows the local model and runtime diagnostics', async () => {
      await page.getByRole('button', { name: 'Settings', exact: true }).first().click()
      const dialog = page.getByRole('dialog')
      await dialog.waitFor({ timeout: 5000 })
      await dialog.getByRole('button', { name: 'Local AI', exact: true }).click()
      assert.equal(await dialog.getByText('VisionPsy2-850M', { exact: true }).first().isVisible(), true)
      assert.equal(await dialog.getByText('Local GGUF files', { exact: true }).isVisible(), true)
      assert.equal(await dialog.getByText(/@qvac\/sdk@0\.27\.0/).first().isVisible(), true)
      await page.screenshot({ path: screenshots.settings })
      console.log(`  screenshot ${screenshots.settings}`)
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'detached', timeout: 5000 })
      return { dialogClosedWithEscape: true }
    })

    await check('light theme switches to the monochrome paper palette and back', async () => {
      await page.getByRole('button', { name: 'Settings', exact: true }).first().click()
      let dialog = page.getByRole('dialog')
      await dialog.waitFor({ timeout: 5000 })
      await dialog.getByRole('button', { name: 'General', exact: true }).click()
      await dialog.getByRole('button', { name: /^Light$/i }).click()
      const lightPalette = await page.evaluate(() => {
        const style = getComputedStyle(document.documentElement)
        return {
          theme: document.documentElement.dataset.theme,
          canvas: style.getPropertyValue('--aura-canvas').trim(),
          accent: style.getPropertyValue('--aura-accent').trim(),
          text: style.getPropertyValue('--aura-text').trim()
        }
      })
      assert.equal(lightPalette.theme, 'light')
      assert.equal(lightPalette.canvas, '#f6f6f3')
      assert.equal(lightPalette.accent, '#0d0d0d')
      assert.equal(lightPalette.text, '#0b0b0b')
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'detached', timeout: 5000 })
      await page.screenshot({ path: screenshots.light })
      console.log(`  screenshot ${screenshots.light}`)
      await page.getByRole('button', { name: 'Settings', exact: true }).first().click()
      dialog = page.getByRole('dialog')
      await dialog.waitFor({ timeout: 5000 })
      await dialog.getByRole('button', { name: 'General', exact: true }).click()
      await dialog.getByRole('button', { name: /^Dark$/i }).click()
      const restoredTheme = await page.evaluate(() => document.documentElement.dataset.theme)
      assert.equal(restoredTheme, 'dark')
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'detached', timeout: 5000 })
      return { lightPalette, restoredTheme }
    })

    await check('renderer reported no uncaught errors or console errors', async () => {
      assert.deepEqual(pageErrors, [])
      assert.deepEqual(consoleErrors, [])
      return { pageErrors: 0, consoleErrors: 0 }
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
