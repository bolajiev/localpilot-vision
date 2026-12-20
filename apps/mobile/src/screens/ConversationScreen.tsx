import { useCallback, useMemo, useRef, useState } from 'react'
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
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CAPABILITIES, isAuraError } from '@aura/core'
import type { Attachment, Message } from '@aura/schemas'
import { colors, layout, radii, spacing, textStyles } from '../theme'
import { formatBytes, formatClock } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { Icon } from '../components/icon'
import {
  AppButton,
  AppText,
  Banner,
  ConfirmSheet,
  Group,
  IconButton,
  PresetBar,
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
  const scrollRef = useRef<ScrollViewInstance>(null)

  const messages = useMemo(
    () => sortMessages((aura.data?.messages ?? []).filter((message) => message.conversationId === conversationId)),
    [aura.data?.messages, conversationId]
  )

  const draft = aura.drafts[conversationId] ?? { question: '', images: [] }
  const preset = conversation?.activePreset ?? 'understand'
  const capability = CAPABILITIES[preset]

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
  const canSend = Boolean(conversation) && !runHere && !otherRun && !sending && draft.question.trim().length > 0 && hasImageSource
  const syncingNow = syncing || aura.syncingConversationId === conversationId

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
      setDeleteError(errorText(error, 'This conversation could not be deleted.'))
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
      aura.pushToast('success', 'Image uploaded to your private storage. Only signed-in paired devices can download it.')
      setShareTarget(null)
    } catch (error) {
      setShareError(errorText(error, 'That image could not be shared.'))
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
      aura.pushToast('success', 'Image downloaded to this phone. It stays local unless you share it onwards.')
    } catch (error) {
      aura.pushToast('error', errorText(error, 'That image could not be downloaded.'))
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
          This conversation is no longer here
        </AppText>
        <AppText variant="callout" style={{ textAlign: 'center' }}>
          It may have been deleted on this phone or on another device.
        </AppText>
        <AppButton label="Back to conversations" onPress={onBack} variant="secondary" />
      </View>
    )
  }

  const attachmentsFor = (message: Message): Attachment[] =>
    (message.attachmentIds ?? [])
      .map((id) => aura.attachmentMap[id])
      .filter((attachment): attachment is Attachment => Boolean(attachment))

  const syncLabel = signedIn && syncOn && aura.syncConfigured ? 'text synced' : 'on this phone'
  const canSendNow = canSend && !runHere

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.canvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.header, { paddingTop: insets.top + spacing.xs }]}>
        <IconButton
          icon="chevron-back"
          accessibilityLabel="Back to conversations"
          onPress={onBack}
          tint={c.text}
          iconSize={25}
          style={{ marginLeft: -spacing.sm }}
        />
        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          <AppText variant="subheading" numberOfLines={1} accessibilityRole="header">
            {conversation.title}
          </AppText>
          <AppText variant="footnote" numberOfLines={1}>
            {messages.length} message{messages.length === 1 ? '' : 's'} · {syncLabel}
          </AppText>
        </View>
        <IconButton
          icon="cloud-upload-outline"
          accessibilityLabel={signedIn ? 'Sync conversation text' : 'Set up sync'}
          onPress={() => void handleSync()}
          loading={syncingNow}
          disabled={syncingNow}
        />
        <IconButton
          icon="paper-plane-outline"
          accessibilityLabel="Send conversation to another device"
          onPress={() => setHandoffOpen(true)}
          variant="surface"
          tint={c.text}
        />
        <IconButton
          icon="trash-outline"
          accessibilityLabel="Delete conversation"
          onPress={() => {
            setDeleteError(null)
            setDeleteOpen(true)
          }}
        />
      </View>

      {otherRun ? (
        <View style={{ paddingHorizontal: layout.screen, paddingBottom: spacing.sm }}>
          <Banner
            tone="warning"
            message="Another conversation is analysing an image. Wait for it to finish or cancel it there before asking here."
          />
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
        <View style={{ gap: spacing.sm }}>
          <PresetBar
            value={preset}
            disabled={Boolean(runHere)}
            onChange={(next) => aura.changePreset(conversationId, next)}
          />
        </View>

        {messages.length === 0 && !runHere ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyMark}>
              <Icon name={presetIcon(preset)} size={25} color={c.text} />
            </View>
            <AppText variant="heading" style={{ textAlign: 'center' }}>
              {capability.tagline}
            </AppText>
            <AppText variant="callout" style={{ textAlign: 'center', maxWidth: 310 }}>
              {capability.description}
            </AppText>

            <View style={{ alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.md }}>
              <AppText variant="caption" tone="secondary" style={{ textTransform: 'uppercase', paddingHorizontal: spacing.xs }}>
                Try an example
              </AppText>
              <Group>
                {capability.exampleQuestions.map((example, index) => (
                  <View key={example}>
                    {index > 0 ? <Separator inset={spacing.lg} /> : null}
                    <Row
                      onPress={() => aura.setDraftQuestion(conversationId, example)}
                      accessibilityLabel={`Use example question: ${example}`}
                    >
                      <Icon name="chatbubble-ellipses-outline" size={18} color={c.textMuted} />
                      <AppText variant="callout" style={{ flex: 1 }}>
                        {example}
                      </AppText>
                      <Icon name="arrow-forward-outline" size={16} color={c.textFaint} />
                    </Row>
                  </View>
                ))}
              </Group>
            </View>

            <View style={styles.privacyRow}>
              <Icon name="lock-closed-outline" size={15} color={c.textFaint} />
              <AppText variant="footnote" style={{ flex: 1 }}>
                Answers come from VisionPsy2-850M running on this phone. Nothing is sent to a cloud vision service.
              </AppText>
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
            <View style={styles.streamingHead}>
              <View style={styles.avatar}>
                <Icon name="aperture-outline" size={17} color={c.accent} />
              </View>
              <AppText variant="subheadStrong">
                {runHere.text ? 'VisionPsy2-850M is answering…' : 'Analysing locally…'}
              </AppText>
              <ActivityIndicator size="small" color={c.textMuted} />
              <View style={{ flex: 1 }} />
              <AppText variant="footnote">
                {runHere.preset} · {formatClock(new Date(runHere.startedAt).toISOString())}
              </AppText>
            </View>
            {runHere.text ? (
              <AppText variant="body" selectable>
                {runHere.text}
              </AppText>
            ) : (
              <AppText variant="callout">
                The first analysis loads the model and can take a few minutes on a phone CPU. Stop it any time with the
                button below.
              </AppText>
            )}
          </View>
        ) : null}

        {errorHere ? (
          <View style={{ gap: spacing.sm }}>
            <Banner
              tone="danger"
              title={errorHere.code === 'INFERENCE_CANCELLED' ? 'Analysis cancelled' : 'Analysis did not finish'}
              message={errorHere.message}
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
              <AppButton
                label="Retry same question"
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
                <Image source={{ uri: image.uri }} style={styles.pendingImage} resizeMode="cover" accessibilityLabel={`Attached image ${image.name}`} />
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
            placeholder={capability.placeholder}
            placeholderTextColor={c.textFaint}
            selectionColor={c.accent}
            multiline
            editable={!runHere}
            maxLength={4000}
            style={styles.questionInput}
            accessibilityLabel="Question about the image"
          />
          {runHere ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel analysis"
              onPress={aura.cancelAnalysis}
              style={({ pressed }) => [styles.sendButton, styles.sendButtonStop, pressed && { opacity: 0.72 }]}
            >
              <Icon name="stop" size={20} color={c.text} />
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ask AURA locally"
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
          <AppText variant="footnote" style={{ flex: 1 }} numberOfLines={2}>
            {draft.images.length > 0
              ? `${draft.images.length} image${draft.images.length === 1 ? '' : 's'} stay on this phone unless you share ${draft.images.length === 1 ? 'it' : 'them'}.`
              : hasPriorLocalImage
                ? 'Follow-up uses the last image in this conversation.'
                : 'Add a photo or screenshot first. Images stay in private storage.'}
          </AppText>
          <AppText variant="footnote" style={{ fontVariant: ['tabular-nums'] }}>
            {draft.images.length}/4
          </AppText>
        </View>
      </View>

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
        title="Delete this conversation?"
        confirmLabel={signedIn && syncOn ? 'Delete everywhere' : 'Delete conversation'}
        tone="danger"
        busy={deleteBusy}
        error={deleteError}
        onCancel={() => {
          if (!deleteBusy) setDeleteOpen(false)
        }}
        onConfirm={handleDelete}
      >
        <AppText variant="callout">
          This removes the conversation and its local image copies from this phone. If sync is on and you are signed in,
          the account copy is deleted too. This cannot be undone.
        </AppText>
      </ConfirmSheet>

      <ConfirmSheet
        visible={Boolean(shareTarget)}
        title="Upload this image?"
        confirmLabel="Upload image"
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
              <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                <AppText variant="calloutStrong" numberOfLines={2}>
                  {shareTarget.filename}
                </AppText>
                <AppText variant="footnote">
                  {formatBytes(shareTarget.fileSize)} · {shareTarget.mimeType}
                </AppText>
              </View>
            </View>
            <AppText variant="callout">
              This is the only time AURA uploads this image. It goes to your private Supabase storage bucket so your
              signed-in, paired devices can download it. Conversation sync on its own never uploads images.
            </AppText>
            <AppText variant="footnote">
              You can remove the shared copy later by deleting the conversation.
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
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.xl
  },
  emptyState: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md
  },
  emptyMark: {
    width: 56,
    height: 56,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    marginBottom: spacing.xs
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingHorizontal: spacing.xs
  },
  streamingBlock: {
    gap: spacing.md,
    paddingHorizontal: spacing.xs
  },
  streamingHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap'
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.accentMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderAccent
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
    width: 78,
    height: 78,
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
    minHeight: 70,
    maxHeight: 136,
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
