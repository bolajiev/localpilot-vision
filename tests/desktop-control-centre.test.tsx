// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { AppConfig, QuickUiState, ScreenObservation } from '../apps/desktop/electron/shared/ipc'
import type { CapabilityPreset, Conversation, Message } from '@aura/schemas'
import { ControlCentre } from '../apps/desktop/src/components/ControlCentre'
import type { ActiveRun, Draft, RunErrorState } from '../apps/desktop/src/types'

afterEach(() => cleanup())

const config: AppConfig = {
  appVersion: '0.1.0',
  appEnv: 'test',
  platform: 'linux',
  devicePlatform: 'linux',
  hostname: 'host',
  deviceName: 'PC',
  isPackaged: false,
  secureStorageAvailable: false,
  sync: { configured: false, url: '', anonKey: '' },
  vision: {
    modelId: 'VisionPsy2-850M',
    quantization: 'Q4_K_M',
    runtime: '@qvac/sdk@0.27.0',
    device: 'cpu',
    local: true,
    modelSource: 'local',
    license: 'Apache-2.0',
    source: 'test',
    modelFilename: 'model.gguf',
    modelPath: '/m.gguf',
    projectionPath: '/p.gguf'
  }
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

const observation: ScreenObservation = {
  sourceId: 'screen:1',
  sourceName: 'Desktop 1',
  sourceType: 'screen',
  changed: true,
  reused: false,
  difference: 1,
  hash: '00'.repeat(256),
  observedAt: '2026-12-20T10:00:00.000Z',
  cachedCaptureAt: '2026-12-20T10:00:00.000Z',
  capture: {
    path: '/tmp/capture-screen.png',
    name: 'Screen capture — Desktop 1',
    size: 2048,
    mimeType: 'image/png',
    dataUrl: 'data:image/png;base64,AAAA',
    width: 1440,
    height: 900,
    capturedAt: '2026-12-20T10:00:00.000Z',
    sourceId: 'screen:1',
    sourceName: 'Desktop 1',
    sourceType: 'screen'
  }
}

const conversation: Conversation = {
  id: '22222222-2222-4222-8222-222222222222',
  userId: '00000000-0000-4000-8000-000000000000',
  title: 'Check the dialog',
  activePreset: 'understand',
  createdAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-20T10:00:00.000Z',
  deletedAt: null,
  sourceDeviceId: '33333333-3333-4333-8333-333333333333'
}

const userMessage: Message = {
  id: '44444444-4444-4444-8444-444444444444',
  conversationId: conversation.id,
  userId: conversation.userId,
  deviceId: conversation.sourceDeviceId,
  role: 'user',
  content: 'What does this dialog say?',
  preset: 'understand',
  createdAt: '2026-12-20T10:00:00.000Z',
  editedAt: null,
  attachmentIds: []
}

function baseProps() {
  return {
    config,
    models: {
      state: {
        modelId: 'VisionPsy2-850M',
        ready: true,
        source: 'development' as const,
        cacheDirectory: '/tmp/aura-models',
        totalBytes: 100,
        cachedBytes: 100,
        downloading: false,
        progress: null,
        error: null,
        files: []
      },
      error: null,
      refresh: vi.fn(),
      download: vi.fn(),
      cancel: vi.fn()
    },
    vision: {
      status: null,
      ready: false,
      prepare: vi.fn(),
      prepareError: null,
      refresh: vi.fn()
    },
    quickState,
    onQuickScan: vi.fn(),
    onToggleOrb: vi.fn(),
    onLinkPhone: vi.fn(),
    phoneLink: { detail: 'Connect sync once to pair your phone and send sessions.', action: 'Set up linking' },
    sessionSync: {
      configured: false,
      signedIn: false,
      syncingConversationId: null,
      onSyncNow: vi.fn(),
      onOpenSettings: vi.fn()
    },
    screenContext: null as ScreenObservation | null,
    observingScreen: false,
    screenError: null as string | null,
    onObserveScreen: vi.fn(),
    onChooseWindow: vi.fn(),
    onClearScreenContext: vi.fn(),
    conversation: null as Conversation | null,
    messages: [] as Message[],
    attachmentMap: {},
    imageUrls: {},
    draft: { question: '', images: [] } as Draft,
    activeRun: null as ActiveRun | null,
    runError: null as RunErrorState | null,
    onQuestionChange: vi.fn(),
    onRemovePending: vi.fn(),
    onAttachImage: vi.fn(),
    onPasteImage: vi.fn(),
    onSend: vi.fn(),
    onRetry: vi.fn(),
    onCancel: vi.fn(),
    onDismissError: vi.fn(),
    onSaveEdit: vi.fn(),
    onSafeAction: vi.fn(),
    onShareAttachment: vi.fn(),
    onDownloadAttachment: vi.fn(),
    onContinueOnPhone: vi.fn(),
    sharingId: null,
    downloadingId: null,
    onDiscardIntake: vi.fn(),
    onPrepareVision: vi.fn()
  }
}

describe('LocalPilot Vision assistant home and capture states', () => {
  it('opens on an open scan home with real orb, phone and local model state', async () => {
    const user = userEvent.setup()
    const props = baseProps()
    render(<ControlCentre {...props} />)
    expect(screen.getByRole('heading', { name: 'What do you see?' })).toBeInTheDocument()
    expect(screen.getByText(/appears over other apps/)).toBeInTheDocument()
    expect(screen.getByText('VisionPsy2-850M · loads on first use · runs privately on this computer')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Understand|Read|Work/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Quick scan my screen' }))
    expect(props.onQuickScan).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Turn off' }))
    expect(props.onToggleOrb).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Observe screen' }))
    expect(props.onObserveScreen).toHaveBeenCalledTimes(1)
  })

  it('shows real observing progress and the observed capture intake without a chat composer', async () => {
    const user = userEvent.setup()
    const props = baseProps()
    const { rerender } = render(<ControlCentre {...props} observingScreen />)
    expect(screen.getByText(/Observing screen — comparing against the cached frame/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Observing…/ })).toBeDisabled()

    const onSend = vi.fn()
    rerender(
      <ControlCentre
        {...props}
        screenContext={observation}
        onSend={onSend}
        draft={{ question: 'What changed?', images: [] }}
      />
    )
    expect(screen.getByRole('heading', { name: 'Ask about this capture.' })).toBeInTheDocument()
    expect(screen.getByAltText('Observed screen context: Desktop 1')).toBeInTheDocument()
    expect(screen.getByText('New screen content captured')).toBeInTheDocument()
    expect(screen.getByText('1440×900')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Analyze capture' }))
    expect(onSend).toHaveBeenCalledTimes(1)

    rerender(
      <ControlCentre
        {...props}
        screenContext={{ ...observation, reused: true, changed: false, difference: 0.01 }}
        draft={{ question: '', images: [] }}
      />
    )
    expect(screen.getByText('Unchanged · cached context reused')).toBeInTheDocument()
  })

  it('mirrors real model loading, streaming, error and completed result states', () => {
    const props = baseProps()
    const activeRun: ActiveRun = {
      requestId: 'r1',
      conversationId: conversation.id,
      userMessageId: userMessage.id,
      question: userMessage.content,
      preset: 'understand' as CapabilityPreset,
      text: '',
      startedAt: Date.now()
    }
    const { rerender } = render(
      <ControlCentre
        {...props}
        conversation={conversation}
        messages={[userMessage]}
        activeRun={activeRun}
        vision={{
          ...props.vision,
          status: {
            phase: 'loading',
            message: 'Loading VisionPsy2-850M locally…',
            local: true,
            modelId: 'VisionPsy2-850M',
            runtime: '',
            device: '',
            progress: 42
          }
        }}
      />
    )
    expect(screen.getByText('Getting ready')).toBeInTheDocument()
    expect(screen.getByText('Loading VisionPsy2-850M locally…')).toBeInTheDocument()
    expect(screen.getByLabelText('Model loading progress')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Stop' })).toBeInTheDocument()

    rerender(
      <ControlCentre
        {...props}
        conversation={conversation}
        messages={[userMessage]}
        activeRun={{ ...activeRun, text: 'The dialog reports a network timeout.' }}
        vision={{
          ...props.vision,
          status: { phase: 'inferring', message: 'Analysing locally with VisionPsy2-850M…', local: true, modelId: 'VisionPsy2-850M', runtime: '', device: '' }
        }}
      />
    )
    expect(screen.getByText('The dialog reports a network timeout.')).toBeInTheDocument()
    expect(screen.getByText('Writing the answer locally')).toBeInTheDocument()

    const onRetry = vi.fn()
    rerender(
      <ControlCentre
        {...props}
        conversation={conversation}
        messages={[userMessage]}
        onRetry={onRetry}
        runError={{
          conversationId: conversation.id,
          userMessageId: userMessage.id,
          question: userMessage.content,
          imagePaths: ['/capture.png'],
          history: [],
          preset: 'understand',
          code: 'INFERENCE_FAILED',
          message: 'The local model could not finish.',
          retryable: true
        }}
      />
    )
    expect(screen.getByText('Task did not finish')).toBeInTheDocument()
    screen.getByRole('button', { name: /Try again/i }).click()
    expect(onRetry).toHaveBeenCalledTimes(1)

    rerender(
      <ControlCentre
        {...props}
        conversation={conversation}
        messages={[
          userMessage,
          {
            id: '55555555-5555-4555-8555-555555555555',
            conversationId: conversation.id,
            userId: conversation.userId,
            deviceId: conversation.sourceDeviceId,
            role: 'assistant',
            content: 'The screen shows a network timeout dialog with Retry and Cancel buttons.',
            originalContent: 'The screen shows a network timeout dialog with Retry and Cancel buttons.',
            preset: 'understand',
            modelId: 'VisionPsy2-850M',
            runtime: '@qvac/sdk@0.27.0',
            durationMs: 4200,
            createdAt: '2026-12-20T10:00:04.200Z',
            editedAt: null,
            attachmentIds: []
          }
        ]}
      />
    )
    expect(screen.getByRole('article', { name: 'LocalPilot Vision answer' })).toHaveTextContent(
      'The screen shows a network timeout dialog'
    )
    expect(screen.getByRole('button', { name: /Follow up on this capture/i })).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: /follow-up/i })).not.toBeInTheDocument()
  })
})
