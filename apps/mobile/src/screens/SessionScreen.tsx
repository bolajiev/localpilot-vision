import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  TextInput,
  StyleSheet,
  View,
  type ScrollViewInstance
} from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import { isAuraError } from '@aura/core'
import type { Attachment, Message } from '@aura/schemas'
import { colors, radii, spacing, textStyles } from '../theme'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { Icon } from '../components/icon'
import { BrandMark } from '../components/BrandMark'
import {
  AppButton,
  AppText,
  BottomSheet,
  ConfirmSheet,
  Field,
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
  const [followUpOpen, setFollowUpOpen] = useState(false)
  const [handoffOpen, setHandoffOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [shareTarget, setShareTarget] = useState<Attachment | null>(null)
  const [shareBusy, setShareBusy] = useState(false)
  const [shareError, setShareError] = useState<string | null>(null)
  const [sharingId, setSharingId] = useState<string | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const scrollRef = useRef<ScrollViewInstance>(null)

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

  const handleAnalyze = async () => {
    if (!canAnalyze || sending) return
    setSending(true)
    try {
      const sent = await aura.sendMessage(conversationId)
      if (sent) Keyboard.dismiss()
    } finally {
      setSending(false)
    }
  }

  const handleFollowUpSend = async () => {
    if (!canFollowUp || sending) return
    setSending(true)
    try {
      const sent = await aura.sendMessage(conversationId)
      if (sent) {
        setFollowUpOpen(false)
        Keyboard.dismiss()
      }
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

  if (!conversation) {
    return (
      <View style={[styles.missing, { paddingTop: insets.top + spacing.xxxl, paddingBottom: insets.bottom + spacing.xxl }]}>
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
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.xs }]}>
        <IconButton
          icon="chevron-back"
          accessibilityLabel="Back"
          onPress={onBack}
          tint={c.text}
          iconSize={25}
          style={{ marginLeft: -spacing.sm }}
        />
        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          <AppText variant="caption" style={styles.headerKicker}>
            Observation sheet
          </AppText>
          <AppText variant="subheading" numberOfLines={1} accessibilityRole="header">
            {title}
          </AppText>
        </View>
        <IconButton
          icon="ellipsis-horizontal"
          accessibilityLabel="Session options"
          onPress={() => setMenuOpen(true)}
          tint={c.text}
          iconSize={22}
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
            <Reveal key={draft.images[0]?.id ?? 'intake'} style={styles.intake}>
              <View style={styles.evidenceBlock}>
                {draft.images.map((image) => (
                  <View key={image.id} style={styles.previewFrame}>
                    <Image
                      source={{ uri: image.uri }}
                      style={styles.previewImage}
                      resizeMode="cover"
                      accessibilityLabel={`Evidence photo ${image.name}`}
                    />
                    <View style={styles.previewPin} />
                    <IconButton
                      icon="close"
                      accessibilityLabel={`Remove ${image.name}`}
                      variant="surface"
                      size={34}
                      iconSize={16}
                      tint={c.ink}
                      onPress={() => aura.removePendingImage(conversationId, image.id)}
                      style={styles.previewRemove}
                    />
                  </View>
                ))}
                <View style={styles.evidenceCaption}>
                  <Icon name="image-outline" size={14} color={c.orange} />
                  <AppText variant="footnote">
                    Evidence frame · {draft.images.length} photo{draft.images.length === 1 ? '' : 's'}
                  </AppText>
                </View>
              </View>

              <View style={styles.intakeForm}>
                <View style={{ gap: spacing.xs }}>
                  <AppText variant="subheading">Ask anything</AppText>
                  <AppText variant="footnote">
                    Optional — leave it empty for a plain explanation of the image.
                  </AppText>
                </View>
                <TextInput
                  value={draft.question}
                  onChangeText={(text) => aura.setDraftQuestion(conversationId, text)}
                  placeholder="e.g. What is this, or what should I check?"
                  placeholderTextColor={c.textFaint}
                  selectionColor={c.cobalt}
                  multiline
                  maxLength={4000}
                  style={styles.questionInput}
                  accessibilityLabel="Optional instruction"
                />
                <View style={{ gap: spacing.xs }}>
                  <AppButton
                    label="Analyze image"
                    icon="arrow-forward-outline"
                    variant="answer"
                    onPress={() => void handleAnalyze()}
                    loading={sending}
                    disabled={!canAnalyze}
                  />
                  <AppButton
                    label="Add another image"
                    icon="images-outline"
                    variant="ghost"
                    size="sm"
                    onPress={() => void aura.pickImages(conversationId)}
                    disabled={sending || draft.images.length >= 4}
                  />
                </View>
              </View>
            </Reveal>
          ) : (
            <Reveal key="session-empty" style={styles.emptyState}>
              <View style={styles.emptyMark}>
                <BrandMark size={78} />
              </View>
              <AppText variant="display" style={{ textAlign: 'center' }}>
                Add an image.
              </AppText>
              <AppText variant="body" tone="secondary" style={styles.emptyCopy}>
                Take a photo or choose one. Add a question if you want, or leave it blank for a simple
                answer.
              </AppText>
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="Take photo"
                disabled={Boolean(runHere)}
                onPress={() => void aura.takePhoto(conversationId)}
                scaleTo={0.93}
                style={styles.emptyCapture}
              >
                <View style={styles.emptyShutterBar}>
                  <View style={styles.emptyShutterGlyph}>
                    <Icon name="camera-outline" size={20} color={c.onOrange} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AppText variant="subheading" style={{ color: c.onOrange }}>
                      Take photo
                    </AppText>
                    <AppText variant="footnote" style={{ color: c.onOrange, opacity: 0.68 }}>
                      Open the camera
                    </AppText>
                  </View>
                  <Icon name="arrow-forward-outline" size={19} color={c.onOrange} />
                </View>
              </PressableScale>
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="Choose from library"
                disabled={Boolean(runHere)}
                onPress={() => void aura.pickImages(conversationId)}
                scaleTo={0.96}
                style={styles.emptyLibrary}
              >
                <Icon name="images-outline" size={18} color={c.inkMuted} />
                <AppText variant="calloutStrong">Choose from library</AppText>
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
              onSaveEdit={(target, content) => aura.saveMessageEdit(target, content)}
              onShareAttachment={handleShareRequest}
              onDownloadAttachment={(attachment) => void handleDownload(attachment)}
            />
          </Reveal>
        ))}

        {runHere ? (
          <Reveal key={`run-${runHere.requestId}`} style={styles.processing}>
            <View style={styles.processingHead}>
              <BrandMark size={26} />
              <AppText variant="calloutStrong">LocalPilot Vision</AppText>
              <AppText variant="caption" style={{ color: c.cobalt }}>
                {waiting ? (modelLoading ? 'Getting ready' : 'Reading frame') : 'Writing locally'}
              </AppText>
            </View>
            <View style={styles.answerSheet}>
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
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Stop"
              onPress={aura.cancelAnalysis}
              style={({ pressed }) => [styles.stopButton, pressed && { opacity: 0.6 }]}
            >
              <Icon name="stop" size={14} color={c.ink} />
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
                  <AppText variant="subheading">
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

        {messages.length > 0 && !runHere ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Follow up on this image"
            disabled={otherRun || sending}
            onPress={() => setFollowUpOpen(true)}
            scaleTo={0.97}
            style={styles.followUp}
          >
            <View style={styles.followUpPlus}>
              <Icon name="add-outline" size={17} color={c.onCobalt} />
            </View>
            <AppText variant="subheading">Follow up on this image</AppText>
          </PressableScale>
        ) : null}
      </ScrollView>

      <BottomSheet
        visible={followUpOpen}
        onClose={() => {
          if (!sending) setFollowUpOpen(false)
        }}
        title="Ask about this image"
        subtitle="The latest image is reused, or attach a new one."
        busy={sending}
        footer={
          <>
            <AppButton
              label="Cancel"
              variant="secondary"
              onPress={() => setFollowUpOpen(false)}
              disabled={sending}
              style={{ flex: 1 }}
            />
            <AppButton
              label="Send"
              icon="arrow-forward-outline"
              variant="answer"
              onPress={() => void handleFollowUpSend()}
              loading={sending}
              disabled={!canFollowUp}
              style={{ flex: 1.2 }}
            />
          </>
        }
      >
        <Field
          label="Follow-up question"
          hint="Ask about a detail, or ask for a clearer explanation."
          value={draft.question}
          onChangeText={(text) => aura.setDraftQuestion(conversationId, text)}
          placeholder="e.g. Explain that warning in simple words."
          placeholderTextColor={c.textFaint}
          multiline
          maxLength={4000}
          editable={!sending}
          style={styles.fieldInput}
          accessibilityLabel="Follow-up question"
        />

        {draft.images.length > 0 ? (
          <View style={{ gap: spacing.sm }}>
            <AppText variant="footnote" tone="secondary">
              New image attached
            </AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pendingRow}>
              {draft.images.map((image) => (
                <View key={image.id} style={styles.pendingCard}>
                  <Image
                    source={{ uri: image.uri }}
                    style={styles.pendingImage}
                    resizeMode="cover"
                    accessibilityLabel={`Attached photo ${image.name}`}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${image.name}`}
                    hitSlop={10}
                    onPress={() => aura.removePendingImage(conversationId, image.id)}
                    style={styles.pendingRemove}
                  >
                    <Icon name="close" size={14} color={c.onInk} />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <AppButton
            label="Add photo"
            icon="images-outline"
            variant="secondary"
            size="sm"
            onPress={() => void aura.pickImages(conversationId)}
            disabled={sending || draft.images.length >= 4}
            style={{ flex: 1 }}
          />
          <AppButton
            label="Take photo"
            icon="camera-outline"
            variant="secondary"
            size="sm"
            onPress={() => void aura.takePhoto(conversationId)}
            disabled={sending || draft.images.length >= 4}
            style={{ flex: 1 }}
          />
        </View>

        {!hasImageSource ? (
          <AppText variant="footnote" tone="danger">
            No image is available in this session yet — add a photo to continue.
          </AppText>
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
    </View>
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
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm + 2,
    backgroundColor: c.canvas,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: c.rule
  },
  headerKicker: { color: c.cobalt },
  thread: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxxl + spacing.lg,
    gap: spacing.xxxl
  },
  emptyState: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md
  },
  emptyMark: {
    width: 118,
    height: 118,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: c.rule,
    backgroundColor: c.paperRaised,
    marginBottom: spacing.sm
  },
  emptyCopy: { textAlign: 'center', maxWidth: 300 },
  emptyCapture: { width: '100%', marginTop: spacing.lg },
  emptyShutterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: c.ink,
    backgroundColor: c.orange
  },
  emptyShutterGlyph: {
    width: 36,
    height: 36,
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: c.onOrange,
    alignItems: 'center',
    justifyContent: 'center'
  },
  emptyLibrary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md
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
  intake: { gap: spacing.lg },
  evidenceBlock: { gap: spacing.xs },
  previewFrame: {
    borderRadius: radii.md + 1,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    backgroundColor: c.paperRaised,
    padding: spacing.sm - 1
  },
  previewImage: { width: '100%', height: 252, borderRadius: radii.xs + 2, backgroundColor: c.paperSunken },
  previewPin: {
    position: 'absolute',
    top: spacing.sm + 4,
    left: spacing.md + 2,
    width: 10,
    height: 10,
    borderRadius: radii.full,
    backgroundColor: c.orange,
    borderWidth: 2,
    borderColor: c.paperRaised
  },
  previewRemove: { position: 'absolute', top: spacing.sm + 3, right: spacing.sm + 3 },
  evidenceCaption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 1,
    paddingHorizontal: spacing.xs
  },
  intakeForm: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    backgroundColor: c.paperRaised
  },
  questionInput: {
    minHeight: 96,
    maxHeight: 190,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    borderRadius: radii.sm + 2,
    backgroundColor: c.paper,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    color: c.ink,
    textAlignVertical: 'top',
    fontSize: textStyles.subheading.fontSize,
    lineHeight: textStyles.subheading.lineHeight
  },
  fieldInput: {
    minHeight: 96,
    maxHeight: 190,
    textAlignVertical: 'top',
    fontSize: textStyles.body.fontSize,
    lineHeight: textStyles.body.lineHeight
  },
  processing: { gap: spacing.md },
  processingHead: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm
  },
  answerSheet: {
    gap: spacing.sm,
    paddingLeft: spacing.md,
    borderLeftWidth: 2,
    borderLeftColor: c.cobalt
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
  processingStatus: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stopButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs + 2,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm + 1,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    backgroundColor: c.paperRaised
  },
  quietAction: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs
  },
  errorBlock: {
    gap: spacing.sm,
    padding: spacing.md,
    paddingLeft: spacing.md + 2,
    borderRadius: radii.md,
    borderLeftWidth: 3,
    borderLeftColor: c.orange,
    backgroundColor: c.orangeWash
  },
  errorHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  errorActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginLeft: spacing.xl + 3 },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xs },
  followUp: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.lg,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: c.ink,
    backgroundColor: c.paperRaised
  },
  followUpPlus: {
    width: 30,
    height: 30,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.cobalt
  },
  pendingRow: { gap: spacing.sm, paddingBottom: spacing.xs },
  pendingCard: {
    width: 74,
    height: 74,
    borderRadius: radii.sm + 2,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    backgroundColor: c.paperRaised,
    padding: spacing.xs - 1,
    overflow: 'hidden'
  },
  pendingImage: { width: '100%', height: '100%', borderRadius: radii.xs + 1 },
  pendingRemove: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    width: 24,
    height: 24,
    borderRadius: radii.full,
    backgroundColor: c.ink,
    alignItems: 'center',
    justifyContent: 'center'
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.sm + 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.paperSunken
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.md
  },
  sharePreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: c.paperSunken,
    borderRadius: radii.sm + 2,
    padding: spacing.sm
  },
  shareThumb: { width: 58, height: 58, borderRadius: radii.sm, backgroundColor: c.paperRaised }
})
