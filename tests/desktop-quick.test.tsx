// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type {
  DesktopApi,
  QuickContextPayload,
  QuickOverlayState,
  QuickUiState,
  VisionStatusPayload
} from '../apps/desktop/electron/shared/ipc'
import { OrbSurface } from '../apps/desktop/src/components/OrbSurface'
import { QuickPopup } from '../apps/desktop/src/components/QuickPopup'
import { pruneEmptyConversations } from '../apps/desktop/electron/main/store-clean'
import { applyQuickOverlayUpdate, createQuickOverlay } from '../apps/desktop/electron/main/quick-overlay'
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
    turns: [],
    ...overrides
  }
}

function installPopupApi(initialOverlay: QuickOverlayState, initialVision: VisionStatusPayload | null = null) {
  let overlayListener: ((state: QuickOverlayState) => void) | null = null
  let contextListener: ((context: QuickContextPayload) => void) | null = null
  let visionListener: ((status: VisionStatusPayload) => void) | null = null
  let context: QuickContextPayload = { thumbnail: null }
  const updateOverlay = vi.fn(async () => undefined)
  const collapse = vi.fn(async () => quickState)
  const copy = vi.fn(async () => undefined)
  const ask = vi.fn(async () => undefined)
  const retry = vi.fn(async () => undefined)
  const scan = vi.fn(async () => quickState)
  const openInApp = vi.fn(async () => undefined)
  const saveNote = vi.fn(async () => ({ path: '/notes/answer.md' }))
  const resizePopup = vi.fn(async () => undefined)
  const beginPopupDrag = vi.fn(async () => undefined)
  const endPopupDrag = vi.fn(async () => undefined)
  const api = {
    quick: {
      getState: vi.fn(async () => quickState),
      getOverlay: vi.fn(async () => initialOverlay),
      getContext: vi.fn(async () => context),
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
      beginPopupDrag,
      endPopupDrag,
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
      onContext: vi.fn((listener: (payload: QuickContextPayload) => void) => {
        contextListener = listener
        return () => {
          contextListener = null
        }
      }),
      onScan: vi.fn(() => () => undefined),
      onFollowUp: vi.fn(() => () => undefined),
      onRetry: vi.fn(() => () => undefined),
      onOpenConversation: vi.fn(() => () => undefined)
    },
    safe: {
      saveNote,
      copyText: vi.fn(async () => undefined),
      copySuggestedCommand: vi.fn(async () => undefined)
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
    saveNote,
    updateOverlay,
    resizePopup,
    beginPopupDrag,
    endPopupDrag,
    emitOverlay: (next: QuickOverlayState) => overlayListener?.(next),
    emitContext: (next: QuickContextPayload) => {
      context = next
      contextListener?.(next)
    },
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

const defaultQuestion = 'Explain what is on this screen and what I should know.'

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

describe('floating screen chat', () => {
  it('shows real loading/progress, streamed text and collapses from Stop or Escape', async () => {
    const user = userEvent.setup({ delay: null })
    const harness = installPopupApi(
      fullOverlay({
        phase: 'loading',
        conversationId: 'conv-1',
        turns: [
          {
            question: defaultQuestion,
            answer: '',
            phase: 'loading',
            error: null,
            errorCode: null
          }
        ]
      }),
      {
        phase: 'loading',
        message: 'Loading VisionPsy2-850M locally…',
        local: true,
        modelId: 'VisionPsy2-850M',
        runtime: '@qvac/sdk@0.27.0',
        device: 'linux-cpu',
        progress: 42
      }
    )
    render(<QuickPopup />)
    expect(await screen.findByText('Entire screen')).toBeInTheDocument()
    expect(screen.getByText(defaultQuestion)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Reading this screen' })).toBeInTheDocument()
    expect(await screen.findByText('Loading VisionPsy2-850M locally…')).toBeInTheDocument()
    expect(screen.getByLabelText('Local model loading progress')).toBeInTheDocument()
    expect(screen.getByText('42%')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Stop and close screen chat/i }))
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
    harness.emitOverlay(
      fullOverlay({
        phase: 'streaming',
        conversationId: 'conv-1',
        text: 'The dialog reports a ',
        turns: [
          {
            question: defaultQuestion,
            answer: 'The dialog reports a ',
            phase: 'streaming',
            error: null,
            errorCode: null
          }
        ]
      })
    )
    expect(await screen.findByText('The dialog reports a')).toBeInTheDocument()
    expect(screen.getByText('Writing locally')).toBeInTheDocument()
  })

  it('keeps a multi-turn thread, lets you draft while busy, and copies/follows up/opens in app', async () => {
    const user = userEvent.setup({ delay: null })
    const firstAnswer = 'The dialog reports a network timeout with Retry and Cancel.'
    const harness = installPopupApi(
      fullOverlay({
        phase: 'complete',
        text: firstAnswer,
        conversationId: 'conv-1',
        modelId: 'VisionPsy2-850M',
        durationMs: 4200,
        reused: true,
        theme: 'dark',
        turns: [
          {
            question: defaultQuestion,
            answer: firstAnswer,
            phase: 'complete',
            error: null,
            errorCode: null
          }
        ]
      })
    )
    render(<QuickPopup />)
    expect(await screen.findByText(firstAnswer)).toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(screen.getByText('Entire screen · cached frame reused')).toBeInTheDocument()
    expect(screen.getByText(/VisionPsy2-850M/)).toBeInTheDocument()
    expect(screen.getByText(/4\.2 s/)).toBeInTheDocument()

    harness.emitContext({ thumbnail: 'data:image/png;base64,thumb' })
    await waitFor(() => expect(document.querySelector('.quick-frame-thumb img')).toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Copy' }))
    expect(harness.copy).toHaveBeenCalledWith(firstAnswer)
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save note' }))
    expect(harness.saveNote).toHaveBeenCalledWith(firstAnswer, 'LocalPilot Vision answer')
    expect(await screen.findByRole('button', { name: 'Saved' })).toBeInTheDocument()

    const composer = screen.getByLabelText('Ask a follow-up about this screen')
    await user.type(composer, 'What should I click?')
    await user.click(screen.getByRole('button', { name: 'Send follow-up' }))
    await waitFor(() => expect(harness.ask).toHaveBeenCalledWith('What should I click?'))
    expect(composer).toHaveValue('')

    const secondLoading = fullOverlay({
      phase: 'loading',
      question: 'What should I click?',
      conversationId: 'conv-1',
      turns: [
        {
          question: defaultQuestion,
          answer: firstAnswer,
          phase: 'complete',
          error: null,
          errorCode: null
        },
        {
          question: 'What should I click?',
          answer: '',
          phase: 'loading',
          error: null,
          errorCode: null
        }
      ]
    })
    harness.emitOverlay(secondLoading)
    expect(await screen.findByText('What should I click?')).toBeInTheDocument()
    expect(screen.getByText(firstAnswer)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Reading this screen' })).toBeInTheDocument()
    const slowInput = screen.getByLabelText('Ask a follow-up about this screen')
    expect(slowInput).toBeEnabled()
    await user.type(slowInput, 'And then?')
    expect(slowInput).toHaveValue('And then?')
    expect(screen.getByRole('button', { name: /Stop and close screen chat/i })).toBeInTheDocument()

    const secondComplete = fullOverlay({
      phase: 'complete',
      question: 'What should I click?',
      text: 'Choose Retry.',
      conversationId: 'conv-1',
      modelId: 'VisionPsy2-850M',
      durationMs: 900,
      turns: [
        {
          question: defaultQuestion,
          answer: firstAnswer,
          phase: 'complete',
          error: null,
          errorCode: null
        },
        {
          question: 'What should I click?',
          answer: 'Choose Retry.',
          phase: 'complete',
          error: null,
          errorCode: null
        }
      ]
    })
    harness.emitOverlay(secondComplete)
    expect(await screen.findByText('Choose Retry.')).toBeInTheDocument()
    expect(screen.getByText(firstAnswer)).toBeInTheDocument()
    expect(screen.getByLabelText('Ask a follow-up about this screen')).toHaveValue('And then?')
    expect(screen.getByRole('button', { name: 'Send follow-up' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Open in app' }))
    expect(harness.openInApp).toHaveBeenCalledTimes(1)
  })

  it('turns real failures into actionable retry/open states without closing the thread', async () => {
    const user = userEvent.setup({ delay: null })
    const captureError = installPopupApi(
      fullOverlay({
        phase: 'error',
        sourceName: null,
        sourceType: null,
        error: 'That screen could not be captured. Try again.',
        errorCode: null,
        turns: []
      })
    )
    const first = render(<QuickPopup />)
    expect(await screen.findByRole('heading', { name: 'Could not finish' })).toBeInTheDocument()
    expect(screen.getByText('That screen could not be captured. Try again.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Open in app' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(captureError.scan).toHaveBeenCalledTimes(1)
    expect(captureError.retry).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(captureError.collapse).toHaveBeenCalledTimes(1)
    first.unmount()

    const analysisError = installPopupApi(
      fullOverlay({
        phase: 'error',
        conversationId: 'conv-1',
        error: 'The local model could not finish.',
        errorCode: 'INFERENCE_FAILED',
        turns: [
          {
            question: defaultQuestion,
            answer: '',
            phase: 'error',
            error: 'The local model could not finish.',
            errorCode: 'INFERENCE_FAILED'
          }
        ]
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

  it('drags the floating chat by its header and rescans from the header when idle', async () => {
    const user = userEvent.setup({ delay: null })
    const completeOverlay = fullOverlay({
      phase: 'complete',
      text: 'The screen shows a settings page.',
      conversationId: 'conv-1',
      turns: [
        {
          question: defaultQuestion,
          answer: 'The screen shows a settings page.',
          phase: 'complete',
          error: null,
          errorCode: null
        }
      ]
    })
    const harness = installPopupApi(completeOverlay)
    render(<QuickPopup />)
    expect(await screen.findByText('The screen shows a settings page.')).toBeInTheDocument()
    const handle = document.querySelector('.quick-drag-handle') as HTMLElement
    fireEvent.pointerDown(handle, { pointerId: 7, pointerType: 'mouse', button: 0, screenX: 50, screenY: 50 })
    expect(harness.beginPopupDrag).toHaveBeenCalledTimes(1)
    fireEvent.pointerUp(handle, { pointerId: 7, pointerType: 'mouse', button: 0, screenX: 70, screenY: 80 })
    expect(harness.endPopupDrag).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'Scan screen again' }))
    expect(harness.scan).toHaveBeenCalledTimes(1)
  })
})

describe('quick overlay thread reducer', () => {
  it('maps real loading, streaming, completion, follow-up, error and retry updates to turns', () => {
    let overlay = createQuickOverlay('dark')
    overlay = applyQuickOverlayUpdate(overlay, {
      phase: 'loading',
      question: defaultQuestion,
      conversationId: 'conv-1',
      text: ''
    })
    expect(overlay.turns).toHaveLength(1)
    expect(overlay.turns[0]).toMatchObject({ question: defaultQuestion, phase: 'loading', answer: '' })

    // Duplicate loading updates (renderer handshake) update the same turn.
    overlay = applyQuickOverlayUpdate(overlay, {
      phase: 'loading',
      question: defaultQuestion,
      conversationId: 'conv-1',
      requestId: 'req-1',
      text: ''
    })
    expect(overlay.turns).toHaveLength(1)
    overlay = applyQuickOverlayUpdate(overlay, { phase: 'streaming', text: 'First ' })
    overlay = applyQuickOverlayUpdate(overlay, { phase: 'streaming', text: 'First answer.' })
    expect(overlay.turns[0]).toMatchObject({ phase: 'streaming', answer: 'First answer.' })
    expect(overlay.text).toBe('First answer.')
    overlay = applyQuickOverlayUpdate(overlay, {
      phase: 'complete',
      text: 'First answer.',
      modelId: 'VisionPsy2-850M',
      durationMs: 2100
    })
    expect(overlay.phase).toBe('complete')
    expect(overlay.turns[0]).toMatchObject({ phase: 'complete', answer: 'First answer.' })

    // A new question after completion starts a new turn.
    overlay = applyQuickOverlayUpdate(overlay, {
      phase: 'loading',
      question: 'What should I click?',
      conversationId: 'conv-1',
      text: ''
    })
    expect(overlay.turns).toHaveLength(2)
    expect(overlay.turns[1]).toMatchObject({ question: 'What should I click?', phase: 'loading' })
    overlay = applyQuickOverlayUpdate(overlay, { phase: 'streaming', text: 'Choose ' })
    overlay = applyQuickOverlayUpdate(overlay, {
      phase: 'error',
      error: 'The model could not finish.',
      errorCode: 'INFERENCE_FAILED'
    })
    expect(overlay.turns[0].phase).toBe('complete')
    expect(overlay.turns[1]).toMatchObject({
      phase: 'error',
      error: 'The model could not finish.',
      errorCode: 'INFERENCE_FAILED'
    })

    // Retrying the same question resets only the failed turn.
    overlay = applyQuickOverlayUpdate(overlay, {
      phase: 'loading',
      question: 'What should I click?',
      text: ''
    })
    expect(overlay.turns).toHaveLength(2)
    expect(overlay.turns[1]).toMatchObject({
      phase: 'loading',
      answer: '',
      error: null,
      errorCode: null
    })
    overlay = applyQuickOverlayUpdate(overlay, { phase: 'complete', text: 'Choose Retry.' })
    expect(overlay.turns).toHaveLength(2)
    expect(overlay.turns[1]).toMatchObject({ phase: 'complete', answer: 'Choose Retry.' })
    expect(overlay.text).toBe('Choose Retry.')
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
