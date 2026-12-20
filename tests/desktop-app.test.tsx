// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { AppConfig, DesktopApi, LocalStoreData, PickedImage, ScreenObservation, VisionAnalyzeRequest } from '../apps/desktop/electron/shared/ipc'
import { App } from '../apps/desktop/src/App'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  delete (window as unknown as { aura?: DesktopApi }).aura
})

function createApi(options: { analyze: (request: VisionAnalyzeRequest) => Promise<unknown> }) {
  const picked: PickedImage = {
    path: '/tmp/picked-board.png',
    name: 'board.png',
    size: 2048,
    mimeType: 'image/png',
    dataUrl: 'data:image/png;base64,iVBORw0KGgo='
  }
  let stored: LocalStoreData = {
    version: 1,
    deviceId: '33333333-3333-4333-8333-333333333333',
    conversations: [],
    messages: [],
    attachments: [],
    runs: [],
    settings: { syncEnabled: false, theme: 'dark', onboarded: false }
  }
  const saved: LocalStoreData[] = []
  const config: AppConfig = {
    appVersion: '0.1.0',
    appEnv: 'test',
    platform: 'linux',
    devicePlatform: 'linux',
    hostname: 'test-host',
    deviceName: 'Test Desktop',
    isPackaged: false,
    secureStorageAvailable: false,
    sync: { configured: false, url: '', anonKey: '' },
    vision: {
      modelId: 'VisionPsy2-850M',
      quantization: 'Q4_K_M (imatrix GGUF) + Q8_0 vision projector',
      runtime: '@qvac/sdk@0.27.0+test',
      device: 'cpu',
      local: true,
      modelSource: 'local',
      license: 'Apache-2.0',
      source: 'test',
      modelFilename: 'VisionPsy2-850M-q4_k_m-imat.gguf',
      modelPath: '/models/VisionPsy2-850M-q4_k_m-imat.gguf',
      projectionPath: '/models/mmproj-VisionPsy2-850M-q8.gguf'
    }
  }
  const persistence = vi.fn(async (path: string, conversationId: string) => ({
    path: `/userData/attachments/${conversationId}/stored-board.png`
  }))
  const analyze = vi.fn(options.analyze)
  const capturedAt = '2026-12-20T10:00:00.000Z'
  const makeObservation = (overrides: Partial<ScreenObservation> = {}): ScreenObservation => ({
    sourceId: 'screen:1',
    sourceName: 'Desktop 1',
    sourceType: 'screen',
    changed: true,
    reused: false,
    difference: 1,
    hash: '00'.repeat(256),
    observedAt: capturedAt,
    cachedCaptureAt: capturedAt,
    capture: {
      ...picked,
      path: '/tmp/capture-screen.png',
      name: 'Screen capture — Desktop 1',
      dataUrl: 'data:image/png;base64,AAAA',
      width: 1440,
      height: 900,
      capturedAt,
      sourceId: 'screen:1',
      sourceName: 'Desktop 1',
      sourceType: 'screen'
    },
    ...overrides
  })
  const observe = vi.fn().mockResolvedValue(makeObservation())
  const api: DesktopApi = {
    getConfig: vi.fn().mockResolvedValue(config),
    vision: {
      getStatus: vi.fn().mockResolvedValue({ status: null, ready: false }),
      prepare: vi.fn().mockResolvedValue({
        phase: 'ready',
        message: 'VisionPsy2-850M ready locally',
        local: true,
        modelId: 'VisionPsy2-850M',
        runtime: config.vision.runtime,
        device: 'linux-cpu'
      }),
      analyze,
      cancel: vi.fn().mockResolvedValue(undefined),
      onStatus: vi.fn(() => () => undefined),
      onToken: vi.fn(() => () => undefined)
    },
    capture: {
      listSources: vi.fn().mockResolvedValue([]),
      saveSource: vi.fn(),
      observe,
      discard: vi.fn().mockResolvedValue(undefined)
    },
    files: {
      pickImage: vi.fn().mockResolvedValue(picked),
      readImageDataUrl: vi.fn().mockResolvedValue('data:image/png;base64,iVBORw0KGgo='),
      persistImage: persistence,
      saveTempImage: vi.fn(),
      discardTemp: vi.fn().mockResolvedValue(undefined),
      deleteLocal: vi.fn().mockResolvedValue(undefined)
    },
    safe: {
      copyText: vi.fn().mockResolvedValue(undefined),
      copySuggestedCommand: vi.fn().mockResolvedValue(undefined),
      saveNote: vi.fn().mockResolvedValue({ path: '/notes/note.md' })
    },
    session: {
      load: vi.fn().mockResolvedValue(null),
      save: vi.fn().mockResolvedValue({ persisted: false }),
      clear: vi.fn().mockResolvedValue(undefined)
    },
    store: {
      load: vi.fn().mockResolvedValue(stored),
      save: vi.fn(async (data: LocalStoreData) => {
        stored = data
        saved.push(data)
      })
    },
    clearLocalData: vi.fn(),
    onMenuNewConversation: vi.fn(() => () => undefined),
    windowMode: {
      getMode: vi.fn().mockResolvedValue({ mode: 'expanded', alwaysOnTop: false, width: 1360, height: 880 }),
      setMode: vi.fn(async (mode) => ({
        mode,
        alwaysOnTop: mode === 'compact',
        width: mode === 'compact' ? 430 : 1360,
        height: mode === 'compact' ? 640 : 880
      })),
      onMode: vi.fn(() => () => undefined)
    },
    models: {
      getState: vi.fn().mockResolvedValue({
        modelId: 'VisionPsy2-850M',
        ready: true,
        source: 'development',
        cacheDirectory: '/tmp/aura-models',
        totalBytes: 577305408,
        cachedBytes: 577305408,
        downloading: false,
        progress: null,
        error: null,
        files: [
          {
            role: 'model',
            filename: 'VisionPsy2-850M-q4_k_m-imat.gguf',
            url: 'https://example.invalid/model.gguf',
            cachePath: '/tmp/aura-models/VisionPsy2-850M-q4_k_m-imat.gguf',
            activePath: '/models/VisionPsy2-850M-q4_k_m-imat.gguf',
            source: 'development',
            expectedBytes: 463741120,
            expectedSha256: '0'.repeat(64),
            present: true,
            bytes: 463741120
          },
          {
            role: 'projector',
            filename: 'mmproj-VisionPsy2-850M-q8.gguf',
            url: 'https://example.invalid/mmproj.gguf',
            cachePath: '/tmp/aura-models/mmproj-VisionPsy2-850M-q8.gguf',
            activePath: '/models/mmproj-VisionPsy2-850M-q8.gguf',
            source: 'development',
            expectedBytes: 113564288,
            expectedSha256: '1'.repeat(64),
            present: true,
            bytes: 113564288
          }
        ]
      }),
      download: vi.fn(),
      cancel: vi.fn().mockResolvedValue(undefined),
      onState: vi.fn(() => () => undefined)
    },
    updates: {
      getState: vi.fn().mockResolvedValue({
        enabled: false,
        configured: false,
        currentVersion: '0.1.0',
        status: 'disabled',
        version: null,
        releaseName: null,
        releaseNotes: null,
        percent: null,
        transferred: null,
        total: null,
        message: 'Auto-update applies to packaged builds.',
        detail: null,
        lastCheckedAt: null
      }),
      check: vi.fn(),
      download: vi.fn(),
      install: vi.fn().mockResolvedValue(undefined),
      onState: vi.fn(() => () => undefined)
    }
  }
  return { api, analyze, persistence, saved, picked, observe, makeObservation, getStored: () => stored }
}

describe('desktop application flow', () => {
  it('runs attach -> fail -> retry -> edit while preserving the original model output locally', async () => {
    const user = userEvent.setup()
    let calls = 0
    const harness = createApi({
      analyze: async () => {
        calls += 1
        if (calls === 1) {
          throw Object.assign(new Error('The model could not finish analysing this image. Please try again.'), {
            aura: {
              code: 'INFERENCE_FAILED',
              message: 'native backend error',
              userMessage: 'The model could not finish analysing this image. Please try again.',
              retryable: true
            }
          })
        }
        return {
          text: 'Visible label reads AURA DEV BOARD, model A-850. Exact specifications are not visible.',
          modelId: 'VisionPsy2-850M',
          runtime: '@qvac/sdk@0.27.0+test',
          durationMs: 4321,
          device: 'linux-cpu',
          stats: { promptTokens: 668, generatedTokens: 24, backendDevice: 'cpu' }
        }
      }
    })
    ;(window as unknown as { aura: DesktopApi }).aura = harness.api
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Control Centre' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Your screen, understood locally/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Read', pressed: false }))
    expect(screen.getByRole('button', { name: 'Read', pressed: true })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Attach image/i }))
    expect(await screen.findByText('board.png')).toBeInTheDocument()

    const input = screen.getByLabelText('Ask LocalPilot Vision about the screen')
    await user.type(input, 'What is this object?')
    await user.click(screen.getByRole('button', { name: /^Send$/i }))

    const errorAlert = await screen.findByRole('alert')
    expect(errorAlert).toHaveTextContent('The model could not finish analysing this image. Please try again.')
    expect(screen.getByText('Task did not finish')).toBeInTheDocument()
    expect(harness.analyze).toHaveBeenCalledTimes(1)
    expect(harness.analyze.mock.calls[0]?.[0]).toMatchObject({
      preset: 'read',
      question: 'What is this object?',
      imagePaths: [expect.stringMatching(/^\/userData\/attachments\/.+\/stored-board\.png$/)],
      history: []
    })

    await user.click(screen.getByRole('button', { name: /Try again/i }))
    expect(
      await screen.findByText('Visible label reads AURA DEV BOARD, model A-850. Exact specifications are not visible.')
    ).toBeInTheDocument()
    expect(harness.analyze).toHaveBeenCalledTimes(2)
    expect(harness.analyze.mock.calls[1]?.[0]).toMatchObject({
      preset: 'read',
      question: 'What is this object?',
      imagePaths: [expect.stringMatching(/^\/userData\/attachments\/.+\/stored-board\.png$/)],
    })
    expect(harness.persistence).toHaveBeenCalledWith('/tmp/picked-board.png', expect.any(String))
    expect(screen.getByText('VisionPsy2-850M')).toBeInTheDocument()
    expect(screen.getByText('4.3 s')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'What is this object?' })).toBeInTheDocument()

    // Human review: edit the answer; the original generated content stays available.
    const answer = screen.getByRole('article', { name: 'LocalPilot Vision answer' })
    await user.click(within(answer).getByRole('button', { name: /Edit answer/i }))
    const editor = within(answer).getByLabelText('Edit answer text')
    await user.clear(editor)
    await user.type(editor, 'Human-reviewed: AURA DEV BOARD, model A-850. Verify specs elsewhere.')
    await user.click(within(answer).getByRole('button', { name: 'Save edit' }))
    expect(within(answer).getByText('Edited · original kept')).toBeInTheDocument()
    expect(within(answer).getByText('Human-reviewed: AURA DEV BOARD, model A-850. Verify specs elsewhere.')).toBeInTheDocument()
    await user.click(within(answer).getByRole('button', { name: /View original model output/i }))
    expect(
      within(answer).getByText('Visible label reads AURA DEV BOARD, model A-850. Exact specifications are not visible.')
    ).toBeInTheDocument()

    await waitFor(() => {
      const latest = harness.saved.at(-1)
      const edited = latest?.messages.find((message) => message.role === 'assistant')
      expect(edited?.content).toBe('Human-reviewed: AURA DEV BOARD, model A-850. Verify specs elsewhere.')
      expect(edited?.originalContent).toBe(
        'Visible label reads AURA DEV BOARD, model A-850. Exact specifications are not visible.'
      )
      expect(latest?.runs.at(-1)).toMatchObject({ success: true, modelId: 'VisionPsy2-850M', durationMs: 4321 })
    })
  }, 20_000)

  it('observes the screen, reports real change states and reuses cached frames when unchanged', async () => {
    const user = userEvent.setup()
    const harness = createApi({ analyze: vi.fn() })
    harness.observe
      .mockResolvedValueOnce(harness.makeObservation())
      .mockResolvedValueOnce(
        harness.makeObservation({ changed: false, reused: true, difference: 0.01 })
      )
    ;(window as unknown as { aura: DesktopApi }).aura = harness.api
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Control Centre' })).toBeInTheDocument()
    const observeButtons = screen.getAllByRole('button', { name: /Observe screen/i })
    await user.click(observeButtons[0])
    expect(await screen.findByText('New screen content captured')).toBeInTheDocument()
    expect(screen.getByAltText('Observed screen context: Desktop 1')).toBeInTheDocument()
    expect(harness.observe).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: /Observe again/i }))
    expect(await screen.findByText('Unchanged · cached context reused')).toBeInTheDocument()
    expect(harness.observe).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('button', { name: /^Send$/i })).toBeEnabled()
  }, 20_000)
})
