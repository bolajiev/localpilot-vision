// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type {
  AppConfig,
  DesktopApi,
  LocalStoreData,
  PickedImage,
  QuickFollowUpPayload,
  QuickOverlayState,
  QuickOverlayUpdate,
  QuickRetryPayload,
  QuickScanPayload,
  QuickUiState,
  ScreenObservation,
  VisionAnalyzeRequest,
  VisionTokenPayload
} from '../apps/desktop/electron/shared/ipc'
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
  let tokenListener: ((payload: VisionTokenPayload) => void) | null = null
  let scanListener: ((payload: QuickScanPayload) => void) | null = null
  let followUpListener: ((payload: QuickFollowUpPayload) => void) | null = null
  let retryListener: ((payload: QuickRetryPayload) => void) | null = null
  let openListener: ((payload: { conversationId: string | null }) => void) | null = null
  let overlay: QuickOverlayState = {
    phase: 'idle',
    question: null,
    text: '',
    sourceName: null,
    sourceType: null,
    capturedAt: null,
    reused: false,
    difference: 0,
    error: null,
    errorCode: null,
    conversationId: null,
    requestId: null,
    modelId: null,
    durationMs: null,
    startedAt: null,
    theme: 'dark',
    turns: []
  }
  const quickState: QuickUiState = {
    orbEnabled: true,
    orbVisible: false,
    popupVisible: false,
    scanInFlight: false,
    phase: 'idle',
    shortcut: 'Ctrl+Shift+Space',
    shortcutRegistered: true,
    trayAvailable: true,
    mainWindowVisible: true,
    appReady: true
  }
  const updateOverlay = vi.fn(async (patch: QuickOverlayUpdate) => {
    overlay = { ...overlay, ...patch }
  })
  const persistCapture = vi.fn(async (_sourcePath: string, conversationId: string) => ({
    path: `/userData/attachments/${conversationId}/stored-capture.png`
  }))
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
      onToken: vi.fn((listener) => {
        tokenListener = listener
        return () => {
          tokenListener = null
        }
      })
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
      persistCapture,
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
    quick: {
      getState: vi.fn().mockResolvedValue(quickState),
      getOverlay: vi.fn(async () => overlay),
      getContext: vi.fn(async () => ({ thumbnail: null })),
      scan: vi.fn().mockResolvedValue(quickState),
      collapse: vi.fn().mockResolvedValue(quickState),
      retry: vi.fn().mockResolvedValue(undefined),
      ask: vi.fn().mockResolvedValue(undefined),
      openInApp: vi.fn().mockResolvedValue(undefined),
      copy: vi.fn().mockResolvedValue(undefined),
      resizePopup: vi.fn().mockResolvedValue(undefined),
      setOrbEnabled: vi.fn(async (enabled) => ({ ...quickState, orbEnabled: enabled })),
      beginOrbDrag: vi.fn().mockResolvedValue(undefined),
      endOrbDrag: vi.fn().mockResolvedValue(undefined),
      beginPopupDrag: vi.fn().mockResolvedValue(undefined),
      endPopupDrag: vi.fn().mockResolvedValue(undefined),
      updateOverlay,
      claimScan: vi.fn().mockResolvedValue(true),
      setReady: vi.fn().mockResolvedValue(undefined),
      onState: vi.fn(() => () => undefined),
      onOverlay: vi.fn(() => () => undefined),
      onContext: vi.fn(() => () => undefined),
      onScan: vi.fn((listener) => {
        scanListener = listener
        return () => {
          scanListener = null
        }
      }),
      onFollowUp: vi.fn((listener) => {
        followUpListener = listener
        return () => {
          followUpListener = null
        }
      }),
      onRetry: vi.fn((listener) => {
        retryListener = listener
        return () => {
          retryListener = null
        }
      }),
      onOpenConversation: vi.fn((listener) => {
        openListener = listener
        return () => {
          openListener = null
        }
      })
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
  return {
    api,
    analyze,
    persistence,
    persistCapture,
    updateOverlay,
    saved,
    picked,
    observe,
    makeObservation,
    getStored: () => stored,
    getOverlay: () => overlay,
    emitToken: (payload: VisionTokenPayload) => tokenListener?.(payload),
    emitScan: (payload: QuickScanPayload) => scanListener?.(payload),
    emitFollowUp: (payload: QuickFollowUpPayload) => followUpListener?.(payload),
    emitRetry: (payload: QuickRetryPayload) => retryListener?.(payload),
    emitOpen: (payload: { conversationId: string | null }) => openListener?.(payload)
  }
}

describe('desktop application flow', () => {
  it('runs attach -> intake -> fail -> retry -> edit while preserving the original model output locally', async () => {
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

expect(await screen.findByRole('heading', { name: 'What do you see?' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^(Understand|Read|Work)$/ })).not.toBeInTheDocument()

fireEvent.click(screen.getByRole('button', { name: /Attach image/i }))
expect(await screen.findByText('board.png')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Ask about this capture.' })).toBeInTheDocument()

    const input = screen.getByLabelText('What do you want to know?')
fireEvent.change(input, { target: { value: 'What is this object?' } })
fireEvent.click(screen.getByRole('button', { name: 'Analyze capture' }))

const errorAlert = await screen.findByRole('alert')
    expect(errorAlert).toHaveTextContent('The model could not finish analysing this image. Please try again.')
    expect(screen.getByText('Task did not finish')).toBeInTheDocument()
    expect(harness.analyze).toHaveBeenCalledTimes(1)
    expect(harness.analyze.mock.calls[0]?.[0]).toMatchObject({
      preset: 'understand',
      question: 'What is this object?',
      imagePaths: [expect.stringMatching(/^\/userData\/attachments\/.+\/stored-board\.png$/)],
      history: []
    })

fireEvent.click(screen.getByRole('button', { name: /Try again/i }))
expect(
      await screen.findByText('Visible label reads AURA DEV BOARD, model A-850. Exact specifications are not visible.')
    ).toBeInTheDocument()
    expect(harness.analyze).toHaveBeenCalledTimes(2)
    expect(harness.analyze.mock.calls[1]?.[0]).toMatchObject({
      preset: 'understand',
      question: 'What is this object?',
      imagePaths: [expect.stringMatching(/^\/userData\/attachments\/.+\/stored-board\.png$/)],
    })
    expect(harness.persistence).toHaveBeenCalledWith('/tmp/picked-board.png', expect.any(String))
    expect(screen.getAllByText('VisionPsy2-850M').length).toBeGreaterThan(0)
    expect(screen.getByText('4.3 s')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'What is this object?' })).toBeInTheDocument()

    // Human review: edit the answer; the original generated content stays available.
const answer = screen.getByRole('article', { name: 'LocalPilot Vision answer' })
    fireEvent.click(within(answer).getByRole('button', { name: /Edit answer/i }))
    const editor = within(answer).getByLabelText('Edit answer text')
fireEvent.change(editor, { target: { value: 'Human-reviewed: AURA DEV BOARD, model A-850. Verify specs elsewhere.' } })
fireEvent.click(within(answer).getByRole('button', { name: 'Save edit' }))
expect(within(answer).getByText('Edited · original kept')).toBeInTheDocument()
    expect(within(answer).getByText('Human-reviewed: AURA DEV BOARD, model A-850. Verify specs elsewhere.')).toBeInTheDocument()
    fireEvent.click(within(answer).getByRole('button', { name: /View original model output/i }))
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
  }, 60_000)

  it('observes the screen into an intake, reports real change states and reuses cached frames when unchanged', async () => {
    const harness = createApi({ analyze: vi.fn() })
    harness.observe
      .mockResolvedValueOnce(harness.makeObservation())
      .mockResolvedValueOnce(
        harness.makeObservation({ changed: false, reused: true, difference: 0.01 })
      )
    ;(window as unknown as { aura: DesktopApi }).aura = harness.api
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'What do you see?' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Observe screen/i }))
    expect(await screen.findByRole('heading', { name: 'Ask about this capture.' })).toBeInTheDocument()
    expect(screen.getByText('New screen content captured')).toBeInTheDocument()
    expect(screen.getByAltText('Observed screen context: Desktop 1')).toBeInTheDocument()
    expect(harness.observe).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /Observe again/i }))
    expect(await screen.findByText('Unchanged · cached context reused')).toBeInTheDocument()
    expect(harness.observe).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('button', { name: 'Analyze capture' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Analyze capture' }))
    expect(harness.persistCapture).toHaveBeenCalledWith('/tmp/capture-screen.png', expect.any(String))
  }, 60_000)

  it('streams a quick scan into the floating answer state, saves it to History and follows up with the captured image', async () => {
    const harness = createApi({ analyze: vi.fn() })
    harness.analyze.mockImplementation(async (request) => {
      // Keep the assistant message timestamp after its user message, as real
      // local inference always does even in this fast mocked run.
      await new Promise((resolve) => setTimeout(resolve, 5))
      if (request.question === 'Explain what is on this screen and what I should know.') {
        harness.emitToken({ requestId: request.requestId, token: 'The screen shows ' })
        harness.emitToken({ requestId: request.requestId, token: 'a settings dialog.' })
        return {
          text: 'The screen shows a settings dialog.',
          modelId: 'VisionPsy2-850M',
          runtime: '@qvac/sdk@0.27.0+test',
          durationMs: 2100,
          device: 'linux-cpu'
        }
      }
      harness.emitToken({ requestId: request.requestId, token: 'The highlighted control is Save.' })
      return {
        text: 'The highlighted control is Save.',
        modelId: 'VisionPsy2-850M',
        runtime: '@qvac/sdk@0.27.0+test',
        durationMs: 1200,
        device: 'linux-cpu'
      }
    })
    ;(window as unknown as { aura: DesktopApi }).aura = harness.api
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'What do you see?' })).toBeInTheDocument()
    await waitFor(() => expect(harness.api.quick.setReady).toHaveBeenCalled())

    harness.emitScan({
      scanId: 'scan-1',
      observation: harness.makeObservation(),
      question: 'Explain what is on this screen and what I should know.',
      startedAt: Date.now()
    })

    await waitFor(() => expect(harness.analyze).toHaveBeenCalledTimes(1))
    expect(harness.api.quick.claimScan).toHaveBeenCalledWith('scan-1')
    expect(harness.persistCapture).toHaveBeenCalledWith('/tmp/capture-screen.png', expect.any(String))
    expect(harness.analyze.mock.calls[0]?.[0]).toMatchObject({
      quickScanId: 'scan-1',
      preset: 'understand',
      question: 'Explain what is on this screen and what I should know.',
      imagePaths: [expect.stringMatching(/^\/userData\/attachments\/.+\/stored-capture\.png$/)],
      history: []
    })
    await waitFor(() => {
      expect(harness.getOverlay().phase).toBe('complete')
      expect(harness.getOverlay().text).toBe('The screen shows a settings dialog.')
      expect(harness.getOverlay().modelId).toBe('VisionPsy2-850M')
      expect(harness.getOverlay().durationMs).toBe(2100)
    })
    expect(harness.updateOverlay.mock.calls.some((call) => call[0]?.phase === 'streaming')).toBe(true)
    const conversationId = harness.getOverlay().conversationId
    expect(conversationId).toBeTruthy()
    await waitFor(() => {
      const stored = harness.saved.at(-1)
      const assistant = stored?.messages.find((message) => message.role === 'assistant')
      expect(assistant?.content).toBe('The screen shows a settings dialog.')
      expect(stored?.conversations.some((conversation) => conversation.id === conversationId && conversation.title === 'Screen scan')).toBe(true)
      expect(stored?.attachments.some((attachment) => attachment.conversationId === conversationId)).toBe(true)
    })

    harness.emitFollowUp({
      conversationId: conversationId as string,
      question: 'Which control is highlighted?'
    })
    await waitFor(() => expect(harness.analyze).toHaveBeenCalledTimes(2))
    expect(harness.analyze.mock.calls[1]?.[0]).toMatchObject({
      question: 'Which control is highlighted?',
      imagePaths: [expect.stringMatching(/stored-capture\.png$/)],
      history: [
        { role: 'user', content: 'Explain what is on this screen and what I should know.' },
        { role: 'assistant', content: 'The screen shows a settings dialog.' }
      ]
    })
    await waitFor(() => {
      expect(harness.getOverlay().phase).toBe('complete')
      expect(harness.getOverlay().text).toBe('The highlighted control is Save.')
    })

    harness.emitOpen({ conversationId: conversationId as string })
    expect(await screen.findByRole('heading', { name: 'Sessions' })).toBeInTheDocument()
    await waitFor(() => {
      const stored = harness.saved.at(-1)
      const messages = stored?.messages.filter((message) => message.conversationId === conversationId) ?? []
      expect(messages.map((message) => message.role)).toEqual(['user', 'assistant', 'user', 'assistant'])
    })
  }, 60_000)

  it('rolls back a cancelled quick scan so History and local data keep no empty session', async () => {
    const harness = createApi({ analyze: vi.fn() })
    harness.analyze.mockRejectedValue({
      __auraError: true,
      error: {
        code: 'INFERENCE_CANCELLED',
        message: 'Inference was cancelled',
        userMessage: 'Analysis was cancelled.',
        retryable: true
      }
    })
    ;(window as unknown as { aura: DesktopApi }).aura = harness.api
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'What do you see?' })).toBeInTheDocument()
    await waitFor(() => expect(harness.api.quick.setReady).toHaveBeenCalled())

    harness.emitScan({
      scanId: 'scan-cancel',
      observation: harness.makeObservation(),
      question: 'Explain what is on this screen and what I should know.',
      startedAt: Date.now()
    })
    await waitFor(() => expect(harness.analyze).toHaveBeenCalledTimes(1))
    const storedPath = await harness.persistCapture.mock.results[0]?.value.then((value) => value.path)
    expect(storedPath).toMatch(/stored-capture\.png$/)
    await waitFor(() => {
      expect(harness.api.files.deleteLocal).toHaveBeenCalledWith([storedPath])
    })
    const stored = harness.saved.at(-1) ?? harness.getStored()
    expect(stored.conversations).toHaveLength(0)
    expect(stored.messages).toHaveLength(0)
    expect(stored.attachments).toHaveLength(0)
    expect(screen.getByRole('heading', { name: 'What do you see?' })).toBeInTheDocument()
  }, 60_000)
})
