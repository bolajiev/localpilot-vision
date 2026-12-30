import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ScrollViewInstance
} from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import { isAuraError } from '@aura/core'
import type { Attachment, Message } from '@aura/schemas'
import { colors, fonts, radii, spacing, textStyles } from '../theme'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { useAndroidKeyboardInset } from '../hooks/useAndroidKeyboardInset'
import { Icon } from '../components/icon'
import { BrandMark } from '../components/BrandMark'
import {
  AppButton,
  AppText,
  BottomSheet,
  ConfirmSheet,
  Group,
  IconButton,
  ProgressBar,
  Row,
  Separator
} from '../components/ui'
import { HandoffSheet } from '../components/HandoffSheet'
import { MessageBubble } from '../components/MessageBubble'
import { PressableScale, Reveal } from '../components/motion'

const c = colors

function errorText(error: unknown, fallback: string): string {
  if (isAuraError(error)) return error.userMessage
  if (error instanceof Error) return error.message
  return fallback
}

function sortMessages(messages: Message[]): Message[] {
  return [...messages].sort((a, b) => {
    const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    return diff !== 0 ? diff : a.id.localeCompare(b.id)
  })
}

function formatElapsed(seconds: number): string {
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  return `${minutes}m ${seconds % 60}s`
}

export function SessionScreen({
  aura,
  conversationId,
  onBack,
  onOpenDevices,
  onOpenSettings
}: {
  aura: AuraMobileController
  conversationId: string
  onBack: () => void
  onOpenDevices: () => void
  onOpenSettings: () => void
}) {
  const insets = useSafeAreaInsets()
  const conversation = aura.data?.conversations.find((item) => item.id === conversationId && !item.deletedAt)
  const [sending, setSending] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [handoffOpen, setHandoffOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [shareTarget, setShareTarget] = useState<Attachment | null>(null)
  const [shareBusy, setShareBusy] = useState(false)
  const [shareError, setShareError] = useState<string | null>(null)
  const [sharingId, setSharingId] = useState<string | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [previewTarget, setPreviewTarget] = useState<{ uri: string; title: string } | null>(null)
  const [addPhotoOpen, setAddPhotoOpen] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const scrollRef = useRef<ScrollViewInstance>(null)
  const keyboardInset = useAndroidKeyboardInset()

  const messages = useMemo(
    () => sortMessages((aura.data?.messages ?? []).filter((message) => message.conversationId === conversationId)),
    [aura.data?.messages, conversationId]
  )

  const draft = aura.drafts[conversationId] ?? { question: '', images: [] }

  const hasPriorLocalImage = useMemo(() => {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index]
      if (!message || message.role !== 'user') continue
      const hasLocal = (message.attachmentIds ?? []).some((id) => {
        const attachment = aura.attachmentMap[id]
        return Boolean(attachment?.localUri)
      })
      if (hasLocal) return true
    }
    return false
  }, [aura.attachmentMap, messages])

  const runHere = aura.activeRun?.conversationId === conversationId ? aura.activeRun : null
  const otherRun = Boolean(aura.activeRun && aura.activeRun.conversationId !== conversationId)
  const errorHere = aura.runError?.conversationId === conversationId ? aura.runError : null
  const signedIn = aura.auth.status === 'signed_in'
  const syncOn = Boolean(aura.data?.settings.syncEnabled)
  const syncingNow = syncing || aura.syncingConversationId === conversationId
  const hasImageSource = draft.images.length > 0 || hasPriorLocalImage
  const canAnalyze = Boolean(conversation) && draft.images.length > 0 && !runHere && !otherRun && !sending
  const canFollowUp =
    Boolean(conversation) &&
    !runHere &&
    !otherRun &&
    !sending &&
    hasImageSource &&
    (draft.question.trim().length > 0 || draft.images.length > 0)
  const isNewCapture = messages.length === 0
  const canSend = isNewCapture ? canAnalyze : canFollowUp

  const runStartedAt = runHere?.startedAt ?? null
  const runRequestId = runHere?.requestId ?? null

  useEffect(() => {
    if (!runStartedAt) {
      setElapsedSeconds(0)
      return
    }
    const update = () => setElapsedSeconds(Math.max(0, Math.floor((Date.now() - runStartedAt) / 1000)))
    update()
    const timer = setInterval(update, 1000)
    return () => clearInterval(timer)
  }, [runRequestId, runStartedAt])

  const scrollToEnd = useCallback((animated = true) => {
    scrollRef.current?.scrollToEnd({ animated })
  }, [])

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow'
    const showSub = Keyboard.addListener(showEvent, () => {
      // Keep the latest message/composer context visible once the keyboard settles.
      setTimeout(() => scrollToEnd(false), 80)
    })
    return () => showSub.remove()
  }, [scrollToEnd])

  const previousMessageCountRef = useRef(messages.length)
  const scrollInitializedRef = useRef(false)
  useEffect(() => {
    if (!scrollInitializedRef.current) {
      scrollInitializedRef.current = true
      previousMessageCountRef.current = messages.length
      return
    }
    if (messages.length > previousMessageCountRef.current || runHere) {
      scrollToEnd(true)
    }
    previousMessageCountRef.current = messages.length
  }, [messages.length, runHere, scrollToEnd])

  const handleComposerSend = async () => {
    if (!canSend || sending) return
    setSending(true)
    try {
      const sent = await aura.sendMessage(conversationId)
      if (sent) Keyboard.dismiss()
    } finally {
      setSending(false)
    }
  }

  const handleSync = async () => {
    if (syncingNow) return
    if (!aura.syncConfigured || !signedIn) {
      onOpenDevices()
      return
    }
    setSyncing(true)
    try {
      await aura.syncConversationNow(conversationId)
    } finally {
      setSyncing(false)
    }
  }

  const handleDelete = async () => {
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await aura.deleteConversation(conversationId)
      setDeleteOpen(false)
      onBack()
    } catch (error) {
      setDeleteError(errorText(error, 'This session could not be deleted.'))
    } finally {
      setDeleteBusy(false)
    }
  }

  const handleShareConfirm = async () => {
    if (!shareTarget) return
    setShareBusy(true)
    setShareError(null)
    setSharingId(shareTarget.id)
    try {
      await aura.shareAttachment(shareTarget.id)
      aura.pushToast('success', 'Photo shared with your devices.')
      setShareTarget(null)
    } catch (error) {
      setShareError(errorText(error, 'That photo could not be shared.'))
    } finally {
      setShareBusy(false)
      setSharingId(null)
    }
  }

  const handleDownload = async (attachment: Attachment) => {
    if (downloadingId) return
    setDownloadingId(attachment.id)
    try {
      await aura.downloadSharedAttachment(attachment.id)
      aura.pushToast('success', 'Photo saved to this phone.')
    } catch (error) {
      aura.pushToast('error', errorText(error, 'That photo could not be downloaded.'))
    } finally {
      setDownloadingId(null)
    }
  }

  const handleShareRequest = (attachment: Attachment) => {
    if (sharingId) return
    setShareError(null)
    setShareTarget(attachment)
  }

  const openAddPhoto = () => {
    if (sending || runHere || draft.images.length >= 4) return
    Keyboard.dismiss()
    setAddPhotoOpen(true)
  }

  const addPhotoFrom = (source: 'camera' | 'library') => {
    setAddPhotoOpen(false)
    if (source === 'camera') {
      void aura.takePhoto(conversationId)
    } else {
      void aura.pickImages(conversationId)
    }
  }

  if (!conversation) {
    return (
      <View
        style={[
          styles.missing,
          { paddingTop: insets.top + spacing.xxxl, paddingBottom: insets.bottom + spacing.xxl }
        ]}
      >
        <View style={styles.stateMark}>
          <Icon name="file-tray-outline" size={24} color={c.textMuted} />
        </View>
        <AppText variant="heading" style={{ textAlign: 'center' }}>
          This capture is no longer here
        </AppText>
        <AppButton label="Back" onPress={onBack} variant="secondary" />
      </View>
    )
  }

  const title =
    conversation.title === 'New chat' || conversation.title === 'New conversation'
      ? 'New capture'
      : conversation.title

  const attachmentsFor = (message: Message): Attachment[] =>
    (message.attachmentIds ?? [])
      .map((id) => aura.attachmentMap[id])
      .filter((attachment): attachment is Attachment => Boolean(attachment))

  const waiting = Boolean(runHere) && !runHere?.text
  const modelLoading = aura.visionStatus?.phase === 'loading' || aura.visionStatus?.phase === 'checking'

  return (
    <KeyboardAvoidingView
      style={[styles.screen, keyboardInset > 0 ? { paddingBottom: keyboardInset } : null]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      <View style={[styles.header, { paddingTop: insets.top + spacing.xs }]}>
        <IconButton
          icon="chevron-back"
          accessibilityLabel="Back"
          onPress={onBack}
          tint={c.text}
          iconSize={24}
          style={{ marginLeft: -spacing.xs }}
        />
        <AppText variant="chatTitle" numberOfLines={1} accessibilityRole="header" style={styles.headerTitle}>
          {title}
        </AppText>
        <IconButton
          icon="ellipsis-horizontal"
          accessibilityLabel="Session options"
          onPress={() => setMenuOpen(true)}
          tint={c.text}
          iconSize={22}
          style={{ marginRight: -spacing.xs }}
        />
      </View>

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={styles.thread}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {otherRun ? (
          <View style={styles.noticeRow}>
            <Icon name="time-outline" size={16} color={c.textMuted} />
            <AppText variant="callout">Another capture is still being analysed.</AppText>
          </View>
        ) : null}

        {messages.length === 0 && !runHere ? (
          draft.images.length > 0 ? (
            <Reveal key={draft.images[0]?.id ?? 'intake'} style={styles.previewList}>
              {draft.images.map((image) => (
                <View key={image.id} style={styles.previewFrame}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Preview ${image.name}`}
                    onPress={() => setPreviewTarget({ uri: image.uri, title: image.name })}
                  >
                    <Image
                      source={{ uri: image.uri }}
                      style={styles.previewImage}
                      resizeMode="contain"
                      accessibilityLabel={`Evidence photo ${image.name}`}
                    />
                  </Pressable>
                  <IconButton
                    icon="close"
                    accessibilityLabel={`Remove ${image.name}`}
                    variant="surface"
                    size={34}
                    iconSize={16}
                    tint={c.text}
                    onPress={() => aura.removePendingImage(conversationId, image.id)}
                    style={styles.previewRemove}
                  />
                </View>
              ))}
            </Reveal>
          ) : (
            <Reveal key="session-empty" style={styles.emptyState}>
              <View style={styles.emptyMark}>
                <BrandMark size={78} />
              </View>
              <AppText variant="title" style={{ textAlign: 'center' }}>
                Add a photo.
              </AppText>
              <AppText variant="callout" style={styles.emptyCopy}>
                Take a photo or choose one. Add a question if you want, or leave it blank for a simple
                answer.
              </AppText>
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="Take photo"
                disabled={Boolean(runHere)}
                onPress={() => void aura.takePhoto(conversationId)}
                scaleTo={0.92}
                style={styles.emptyPrimary}
              >
                <Icon name="scan-outline" size={21} color={c.onOrange} />
                <AppText variant="button" style={{ color: c.onOrange }}>
                  Take photo
                </AppText>
              </PressableScale>
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="Choose from library"
                disabled={Boolean(runHere)}
                onPress={() => void aura.pickImages(conversationId)}
                scaleTo={0.96}
                style={styles.emptySecondary}
              >
                <Icon name="images-outline" size={20} color={c.text} />
                <AppText variant="rowTitle">Choose from library</AppText>
              </PressableScale>
            </Reveal>
          )
        ) : null}

        {messages.map((message) => (
          <Reveal key={message.id}>
            <MessageBubble
              message={message}
              attachments={attachmentsFor(message)}
              signedIn={signedIn}
              sharingId={sharingId}
              downloadingId={downloadingId}
              onCopied={(label) => aura.pushToast('success', label)}
              onPreviewAttachment={(uri, title) => setPreviewTarget({ uri, title })}
              onShareAttachment={handleShareRequest}
              onDownloadAttachment={(attachment) => void handleDownload(attachment)}
            />
          </Reveal>
        ))}

        {runHere ? (
          <Reveal key={`run-${runHere.requestId}`} style={styles.processing}>
            <View style={styles.authorRow}>
              <View style={styles.dot} />
              <AppText variant="meta" style={styles.authorName}>
                LocalPilot Vision
              </AppText>
              <AppText variant="meta" style={{ color: c.textDim }}>
                · {waiting ? (modelLoading ? 'Getting ready' : 'Reading frame') : 'Writing locally'}
              </AppText>
            </View>
            {waiting ? (
              <View style={styles.waitingBox}>
                <View style={styles.processingStatus}>
                  <ActivityIndicator size="small" color={c.orange} />
                  <AppText variant="body" tone="secondary" style={{ flex: 1 }}>
                    {modelLoading ? 'Getting ready…' : 'Understanding image…'}
                  </AppText>
                  <AppText variant="mono" tone="secondary">
                    {formatElapsed(elapsedSeconds)}
                  </AppText>
                </View>
                {modelLoading ? <ProgressBar progress={aura.visionStatus?.progress} /> : null}
              </View>
            ) : (
              <AppText variant="answer" selectable>
                {runHere.text}
              </AppText>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Stop"
              onPress={aura.cancelAnalysis}
              style={({ pressed }) => [styles.stopButton, pressed && { opacity: 0.6 }]}
            >
              <Icon name="stop" size={14} color={c.text} />
              <AppText variant="calloutStrong">Stop</AppText>
            </Pressable>
          </Reveal>
        ) : null}

        {errorHere ? (
          <Reveal>
            <View style={styles.errorBlock} accessibilityRole="alert">
              <View style={styles.errorHead}>
                <Icon name="alert-circle-outline" size={19} color={c.danger} />
                <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                  <AppText variant="rowTitle">
                    {errorHere.code === 'INFERENCE_CANCELLED' ? 'Stopped' : 'Could not finish'}
                  </AppText>
                  <AppText variant="callout">{errorHere.message}</AppText>
                </View>
              </View>
              <View style={styles.errorActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Try again"
                  disabled={Boolean(aura.activeRun)}
                  onPress={aura.retryAnalysis}
                  style={({ pressed }) => [
                    styles.quietAction,
                    pressed && { opacity: 0.55 },
                    Boolean(aura.activeRun) && { opacity: 0.4 }
                  ]}
                >
                  <Icon name="refresh-outline" size={15} color={c.cobalt} />
                  <AppText variant="calloutStrong" style={{ color: c.cobalt }}>
                    Try again
                  </AppText>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Dismiss"
                  onPress={aura.dismissRunError}
                  style={({ pressed }) => [styles.quietAction, pressed && { opacity: 0.55 }]}
                >
                  <AppText variant="calloutStrong" tone="secondary">
                    Dismiss
                  </AppText>
                </Pressable>
              </View>
            </View>
          </Reveal>
        ) : null}
      </ScrollView>

      <View style={[styles.composerDock, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
        {draft.images.length > 0 && messages.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pendingRow}
          >
            {draft.images.map((image) => (
              <View key={image.id} style={styles.pendingCard}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Preview ${image.name}`}
                  onPress={() => setPreviewTarget({ uri: image.uri, title: image.name })}
                >
                  <Image
                    source={{ uri: image.uri }}
                    style={styles.pendingImage}
                    resizeMode="cover"
                    accessibilityLabel={`Attached photo ${image.name}`}
                  />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${image.name}`}
                  hitSlop={10}
                  onPress={() => aura.removePendingImage(conversationId, image.id)}
                  style={styles.pendingRemove}
                >
                  <Icon name="close" size={12} color={c.text} />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        ) : null}
        {!hasImageSource && messages.length > 0 ? (
          <AppText variant="footnote" tone="danger" style={styles.composerNote}>
            No photo is available to ask about — add one with +.
          </AppText>
        ) : null}
        <View style={styles.composer}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Add a photo"
            disabled={sending || Boolean(runHere) || draft.images.length >= 4}
            onPress={openAddPhoto}
            scaleTo={0.92}
            style={styles.composerPlus}
          >
            <Icon name="add" size={22} color={c.text} />
          </PressableScale>
          <TextInput
            value={draft.question}
            onChangeText={(text) => aura.setDraftQuestion(conversationId, text)}
            placeholder="Ask about this photo"
            placeholderTextColor={c.textMuted}
            selectionColor={c.orange}
            style={styles.composerInput}
            editable={!sending && !runHere}
            maxLength={4000}
            returnKeyType="send"
            onSubmitEditing={() => void handleComposerSend()}
            accessibilityLabel="Ask about this photo"
          />
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={isNewCapture ? 'Analyze image' : 'Send follow-up'}
            disabled={!canSend || sending}
            onPress={() => void handleComposerSend()}
            scaleTo={0.92}
            style={[styles.composerSend, (!canSend || sending) && styles.composerSendDisabled]}
          >
            {sending ? (
              <ActivityIndicator size="small" color={c.onOrange} />
            ) : (
              <Icon name="arrow-up" size={20} color={c.onOrange} />
            )}
          </PressableScale>
        </View>
      </View>

      <BottomSheet
        visible={addPhotoOpen}
        onClose={() => setAddPhotoOpen(false)}
        title="Add a photo"
        subtitle="Take a new photo or choose one from your library."
      >
        <Group>
          <Row onPress={() => addPhotoFrom('camera')} accessibilityLabel="Take photo">
            <View style={styles.menuIcon}>
              <Icon name="camera-outline" size={19} color={c.text} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText variant="headline">Take photo</AppText>
              <AppText variant="footnote">Open the camera</AppText>
            </View>
            <Icon name="chevron-forward" size={17} color={c.textFaint} />
          </Row>
          <Separator inset={60} />
          <Row onPress={() => addPhotoFrom('library')} accessibilityLabel="Choose from library">
            <View style={styles.menuIcon}>
              <Icon name="images-outline" size={19} color={c.text} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText variant="headline">Choose from library</AppText>
              <AppText variant="footnote">Upload from your photos</AppText>
            </View>
            <Icon name="chevron-forward" size={17} color={c.textFaint} />
          </Row>
        </Group>
      </BottomSheet>

      <BottomSheet
        visible={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        title={previewTarget?.title ?? 'Photo preview'}
        scrollable={false}
      >
        {previewTarget ? (
          <Image
            source={{ uri: previewTarget.uri }}
            style={styles.previewFull}
            resizeMode="contain"
            accessibilityLabel={`Preview ${previewTarget.title}`}
          />
        ) : null}
      </BottomSheet>

      <BottomSheet visible={menuOpen} onClose={() => setMenuOpen(false)} title="Session options">
        <Group>
          {signedIn && syncOn && aura.syncConfigured ? (
            <>
              <Row
                onPress={() => {
                  setMenuOpen(false)
                  void handleSync()
                }}
                disabled={syncingNow}
                accessibilityLabel="Sync session"
              >
                <View style={styles.menuIcon}>
                  <Icon name="cloud-upload-outline" size={19} color={c.text} />
                </View>
                <AppText variant="headline" style={{ flex: 1 }}>
                  Sync session
                </AppText>
                {syncingNow ? (
                  <ActivityIndicator size="small" color={c.textMuted} />
                ) : (
                  <Icon name="chevron-forward" size={17} color={c.textFaint} />
                )}
              </Row>
              <Separator inset={60} />
            </>
          ) : null}
          <Row
            onPress={() => {
              setMenuOpen(false)
              setHandoffOpen(true)
            }}
            accessibilityLabel="Send to another device"
          >
            <View style={styles.menuIcon}>
              <Icon name="paper-plane-outline" size={19} color={c.text} />
            </View>
            <AppText variant="headline" style={{ flex: 1 }}>
              Send to another device
            </AppText>
            <Icon name="chevron-forward" size={17} color={c.textFaint} />
          </Row>
          <Separator inset={60} />
          <Row
            onPress={() => {
              setMenuOpen(false)
              setDeleteError(null)
              setDeleteOpen(true)
            }}
            accessibilityLabel="Delete session"
          >
            <View style={styles.menuIcon}>
              <Icon name="trash-outline" size={19} color={c.textMuted} />
            </View>
            <AppText variant="headline" tone="danger" style={{ flex: 1 }}>
              Delete session
            </AppText>
          </Row>
        </Group>
      </BottomSheet>

      <HandoffSheet
        visible={handoffOpen}
        aura={aura}
        conversation={conversation}
        onClose={() => setHandoffOpen(false)}
        onOpenDevices={() => {
          setHandoffOpen(false)
          onOpenDevices()
        }}
        onOpenSettings={() => {
          setHandoffOpen(false)
          onOpenSettings()
        }}
      />

      <ConfirmSheet
        visible={deleteOpen}
        title="Delete this session?"
        confirmLabel={signedIn && syncOn ? 'Delete everywhere' : 'Delete session'}
        tone="danger"
        busy={deleteBusy}
        error={deleteError}
        onCancel={() => {
          if (!deleteBusy) setDeleteOpen(false)
        }}
        onConfirm={handleDelete}
      >
        <AppText variant="callout">
          {signedIn && syncOn
            ? 'This deletes the session and its photos from this phone and your account. It cannot be undone.'
            : 'This deletes the session and its photos from this phone. It cannot be undone.'}
        </AppText>
      </ConfirmSheet>

      <ConfirmSheet
        visible={Boolean(shareTarget)}
        title="Share this photo?"
        confirmLabel="Share photo"
        busy={shareBusy}
        error={shareError}
        onCancel={() => {
          if (!shareBusy) {
            setShareTarget(null)
            setShareError(null)
          }
        }}
        onConfirm={handleShareConfirm}
      >
        {shareTarget ? (
          <>
            <View style={styles.sharePreviewRow}>
              {shareTarget.localUri ? (
                <Image source={{ uri: shareTarget.localUri }} style={styles.shareThumb} resizeMode="cover" />
              ) : null}
              <AppText variant="calloutStrong" numberOfLines={2} style={{ flex: 1 }}>
                {shareTarget.filename}
              </AppText>
            </View>
            <AppText variant="callout">
              This uploads the photo to your private storage so your signed-in devices can see it. Nothing else is
              uploaded.
            </AppText>
          </>
        ) : null}
      </ConfirmSheet>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: c.canvas
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.xs,
    backgroundColor: c.canvas
  },
  headerTitle: {
    flex: 1,
    minWidth: 0,
    marginLeft: spacing.xs
  },
  thread: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: 14
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  previewList: {
    gap: 10
  },
  previewFrame: {
    position: 'relative'
  },
  previewImage: {
    width: '100%',
    height: 220,
    borderRadius: radii.lg,
    backgroundColor: c.surfaceRaised
  },
  previewFull: {
    width: '100%',
    height: 440,
    borderRadius: radii.lg,
    backgroundColor: c.paperRaised
  },
  previewRemove: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    backgroundColor: c.surfaceRaised
  },
  emptyState: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xl
  },
  emptyMark: {
    width: 104,
    height: 104,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: c.rule,
    backgroundColor: c.paperRaised,
    marginBottom: spacing.xs
  },
  emptyCopy: {
    textAlign: 'center',
    maxWidth: 300
  },
  emptyPrimary: {
    width: '100%',
    height: 56,
    marginTop: spacing.sm,
    borderRadius: 14,
    backgroundColor: c.orange,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10
  },
  emptySecondary: {
    width: '100%',
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    backgroundColor: c.paperRaised,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10
  },
  processing: {
    gap: spacing.sm
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
    backgroundColor: c.orange
  },
  authorName: {
    color: c.text,
    fontFamily: fonts.bodyBold
  },
  waitingBox: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: c.ruleStrong,
    backgroundColor: c.paperRaised
  },
  processingStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  stopButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    backgroundColor: c.surfaceRaised
  },
  errorBlock: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    borderLeftWidth: 3,
    borderLeftColor: c.orange,
    backgroundColor: c.orangeWash
  },
  errorHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm
  },
  errorActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginLeft: spacing.xl + 3
  },
  quietAction: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs
  },
  composerDock: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    gap: spacing.xs,
    backgroundColor: c.canvas
  },
  pendingRow: {
    gap: spacing.sm,
    paddingBottom: spacing.xs
  },
  pendingCard: {
    width: 58,
    height: 58,
    borderRadius: radii.sm + 2,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    backgroundColor: c.paperRaised,
    overflow: 'hidden'
  },
  pendingImage: {
    width: '100%',
    height: '100%'
  },
  pendingRemove: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 22,
    height: 22,
    borderRadius: radii.full,
    backgroundColor: c.surfacePressed,
    alignItems: 'center',
    justifyContent: 'center'
  },
  composerNote: {
    paddingHorizontal: spacing.xs
  },
  composer: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 5,
    borderRadius: 27,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    backgroundColor: c.paperRaised
  },
  composerPlus: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: c.bubble,
    alignItems: 'center',
    justifyContent: 'center'
  },
  composerInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 0,
    color: c.text,
    fontSize: textStyles.body.fontSize,
    lineHeight: textStyles.body.lineHeight,
    fontFamily: fonts.body
  },
  composerSend: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: c.orange,
    alignItems: 'center',
    justifyContent: 'center'
  },
  composerSendDisabled: {
    opacity: 0.45
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.md,
    backgroundColor: c.canvas
  },
  stateMark: {
    width: 76,
    height: 76,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: c.ruleStrong,
    backgroundColor: c.paperRaised,
    marginBottom: spacing.xs
  },
  sharePreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: c.surfaceRaised,
    borderRadius: radii.md,
    padding: spacing.sm
  },
  shareThumb: {
    width: 58,
    height: 58,
    borderRadius: radii.sm,
    backgroundColor: c.paperRaised
  }
})
