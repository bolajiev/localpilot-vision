import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  buildModelHistory,
  createMessage,
  deriveConversationTitle,
  editMessage,
  updateConversation,
  type HistoryMessage
} from '@aura/core'
import { LOCAL_USER_ID, type Attachment, type CapabilityPreset, type Conversation, type Message, type ModelRun, type ModelRunCreate } from '@aura/schemas'
import type {
  AppConfig,
  PickedImage,
  QuickFollowUpPayload,
  QuickRetryPayload,
  QuickScanPayload,
  QuickUiState,
  ScreenObservation
} from '../electron/shared/ipc'
import { ActivityView } from './components/ActivityFeed'
import { CaptureModal } from './components/CaptureModal'
import { ConfirmDialog } from './components/ConfirmDialog'
import { ControlCentre } from './components/ControlCentre'
import { ControlRail } from './components/ControlRail'
import { HandoffDialog } from './components/HandoffDialog'
import { HandoffInboxModal } from './components/HandoffInboxModal'
import { HistoryView } from './components/HistoryView'
import { ApertureMark, Icon } from './components/Icons'
import { PairDeviceModal } from './components/PairDeviceModal'
import { SafeActionDialog } from './components/SafeActionDialog'
import { SessionView, type SessionSyncInfo } from './components/SessionView'
import { SettingsModal } from './components/SettingsModal'
import { Toasts } from './components/Toasts'
import { ScreenView } from './components/motion'
import { useLocalStore } from './hooks/useLocalStore'
import { useAppUpdates, useModelManager } from './hooks/useRuntime'
import { useSync } from './hooks/useSync'
import { useVision } from './hooks/useVision'
import { formatBytes, formatDuration, getErrorInfo, uiId } from './lib/format'
import type {
  ActiveRun,
  ActivityEvent,
  ActivityKind,
  ActivityTone,
  AppView,
  Draft,
  PendingImage,
  RunErrorState,
  SafeActionRequest,
  SettingsTab,
  ToastItem,
  ToastKind
} from './types'

const EMPTY_DRAFT: Draft = { question: '', images: [] }
const CONTROL_DRAFT_KEY = '__control__'
const DEFAULT_CONTROL_QUESTION = 'Explain what is on this screen and what I should know.'

interface AnalysisInput {
  requestId?: string
  quickScanId?: string
  conversationId: string
  userMessageId: string
  question: string
  imagePaths: string[]
  history: HistoryMessage[]
  preset: CapabilityPreset
}

interface QuickRunState {
  kind: 'scan' | 'follow-up' | 'retry'
  conversationId: string
  question: string
  requestId: string
  sourceName: string
  reused: boolean
  startedAt: number
  text: string
  lastFlush: number
  flushTimer: ReturnType<typeof setTimeout> | null
  rollbackConversation: boolean
  rollbackAttachmentPath: string | null
  rollbackUserMessageId: string | null
}

interface QuickInputRecord {
  conversationId: string
  input: AnalysisInput
  meta: { sourceName: string; reused: boolean }
}

function sortMessages(messages: Message[]): Message[] {
  return [...messages].sort((a, b) => {
    const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    return diff !== 0 ? diff : a.id.localeCompare(b.id)
  })
}

function sortConversations(conversations: Conversation[]): Conversation[] {
  return conversations
    .filter((conversation) => !conversation.deletedAt)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
}

function LoadingScreen({ label }: { label: string }) {
  return (
    <div className="boot-screen" role="status" aria-live="polite">
      <div className="boot-card">
        <span className="boot-mark" aria-hidden="true">
          <ApertureMark size={58} />
        </span>
        <span className="boot-name">LocalPilot Vision</span>
        <p className="boot-tagline">See it. Know it. Keep it local.</p>
        <p className="boot-status">
          <span className="spinner" aria-hidden="true" /> {label}
        </p>
      </div>
    </div>
  )
}

export function App() {
  const { data, dataRef, update, replace, saveState, loadError } = useLocalStore()
  const vision = useVision()
  const models = useModelManager()
  const updates = useAppUpdates()
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [configError, setConfigError] = useState<string | null>(null)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const toastTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimers.current.get(id)
    if (timer) clearTimeout(timer)
    toastTimers.current.delete(id)
    setToasts((previous) => previous.filter((toast) => toast.id !== id))
  }, [])

  const pushToast = useCallback(
    (kind: ToastKind, message: string) => {
      const id = uiId()
      setToasts((previous) => [...previous.slice(-3), { id, kind, message }])
      const timer = setTimeout(() => dismissToast(id), kind === 'error' || kind === 'warning' ? 7000 : 4500)
      toastTimers.current.set(id, timer)
    },
    [dismissToast]
  )

  useEffect(() => {
    const timers = toastTimers.current
    return () => {
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    }
  }, [])

  const sync = useSync({ config, data, update, dataRef, pushToast })

  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const draftsRef = useRef<Record<string, Draft>>({})
  const commitDrafts = useCallback((updater: (previous: Record<string, Draft>) => Record<string, Draft>) => {
    const next = updater(draftsRef.current)
    if (next === draftsRef.current) return
    draftsRef.current = next
    setDrafts(next)
  }, [])
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({})
  const imageLoadsRef = useRef<Map<string, string>>(new Map())

  const [activeRun, setActiveRun] = useState<ActiveRun | null>(null)
  const activeRunRef = useRef<ActiveRun | null>(null)
  activeRunRef.current = activeRun
  const [runError, setRunError] = useState<RunErrorState | null>(null)

  const [showCapture, setShowCapture] = useState(false)
  const [showPair, setShowPair] = useState(false)
  const [showInbox, setShowInbox] = useState(false)
  const [settingsState, setSettingsState] = useState<{ open: boolean; tab: SettingsTab }>({
    open: false,
    tab: 'general'
  })
  const [handoffFor, setHandoffFor] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null)
  const [showClearData, setShowClearData] = useState(false)
  const [shareTarget, setShareTarget] = useState<Attachment | null>(null)
  const [sharingId, setSharingId] = useState<string | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [safeAction, setSafeAction] = useState<SafeActionRequest | null>(null)
  const [view, setView] = useState<AppView>('control')
  const [screenContext, setScreenContext] = useState<ScreenObservation | null>(null)
  const [observingScreen, setObservingScreen] = useState(false)
  const [screenError, setScreenError] = useState<string | null>(null)
  const [activities, setActivities] = useState<ActivityEvent[]>([])
  const [quickState, setQuickState] = useState<QuickUiState | null>(null)
  const quickRunRef = useRef<QuickRunState | null>(null)
  const quickInputRef = useRef<QuickInputRecord | null>(null)

  const pushActivity = useCallback(
    (kind: ActivityKind, title: string, detail?: string, tone: ActivityTone = 'neutral') => {
      const entry: ActivityEvent = { id: uiId(), kind, title, detail, at: Date.now(), tone }
      setActivities((previous) => [entry, ...previous].slice(0, 60))
    },
    []
  )

  // --- Floating quick-scan orb + popup window state -----------------------
  useEffect(() => {
    let active = true
    window.aura.quick
      .getState()
      .then((state) => {
        if (active) setQuickState(state)
      })
      .catch(() => undefined)
    const off = window.aura.quick.onState((state) => {
      if (active) setQuickState(state)
    })
    return () => {
      active = false
      off()
    }
  }, [])

  // --- Screen context observation -----------------------------------------
  const observeScreen = useCallback(
    async (sourceId?: string, options: { force?: boolean } = {}) => {
      setObservingScreen(true)
      setScreenError(null)
      try {
        const observation = await window.aura.capture.observe(sourceId, options)
        setScreenContext(observation)
        pushActivity(
          'capture',
          observation.reused ? 'Screen unchanged' : 'Screen observed',
          observation.reused
            ? `${observation.sourceName} · ${Math.round(observation.difference * 100)}% changed · cached context reused`
            : `${observation.sourceName} · ${observation.capture.width}×${observation.capture.height}`,
          observation.reused ? 'neutral' : 'success'
        )
        return observation
      } catch (error) {
        const message = getErrorInfo(error).message
        setScreenError(message)
        pushActivity('error', 'Screen observation failed', message, 'error')
        pushToast('error', message)
        return null
      } finally {
        setObservingScreen(false)
      }
    },
    [pushActivity, pushToast]
  )

  const clearScreenContext = useCallback(async () => {
    const path = screenContext?.capture.path
    setScreenContext(null)
    setScreenError(null)
    pushActivity('context', 'Screen context cleared', undefined, 'neutral')
    if (path) {
      await window.aura.capture.discard(path).catch(() => undefined)
    }
  }, [pushActivity, screenContext?.capture.path])

  // --- Configuration -------------------------------------------------------
  const loadConfig = useCallback(() => {
    setConfigError(null)
    window.aura
      .getConfig()
      .then((loaded) => setConfig(loaded))
      .catch((error: unknown) => setConfigError(getErrorInfo(error).message))
  }, [])

  useEffect(() => {
    loadConfig()
  }, [loadConfig])

  const modelReadyRef = useRef(false)
  useEffect(() => {
    const ready = Boolean(models.state?.ready)
    if (ready && !modelReadyRef.current) loadConfig()
    modelReadyRef.current = ready
  }, [models.state?.ready, loadConfig])

  // --- Theme + document title ---------------------------------------------
  useEffect(() => {
    const theme = data?.settings.theme ?? 'light'
    document.documentElement.dataset.theme = theme
    void window.aura.quick.updateOverlay({ theme }).catch(() => undefined)
  }, [data?.settings.theme])

  const lastVisionPhaseRef = useRef<string | null>(null)
  useEffect(() => {
    const phase = vision.status?.phase ?? null
    const previous = lastVisionPhaseRef.current
    if (phase === previous) return
    lastVisionPhaseRef.current = phase
    if (phase === 'loading') {
      pushActivity('system', 'Preparing local model', vision.status?.message, 'active')
    } else if (previous === 'loading' && phase === 'ready') {
      pushActivity('system', 'Local model ready', vision.status?.message, 'success')
    } else if (phase === 'error' && vision.status?.errorCode) {
      pushActivity('error', 'Local model needs attention', vision.status.message, 'error')
    }
  }, [pushActivity, vision.status?.phase, vision.status?.message, vision.status?.errorCode])

  const activeConversation = useMemo(() => {
    if (!data || !activeConversationId) return null
    return data.conversations.find((item) => item.id === activeConversationId && !item.deletedAt) ?? null
  }, [data, activeConversationId])

  useEffect(() => {
    document.title = activeConversation ? `${activeConversation.title} · LocalPilot Vision` : 'LocalPilot Vision'
  }, [activeConversation?.title])

  const conversations = useMemo(
    () => (data ? sortConversations(data.conversations) : []),
    [data?.conversations]
  )

  const activeMessages = useMemo(() => {
    if (!data || !activeConversation) return []
    return sortMessages(data.messages.filter((message) => message.conversationId === activeConversation.id))
  }, [data?.messages, activeConversation?.id])

  const attachmentMap = useMemo(() => {
    const map: Record<string, Attachment> = {}
    for (const attachment of data?.attachments ?? []) map[attachment.id] = attachment
    return map
  }, [data?.attachments])

  // --- Lazy local image previews ------------------------------------------
  useEffect(() => {
    if (!data) return
    const currentIds = new Set(data.attachments.map((attachment) => attachment.id))
    for (const id of [...imageLoadsRef.current.keys()]) {
      if (!currentIds.has(id)) {
        imageLoadsRef.current.delete(id)
        setImageUrls((previous) => {
          if (!(id in previous)) return previous
          const next = { ...previous }
          delete next[id]
          return next
        })
      }
    }
    for (const attachment of data.attachments) {
      if (!attachment.localUri) continue
      const key = `${attachment.id}:${attachment.localUri}`
      if (imageLoadsRef.current.get(attachment.id) === key) continue
      imageLoadsRef.current.set(attachment.id, key)
      window.aura.files
        .readImageDataUrl(attachment.localUri)
        .then((url) => {
          if (imageLoadsRef.current.get(attachment.id) !== key) return
          setImageUrls((previous) => (previous[attachment.id] === url ? previous : { ...previous, [attachment.id]: url }))
        })
        .catch(() => {
          if (imageLoadsRef.current.get(attachment.id) !== key) return
          setImageUrls((previous) => (previous[attachment.id] === '' ? previous : { ...previous, [attachment.id]: '' }))
        })
    }
  }, [data?.attachments])

  // --- Streaming tokens ----------------------------------------------------
  useEffect(() => {
    const off = window.aura.vision.onToken((payload) => {
      setActiveRun((previous) => {
        if (!previous || previous.requestId !== payload.requestId) return previous
        return { ...previous, text: previous.text + payload.token }
      })
      const quick = quickRunRef.current
      if (!quick || quick.requestId !== payload.requestId) return
      quick.text += payload.token
      const now = Date.now()
      if (now - quick.lastFlush >= 48) {
        quick.lastFlush = now
        void window.aura.quick
          .updateOverlay({
            phase: 'streaming',
            text: quick.text,
            conversationId: quick.conversationId,
            requestId: quick.requestId
          })
          .catch(() => undefined)
      } else if (!quick.flushTimer) {
        quick.flushTimer = setTimeout(() => {
          const current = quickRunRef.current
          if (!current || current.requestId !== payload.requestId) return
          current.flushTimer = null
          current.lastFlush = Date.now()
          void window.aura.quick
            .updateOverlay({
              phase: 'streaming',
              text: current.text,
              conversationId: current.conversationId,
              requestId: current.requestId
            })
            .catch(() => undefined)
        }, 60)
      }
    })
    return () => {
      off()
      const quick = quickRunRef.current
      if (quick?.flushTimer) clearTimeout(quick.flushTimer)
    }
  }, [])

  // --- Draft helpers -------------------------------------------------------
  const updateDraft = useCallback(
    (conversationId: string, updater: (previous: Draft) => Draft) => {
      commitDrafts((previous) => ({
        ...previous,
        [conversationId]: updater(previous[conversationId] ?? EMPTY_DRAFT)
      }))
    },
    [commitDrafts]
  )

  const addPendingImage = useCallback(
    (conversationId: string, image: PickedImage, kind: PendingImage['kind'], isTemp: boolean) => {
      const current = draftsRef.current[conversationId] ?? EMPTY_DRAFT
      if (current.images.length >= 4) {
        if (isTemp && kind !== 'capture') void window.aura.files.discardTemp(image.path).catch(() => undefined)
        pushToast('warning', 'You can attach up to 4 images per question.')
        return
      }
      const pending: PendingImage = {
        ...image,
        id: uiId(),
        kind,
        isTemp,
        createdAt: new Date().toISOString()
      }
      commitDrafts((previous) => {
        const latest = previous[conversationId] ?? EMPTY_DRAFT
        return {
          ...previous,
          [conversationId]: { ...latest, images: [...latest.images, pending] }
        }
      })
    },
    [commitDrafts, pushToast]
  )

  const handleAttachImage = useCallback(async () => {
    const draftKey = activeConversation?.id ?? CONTROL_DRAFT_KEY
    try {
      const picked = await window.aura.files.pickImage()
      if (!picked) return
      addPendingImage(draftKey, picked, 'file', false)
    } catch (error) {
      pushToast('error', getErrorInfo(error).message)
    }
  }, [activeConversation?.id, addPendingImage, pushToast])

  const handlePasteImage = useCallback(
    async (dataUrl: string, filename: string) => {
      const draftKey = activeConversation?.id ?? CONTROL_DRAFT_KEY
      try {
        const image = await window.aura.files.saveTempImage(dataUrl, filename)
        addPendingImage(draftKey, image, 'paste', true)
      } catch (error) {
        pushToast('error', getErrorInfo(error).message)
      }
    },
    [activeConversation?.id, addPendingImage, pushToast]
  )

  const handleCaptured = useCallback(
    (observation: ScreenObservation) => {
      setShowCapture(false)
      setScreenError(null)
      if (activeConversation) {
        addPendingImage(activeConversation.id, observation.capture, 'capture', false)
      } else {
        setScreenContext(observation)
      }
      pushActivity(
        'capture',
        observation.reused ? 'Screen unchanged' : 'Screen observed',
        observation.reused
          ? `${observation.sourceName} · cached context reused`
          : `${observation.sourceName} · ${observation.capture.width}×${observation.capture.height}`,
        observation.reused ? 'neutral' : 'success'
      )
    },
    [activeConversation, addPendingImage, pushActivity]
  )

  const removePendingImage = useCallback(
    (conversationId: string, imageId: string) => {
      const current = draftsRef.current[conversationId] ?? EMPTY_DRAFT
      const removed = current.images.find((image) => image.id === imageId)
      if (!removed) return
      commitDrafts((previous) => ({
        ...previous,
        [conversationId]: {
          ...(previous[conversationId] ?? EMPTY_DRAFT),
          images: (previous[conversationId]?.images ?? []).filter((image) => image.id !== imageId)
        }
      }))
      if (removed.path === screenContext?.capture.path) {
        setScreenContext(null)
      } else if (removed.isTemp && removed.kind !== 'capture') {
        void window.aura.files.discardTemp(removed.path).catch(() => undefined)
      }
    },
    [commitDrafts, screenContext?.capture.path]
  )

  // --- Conversations -------------------------------------------------------
  const goNewConversation = useCallback(() => {
    setActiveConversationId(null)
    setView('control')
    setHandoffFor(null)
    setRunError(null)
    setScreenError(null)
    const pending = draftsRef.current[CONTROL_DRAFT_KEY]?.images ?? []
    for (const image of pending) {
      if (image.isTemp && image.kind !== 'capture') {
        void window.aura.files.discardTemp(image.path).catch(() => undefined)
      }
    }
    commitDrafts((previous) => {
      if (!(CONTROL_DRAFT_KEY in previous)) return previous
      const next = { ...previous }
      delete next[CONTROL_DRAFT_KEY]
      return next
    })
    const contextPath = screenContext?.capture.path
    setScreenContext(null)
    if (contextPath) {
      void window.aura.capture.discard(contextPath).catch(() => undefined)
    }
  }, [commitDrafts, screenContext?.capture.path])

  useEffect(() => {
    return window.aura.onMenuNewConversation(() => goNewConversation())
  }, [goNewConversation])

  const selectConversation = useCallback((conversationId: string) => {
    setActiveConversationId(conversationId)
    setView('history')
  }, [])

  // --- Model execution -----------------------------------------------------
  const runAnalysis = useCallback(
    async (input: AnalysisInput) => {
      const requestId = input.requestId ?? uiId()
      const activeQuick = quickRunRef.current?.requestId === requestId ? quickRunRef.current : null
      if (activeRunRef.current) {
        if (activeQuick) {
          void window.aura.quick
            .updateOverlay({
              phase: 'error',
              error: 'LocalPilot Vision is still finishing the last analysis. Try again in a moment.',
              errorCode: null,
              conversationId: activeQuick.conversationId
            })
            .catch(() => undefined)
        } else {
          pushToast('warning', 'LocalPilot Vision is already working on an image. Wait for it to finish or cancel it.')
        }
        return
      }
      const startedAt = Date.now()
      if (activeQuick) {
        activeQuick.text = ''
        activeQuick.startedAt = startedAt
        activeQuick.lastFlush = 0
        void window.aura.quick
          .updateOverlay({
            phase: 'loading',
            text: '',
            question: input.question,
            conversationId: input.conversationId,
            requestId,
            error: null,
            errorCode: null,
            modelId: null,
            durationMs: null,
            startedAt,
            theme: dataRef.current?.settings.theme
          })
          .catch(() => undefined)
      }
      const startedRun: ActiveRun = {
        requestId,
        conversationId: input.conversationId,
        userMessageId: input.userMessageId,
        question: input.question,
        preset: input.preset,
        text: '',
        startedAt
      }
      activeRunRef.current = startedRun
      setActiveRun(startedRun)
      setRunError(null)
      pushActivity('task', 'Task started', input.question, 'active')
      const devicePlatform = config?.devicePlatform ?? 'linux'
      const deviceModel = config?.vision.device ?? 'cpu'
      const configuredModelId = config?.vision.modelId ?? 'VisionPsy2-850M'
      const runtimeLabel = config?.vision.runtime ?? '@qvac/sdk'

      try {
        const result = await window.aura.vision.analyze({
          requestId,
          ...(input.quickScanId ? { quickScanId: input.quickScanId } : {}),
          preset: input.preset,
          question: input.question,
          imagePaths: input.imagePaths,
          history: input.history
        })
        const finishedAt = new Date().toISOString()
        const snapshot = dataRef.current
        if (!snapshot) return
        const assistant = createMessage(
          {
            conversationId: input.conversationId,
            role: 'assistant',
            content: result.text,
            originalContent: result.text,
            preset: input.preset,
            modelId: result.modelId,
            runtime: result.runtime,
            durationMs: result.durationMs
          },
          { id: uiId(), userId: LOCAL_USER_ID, deviceId: snapshot.deviceId, now: finishedAt }
        )
        const run: ModelRun = {
          id: uiId(),
          userId: LOCAL_USER_ID,
          conversationId: input.conversationId,
          messageId: assistant.id,
          deviceId: snapshot.deviceId,
          modelId: result.modelId,
          runtimeVersion: result.runtime,
          devicePlatform,
          deviceModel: result.device || deviceModel,
          durationMs: result.durationMs,
          success: true,
          errorCode: null,
          createdAt: finishedAt
        }
        update((previous) => ({
          ...previous,
          conversations: previous.conversations.map((conversation) =>
            conversation.id === input.conversationId
              ? { ...conversation, updatedAt: finishedAt }
              : conversation
          ),
          messages: [...previous.messages, assistant],
          runs: [...previous.runs.slice(-99), run]
        }))
        const runCreate: ModelRunCreate = {
          conversationId: run.conversationId,
          messageId: run.messageId,
          deviceId: run.deviceId,
          modelId: run.modelId,
          runtimeVersion: run.runtimeVersion,
          devicePlatform: run.devicePlatform,
          deviceModel: run.deviceModel,
          durationMs: run.durationMs,
          success: run.success,
          errorCode: run.errorCode
        }
        sync.recordRun(runCreate)
        setRunError(null)
        if (quickRunRef.current?.requestId === requestId) {
          const finishedQuick = quickRunRef.current
          if (finishedQuick.flushTimer) clearTimeout(finishedQuick.flushTimer)
          quickRunRef.current = null
          void window.aura.quick
            .updateOverlay({
              phase: 'complete',
              text: result.text,
              conversationId: finishedQuick.conversationId,
              requestId,
              modelId: result.modelId,
              durationMs: result.durationMs,
              error: null,
              errorCode: null
            })
            .catch(() => undefined)
        }
        pushActivity(
          'task',
          'Analysis complete',
          `${result.modelId} · ${formatDuration(result.durationMs)} · ${result.device}`,
          'success'
        )
        if (sync.signedIn && dataRef.current?.settings.syncEnabled) {
          void sync.syncConversationNow(input.conversationId, { silent: true })
        }
      } catch (error) {
        const info = getErrorInfo(error)
        const code = info.code ?? 'INFERENCE_FAILED'
        const finishedAt = new Date().toISOString()
        const durationMs = Math.max(0, Date.now() - startedAt)
        const snapshot = dataRef.current
        const failedQuick = quickRunRef.current?.requestId === requestId ? quickRunRef.current : null
        if (failedQuick && code === 'INFERENCE_CANCELLED') {
          if (failedQuick.flushTimer) clearTimeout(failedQuick.flushTimer)
          quickRunRef.current = null
          if (failedQuick.rollbackConversation) {
            update((previous) => ({
              ...previous,
              conversations: previous.conversations.filter(
                (conversation) => conversation.id !== failedQuick.conversationId
              ),
              messages: previous.messages.filter(
                (message) => message.conversationId !== failedQuick.conversationId
              ),
              attachments: previous.attachments.filter(
                (attachment) => attachment.conversationId !== failedQuick.conversationId
              )
            }))
            if (failedQuick.rollbackAttachmentPath) {
              void window.aura.files.deleteLocal([failedQuick.rollbackAttachmentPath]).catch(() => undefined)
            }
            if (quickInputRef.current?.conversationId === failedQuick.conversationId) quickInputRef.current = null
          } else if (failedQuick.rollbackUserMessageId) {
            const removedId = failedQuick.rollbackUserMessageId
            update((previous) => ({
              ...previous,
              messages: previous.messages.filter((message) => message.id !== removedId)
            }))
          }
          pushActivity('task', 'Task stopped', info.message, 'warning')
          return
        }
        const run: ModelRun = {
          id: uiId(),
          userId: LOCAL_USER_ID,
          conversationId: input.conversationId,
          messageId: null,
          deviceId: snapshot?.deviceId ?? uiId(),
          modelId: configuredModelId,
          runtimeVersion: runtimeLabel,
          devicePlatform,
          deviceModel,
          durationMs,
          success: false,
          errorCode: code,
          createdAt: finishedAt
        }
        update((previous) => ({
          ...previous,
          runs: [...previous.runs.slice(-99), run]
        }))
        sync.recordRun({
          conversationId: run.conversationId,
          messageId: run.messageId,
          deviceId: run.deviceId,
          modelId: run.modelId,
          runtimeVersion: run.runtimeVersion,
          devicePlatform: run.devicePlatform,
          deviceModel: run.deviceModel,
          durationMs: run.durationMs,
          success: run.success,
          errorCode: run.errorCode
        })
        setRunError({
          conversationId: input.conversationId,
          userMessageId: input.userMessageId,
          question: input.question,
          imagePaths: input.imagePaths,
          history: input.history,
          preset: input.preset,
          code,
          message: info.message,
          retryable: code === 'INFERENCE_CANCELLED' ? true : info.retryable !== false
        })
        if (failedQuick) {
          if (failedQuick.flushTimer) clearTimeout(failedQuick.flushTimer)
          quickRunRef.current = null
          void window.aura.quick
            .updateOverlay({
              phase: 'error',
              error: info.message,
              errorCode: code,
              conversationId: failedQuick.conversationId,
              requestId
            })
            .catch(() => undefined)
        }
        pushActivity(
          code === 'INFERENCE_CANCELLED' ? 'task' : 'error',
          code === 'INFERENCE_CANCELLED' ? 'Task stopped' : 'Analysis failed',
          info.message,
          code === 'INFERENCE_CANCELLED' ? 'warning' : 'error'
        )
      } finally {
        if (activeRunRef.current?.requestId === requestId) {
          activeRunRef.current = null
          setActiveRun((previous) => (previous?.requestId === requestId ? null : previous))
        }
      }
    },
    [config, dataRef, pushActivity, pushToast, sync, update]
  )

  // --- Floating orb quick scan + result popup ------------------------------
  const updateQuickOverlay = useCallback(
    async (patch: Parameters<typeof window.aura.quick.updateOverlay>[0]) => {
      await window.aura.quick.updateOverlay(patch).catch(() => undefined)
    },
    []
  )

  const runQuickScan = useCallback(
    async (payload: QuickScanPayload) => {
      const snapshot = dataRef.current
      if (!snapshot) {
        await updateQuickOverlay({
          phase: 'error',
          error: 'LocalPilot Vision is still opening. Try again in a moment.',
          errorCode: null,
          conversationId: null
        })
        return
      }
      const claimed = await window.aura.quick.claimScan(payload.scanId).catch(() => false)
      if (!claimed) return
      if (activeRunRef.current) {
        await updateQuickOverlay({
          phase: 'error',
          error: 'Still finishing the last scan. Try again in a moment.',
          errorCode: null,
          conversationId: null
        })
        return
      }
      const conversationId = uiId()
      const now = new Date().toISOString()
      const capture = payload.observation.capture
      let persistedPath: string
      try {
        const stored = await window.aura.files.persistCapture(capture.path, conversationId)
        persistedPath = stored.path
      } catch (error) {
        const info = getErrorInfo(error)
        await updateQuickOverlay({
          phase: 'error',
          error: info.message,
          errorCode: info.code ?? null,
          conversationId: null
        })
        return
      }
      const stillClaimed = await window.aura.quick.claimScan(payload.scanId).catch(() => false)
      if (!stillClaimed) {
        void window.aura.files.deleteLocal([persistedPath]).catch(() => undefined)
        return
      }
      if (activeRunRef.current) {
        void window.aura.files.deleteLocal([persistedPath]).catch(() => undefined)
        await updateQuickOverlay({
          phase: 'error',
          error: 'Still finishing the last scan. Try again in a moment.',
          errorCode: null,
          conversationId: null
        })
        return
      }

      const question = payload.question?.trim() || DEFAULT_CONTROL_QUESTION
      const preset: CapabilityPreset = 'understand'
      const attachment: Attachment = {
        id: uiId(),
        conversationId,
        userId: LOCAL_USER_ID,
        filename: capture.name || `Screen capture — ${payload.observation.sourceName}`,
        mimeType: capture.mimeType,
        fileSize: capture.size,
        localUri: persistedPath,
        sharedAcrossDevices: false,
        createdAt: now
      }
      const conversation: Conversation = {
        id: conversationId,
        userId: LOCAL_USER_ID,
        title: 'Screen scan',
        activePreset: preset,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        sourceDeviceId: snapshot.deviceId
      }
      const userMessage = createMessage(
        {
          conversationId,
          role: 'user',
          content: question,
          preset,
          attachmentIds: [attachment.id]
        },
        { id: uiId(), userId: LOCAL_USER_ID, deviceId: snapshot.deviceId, now }
      )
      update((previous) => ({
        ...previous,
        conversations: [conversation, ...previous.conversations],
        messages: [...previous.messages, userMessage],
        attachments: [...previous.attachments, attachment],
        settings: { ...previous.settings, onboarded: true }
      }))
      const requestId = uiId()
      const input: AnalysisInput = {
        requestId,
        quickScanId: payload.scanId,
        conversationId,
        userMessageId: userMessage.id,
        question,
        imagePaths: [persistedPath],
        history: [],
        preset
      }
      const meta = {
        sourceName: payload.observation.sourceName,
        reused: payload.observation.reused
      }
      quickInputRef.current = { conversationId, input, meta }
      quickRunRef.current = {
        kind: 'scan',
        conversationId,
        question,
        requestId,
        sourceName: meta.sourceName,
        reused: meta.reused,
        startedAt: payload.startedAt,
        text: '',
        lastFlush: 0,
        flushTimer: null,
        rollbackConversation: true,
        rollbackAttachmentPath: persistedPath,
        rollbackUserMessageId: null
      }
      await runAnalysis(input)
    },
    [dataRef, runAnalysis, update, updateQuickOverlay]
  )

  const runQuickFollowUp = useCallback(
    async (payload: QuickFollowUpPayload) => {
      const snapshot = dataRef.current
      if (!snapshot) {
        await updateQuickOverlay({
          phase: 'error',
          error: 'LocalPilot Vision is still opening. Try again in a moment.',
          errorCode: null,
          conversationId: null
        })
        return
      }
      if (activeRunRef.current) {
        await updateQuickOverlay({
          phase: 'error',
          error: 'Still finishing the last scan. Try again in a moment.',
          errorCode: null,
          conversationId: payload.conversationId
        })
        return
      }
      const conversation = snapshot.conversations.find(
        (item) => item.id === payload.conversationId && !item.deletedAt
      )
      if (!conversation) {
        await updateQuickOverlay({
          phase: 'error',
          error: 'This session is no longer available.',
          errorCode: 'NOT_FOUND',
          conversationId: null
        })
        return
      }
      const question = payload.question.trim().slice(0, 4000)
      if (!question) {
        await updateQuickOverlay({
          phase: 'error',
          error: 'Type a follow-up question first.',
          errorCode: 'VALIDATION_FAILED',
          conversationId: conversation.id
        })
        return
      }
      const conversationMessages = sortMessages(
        snapshot.messages.filter((message) => message.conversationId === conversation.id)
      )
      let imagePaths: string[] = []
      for (let index = conversationMessages.length - 1; index >= 0 && imagePaths.length === 0; index -= 1) {
        const message = conversationMessages[index]
        if (!message || message.role !== 'user') continue
        const paths = (message.attachmentIds ?? [])
          .map((id) => snapshot.attachments.find((attachment) => attachment.id === id)?.localUri)
          .filter((value): value is string => Boolean(value))
        if (paths.length > 0) imagePaths = paths
      }
      if (imagePaths.length === 0) {
        await updateQuickOverlay({
          phase: 'error',
          error: 'This session no longer has its captured image. Open it in the app to add an image.',
          errorCode: 'INVALID_IMAGE',
          conversationId: conversation.id
        })
        return
      }
      const history = buildModelHistory(conversationMessages, { maxMessages: 10, maxChars: 5000 })
      const now = new Date().toISOString()
      const userMessage = createMessage(
        {
          conversationId: conversation.id,
          role: 'user',
          content: question,
          preset: conversation.activePreset
        },
        { id: uiId(), userId: LOCAL_USER_ID, deviceId: snapshot.deviceId, now }
      )
      update((previous) => ({
        ...previous,
        conversations: previous.conversations.map((item) =>
          item.id === conversation.id ? updateConversation(item, { updatedAt: now }) : item
        ),
        messages: [...previous.messages, userMessage]
      }))
      const requestId = uiId()
      const input: AnalysisInput = {
        requestId,
        conversationId: conversation.id,
        userMessageId: userMessage.id,
        question,
        imagePaths,
        history,
        preset: conversation.activePreset
      }
      const meta = quickInputRef.current?.meta ?? { sourceName: 'Screen scan', reused: false }
      quickInputRef.current = { conversationId: conversation.id, input, meta }
      quickRunRef.current = {
        kind: 'follow-up',
        conversationId: conversation.id,
        question,
        requestId,
        sourceName: meta.sourceName,
        reused: meta.reused,
        startedAt: Date.now(),
        text: '',
        lastFlush: 0,
        flushTimer: null,
        rollbackConversation: false,
        rollbackAttachmentPath: null,
        rollbackUserMessageId: userMessage.id
      }
      await runAnalysis(input)
    },
    [dataRef, runAnalysis, update, updateQuickOverlay]
  )

  const retryQuickScan = useCallback(
    async (payload: QuickRetryPayload) => {
      if (activeRunRef.current) {
        await updateQuickOverlay({
          phase: 'error',
          error: 'Still finishing the last scan. Try again in a moment.',
          errorCode: null,
          conversationId: payload.conversationId
        })
        return
      }
      let saved = quickInputRef.current
      if (payload.conversationId && saved?.conversationId !== payload.conversationId) saved = null
      if (!saved && runError && (!payload.conversationId || runError.conversationId === payload.conversationId)) {
        saved = {
          conversationId: runError.conversationId,
          input: {
            conversationId: runError.conversationId,
            userMessageId: runError.userMessageId,
            question: runError.question,
            imagePaths: runError.imagePaths,
            history: runError.history,
            preset: runError.preset
          },
          meta: { sourceName: 'Current capture', reused: false }
        }
      }
      if (!saved) {
        await updateQuickOverlay({
          phase: 'error',
          error: 'Open this session in the app to try again.',
          errorCode: 'NOT_FOUND',
          conversationId: payload.conversationId
        })
        return
      }
      const requestId = uiId()
      const input: AnalysisInput = { ...saved.input, requestId, quickScanId: undefined }
      quickInputRef.current = { ...saved, input }
      quickRunRef.current = {
        kind: 'retry',
        conversationId: saved.conversationId,
        question: input.question,
        requestId,
        sourceName: saved.meta.sourceName,
        reused: saved.meta.reused,
        startedAt: Date.now(),
        text: '',
        lastFlush: 0,
        flushTimer: null,
        rollbackConversation: false,
        rollbackAttachmentPath: null,
        rollbackUserMessageId: null
      }
      await runAnalysis(input)
    },
    [runError, updateQuickOverlay]
  )

  const triggerQuickScan = useCallback(async () => {
    if (activeRunRef.current) {
      pushToast('warning', 'LocalPilot Vision is still analysing an image. Wait for it to finish or cancel it.')
      return
    }
    try {
      const next = await window.aura.quick.scan()
      setQuickState(next)
    } catch (error) {
      pushToast('error', getErrorInfo(error).message)
    }
  }, [pushToast])

  const toggleOrb = useCallback(async () => {
    try {
      const next = await window.aura.quick.setOrbEnabled(!(quickState?.orbEnabled ?? true))
      setQuickState(next)
    } catch (error) {
      pushToast('error', getErrorInfo(error).message)
    }
  }, [pushToast, quickState?.orbEnabled])

  const discardIntake = useCallback(() => {
    const images = draftsRef.current[CONTROL_DRAFT_KEY]?.images ?? []
    for (const image of images) {
      if (image.isTemp && image.kind !== 'capture') {
        void window.aura.files.discardTemp(image.path).catch(() => undefined)
      }
    }
    commitDrafts((previous) => {
      if (!(CONTROL_DRAFT_KEY in previous)) return previous
      const next = { ...previous }
      delete next[CONTROL_DRAFT_KEY]
      return next
    })
    const contextPath = screenContext?.capture.path
    setScreenContext(null)
    setScreenError(null)
    setRunError(null)
    if (contextPath) void window.aura.capture.discard(contextPath).catch(() => undefined)
  }, [commitDrafts, screenContext?.capture.path])

  useEffect(() => {
    const offScan = window.aura.quick.onScan((payload) => {
      void runQuickScan(payload)
    })
    const offFollowUp = window.aura.quick.onFollowUp((payload) => {
      void runQuickFollowUp(payload)
    })
    const offRetry = window.aura.quick.onRetry((payload) => {
      void retryQuickScan(payload)
    })
    const offOpen = window.aura.quick.onOpenConversation((payload) => {
      if (payload.conversationId) {
        setActiveConversationId(payload.conversationId)
        setView('history')
      } else {
        setView('control')
      }
    })
    return () => {
      offScan()
      offFollowUp()
      offRetry()
      offOpen()
    }
  }, [retryQuickScan, runQuickFollowUp, runQuickScan])

  const appLoaded = Boolean(data && config)
  useEffect(() => {
    if (!appLoaded) return
    void window.aura.quick.setReady().catch(() => undefined)
  }, [appLoaded])

  const sendMessage = useCallback(
    async (options?: { preset?: CapabilityPreset; screenCapture?: ScreenObservation | null; fromControl?: boolean }) => {
      const snapshot = dataRef.current
      if (!snapshot) return
      if (activeRunRef.current) {
        pushToast('warning', 'LocalPilot Vision is still working on an image. Wait for it to finish or cancel it.')
        return
      }
      let conversation = activeConversation
      const draftKey = conversation ? conversation.id : CONTROL_DRAFT_KEY
      const draft = draftsRef.current[draftKey] ?? EMPTY_DRAFT
      const screenCapture = options?.fromControl ? options.screenCapture?.capture ?? null : null
      const question =
        draft.question.trim() ||
        (draft.images.length > 0 || screenCapture ? DEFAULT_CONTROL_QUESTION : '')
      if (!question) {
        pushToast('warning', 'Type an instruction or observe/attach an image first.')
        return
      }
      if (question.length > 4000) {
        pushToast('warning', 'Keep the instruction under 4000 characters.')
        return
      }

      const pendingSources: PendingImage[] = [...draft.images]
      if (screenCapture && !draft.images.some((image) => image.path === screenCapture.path)) {
        pendingSources.unshift({
          ...screenCapture,
          id: uiId(),
          kind: 'capture',
          isTemp: false,
          createdAt: screenCapture.capturedAt
        })
      }
      if (pendingSources.length > 4) {
        pushToast('warning', 'Attach up to 4 images per question.')
        return
      }
      if (!conversation && pendingSources.length === 0) {
        pushToast('warning', 'Observe the screen or attach an image before asking LocalPilot Vision.')
        return
      }

      const conversationMessages = conversation
        ? sortMessages(snapshot.messages.filter((message) => message.conversationId === conversation?.id))
        : []
      const now = new Date().toISOString()

      if (!conversation) {
        const created: Conversation = {
          id: uiId(),
          userId: LOCAL_USER_ID,
          title: deriveConversationTitle(question),
          activePreset: options?.preset ?? 'understand',
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
          sourceDeviceId: snapshot.deviceId
        }
        update((previous) => ({
          ...previous,
          conversations: [created, ...previous.conversations],
          settings: { ...previous.settings, onboarded: true }
        }))
        conversation = created
        setActiveConversationId(created.id)
      }

      let imagePaths: string[] = []
      const persisted: Attachment[] = []
      if (pendingSources.length > 0) {
        try {
          for (const pending of pendingSources) {
            const stored =
              pending.kind === 'capture'
                ? await window.aura.files.persistCapture(pending.path, conversation.id)
                : await window.aura.files.persistImage(pending.path, conversation.id)
            persisted.push({
              id: uiId(),
              conversationId: conversation.id,
              userId: LOCAL_USER_ID,
              filename: pending.name,
              mimeType: pending.mimeType,
              fileSize: pending.size,
              localUri: stored.path,
              sharedAcrossDevices: false,
              createdAt: now
            })
          }
        } catch (error) {
          const cleanupPaths = persisted
            .map((attachment) => attachment.localUri)
            .filter((value): value is string => Boolean(value))
          if (cleanupPaths.length > 0) {
            void window.aura.files.deleteLocal(cleanupPaths).catch(() => undefined)
          }
          pushToast('error', getErrorInfo(error).message)
          return
        }
      }

      if (persisted.length > 0) {
        imagePaths = persisted
          .map((attachment) => attachment.localUri)
          .filter((value): value is string => Boolean(value))
      } else {
        for (let index = conversationMessages.length - 1; index >= 0 && imagePaths.length === 0; index -= 1) {
          const message = conversationMessages[index]
          if (!message || message.role !== 'user') continue
          const ids = message.attachmentIds ?? []
          const paths = ids
            .map((id) => snapshot.attachments.find((attachment) => attachment.id === id)?.localUri)
            .filter((value): value is string => Boolean(value))
          if (paths.length > 0) imagePaths = paths
        }
      }
      if (imagePaths.length === 0) {
        pushToast('warning', 'Observe the screen or attach an image before asking LocalPilot Vision.')
        return
      }

      const history = buildModelHistory(conversationMessages, { maxMessages: 10, maxChars: 5000 })
      const deviceId = snapshot.deviceId
      const userMessage = createMessage(
        {
          conversationId: conversation.id,
          role: 'user',
          content: question,
          preset: conversation.activePreset,
          ...(persisted.length > 0 ? { attachmentIds: persisted.map((attachment) => attachment.id) } : {})
        },
        { id: uiId(), userId: LOCAL_USER_ID, deviceId, now }
      )
      const untitled =
        conversation.title === 'New conversation' ||
        conversation.title === 'New task' ||
        conversation.title === 'New chat'
      const shouldTitle = untitled && conversationMessages.length === 0
      const nextConversation = updateConversation(conversation, {
        ...(shouldTitle ? { title: deriveConversationTitle(question) } : {}),
        updatedAt: now
      })

      update((previous) => ({
        ...previous,
        conversations: previous.conversations.map((item) =>
          item.id === conversation?.id ? nextConversation : item
        ),
        messages: [...previous.messages, userMessage],
        attachments: [...previous.attachments, ...persisted],
        settings: { ...previous.settings, onboarded: true }
      }))
      commitDrafts((previous) => {
        if (!(draftKey in previous)) return previous
        const next = { ...previous }
        delete next[draftKey]
        return next
      })
      setRunError(null)
      void runAnalysis({
        conversationId: conversation.id,
        userMessageId: userMessage.id,
        question,
        imagePaths,
        history,
        preset: conversation.activePreset
      })
    },
    [activeConversation, commitDrafts, dataRef, pushToast, runAnalysis, update]
  )

  const cancelAnalysis = useCallback(async () => {
    try {
      await window.aura.vision.cancel()
    } catch (error) {
      pushToast('error', getErrorInfo(error).message)
    }
  }, [pushToast])

  const retryAnalysis = useCallback(() => {
    if (!runError || activeRunRef.current) return
    const retry = runError
    setRunError(null)
    void runAnalysis({
      conversationId: retry.conversationId,
      userMessageId: retry.userMessageId,
      question: retry.question,
      imagePaths: retry.imagePaths,
      history: retry.history,
      preset: retry.preset
    })
  }, [runAnalysis, runError])

  // --- Edits + attachments -------------------------------------------------
  const saveEdit = useCallback(
    (message: Message, content: string) => {
      const snapshot = dataRef.current
      if (!snapshot) return
      const now = new Date().toISOString()
      const edited = editMessage(message, {
        content,
        editedAt: now,
        editedByDeviceId: snapshot.deviceId
      })
      update((previous) => ({
        ...previous,
        messages: previous.messages.map((item) => (item.id === message.id ? edited : item)),
        conversations: previous.conversations.map((conversation) =>
          conversation.id === message.conversationId ? { ...conversation, updatedAt: now } : conversation
        )
      }))
      pushToast('success', 'Answer edited. The original model output is preserved on the message.')
      if (sync.signedIn && dataRef.current?.settings.syncEnabled) {
        void sync.syncConversationNow(message.conversationId, { silent: true })
      }
    },
    [dataRef, pushToast, sync, update]
  )

  const confirmShareAttachment = useCallback(async () => {
    if (!shareTarget) return
    setSharingId(shareTarget.id)
    try {
      const shared = await sync.shareAttachment(shareTarget.id)
      setShareTarget(null)
      pushToast(
        'success',
        `${shared.filename} was shared to your private storage. Only signed-in devices on your account can download it.`
      )
    } finally {
      setSharingId(null)
    }
  }, [pushToast, shareTarget, sync])

  const downloadSharedAttachment = useCallback(
    async (attachment: Attachment) => {
      setDownloadingId(attachment.id)
      try {
        await sync.downloadSharedAttachment(attachment.id)
        pushToast('success', `${attachment.filename} was downloaded to this computer.`)
      } catch (error) {
        pushToast('error', getErrorInfo(error).message)
      } finally {
        setDownloadingId(null)
      }
    },
    [pushToast, sync]
  )

  // --- Delete + clear ------------------------------------------------------
  const confirmDeleteConversation = useCallback(async () => {
    const target = deleteTarget
    const snapshot = dataRef.current
    if (!target || !snapshot) return
    if (activeRunRef.current?.conversationId === target.id) {
      throw new Error('Cancel the running analysis before deleting this conversation.')
    }
    const attachments = snapshot.attachments.filter((attachment) => attachment.conversationId === target.id)
    const pending = drafts[target.id]?.images ?? []
    const localPaths = attachments
      .map((attachment) => attachment.localUri)
      .filter((value): value is string => Boolean(value))

    update((previous) => ({
      ...previous,
      conversations: previous.conversations.filter((conversation) => conversation.id !== target.id),
      messages: previous.messages.filter((message) => message.conversationId !== target.id),
      attachments: previous.attachments.filter((attachment) => attachment.conversationId !== target.id)
    }))
    commitDrafts((previous) => {
      if (!(target.id in previous)) return previous
      const next = { ...previous }
      delete next[target.id]
      return next
    })
    if (activeConversationId === target.id) setActiveConversationId(null)
    if (runError?.conversationId === target.id) setRunError(null)
    if (handoffFor === target.id) setHandoffFor(null)
    setDeleteTarget(null)

    if (localPaths.length > 0) {
      void window.aura.files.deleteLocal(localPaths).catch(() => undefined)
    }
    for (const image of pending) {
      if (image.isTemp && image.kind !== 'capture') {
        void window.aura.files.discardTemp(image.path).catch(() => undefined)
      }
    }

    const remoteEligible = sync.signedIn && Boolean(dataRef.current?.settings.syncEnabled)
    if (remoteEligible) {
      void sync.deleteRemoteConversation(target.id).catch((error: unknown) => {
        pushToast(
          'warning',
          `Deleted on this computer, but the account copy could not be removed: ${getErrorInfo(error).message}`
        )
      })
    }
    pushToast(
      'success',
      remoteEligible
        ? 'Conversation deleted locally and removed from your account.'
        : 'Conversation deleted from this computer.'
    )
  }, [
    activeConversationId,
    commitDrafts,
    dataRef,
    deleteTarget,
    drafts,
    handoffFor,
    pushToast,
    runError?.conversationId,
    sync,
    update
  ])

  const clearLocalData = useCallback(async () => {
    if (activeRunRef.current) {
      throw new Error('Cancel the running analysis before clearing local data.')
    }
    await sync.signOut().catch(() => undefined)
    const fresh = await window.aura.clearLocalData()
    imageLoadsRef.current.clear()
    setImageUrls({})
    draftsRef.current = {}
    setDrafts({})
    setActiveConversationId(null)
    setRunError(null)
    setHandoffFor(null)
    setShowInbox(false)
    quickRunRef.current = null
    quickInputRef.current = null
    void window.aura.quick.collapse().catch(() => undefined)
    replace(fresh)
    setShowClearData(false)
    pushToast('success', 'All local data and temporary files were cleared, and you are signed out.')
  }, [pushToast, replace, sync])

  // --- Safe actions --------------------------------------------------------
  const performSafeAction = useCallback(
    async (action: SafeActionRequest) => {
      if (action.action === 'copy_text') {
        await window.aura.safe.copyText(action.payload)
        setSafeAction(null)
        pushToast('success', 'Text copied to the clipboard.')
        pushActivity('action', 'Text copied to clipboard', action.label, 'success')
      } else if (action.action === 'save_note') {
        const saved = await window.aura.safe.saveNote(action.payload, action.title)
        setSafeAction(null)
        pushToast('success', `Note saved inside LocalPilot Vision: ${saved.path}`)
        pushActivity('action', 'Note saved locally', saved.path, 'success')
      } else if (action.action === 'copy_suggested_command') {
        await window.aura.safe.copySuggestedCommand(action.payload)
        setSafeAction(null)
        pushToast('success', 'Suggested command copied. It was not run — review it before pasting it anywhere.')
        pushActivity('action', 'Suggested command copied', 'Not executed — review before use.', 'success')
      }
    },
    [pushActivity, pushToast]
  )

  const openSettings = useCallback((tab: SettingsTab = 'general') => {
    setSettingsState({ open: true, tab })
  }, [])

  // --- Render --------------------------------------------------------------
  if (configError && !config) {
    return (
      <div className="boot-screen">
        <div className="boot-card boot-card-error" role="alert">
          <span className="boot-mark" aria-hidden="true">
            <Icon name="alert" size={28} />
          </span>
          <span className="boot-name">LocalPilot Vision could not start</span>
          <p>{configError}</p>
          <button type="button" className="btn btn-primary" onClick={loadConfig}>
            Try again
          </button>
        </div>
      </div>
    )
  }

  if (!data || !config) {
    return <LoadingScreen label="Opening your local workspace…" />
  }

  const currentDraftKey = activeConversation ? activeConversation.id : CONTROL_DRAFT_KEY
  const draft = drafts[currentDraftKey] ?? EMPTY_DRAFT
  const activeError =
    activeConversation && runError?.conversationId === activeConversation.id ? runError : null
  const handoffConversation = handoffFor
    ? data.conversations.find((conversation) => conversation.id === handoffFor) ?? null
    : null
  const handoffAttachments = handoffFor
    ? data.attachments.filter((attachment) => attachment.conversationId === handoffFor)
    : []
  const sharingAttachment = shareTarget
    ? data.attachments.find((attachment) => attachment.id === shareTarget.id) ?? shareTarget
    : null
  const handoffCount = sync.handoffs.filter(
    (handoff) => handoff.status === 'pending' || handoff.status === 'available'
  ).length
  const viewTitle = view === 'control' ? 'Assistant' : view === 'activity' ? 'Activity' : 'History'
  const linkReady = sync.configured && sync.signedIn
  const phoneLink = linkReady
    ? {
        detail: data.settings.syncEnabled
          ? 'Linked on this account · text sync is on.'
          : 'Linked on this account · text sync is paused.',
        action: 'Link phone'
      }
    : sync.configured
      ? {
          detail: 'Sign in on this computer, then link your phone with one scan.',
          action: 'Link phone'
        }
      : {
          detail: 'Connect sync once to pair your phone and send sessions.',
          action: 'Set up linking'
        }

  const buildSessionSync = (conversationId: string): SessionSyncInfo => ({
    configured: sync.configured,
    signedIn: sync.signedIn,
    syncingConversationId: sync.syncingConversationId,
    onSyncNow: () => {
      if (conversationId) void sync.syncConversationNow(conversationId)
    },
    onOpenSettings: () => openSettings('sync')
  })

  const updateCurrentQuestion = (value: string) =>
    updateDraft(currentDraftKey, (previous) => ({ ...previous, question: value }))
  const screenKey =
    view === 'history' ? 'history' : view === 'activity' ? 'activity' : `control:${activeConversationId ?? 'home'}`

  return (
    <div className="app-shell lp-shell" data-view={view}>
      <ControlRail
        view={view}
        onSelectView={setView}
        onNewCapture={goNewConversation}
        onLinkPhone={() => setShowPair(true)}
        onOpenInbox={() => setShowInbox(true)}
        onOpenSettings={() => openSettings('general')}
        handoffCount={handoffCount}
        visionStatus={vision.status}
        visionReady={vision.ready}
        saveState={saveState}
        sync={{
          configured: sync.configured,
          signedIn: sync.signedIn,
          enabled: Boolean(data.settings.syncEnabled),
          lastError: sync.lastSyncError
        }}
      />

      <main className="lp-main-area">
        <header className="lp-topbar">
          <div className="lp-topbar-title">
            <span className="lp-topbar-brand">LocalPilot Vision</span>
            <span className="lp-topbar-sep" aria-hidden="true">
              /
            </span>
            <span className="lp-topbar-page">{viewTitle}</span>
          </div>
          <div className="lp-topbar-actions">
            <button
              type="button"
              className="lp-topbar-link"
              onClick={() => setShowPair(true)}
              title="Link your phone or open devices"
            >
              <Icon name="link" size={15} />
              <span>{linkReady ? 'Phone link ready' : 'Link phone'}</span>
            </button>
            <button
              type="button"
              className="lp-scan-button lp-topbar-scan"
              onClick={() => void triggerQuickScan()}
              disabled={observingScreen || Boolean(quickState?.scanInFlight)}
              title={`Quick scan (${quickState?.shortcut ?? 'Ctrl+Shift+Space'})`}
            >
              <span className="lp-scan-button-sun" aria-hidden="true" />
              <span>Quick scan</span>
              <kbd>{quickState?.shortcut ?? 'Ctrl+Shift+Space'}</kbd>
            </button>
          </div>
        </header>

        <div className="lp-main-content">
          <ScreenView screenKey={screenKey}>
            {view === 'control' ? (
              <ControlCentre
                config={config}
                models={models}
                vision={vision}
                quickState={quickState}
                onQuickScan={() => void triggerQuickScan()}
                onToggleOrb={() => void toggleOrb()}
                onLinkPhone={() => setShowPair(true)}
                phoneLink={phoneLink}
                sessionSync={buildSessionSync(activeConversation?.id ?? '')}
                screenContext={screenContext}
                observingScreen={observingScreen}
                screenError={screenError}
                onObserveScreen={() => void observeScreen()}
                onChooseWindow={() => setShowCapture(true)}
                onClearScreenContext={() => void clearScreenContext()}
                conversation={activeConversation}
                messages={activeConversation ? activeMessages : []}
                attachmentMap={attachmentMap}
                imageUrls={imageUrls}
                draft={draft}
                activeRun={activeRun}
                runError={activeError}
                onQuestionChange={updateCurrentQuestion}
                onRemovePending={(imageId) => removePendingImage(currentDraftKey, imageId)}
                onAttachImage={() => void handleAttachImage()}
                onPasteImage={(dataUrl, filename) => void handlePasteImage(dataUrl, filename)}
                onSend={() => {
                  if (activeConversation) {
                    void sendMessage()
                  } else {
                    void sendMessage({
                      preset: 'understand',
                      screenCapture: screenContext,
                      fromControl: true
                    })
                  }
                }}
                onRetry={retryAnalysis}
                onCancel={() => void cancelAnalysis()}
                onDismissError={() => setRunError(null)}
                onSaveEdit={saveEdit}
                onSafeAction={setSafeAction}
                onShareAttachment={setShareTarget}
                onDownloadAttachment={(attachment) => void downloadSharedAttachment(attachment)}
                onContinueOnPhone={() => {
                  if (activeConversation) setHandoffFor(activeConversation.id)
                }}
                sharingId={sharingId}
                downloadingId={downloadingId}
                onDiscardIntake={discardIntake}
                onPrepareVision={() => void vision.prepare()}
              />
            ) : null}

            {view === 'activity' ? <ActivityView events={activities} runs={data.runs} /> : null}

            {view === 'history' ? (
              <HistoryView
                conversations={conversations}
                messages={data.messages}
                attachmentMap={attachmentMap}
                imageUrls={imageUrls}
                activeId={activeConversationId}
                onSelect={selectConversation}
                onDelete={(conversation) => setDeleteTarget(conversation)}
                onContinue={(conversation) => {
                  setActiveConversationId(conversation.id)
                  setHandoffFor(conversation.id)
                }}
                workspace={
                  activeConversation ? (
                    <SessionView
                      conversation={activeConversation}
                      messages={activeMessages}
                      attachmentMap={attachmentMap}
                      imageUrls={imageUrls}
                      draft={drafts[activeConversation.id] ?? EMPTY_DRAFT}
                      activeRun={activeRun}
                      runError={activeError}
                      visionStatus={vision.status}
                      onPrepareVision={() => void vision.prepare()}
                      onDraftQuestionChange={(value) =>
                        updateDraft(activeConversation.id, (previous) => ({ ...previous, question: value }))
                      }
                      onRemovePending={(imageId) => removePendingImage(activeConversation.id, imageId)}
                      onAttachImage={() => void handleAttachImage()}
                      onPasteImage={(dataUrl, filename) => void handlePasteImage(dataUrl, filename)}
                      onCaptureScreen={() => setShowCapture(true)}
                      onSend={() => void sendMessage()}
                      onRetry={retryAnalysis}
                      onCancel={() => void cancelAnalysis()}
                      onDismissError={() => setRunError(null)}
                      onSaveEdit={saveEdit}
                      onSafeAction={setSafeAction}
                      onShareAttachment={setShareTarget}
                      onDownloadAttachment={(attachment) => void downloadSharedAttachment(attachment)}
                      sharingId={sharingId}
                      downloadingId={downloadingId}
                      sync={buildSessionSync(activeConversation.id)}
                      onContinueOnPhone={() => setHandoffFor(activeConversation.id)}
                    />
                  ) : undefined
                }
              />
            ) : null}
          </ScreenView>
        </div>
      </main>

      <Toasts toasts={toasts} onDismiss={dismissToast} />

      {showCapture ? <CaptureModal onClose={() => setShowCapture(false)} onCaptured={handleCaptured} /> : null}

      {handoffConversation ? (
        <HandoffDialog
          conversation={handoffConversation}
          attachments={handoffAttachments}
          devices={sync.devices}
          currentDeviceId={data.deviceId}
          sync={sync}
          onClose={() => setHandoffFor(null)}
          onOpenSettings={() => {
            setHandoffFor(null)
            openSettings('sync')
          }}
          onOpenPair={() => {
            setHandoffFor(null)
            setShowPair(true)
          }}
          onConfirm={async (targetDeviceId, shareIds) => {
            await sync.createHandoff(handoffConversation.id, targetDeviceId, shareIds)
            setHandoffFor(null)
          }}
        />
      ) : null}

      {showInbox ? (
        <HandoffInboxModal
          sync={sync}
          onClose={() => setShowInbox(false)}
          onOpenConversation={(conversationId) => {
            setActiveConversationId(conversationId)
            setView('history')
            setShowInbox(false)
          }}
          onOpenSyncSettings={() => {
            setShowInbox(false)
            openSettings('sync')
          }}
        />
      ) : null}

      {showPair ? (
        <PairDeviceModal
          sync={sync}
          config={config}
          currentDeviceId={data.deviceId}
          onClose={() => setShowPair(false)}
          onOpenSettings={() => {
            setShowPair(false)
            openSettings('sync')
          }}
        />
      ) : null}

      {settingsState.open ? (
        <SettingsModal
          config={config}
          data={data}
          update={update}
          sync={sync}
          vision={vision}
          models={models}
          updates={updates}
          initialTab={settingsState.tab}
          onClose={() => setSettingsState((previous) => ({ ...previous, open: false }))}
          onOpenPair={() => {
            setSettingsState((previous) => ({ ...previous, open: false }))
            setShowPair(true)
          }}
          onOpenInbox={() => {
            setSettingsState((previous) => ({ ...previous, open: false }))
            setShowInbox(true)
          }}
          onRequestClearData={() => setShowClearData(true)}
          pushToast={pushToast}
          saveState={saveState}
          loadError={loadError}
          syncServiceUrl={sync.serviceUrl}
        />
      ) : null}

      {sharingAttachment ? (
        <ConfirmDialog
          title="Share this image to your other devices?"
          confirmLabel="Upload & share image"
          onCancel={() => {
            if (!sharingId) setShareTarget(null)
          }}
          onConfirm={confirmShareAttachment}
        >
          <p>
            <strong>{sharingAttachment.filename}</strong> ({formatBytes(sharingAttachment.fileSize)}) will be uploaded
            from this computer to your private LocalPilot Vision storage bucket so other signed-in devices on your account can
            download it.
          </p>
          <p className="confirm-note">
            Only this image is uploaded. Other images in this conversation stay local, and nothing is uploaded until
            you press Upload &amp; share image.
          </p>
        </ConfirmDialog>
      ) : null}

      {safeAction ? (
        <SafeActionDialog
          action={safeAction}
          onCancel={() => setSafeAction(null)}
          onConfirm={performSafeAction}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title="Delete this conversation?"
          confirmLabel={sync.signedIn && data.settings.syncEnabled ? 'Delete everywhere' : 'Delete conversation'}
          tone="danger"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDeleteConversation}
        >
          <p>
            <strong>{deleteTarget.title}</strong> and its messages and local image copies will be removed from this
            computer.
            {sync.signedIn && data.settings.syncEnabled
              ? ' Sync is on, so the conversation will also be removed from your account and any shared images from private storage.'
              : ' Cloud copies (if any) are not touched while sync is off or signed out.'}
          </p>
          <p className="confirm-note">This cannot be undone.</p>
        </ConfirmDialog>
      ) : null}

      {showClearData ? (
        <ConfirmDialog
          title="Clear all local data?"
          confirmLabel="Clear everything"
          tone="danger"
          onCancel={() => setShowClearData(false)}
          onConfirm={clearLocalData}
        >
          <p>
            This removes every conversation, message, model run, note, and local image copy from this computer,
            clears temporary captures, and signs you out.
          </p>
          <p className="confirm-note">
            Conversations already synced to your account stay in the cloud until you delete them or delete your
            account.
          </p>
        </ConfirmDialog>
      ) : null}
    </div>
  )
}
