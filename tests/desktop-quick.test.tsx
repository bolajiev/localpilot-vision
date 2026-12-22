// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type {
  DesktopApi,
  QuickOverlayState,
  QuickUiState,
  VisionStatusPayload
} from '../apps/desktop/electron/shared/ipc'
import { OrbSurface } from '../apps/desktop/src/components/OrbSurface'
import { QuickPopup } from '../apps/desktop/src/components/QuickPopup'
import { pruneEmptyConversations } from '../apps/desktop/electron/main/store-clean'
import type { LocalStoreData } from '../apps/desktop/electron/shared/ipc'
import type { Conversation, Message } from '@aura/schemas'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  delete (window as unknown as { aura?: DesktopApi }).aura
  delete document.documentElement.dataset.surface
  delete document.documentElement.dataset.theme
  delete document.title
})

const quickState: QuickUiState = {
  orbEnabled: true,
  orbVisible: true,
  popupVisible: true,
  scanInFlight: false,
  phase: 'complete',
  shortcut: 'Ctrl+Shift+Space',
  shortcutRegistered: true,
  trayAvailable: true,
  mainWindowVisible: false,
  appReady: true
}

function fullOverlay(overrides: Partial<QuickOverlayState> = {}): QuickOverlayState {
  return {
    phase: 'loading',
    question: 'Explain what is on this screen and what I should know.',
    text: '',
    sourceName: 'Entire screen',
    sourceType: 'screen',
    capturedAt: '2026-12-20T10:00:00.000Z',
    reused: false,
    difference: 1,
    error: null,
    errorCode: null,
    conversationId: null,
    requestId: null,
    modelId: null,
    durationMs: null,
    startedAt: Date.now(),
    theme: 'dark',
    ...overrides
  }
}

function installPopupApi(initialOverlay: QuickOverlayState, initialVision: VisionStatusPayload | null = null) {
  let overlayListener: ((state: QuickOverlayState) => void) | null = null
  let visionListener: ((status: VisionStatusPayload) => void) | null = null
  const updateOverlay = vi.fn(async () => undefined)
  const collapse = vi.fn(async () => quickState)
  const copy = vi.fn(async () => undefined)
  const ask = vi.fn(async () => undefined)
  const retry = vi.fn(async () => undefined)
  const scan = vi.fn(async () => quickState)
  const openInApp = vi.fn(async () => undefined)
  const resizePopup = vi.fn(async () => undefined)
  const api = {
    quick: {
      getState: vi.fn(async () => quickState),
      getOverlay: vi.fn(async () => initialOverlay),
      scan,
      collapse,
      retry,
      ask,
      openInApp,
      copy,
      resizePopup,
      setOrbEnabled: vi.fn(async () => quickState),
      beginOrbDrag: vi.fn(async () => undefined),
      endOrbDrag: vi.fn(async () => undefined),
      updateOverlay,
      claimScan: vi.fn(async () => true),
      setReady: vi.fn(async () => undefined),
      onState: vi.fn(() => () => undefined),
      onOverlay: vi.fn((listener: (state: QuickOverlayState) => void) => {
        overlayListener = listener
        return () => {
          overlayListener = null
        }
      }),
      onScan: vi.fn(() => () => undefined),
      onFollowUp: vi.fn(() => () => undefined),
      onRetry: vi.fn(() => () => undefined),
      onOpenConversation: vi.fn(() => () => undefined)
    },
    vision: {
      getStatus: vi.fn(async () => ({ status: initialVision, ready: initialVision?.phase === 'ready' })),
      onStatus: vi.fn((listener: (status: VisionStatusPayload) => void) => {
        visionListener = listener
        return () => {
          visionListener = null
        }
      }),
      prepare: vi.fn(),
      analyze: vi.fn(),
      cancel: vi.fn(),
      onToken: vi.fn(() => () => undefined)
    }
  } as unknown as DesktopApi
  ;(window as unknown as { aura: DesktopApi }).aura = api
  return {
    api,
    collapse,
    copy,
    ask,
    retry,
    scan,
    openInApp,
    updateOverlay,
    emitOverlay: (next: QuickOverlayState) => overlayListener?.(next),
    emitVision: (next: VisionStatusPayload) => visionListener?.(next)
  }
}

function installOrbApi() {
  const beginOrbDrag = vi.fn(async () => undefined)
  const endOrbDrag = vi.fn(async () => undefined)
  const scan = vi.fn(async () => quickState)
  const api = {
    quick: { beginOrbDrag, endOrbDrag, scan }
  } as unknown as DesktopApi
  ;(window as unknown as { aura: DesktopApi }).aura = api
  return { beginOrbDrag, endOrbDrag, scan }
}

const pointerProto = HTMLElement.prototype as unknown as Record<string, unknown>
if (!pointerProto.setPointerCapture) {
  pointerProto.setPointerCapture = vi.fn()
  pointerProto.releasePointerCapture = vi.fn()
  pointerProto.hasPointerCapture = vi.fn(() => false)
}

describe('floating quick-scan orb', () => {
  it('starts a scan on tap and only moves the orb when dragged', async () => {
    const api = installOrbApi()
    render(<OrbSurface />)
    expect(document.title).toBe('LocalPilot Vision orb')
    const orb = screen.getByRole('button', { name: /Quick scan this screen/i })
    fireEvent.pointerDown(orb, { pointerId: 1, pointerType: 'mouse', button: 0, screenX: 100, screenY: 100 })
    fireEvent.pointerUp(orb, { pointerId: 1, pointerType: 'mouse', button: 0, screenX: 102, screenY: 101 })
    await waitFor(() => expect(api.scan).toHaveBeenCalledTimes(1))
    expect(api.beginOrbDrag).toHaveBeenCalledTimes(1)
    expect(api.endOrbDrag).toHaveBeenCalledTimes(1)

    fireEvent.pointerDown(orb, { pointerId: 2, pointerType: 'mouse', button: 0, screenX: 100, screenY: 100 })
    fireEvent.pointerMove(orb, { pointerId: 2, pointerType: 'mouse', screenX: 136, screenY: 142 })
    fireEvent.pointerUp(orb, { pointerId: 2, pointerType: 'mouse', button: 0, screenX: 136, screenY: 142 })
    expect(api.beginOrbDrag).toHaveBeenCalledTimes(2)
    expect(api.endOrbDrag).toHaveBeenCalledTimes(2)
    expect(api.scan).toHaveBeenCalledTimes(1)
  })
})

describe('on-screen quick-scan answer popup', () => {
  it('shows real loading and model progress, streams text and collapses on Escape or Stop', async () => {
    const harness = installPopupApi(fullOverlay(), {
      phase: 'loading',
      message: 'Loading VisionPsy2-850M locally…',
      local: true,
      modelId: 'VisionPsy2-850M',
      runtime: '@qvac/sdk@0.27.0',
      device: 'linux-cpu',
      progress: 42
    })
    render(<QuickPopup />)
    expect(await screen.findByText('Entire screen')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Reading this screen' })).toBeInTheDocument()
    expect(await screen.findByText('Loading VisionPsy2-850M locally…')).toBeInTheDocument()
    expect(screen.getByLabelText('Local model loading progress')).toBeInTheDocument()
    expect(screen.getByText('42%')).toBeInTheDocument()

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Stop' }))
    expect(harness.collapse).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(harness.collapse).toHaveBeenCalledTimes(2)

    harness.emitVision({
      phase: 'inferring',
      message: 'Analysing locally with VisionPsy2-850M…',
      local: true,
      modelId: 'VisionPsy2-850M',
      runtime: '@qvac/sdk@0.27.0',
      device: 'linux-cpu'
    })
    harness.emitOverlay(fullOverlay({ phase: 'streaming', text: 'The dialog reports a ' }))
    expect(await screen.findByText('The dialog reports a')).toBeInTheDocument()
    expect(screen.getByText('Writing the answer locally')).toBeInTheDocument()
  })

  it('completes with Copy, inline follow-up and Open in app actions', async () => {
    const user = userEvent.setup()
    const harness = installPopupApi(
      fullOverlay({
        phase: 'complete',
        text: 'The dialog reports a network timeout with Retry and Cancel.',
        conversationId: 'conv-1',
        modelId: 'VisionPsy2-850M',
        durationMs: 4200
      })
    )
    render(<QuickPopup />)
    expect(
      await screen.findByText('The dialog reports a network timeout with Retry and Cancel.')
    ).toBeInTheDocument()
    expect(screen.getByText('VisionPsy2-850M')).toBeInTheDocument()
    expect(screen.getByText('4.2 s')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Copy' }))
    expect(harness.copy).toHaveBeenCalledWith('The dialog reports a network timeout with Retry and Cancel.')
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Ask follow-up' }))
    const input = screen.getByLabelText('Ask a follow-up about this screen')
    await user.type(input, 'What should I click?')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(harness.ask).toHaveBeenCalledWith('What should I click?'))

    harness.emitOverlay(
      fullOverlay({
        phase: 'complete',
        text: 'Choose Retry.',
        question: 'What should I click?',
        conversationId: 'conv-1',
        modelId: 'VisionPsy2-850M',
        durationMs: 900
      })
    )
    expect(await screen.findByText('Choose Retry.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Open in app' }))
    expect(harness.openInApp).toHaveBeenCalledTimes(1)
  })

  it('shows real errors and retries either the capture or the saved session', async () => {
    const user = userEvent.setup()
    const captureError = installPopupApi(
      fullOverlay({
        phase: 'error',
        error: 'That screen could not be captured. Try again.',
        errorCode: null,
        conversationId: null
      })
    )
    const { unmount } = render(<QuickPopup />)
    expect(await screen.findByRole('heading', { name: 'Could not finish' })).toBeInTheDocument()
    expect(screen.getByText('That screen could not be captured. Try again.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Open in app' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(captureError.scan).toHaveBeenCalledTimes(1)
    expect(captureError.retry).not.toHaveBeenCalled()
    unmount()

    const analysisError = installPopupApi(
      fullOverlay({
        phase: 'error',
        error: 'The local model could not finish.',
        errorCode: 'INFERENCE_FAILED',
        conversationId: 'conv-1'
      })
    )
    render(<QuickPopup />)
    expect(await screen.findByText('The local model could not finish.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(analysisError.retry).toHaveBeenCalledTimes(1)
    expect(analysisError.scan).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Open in app' }))
    expect(analysisError.openInApp).toHaveBeenCalledTimes(1)
  })
})

describe('desktop History data cleanup', () => {
  const userId = '00000000-0000-4000-8000-000000000000'
  const deviceId = '33333333-3333-4333-8333-333333333333'
  const now = '2026-12-20T10:00:00.000Z'
  function conversation(id: string): Conversation {
    return {
      id,
      userId,
      title: 'Session',
      activePreset: 'understand',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      sourceDeviceId: deviceId
    }
  }
  it('drops empty interrupted-capture conversations while keeping sessions with messages or images', () => {
    const usedId = '11111111-1111-4111-8111-111111111111'
    const emptyId = '22222222-2222-4222-8222-222222222222'
    const message: Message = {
      id: '44444444-4444-4444-8444-444444444444',
      conversationId: usedId,
      userId,
      deviceId,
      role: 'user',
      content: 'What is on screen?',
      preset: 'understand',
      createdAt: now,
      editedAt: null,
      attachmentIds: []
    }
    const data: LocalStoreData = {
      version: 1,
      deviceId,
      conversations: [conversation(usedId), conversation(emptyId)],
      messages: [message],
      attachments: [],
      runs: [],
      settings: { syncEnabled: false, theme: 'dark', onboarded: true }
    }
    const cleaned = pruneEmptyConversations(data)
    expect(cleaned.conversations.map((item) => item.id)).toEqual([usedId])
    expect(cleaned.messages).toEqual([message])
    expect(pruneEmptyConversations(cleaned)).toBe(cleaned)
  })
})
