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
import { colors, layout, radii, spacing, textStyles } from '../theme'
import { MOBILE_PRESET_EMPTY_TEXT } from '../lib/vision-config'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { Icon } from '../components/icon'
import {
  AppButton,
  AppText,
  Banner,
  BottomSheet,
  ConfirmSheet,
  Group,
  IconButton,
  PresetBar,
  ProgressBar,
  Row,
  Separator,
  presetIcon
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

export function ConversationScreen({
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
  const [syncing, setSyncing] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const scrollRef = useRef<ScrollViewInstance>(null)

  const messages = useMemo(
    () => sortMessages((aura.data?.messages ?? []).filter((message) => message.conversationId === conversationId)),
    [aura.data?.messages, conversationId]
  )

  const draft = aura.drafts[conversationId] ?? { question: '', images: [] }
  const preset = conversation?.activePreset ?? 'understand'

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
  const hasImageSource = draft.images.length > 0 || hasPriorLocalImage
  const canSend =
    Boolean(conversation) &&
    !runHere &&
    !otherRun &&
    !sending &&
    hasImageSource &&
    (draft.question.trim().length > 0 || draft.images.length > 0)
  const syncingNow = syncing || aura.syncingConversationId === conversationId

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

  const handleSend = async () => {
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
      setDeleteError(errorText(error, 'This chat could not be deleted.'))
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
        <View style={styles.emptyMark}>
          <Icon name="chatbubble-ellipses-outline" size={24} color={c.textMuted} />
        </View>
        <AppText variant="heading" style={{ textAlign: 'center' }}>
          This chat is no longer here
        </AppText>
        <AppButton label="Back to chats" onPress={onBack} variant="secondary" />
      </View>
    )
  }

  const attachmentsFor = (message: Message): Attachment[] =>
    (message.attachmentIds ?? [])
      .map((id) => aura.attachmentMap[id])
      .filter((attachment): attachment is Attachment => Boolean(attachment))

  const canSendNow = canSend && !runHere
  const waiting = Boolean(runHere) && !runHere?.text
  const modelLoading = aura.visionStatus?.phase === 'loading' || aura.visionStatus?.phase === 'checking'

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.canvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.header, { paddingTop: insets.top + spacing.xs }]}>
        <IconButton
          icon="chevron-back"
          accessibilityLabel="Back to chats"
          onPress={onBack}
          tint={c.text}
          iconSize={25}
          style={{ marginLeft: -spacing.sm }}
        />
        <AppText variant="subheading" numberOfLines={1} accessibilityRole="header" style={{ flex: 1, minWidth: 0 }}>
          {conversation.title}
        </AppText>
        <IconButton
          icon="ellipsis-horizontal"
          accessibilityLabel="Chat options"
          onPress={() => setMenuOpen(true)}
          tint={c.text}
          iconSize={22}
        />
      </View>

      {otherRun ? (
        <View style={{ paddingHorizontal: layout.screen, paddingBottom: spacing.sm }}>
          <Banner tone="warning" message="Another chat is still answering." />
        </View>
      ) : null}

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={styles.thread}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => scrollToEnd(false)}
      >
        {messages.length === 0 && !runHere ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyMark}>
              <Icon name={presetIcon(preset)} size={28} color={c.text} />
            </View>
            <AppText variant="heading" style={{ textAlign: 'center' }}>
              {draft.images.length > 0 ? 'Photo ready' : 'Send a photo to get started'}
            </AppText>
            <AppText variant="callout" style={{ textAlign: 'center', maxWidth: 290 }}>
              {draft.images.length > 0
                ? 'Tap the arrow to ask. You can add a question first if you like.'
                : MOBILE_PRESET_EMPTY_TEXT[preset]}
            </AppText>

            {draft.images.length === 0 ? (
              <View style={styles.emptyActions}>
                <AppButton
                  label="Choose photo"
                  icon="image-outline"
                  onPress={() => void aura.pickImages(conversationId)}
                />
                <AppButton
                  label="Take photo"
                  icon="camera-outline"
                  variant="secondary"
                  onPress={() => void aura.takePhoto(conversationId)}
                />
              </View>
            ) : null}

            <View style={styles.presetWrap}>
              <AppText variant="footnote" style={{ textAlign: 'center' }}>
                What are you sharing?
              </AppText>
              <PresetBar
                value={preset}
                disabled={Boolean(runHere)}
                onChange={(next) => aura.changePreset(conversationId, next)}
              />
            </View>
          </View>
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
          <View style={styles.streamingBlock}>
            {waiting ? (
              <View style={styles.waitingRow}>
                <ActivityIndicator size="small" color={c.textMuted} />
                <AppText variant="callout" style={{ flex: 1 }}>
                  {modelLoading ? 'Getting ready…' : 'Looking at your photo…'}
                </AppText>
                <AppText variant="footnote">{formatElapsed(elapsedSeconds)}</AppText>
              </View>
            ) : (
              <AppText variant="body" selectable>
                {runHere.text}
              </AppText>
            )}
            {modelLoading && waiting ? <ProgressBar progress={aura.visionStatus?.progress} /> : null}
          </View>
        ) : null}

        {errorHere ? (
          <View style={{ gap: spacing.sm }}>
            <Banner
              tone="danger"
              title={errorHere.code === 'INFERENCE_CANCELLED' ? 'Stopped' : 'Could not finish'}
              message={errorHere.message}
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
              <AppButton
                label="Try again"
                icon="refresh-outline"
                variant="secondary"
                size="sm"
                disabled={Boolean(aura.activeRun)}
                onPress={aura.retryAnalysis}
              />
              <AppButton label="Dismiss" variant="ghost" size="sm" onPress={aura.dismissRunError} />
            </View>
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
        {draft.images.length > 0 ? (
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
        ) : null}

        <View style={styles.inputRow}>
          <TextInput
            value={draft.question}
            onChangeText={(text) => aura.setDraftQuestion(conversationId, text)}
            placeholder={
              draft.images.length > 0
                ? 'Add a question (optional)'
                : hasPriorLocalImage
                  ? 'Ask a follow-up…'
                  : 'Ask about your photo…'
            }
            placeholderTextColor={c.textFaint}
            selectionColor={c.accent}
            multiline
            editable={!runHere}
            maxLength={4000}
            style={styles.questionInput}
            accessibilityLabel="Question about the photo"
          />
          {runHere ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Stop"
              onPress={aura.cancelAnalysis}
              style={({ pressed }) => [styles.sendButton, styles.sendButtonStop, pressed && { opacity: 0.72 }]}
            >
              <Icon name="stop" size={19} color={c.text} />
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send"
              accessibilityState={{ disabled: !canSendNow, busy: sending }}
              disabled={!canSendNow}
              onPress={() => void handleSend()}
              style={({ pressed }) => [
                styles.sendButton,
                canSendNow ? styles.sendButtonActive : styles.sendButtonDisabled,
                pressed && canSendNow && { opacity: 0.82 }
              ]}
            >
              {sending ? (
                <ActivityIndicator size="small" color={c.onAccent} />
              ) : (
                <Icon name="arrow-up" size={21} color={canSendNow ? c.onAccent : c.textFaint} />
              )}
            </Pressable>
          )}
        </View>

        <View style={styles.composerTools}>
          <IconButton
            icon="images-outline"
            accessibilityLabel="Add from photo library"
            variant="surface"
            size={40}
            iconSize={19}
            disabled={Boolean(runHere) || draft.images.length >= 4}
            onPress={() => void aura.pickImages(conversationId)}
          />
          <IconButton
            icon="camera-outline"
            accessibilityLabel="Take a photo"
            variant="surface"
            size={40}
            iconSize={19}
            disabled={Boolean(runHere) || draft.images.length >= 4}
            onPress={() => void aura.takePhoto(conversationId)}
          />
          {draft.images.length > 0 ? (
            <>
              <View style={{ flex: 1 }} />
              <AppText variant="footnote">{draft.images.length}/4</AppText>
            </>
          ) : null}
        </View>
      </View>

      <BottomSheet visible={menuOpen} onClose={() => setMenuOpen(false)} title="Chat options">
        <Group>
          {signedIn && syncOn && aura.syncConfigured ? (
            <>
              <Row
                onPress={() => {
                  setMenuOpen(false)
                  void handleSync()
                }}
                disabled={syncingNow}
                accessibilityLabel="Sync chat"
              >
                <View style={styles.menuIcon}>
                  <Icon name="cloud-upload-outline" size={19} color={c.text} />
                </View>
                <AppText variant="headline" style={{ flex: 1 }}>
                  Sync chat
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
            accessibilityLabel="Delete chat"
          >
            <View style={styles.menuIcon}>
              <Icon name="trash-outline" size={19} color={c.textMuted} />
            </View>
            <AppText variant="headline" tone="danger" style={{ flex: 1 }}>
              Delete chat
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
        title="Delete this chat?"
        confirmLabel={signedIn && syncOn ? 'Delete everywhere' : 'Delete chat'}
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
            ? 'This deletes the chat and its photos from this phone and your account. It cannot be undone.'
            : 'This deletes the chat and its photos from this phone. It cannot be undone.'}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: c.borderSubtle,
    backgroundColor: c.canvas
  },
  thread: {
    paddingHorizontal: layout.screen,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.xl
  },
  emptyState: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md
  },
  emptyMark: {
    width: 68,
    height: 68,
    borderRadius: radii.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    marginBottom: spacing.xs
  },
  emptyActions: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.md },
  presetWrap: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.md },
  streamingBlock: { gap: spacing.md, paddingHorizontal: spacing.xs },
  waitingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised
  },
  composer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: c.borderSubtle,
    backgroundColor: c.surface,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.sm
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
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  questionInput: {
    flex: 1,
    minHeight: layout.controlMinHeight + 2,
    maxHeight: 120,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: c.surfaceSunken,
    color: c.text,
    paddingHorizontal: spacing.lg - 2,
    paddingTop: spacing.sm + 2,
    paddingBottom: spacing.sm + 2,
    fontSize: textStyles.body.fontSize,
    lineHeight: 21
  },
  sendButton: {
    width: layout.controlMinHeight,
    height: layout.controlMinHeight,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center'
  },
  sendButtonActive: { backgroundColor: c.accent },
  sendButtonDisabled: {
    backgroundColor: c.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle
  },
  sendButtonStop: {
    backgroundColor: c.surfaceRaised,
    borderWidth: 1,
    borderColor: c.borderStrong
  },
  composerTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs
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
