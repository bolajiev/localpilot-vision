import type {
  QuickOverlayState,
  QuickOverlayTurn,
  QuickOverlayUpdate,
  QuickPhase
} from '../shared/ipc'

function boundedString(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

function isQuickPhase(value: unknown): value is QuickPhase {
  return (
    value === 'idle' ||
    value === 'capturing' ||
    value === 'loading' ||
    value === 'streaming' ||
    value === 'complete' ||
    value === 'error'
  )
}

export function createQuickOverlay(theme: 'dark' | 'light'): QuickOverlayState {
  return {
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
    theme,
    turns: []
  }
}

export function cloneQuickOverlay(overlay: QuickOverlayState): QuickOverlayState {
  return { ...overlay, turns: overlay.turns.map((turn) => ({ ...turn })) }
}

export function loadingQuickTurn(question: string): QuickOverlayTurn {
  return { question, answer: '', phase: 'loading', error: null, errorCode: null }
}

/**
 * Pure overlay/thread reducer shared by the quick-scan assistant. Every real
 * model phase (loading → streaming → complete/error, retry, follow-up) updates
 * the final turn; a different question after completion starts a new turn.
 */
export function applyQuickOverlayUpdate(
  current: QuickOverlayState,
  patch: QuickOverlayUpdate
): QuickOverlayState {
  const next = cloneQuickOverlay(current)
  if (patch.theme === 'dark' || patch.theme === 'light') next.theme = patch.theme
  if (isQuickPhase(patch.phase)) next.phase = patch.phase
  if ('question' in patch) next.question = typeof patch.question === 'string' ? patch.question.slice(0, 4000) : null
  if ('text' in patch) next.text = boundedString(patch.text, 120_000)
  if ('error' in patch) next.error = typeof patch.error === 'string' && patch.error ? patch.error.slice(0, 2000) : null
  if ('errorCode' in patch) {
    next.errorCode = typeof patch.errorCode === 'string' ? patch.errorCode.slice(0, 80) : null
  }
  if ('conversationId' in patch) {
    next.conversationId = typeof patch.conversationId === 'string' ? patch.conversationId.slice(0, 120) : null
  }
  if ('requestId' in patch) next.requestId = typeof patch.requestId === 'string' ? patch.requestId.slice(0, 120) : null
  if ('modelId' in patch) next.modelId = typeof patch.modelId === 'string' ? patch.modelId.slice(0, 120) : null
  if ('durationMs' in patch) {
    next.durationMs =
      typeof patch.durationMs === 'number' && Number.isFinite(patch.durationMs) && patch.durationMs >= 0
        ? Math.round(patch.durationMs)
        : null
  }
  if ('startedAt' in patch) {
    next.startedAt =
      typeof patch.startedAt === 'number' && Number.isFinite(patch.startedAt) ? patch.startedAt : null
  }

  const patchQuestion =
    typeof patch.question === 'string' && patch.question.trim() ? patch.question.trim().slice(0, 4000) : null
  const hasTurnUpdate =
    isQuickPhase(patch.phase) ||
    'text' in patch ||
    'error' in patch ||
    'errorCode' in patch ||
    patchQuestion !== null

  if (!hasTurnUpdate) return next

  if (next.turns.length === 0) {
    const question = patchQuestion ?? (next.question?.trim() ? next.question.trim() : '')
    if (question) next.turns.push(loadingQuickTurn(question))
  }
  if (next.turns.length === 0) return next

  const last = () => next.turns[next.turns.length - 1] as QuickOverlayTurn
  const currentTurn = last()
  const enteringNewTurn =
    patchQuestion !== null &&
    patchQuestion !== currentTurn.question &&
    (currentTurn.phase === 'complete' || currentTurn.phase === 'error') &&
    (patch.phase === 'loading' || patch.phase === 'streaming')
  if (enteringNewTurn) {
    next.turns.push(loadingQuickTurn(patchQuestion))
  } else if (patchQuestion !== null && currentTurn.phase === 'loading' && patchQuestion !== currentTurn.question) {
    // Normalize an in-flight turn's question once the renderer reports it.
    currentTurn.question = patchQuestion
  }

  const activeTurn = last()
  const phase = isQuickPhase(patch.phase) ? patch.phase : null
  if (phase === 'loading') {
    activeTurn.phase = 'loading'
    activeTurn.error = null
    activeTurn.errorCode = null
    activeTurn.answer = 'text' in patch ? boundedString(patch.text, 120_000) : ''
  } else if (phase === 'streaming') {
    activeTurn.phase = 'streaming'
    activeTurn.error = null
    activeTurn.errorCode = null
    if ('text' in patch) activeTurn.answer = boundedString(patch.text, 120_000)
  } else if (phase === 'complete') {
    activeTurn.phase = 'complete'
    activeTurn.error = null
    activeTurn.errorCode = null
    if ('text' in patch) activeTurn.answer = boundedString(patch.text, 120_000)
  } else if (phase === 'error') {
    activeTurn.phase = 'error'
    activeTurn.error = next.error ?? activeTurn.error ?? 'The scan did not finish. Try again.'
    activeTurn.errorCode = next.errorCode ?? null
    if ('text' in patch) activeTurn.answer = boundedString(patch.text, 120_000)
  } else {
    if ('text' in patch) activeTurn.answer = boundedString(patch.text, 120_000)
    if ('error' in patch && activeTurn.phase === 'error') activeTurn.error = next.error
  }

  // Keep the convenience fields in sync with the latest turn.
  next.phase = activeTurn.phase
  next.question = activeTurn.question
  next.text = activeTurn.answer
  next.error = activeTurn.error
  next.errorCode = activeTurn.errorCode
  return next
}
