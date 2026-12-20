import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Pressable,
  ScrollView,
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
          <AppText variant="caption" tone="secondary" style={styles.headerKicker}>
            LocalPilot Vision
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
            <View style={styles.intake}>
              <View style={{ gap: spacing.sm }}>
                {draft.images.map((image) => (
                  <View key={image.id} style={styles.previewCard}>
                    <Image
                      source={{ uri: image.uri }}
                      style={styles.previewImage}
                      resizeMode="cover"
                      accessibilityLabel={`Selected image ${image.name}`}
                    />
                    <IconButton
                      icon="close"
                      accessibilityLabel={`Remove ${image.name}`}
                      variant="surface"
                      size={36}
                      iconSize={17}
                      tint={c.text}
                      onPress={() => aura.removePendingImage(conversationId, image.id)}
                      style={styles.previewRemove}
                    />
                  </View>
                ))}
              </View>

              <Field
                label="Ask anything"
                hint="Optional — leave it empty for a simple answer."
                value={draft.question}
                onChangeText={(text) => aura.setDraftQuestion(conversationId, text)}
                placeholder="e.g. What is this, or what should I check?"
                placeholderTextColor={c.textFaint}
                multiline
                maxLength={4000}
                style={styles.fieldInput}
                accessibilityLabel="Optional instruction"
              />

              <View style={{ gap: spacing.xs }}>
                <AppButton
                  label="Analyze image"
                  icon="arrow-forward-outline"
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
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyRing}>
                <Icon name="camera-outline" size={30} color={c.text} />
              </View>
              <AppText variant="display" style={{ textAlign: 'center' }}>
                Add an image.
              </AppText>
              <AppText variant="body" tone="secondary" style={styles.emptyCopy}>
                Take a photo or choose one. Add a question if you want, or leave it blank for a simple answer.
              </AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Take photo"
                disabled={Boolean(runHere)}
                onPress={() => void aura.takePhoto(conversationId)}
                style={({ pressed }) => [
                  styles.emptyCapture,
                  pressed && { transform: [{ scale: 0.96 }] },
                  Boolean(runHere) && { opacity: 0.5 }
                ]}
              >
                <View style={styles.emptyCaptureCircle}>
                  <Icon name="camera-outline" size={32} color={c.onAccent} />
                </View>
                <AppText variant="headline">Take photo</AppText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Choose from library"
                disabled={Boolean(runHere)}
                onPress={() => void aura.pickImages(conversationId)}
                style={({ pressed }) => [
                  styles.emptyLibrary,
                  pressed && { opacity: 0.6 },
                  Boolean(runHere) && { opacity: 0.4 }
                ]}
              >
                <Icon name="images-outline" size={17} color={c.textMuted} />
                <AppText variant="calloutStrong" tone="secondary">
                  Choose from library
                </AppText>
              </Pressable>
            </View>
          )
        ) : null}

        {messages.map((message) => (
          <MessageBubble
            key={message.id}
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
        ))}

        {runHere ? (
          <View style={styles.processing}>
            {waiting ? (
              <View style={styles.processingStatus}>
                <ActivityIndicator size="small" color={c.textMuted} />
                <AppText variant="body" tone="secondary" style={{ flex: 1 }}>
                  {modelLoading ? 'Getting ready…' : 'Understanding image…'}
                </AppText>
                <AppText variant="footnote">{formatElapsed(elapsedSeconds)}</AppText>
              </View>
            ) : (
              <AppText variant="answer" selectable>
                {runHere.text}
              </AppText>
            )}

            {modelLoading && waiting ? <ProgressBar progress={aura.visionStatus?.progress} /> : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Stop"
              onPress={aura.cancelAnalysis}
              style={({ pressed }) => [styles.quietAction, pressed && { opacity: 0.55 }]}
            >
              <Icon name="stop" size={14} color={c.textMuted} />
              <AppText variant="calloutStrong" tone="secondary">
                Stop
              </AppText>
            </Pressable>
          </View>
        ) : null}

        {errorHere ? (
          <View style={styles.errorBlock} accessibilityRole="alert">
            <View style={styles.errorHead}>
              <Icon name="alert-circle-outline" size={18} color={c.textMuted} />
              <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                <AppText variant="calloutStrong">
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
                <Icon name="refresh-outline" size={15} color={c.textMuted} />
                <AppText variant="calloutStrong" tone="secondary">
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
        ) : null}

        {messages.length > 0 && !runHere ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Follow up on this image"
            disabled={otherRun || sending}
            onPress={() => setFollowUpOpen(true)}
            style={({ pressed }) => [
              styles.followUp,
              pressed && { opacity: 0.6 },
              (otherRun || sending) && { opacity: 0.4 }
            ]}
          >
            <Icon name="add-outline" size={18} color={c.text} />
            <AppText variant="calloutStrong">Follow up on this image</AppText>
          </Pressable>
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
                    <Icon name="close" size={15} color={c.text} />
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
    paddingBottom: spacing.sm,
    backgroundColor: c.canvas
  },
  headerKicker: { letterSpacing: 0.8, textTransform: 'uppercase' },
  thread: {
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.xxl
  },
  emptyState: {
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.md
  },
  emptyRing: {
    width: 84,
    height: 84,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderStrong,
    marginBottom: spacing.xs
  },
  emptyCopy: { textAlign: 'center', maxWidth: 290 },
  emptyCapture: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  emptyCaptureCircle: {
    width: 92,
    height: 92,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.accent
  },
  emptyLibrary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md
  },
  stateMark: {
    width: 68,
    height: 68,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderStrong,
    marginBottom: spacing.xs
  },
  intake: { gap: spacing.xl },
  previewCard: {
    borderRadius: radii.xl,
    overflow: 'hidden',
    backgroundColor: c.surfaceSunken
  },
  previewImage: { width: '100%', height: 250 },
  previewRemove: { position: 'absolute', top: spacing.sm, right: spacing.sm },
  fieldInput: {
    minHeight: 84,
    maxHeight: 180,
    paddingTop: spacing.sm,
    textAlignVertical: 'top',
    fontSize: textStyles.body.fontSize,
    lineHeight: 21
  },
  processing: { gap: spacing.md },
  processingStatus: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  quietAction: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs
  },
  errorBlock: { gap: spacing.sm },
  errorHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  errorActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginLeft: spacing.lg },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xs },
  followUp: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full
  },
  pendingRow: { gap: spacing.sm, paddingBottom: spacing.xs },
  pendingCard: {
    width: 72,
    height: 72,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    backgroundColor: c.surfaceSunken,
    overflow: 'hidden'
  },
  pendingImage: { width: '100%', height: '100%' },
  pendingRemove: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    width: 24,
    height: 24,
    borderRadius: radii.full,
    backgroundColor: c.modalScrim,
    alignItems: 'center',
    justifyContent: 'center'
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
    gap: spacing.md
  },
  sharePreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: c.surfaceSunken,
    borderRadius: radii.md,
    padding: spacing.sm
  },
  shareThumb: { width: 58, height: 58, borderRadius: radii.sm, backgroundColor: c.surfaceRaised }
})
