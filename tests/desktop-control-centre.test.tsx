// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import type { AppConfig, ScreenObservation } from '../apps/desktop/electron/shared/ipc'
import type { CapabilityPreset } from '@aura/schemas'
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

function baseProps() {
  return {
    config,
    models: { state: null, error: null, refresh: vi.fn(), download: vi.fn(), cancel: vi.fn() },
    vision: { status: null, ready: true, prepare: vi.fn(), prepareError: null, refresh: vi.fn() },
    onLinkPhone: vi.fn(),
    screenContext: null as ScreenObservation | null,
    observingScreen: false,
    screenError: null as string | null,
    onObserveScreen: vi.fn(),
    onChooseWindow: vi.fn(),
    onClearScreenContext: vi.fn(),
    activities: [],
    onViewActivity: vi.fn(),
    conversation: null,
    messages: [],
    attachmentMap: {},
    imageUrls: {},
    draft: { question: '', images: [] } as Draft,
    preset: 'understand' as CapabilityPreset,
    onPresetChange: vi.fn(),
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
    downloadingId: null
  }
}

describe('LocalPilot Vision control centre states', () => {
  it('shows real observing state and contextual progress copy', () => {
    render(<ControlCentre {...baseProps()} observingScreen />)
    expect(screen.getByText('Observing screen', { selector: '.state-chip' })).toBeInTheDocument()
    expect(screen.getByText(/Capturing a fresh frame and comparing/i)).toBeInTheDocument()
    expect(screen.getByText(/Observing screen — comparing against the cached frame/i)).toBeInTheDocument()
  })

  it('maps model loading and inference to distinct task stages', () => {
    const activeRun: ActiveRun = {
      requestId: 'r1',
      conversationId: 'c1',
      userMessageId: 'u1',
      question: 'What is on this screen?',
      preset: 'work',
      text: '',
      startedAt: Date.now()
    }
    const props = baseProps()
    const { rerender } = render(
      <ControlCentre
        {...props}
        activeRun={activeRun}
        vision={{
          ...props.vision,
          status: { phase: 'loading', message: 'Loading local model…', local: true, modelId: 'VisionPsy2-850M', runtime: '', device: '' }
        }}
      />
    )
    expect(screen.getByText('Preparing local model', { selector: '.state-chip' })).toBeInTheDocument()
    expect(screen.getAllByText('Loading local model').length).toBeGreaterThan(0)

    rerender(
      <ControlCentre
        {...props}
        activeRun={{ ...activeRun, text: 'The dialog reports a network timeout.' }}
        vision={{
          ...props.vision,
          status: { phase: 'inferring', message: 'Analysing locally…', local: true, modelId: 'VisionPsy2-850M', runtime: '', device: '' }
        }}
      />
    )
    expect(screen.getByText('Understanding screen', { selector: '.state-chip' })).toBeInTheDocument()
    expect(screen.getByText('The dialog reports a network timeout.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Stop$/i })).toBeInTheDocument()
  })

  it('shows error recovery and completed result stages', () => {
    const props = baseProps()
    const onRetry = vi.fn()
    const { rerender } = render(
      <ControlCentre
        {...props}
        onRetry={onRetry}
        runError={{
          conversationId: 'c1',
          userMessageId: 'u1',
          question: 'What failed?',
          imagePaths: ['/capture.png'],
          history: [],
          preset: 'work',
          code: 'INFERENCE_FAILED',
          message: 'The local model could not finish.',
          retryable: true
        }}
      />
    )
    expect(screen.getByText('Needs attention', { selector: '.state-chip' })).toBeInTheDocument()
    expect(screen.getByText('Task did not finish')).toBeInTheDocument()
    screen.getByRole('button', { name: /Try again/i }).click()
    expect(onRetry).toHaveBeenCalledTimes(1)

    rerender(
      <ControlCentre
        {...props}
        messages={[
          {
            id: 'a1',
            conversationId: 'c1',
            userId: '00000000-0000-4000-8000-000000000000',
            deviceId: '33333333-3333-4333-8333-333333333333',
            role: 'assistant',
            content: 'The screen shows a network timeout dialog with Retry and Cancel buttons.',
            originalContent: 'The screen shows a network timeout dialog with Retry and Cancel buttons.',
            preset: 'work',
            modelId: 'VisionPsy2-850M',
            runtime: '@qvac/sdk@0.27.0',
            durationMs: 4200,
            createdAt: '2026-12-20T10:00:00.000Z',
            editedAt: null,
            attachmentIds: []
          }
        ]}
      />
    )
    expect(screen.getByText('Result ready', { selector: '.state-chip' })).toBeInTheDocument()
    expect(screen.getByRole('article', { name: 'LocalPilot Vision answer' })).toHaveTextContent(
      'The screen shows a network timeout dialog'
    )
  })
})
