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
import type { AppConfig, PickedImage } from '../electron/shared/ipc'
import { CaptureModal } from './components/CaptureModal'
import { ChatWorkspace } from './components/ChatWorkspace'
import { ConfirmDialog } from './components/ConfirmDialog'
import { HandoffDialog } from './components/HandoffDialog'
import { HandoffInboxModal } from './components/HandoffInboxModal'
import { Icon } from './components/Icons'
import { PairDeviceModal } from './components/PairDeviceModal'
import { SafeActionDialog } from './components/SafeActionDialog'
import { SettingsModal } from './components/SettingsModal'
import { Sidebar } from './components/Sidebar'
import { Toasts } from './components/Toasts'
import { Welcome } from './components/Welcome'
import { useLocalStore } from './hooks/useLocalStore'
import { useAppUpdates, useModelManager } from './hooks/useRuntime'
import { useSync } from './hooks/useSync'
import { useVision } from './hooks/useVision'
import { formatBytes, getErrorInfo, uiId } from './lib/format'
import type {
  ActiveRun,
  Draft,
  PendingImage,
  RunErrorState,
  SafeActionRequest,
  SettingsTab,
  ToastItem,
  ToastKind
} from './types'

const EMPTY_DRAFT: Draft = { question: '', images: [] }

interface AnalysisInput {
  conversationId: string
  userMessageId: string
  question: string
  imagePaths: string[]
  history: HistoryMessage[]
  preset: CapabilityPreset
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
          <Icon name="aura" size={28} />
        </span>
        <span className="boot-name">AURA</span>
        <p>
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
    document.documentElement.dataset.theme = data?.settings.theme ?? 'dark'
  }, [data?.settings.theme])

  const activeConversation = useMemo(() => {
    if (!data || !activeConversationId) return null
    return data.conversations.find((item) => item.id === activeConversationId && !item.deletedAt) ?? null
  }, [data, activeConversationId])

  useEffect(() => {
    document.title = activeConversation ? `${activeConversation.title} · AURA` : 'AURA'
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
    return window.aura.vision.onToken((payload) => {
      setActiveRun((previous) => {
        if (!previous || previous.requestId !== payload.requestId) return previous
        return { ...previous, text: previous.text + payload.token }
      })
    })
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
        if (isTemp) void window.aura.files.discardTemp(image.path).catch(() => undefined)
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
    if (!activeConversationId) return
    try {
      const picked = await window.aura.files.pickImage()
      if (!picked) return
      addPendingImage(activeConversationId, picked, 'file', false)
    } catch (error) {
      pushToast('error', getErrorInfo(error).message)
    }
  }, [activeConversationId, addPendingImage, pushToast])

  const handlePasteImage = useCallback(
    async (dataUrl: string, filename: string) => {
      if (!activeConversationId) return
      try {
        const image = await window.aura.files.saveTempImage(dataUrl, filename)
        addPendingImage(activeConversationId, image, 'paste', true)
      } catch (error) {
        pushToast('error', getErrorInfo(error).message)
      }
    },
    [activeConversationId, addPendingImage, pushToast]
  )

  const handleCaptured = useCallback(
    (result: PickedImage & { capturedAt: string }) => {
      setShowCapture(false)
      if (!activeConversationId) {
        void window.aura.capture.discard(result.path).catch(() => undefined)
        return
      }
      addPendingImage(activeConversationId, result, 'capture', true)
    },
    [activeConversationId, addPendingImage]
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
      if (removed.isTemp) {
        void window.aura.files.discardTemp(removed.path).catch(() => undefined)
      }
    },
    [commitDrafts]
  )

  // --- Conversations -------------------------------------------------------
  const startConversation = useCallback(
    (preset: CapabilityPreset) => {
      const snapshot = dataRef.current
      if (!snapshot) return
      const now = new Date().toISOString()
      const created: Conversation = {
        id: uiId(),
        userId: LOCAL_USER_ID,
        title: 'New conversation',
        activePreset: preset,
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
      setActiveConversationId(created.id)
      setRunError(null)
    },
    [dataRef, update]
  )

  const goNewConversation = useCallback(() => {
    setActiveConversationId(null)
    setHandoffFor(null)
  }, [])

  useEffect(() => {
    return window.aura.onMenuNewConversation(() => goNewConversation())
  }, [goNewConversation])

  const selectConversation = useCallback((conversationId: string) => {
    setActiveConversationId(conversationId)
  }, [])

  const changePreset = useCallback(
    (preset: CapabilityPreset) => {
      if (!activeConversationId) return
      const now = new Date().toISOString()
      update((previous) => ({
        ...previous,
        conversations: previous.conversations.map((conversation) =>
          conversation.id === activeConversationId
            ? updateConversation(conversation, { activePreset: preset, updatedAt: now })
            : conversation
        )
      }))
    },
    [activeConversationId, update]
  )

  // --- Model execution -----------------------------------------------------
  const runAnalysis = useCallback(
    async (input: AnalysisInput) => {
      if (activeRunRef.current) {
        pushToast('warning', 'AURA is already analysing an image. Wait for it to finish or cancel it.')
        return
      }
      const requestId = uiId()
      const startedAt = Date.now()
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
      const devicePlatform = config?.devicePlatform ?? 'linux'
      const deviceModel = config?.vision.device ?? 'cpu'
      const configuredModelId = config?.vision.modelId ?? 'VisionPsy2-850M'
      const runtimeLabel = config?.vision.runtime ?? '@qvac/sdk'

      try {
        const result = await window.aura.vision.analyze({
          requestId,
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
        if (sync.signedIn && dataRef.current?.settings.syncEnabled) {
          void sync.syncConversationNow(input.conversationId, { silent: true })
        }
      } catch (error) {
        const info = getErrorInfo(error)
        const code = info.code ?? 'INFERENCE_FAILED'
        const finishedAt = new Date().toISOString()
        const durationMs = Math.max(0, Date.now() - startedAt)
        const snapshot = dataRef.current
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
      } finally {
        if (activeRunRef.current?.requestId === requestId) {
          activeRunRef.current = null
          setActiveRun((previous) => (previous?.requestId === requestId ? null : previous))
        }
      }
    },
    [config, dataRef, pushToast, sync, update]
  )

  const sendMessage = useCallback(async () => {
    const snapshot = dataRef.current
    if (!snapshot || !activeConversation) return
    if (activeRunRef.current) {
      pushToast('warning', 'AURA is still analysing an image. Wait for it to finish or cancel it.')
      return
    }
    const conversation = activeConversation
    const draft = drafts[conversation.id] ?? EMPTY_DRAFT
    const question = draft.question.trim()
    if (!question) {
      pushToast('warning', 'Type a question about the image first.')
      return
    }
    if (question.length > 4000) {
      pushToast('warning', 'Keep the question under 4000 characters.')
      return
    }
    if (draft.images.length > 4) {
      pushToast('warning', 'Attach up to 4 images per question.')
      return
    }

    const conversationMessages = sortMessages(
      snapshot.messages.filter((message) => message.conversationId === conversation.id)
    )
    let imagePaths: string[] = draft.images.map((image) => image.path)
    if (imagePaths.length === 0) {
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
      pushToast('warning', 'Add, paste, or capture an image before asking AURA.')
      return
    }

    // Copy newly pending images into durable per-conversation attachment files.
    const now = new Date().toISOString()
    const persisted: Attachment[] = []
    try {
      for (const pending of draft.images) {
        const stored = await window.aura.files.persistImage(pending.path, conversation.id)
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
      const cleanupPaths = persisted.map((attachment) => attachment.localUri).filter((value): value is string => Boolean(value))
      if (cleanupPaths.length > 0) {
        void window.aura.files.deleteLocal(cleanupPaths).catch(() => undefined)
      }
      pushToast('error', getErrorInfo(error).message)
      return
    }

    if (persisted.length > 0) {
      imagePaths = persisted.map((attachment) => attachment.localUri).filter((value): value is string => Boolean(value))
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
    const shouldTitle = conversation.title === 'New conversation' && conversationMessages.length === 0
    const nextConversation = updateConversation(conversation, {
      ...(shouldTitle ? { title: deriveConversationTitle(question) } : {}),
      updatedAt: now
    })

    update((previous) => ({
      ...previous,
      conversations: previous.conversations.map((item) =>
        item.id === conversation.id ? nextConversation : item
      ),
      messages: [...previous.messages, userMessage],
      attachments: [...previous.attachments, ...persisted],
      settings: { ...previous.settings, onboarded: true }
    }))
    commitDrafts((previous) => {
      if (!(conversation.id in previous)) return previous
      const next = { ...previous }
      delete next[conversation.id]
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
  }, [activeConversation, commitDrafts, dataRef, drafts, pushToast, runAnalysis, update])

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
      pushToast('success', 'Answer edited. The original model output is preserved and can be viewed on the message.')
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
      if (image.isTemp) void window.aura.files.discardTemp(image.path).catch(() => undefined)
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
      } else if (action.action === 'save_note') {
        const saved = await window.aura.safe.saveNote(action.payload, action.title)
        setSafeAction(null)
        pushToast('success', `Note saved inside AURA: ${saved.path}`)
      } else if (action.action === 'copy_suggested_command') {
        await window.aura.safe.copySuggestedCommand(action.payload)
        setSafeAction(null)
        pushToast('success', 'Suggested command copied. It was not run — review it before pasting it anywhere.')
      }
    },
    [pushToast]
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
          <span className="boot-name">AURA could not start</span>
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

  const draft = activeConversation ? drafts[activeConversation.id] ?? EMPTY_DRAFT : EMPTY_DRAFT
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

  return (
    <div className="app-shell">
      <Sidebar
        conversations={conversations}
        activeId={activeConversationId}
        onSelect={selectConversation}
        onNew={goNewConversation}
        onDelete={(conversation) => setDeleteTarget(conversation)}
        onContinue={(conversation) => {
          setActiveConversationId(conversation.id)
          setHandoffFor(conversation.id)
        }}
        onOpenInbox={() => setShowInbox(true)}
        onOpenPair={() => setShowPair(true)}
        onOpenSettings={() => openSettings('general')}
        handoffCount={sync.handoffs.filter((handoff) => handoff.status === 'pending' || handoff.status === 'available').length}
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

      <main className="main-area">
        {activeConversation ? (
          <ChatWorkspace
            conversation={activeConversation}
            messages={activeMessages}
            attachmentMap={attachmentMap}
            imageUrls={imageUrls}
            draft={draft}
            syncEnabled={Boolean(data.settings.syncEnabled)}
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
            onPresetChange={changePreset}
            activeRun={activeRun}
            runError={activeError}
            vision={vision}
            sync={sync}
            onContinueOnPhone={() => setHandoffFor(activeConversation.id)}
            onOpenSettings={() => openSettings('sync')}
          />
        ) : (
          <Welcome
            visionStatus={vision.status}
            visionReady={vision.ready}
            preparing={false}
            prepareError={vision.prepareError}
            onPrepare={() => void vision.prepare()}
            models={models}
            onStart={startConversation}
            onOpenSync={() => openSettings('sync')}
            syncConfigured={sync.configured}
            signedIn={sync.signedIn}
            modelId={config.vision.modelId}
          />
        )}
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
            from this computer to your private AURA storage bucket so other signed-in devices on your account can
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
