// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { DesktopApi, HelperPanelState, ScreenSource, SnipState } from '../apps/desktop/electron/shared/ipc'
import { CaptureBar } from '../apps/desktop/src/surfaces/CaptureBar'
import { WindowPicker } from '../apps/desktop/src/surfaces/WindowPicker'
import { SnipOverlay } from '../apps/desktop/src/surfaces/SnipOverlay'
import { AnswerPanel } from '../apps/desktop/src/surfaces/AnswerPanel'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  delete (window as unknown as { aura?: DesktopApi }).aura
})

const pointerProto = HTMLElement.prototype as unknown as Record<string, unknown>
if (!pointerProto.setPointerCapture) {
  pointerProto.setPointerCapture = vi.fn()
  pointerProto.releasePointerCapture = vi.fn()
  pointerProto.hasPointerCapture = vi.fn(() => true)
}

function panelState(overrides: Partial<HelperPanelState> = {}): HelperPanelState {
  return {
    phase: 'waiting',
    capture: {
      path: '/tmp/capture.png',
      name: 'Screen capture',
      dataUrl: 'data:image/png;base64,AAAA',
      width: 1440,
      height: 900,
      sourceName: 'Entire screen',
      sourceType: 'screen',
      capturedAt: '2026-12-30T09:00:00.000Z'
    },
    conversationId: null,
    question: null,
    text: '',
    turns: [],
    error: null,
    errorCode: null,
    startedAt: null,
    modelId: null,
    durationMs: null,
    modelReady: true,
    modelPhase: 'ready',
    modelDevice: 'windows-gpu',
    theme: 'dark',
    ...overrides
  }
}

function installHelper(overrides: Record<string, unknown> = {}) {
  const helper = {
    openCaptureBar: vi.fn(async () => undefined),
    captureWhole: vi.fn(async () => undefined),
    pickImage: vi.fn(async () => undefined),
    showWindowPicker: vi.fn(async () => undefined),
    listTargets: vi.fn(async () => []),
    captureTarget: vi.fn(async () => undefined),
    startArea: vi.fn(async () => undefined),
    getSnip: vi.fn(async () => null),
    finishSnip: vi.fn(async () => undefined),
    cancelSnip: vi.fn(async () => undefined),
    cancelCapture: vi.fn(async () => undefined),
    getPanel: vi.fn(async () => panelState()),
    onPanel: vi.fn(() => () => undefined),
    ask: vi.fn(async () => undefined),
    retry: vi.fn(async () => undefined),
    stop: vi.fn(async () => undefined),
    closePanel: vi.fn(async () => undefined),
    copy: vi.fn(async () => undefined),
    saveNote: vi.fn(async () => ({ path: '/notes/answer.md' })),
    resizePanel: vi.fn(async () => undefined),
    getRecent: vi.fn(async () => []),
    openRecent: vi.fn(async () => undefined),
    onState: vi.fn(() => () => undefined),
    ...overrides
  }
  ;(window as unknown as { aura: DesktopApi }).aura = { helper } as unknown as DesktopApi
  return helper
}

describe('desktop helper capture surfaces', () => {
  it('capture bar offers whole screen, window, area and image and cancels with Escape', async () => {
    const user = userEvent.setup()
    const helper = installHelper()
    render(<CaptureBar />)
    expect(screen.getByRole('toolbar', { name: 'Capture' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Capture the whole display' }))
    expect(helper.captureWhole).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Pick one open window' }))
    expect(helper.showWindowPicker).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Drag to crop an area' }))
    expect(helper.startArea).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Choose an image file' }))
    expect(helper.pickImage).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Cancel capture' }))
    expect(helper.cancelCapture).toHaveBeenCalledTimes(1)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(helper.cancelCapture).toHaveBeenCalledTimes(2)
  })

  it('window picker lists real targets and captures the clicked window', async () => {
    const user = userEvent.setup()
    const sources: ScreenSource[] = [
      { id: 'window:1', name: 'Browser', type: 'window', thumbnailDataUrl: 'data:image/png;base64,AAAA' },
      { id: 'window:2', name: 'Code editor', type: 'window', thumbnailDataUrl: '' }
    ]
    const helper = installHelper({ listTargets: vi.fn(async () => sources) })
    render(<WindowPicker />)
    expect(await screen.findByText('Browser')).toBeInTheDocument()
    expect(screen.getByText('Code editor')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Capture window Browser' }))
    expect(helper.captureTarget).toHaveBeenCalledWith('window:1')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(helper.cancelCapture).toHaveBeenCalled()
  })

  it('snip overlay selects an area and sends the crop coordinates', async () => {
    const snip: SnipState = {
      imageDataUrl: 'data:image/png;base64,AAAA',
      displayWidth: 1440,
      displayHeight: 900,
      imageWidth: 1440,
      imageHeight: 900
    }
    const helper = installHelper({ getSnip: vi.fn(async () => snip) })
    const { container } = render(<SnipOverlay />)
    await waitFor(() => expect(container.querySelector('.snip-root')).toBeInTheDocument())
    expect(screen.getByText(/Drag to select an area/)).toBeInTheDocument()
    const root = container.querySelector('.snip-root') as HTMLElement
    fireEvent.pointerDown(root, { pointerId: 1, button: 0, clientX: 100, clientY: 80 })
    fireEvent.pointerMove(root, { pointerId: 1, clientX: 500, clientY: 380 })
    expect(container.querySelector('.snip-selection')).toBeInTheDocument()
    expect(screen.getByText('400 × 300')).toBeInTheDocument()
    fireEvent.pointerUp(root, { pointerId: 1, clientX: 500, clientY: 380 })
    await waitFor(() =>
      expect(helper.finishSnip).toHaveBeenCalledWith({ x: 100, y: 80, width: 400, height: 300 })
    )
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(helper.cancelSnip).toHaveBeenCalled()
  })
})

describe('desktop helper answer panel', () => {
  it('waits for the user, shows chips + input, then renders the answer with Copy / Save note', async () => {
    const user = userEvent.setup()
    let emit: ((state: HelperPanelState) => void) | null = null
    const waiting = panelState()
    const helper = installHelper({
      getPanel: vi.fn(async () => waiting),
      onPanel: vi.fn((listener: (state: HelperPanelState) => void) => {
        emit = listener
        return () => {
          emit = null
        }
      })
    })
    render(<AnswerPanel />)
    expect(await screen.findByPlaceholderText('Ask about this…')).toBeInTheDocument()
    expect(screen.getByText('Entire screen · 1440×900')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Explain this' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Read the text' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'What’s wrong?' })).toBeInTheDocument()
    expect(helper.ask).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Explain this' }))
    expect(helper.ask).toHaveBeenCalledWith('Explain this')

    const complete = panelState({
      phase: 'complete',
      conversationId: 'conv-1',
      question: 'Explain this',
      text: 'A dark setup window with a local AI card.',
      turns: [
        {
          question: 'Explain this',
          answer: 'A dark setup window with a local AI card.',
          phase: 'complete',
          error: null,
          errorCode: null
        }
      ],
      modelId: 'VisionPsy2-850M',
      durationMs: 4200
    })
    emit?.(complete)
    expect(await screen.findByText('A dark setup window with a local AI card.')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Ask a follow-up…')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Copy' }))
    expect(helper.copy).toHaveBeenCalledWith('A dark setup window with a local AI card.')
    await user.click(screen.getByRole('button', { name: 'Save note' }))
    expect(helper.saveNote).toHaveBeenCalledWith('A dark setup window with a local AI card.', 'LocalPilot Vision answer')
    await user.click(screen.getByRole('button', { name: 'Close panel' }))
    expect(helper.closePanel).toHaveBeenCalledTimes(1)
  })

  it('shows an error with retry and stops running work', async () => {
    const user = userEvent.setup()
    let emit: ((state: HelperPanelState) => void) | null = null
    const helper = installHelper({
      getPanel: vi.fn(async () =>
        panelState({
          phase: 'loading',
          conversationId: 'conv-1',
          question: 'Explain this',
          turns: [{ question: 'Explain this', answer: '', phase: 'loading', error: null, errorCode: null }]
        })
      ),
      onPanel: vi.fn((listener: (state: HelperPanelState) => void) => {
        emit = listener
        return () => {
          emit = null
        }
      })
    })
    render(<AnswerPanel />)
    expect(await screen.findByText('Reading image…')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Stop answering' }))
    expect(helper.stop).toHaveBeenCalledTimes(1)
    emit?.(
      panelState({
        phase: 'error',
        conversationId: 'conv-1',
        question: 'Explain this',
        turns: [
          {
            question: 'Explain this',
            answer: '',
            phase: 'error',
            error: 'The local model could not finish.',
            errorCode: 'INFERENCE_FAILED'
          }
        ],
        error: 'The local model could not finish.',
        errorCode: 'INFERENCE_FAILED'
      })
    )
    expect(await screen.findByText('The local model could not finish.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(helper.retry).toHaveBeenCalledTimes(1)
  })
})
