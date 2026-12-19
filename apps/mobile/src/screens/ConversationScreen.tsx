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
  Text,
  TextInput,
  View,
  type ScrollViewInstance
} from 'react-native'
import { CAPABILITIES, isAuraError } from '@aura/core'
import type { Attachment, Message } from '@aura/schemas'
import { theme } from '../theme'
import { formatBytes, formatClock, formatDuration } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { AppButton, Badge, Banner, ConfirmSheet, PresetBar } from '../components/ui'
import { HandoffSheet } from '../components/HandoffSheet'
import { MessageBubble } from '../components/MessageBubble'

const c = theme.colors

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
    if (syncing) return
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
      <View style={styles.missing}>
        <Text style={styles.missingTitle}>This conversation is no longer here</Text>
        <Text style={styles.missingText}>It may have been deleted on this phone or on another device.</Text>
        <AppButton label="Back to conversations" onPress={onBack} />
      </View>
    )
  }

  const attachmentsFor = (message: Message): Attachment[] =>
    (message.attachmentIds ?? [])
      .map((id) => aura.attachmentMap[id])
      .filter((attachment): attachment is Attachment => Boolean(attachment))

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
    >
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to conversations"
            onPress={onBack}
            style={styles.backButton}
          >
            <Text style={{ color: c.text, fontSize: 21, lineHeight: 23, fontWeight: '600' }}>‹</Text>
          </Pressable>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {conversation.title}
            </Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {messages.length} message{messages.length === 1 ? '' : 's'} · on this phone
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete conversation"
            onPress={() => {
              setDeleteError(null)
              setDeleteOpen(true)
            }}
            style={styles.iconButton}
          >
            <Text style={{ color: c.danger, fontSize: 16, fontWeight: '700' }}>Delete</Text>
          </Pressable>
        </View>
        <View style={styles.headerActions}>
          <Badge label={capability.label.toUpperCase()} tone="accent" />
          {signedIn && syncOn && aura.syncConfigured ? (
            <Badge label="TEXT SYNC ON" tone="info" />
          ) : (
            <Badge label="LOCAL ONLY" tone="local" />
          )}
          <View style={{ flex: 1 }} />
          <AppButton
            label={syncing || aura.syncingConversationId === conversationId ? 'Syncing…' : signedIn ? 'Sync text' : 'Sync'}
            variant="secondary"
            small
            loading={syncing || aura.syncingConversationId === conversationId}
            onPress={() => void handleSync()}
          />
          <AppButton label="Send to device" variant="primary" small onPress={() => setHandoffOpen(true)} />
        </View>
      </View>

      {otherRun ? (
        <View style={{ paddingHorizontal: 14, paddingBottom: 8 }}>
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
        onContentSizeChange={() => scrollToEnd(false)}
      >
        <View style={styles.presetWrap}>
          <PresetBar
            value={preset}
            disabled={Boolean(runHere)}
            onChange={(next) => aura.changePreset(conversationId, next)}
          />
        </View>

        {messages.length === 0 && !runHere ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyMark}>
              <Text style={{ color: c.accent, fontSize: 20, fontWeight: '800' }}>{capability.label.slice(0, 1)}</Text>
            </View>
            <Text style={styles.emptyTitle}>{capability.tagline}</Text>
            <Text style={styles.emptyText}>{capability.description}</Text>
            <View style={styles.exampleList}>
              {capability.exampleQuestions.map((example) => (
                <Pressable
                  key={example}
                  accessibilityRole="button"
                  accessibilityLabel={`Use example question: ${example}`}
                  onPress={() => aura.setDraftQuestion(conversationId, example)}
                  style={({ pressed }) => [styles.exampleChip, pressed && { borderColor: c.accent }]}
                >
                  <Text style={styles.exampleText}>{example}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.emptyPrivacy}>
              Answers come from VisionPsy2-850M running on this phone. Nothing is sent to a cloud vision service.
            </Text>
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
          <View style={styles.streamingBubble}>
            <View style={styles.streamingHead}>
              <ActivityIndicator size="small" color={c.accent} />
              <Text style={styles.streamingLabel}>
                {runHere.text ? 'VisionPsy2-850M is answering…' : 'Analysing locally on this phone…'}
              </Text>
              <Badge label="LOCAL" tone="local" />
            </View>
            {runHere.text ? (
              <Text style={styles.streamingText}>{runHere.text}</Text>
            ) : (
              <Text style={styles.streamingHint}>
                The first analysis loads the model and can take a few minutes on a phone CPU. You can cancel any time.
              </Text>
            )}
            <View style={styles.streamingFooter}>
              <Text style={styles.streamingMeta}>
                {runHere.preset} · started {formatClock(new Date(runHere.startedAt).toISOString())}
              </Text>
              <AppButton label="Cancel" variant="secondary" small onPress={aura.cancelAnalysis} />
            </View>
          </View>
        ) : null}

        {errorHere ? (
          <View style={{ marginTop: 4 }}>
            <Banner
              tone="danger"
              title={errorHere.code === 'INFERENCE_CANCELLED' ? 'Analysis cancelled' : 'Analysis did not finish'}
              message={errorHere.message}
              actionLabel={errorHere.code === 'INFERENCE_CANCELLED' ? undefined : 'Dismiss'}
              onAction={aura.dismissRunError}
            />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <AppButton
                label="Retry same question"
                variant="secondary"
                small
                disabled={Boolean(aura.activeRun)}
                onPress={aura.retryAnalysis}
              />
            </View>
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.composer}>
        {draft.images.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pendingRow}>
            {draft.images.map((image) => (
              <View key={image.id} style={styles.pendingCard}>
                <Image source={{ uri: image.uri }} style={styles.pendingImage} resizeMode="cover" />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${image.name}`}
                  onPress={() => aura.removePendingImage(conversationId, image.id)}
                  style={styles.pendingRemove}
                >
                  <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '800', lineHeight: 18 }}>×</Text>
                </Pressable>
                <Text style={styles.pendingName} numberOfLines={1}>
                  {image.name}
                </Text>
              </View>
            ))}
          </ScrollView>
        ) : null}

        <View style={styles.composerTools}>
          <AppButton
            label="Photo library"
            variant="secondary"
            small
            disabled={Boolean(runHere) || draft.images.length >= 4}
            onPress={() => void aura.pickImages(conversationId)}
          />
          <AppButton
            label="Camera"
            variant="secondary"
            small
            disabled={Boolean(runHere) || draft.images.length >= 4}
            onPress={() => void aura.takePhoto(conversationId)}
          />
          <Text style={styles.imageCount}>{draft.images.length}/4 attached</Text>
        </View>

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

        <Text style={styles.composerHint}>
          {draft.images.length > 0
            ? `${draft.images.length} image${draft.images.length === 1 ? '' : 's'} will stay on this phone unless you share them.`
            : hasPriorLocalImage
              ? 'Follow-up question: AURA will reuse the last image in this conversation.'
              : 'Add a photo or screenshot first. Images stay in AURA’s private storage on this phone.'}
        </Text>

        {runHere ? (
          <AppButton label="Cancel analysis" variant="secondary" onPress={aura.cancelAnalysis} />
        ) : (
          <AppButton
            label={otherRun ? 'Another analysis is running' : 'Ask AURA locally'}
            onPress={() => void handleSend()}
            disabled={!canSend}
            loading={sending}
          />
        )}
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
        <Text style={styles.sheetText}>
          This removes the conversation and its local image copies from this phone. If sync is on and you are signed in,
          the account copy is deleted too. This cannot be undone.
        </Text>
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
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.shareName} numberOfLines={2}>
                  {shareTarget.filename}
                </Text>
                <Text style={styles.shareMeta}>
                  {formatBytes(shareTarget.fileSize)} · {shareTarget.mimeType}
                </Text>
              </View>
            </View>
            <Text style={styles.sheetText}>
              This is the only time AURA uploads this image. It goes to your private Supabase storage bucket so your
              signed-in, paired devices can download it. Conversation sync on its own never uploads images.
            </Text>
            <Text style={styles.sheetFine}>You can remove the shared copy later by deleting the conversation.</Text>
          </>
        ) : null}
      </ConfirmSheet>
    </KeyboardAvoidingView>
  )
}

/** Small elapsed-time label exported for reuse in conversation lists. */
export function runDurationLabel(durationMs: number): string {
  return formatDuration(durationMs)
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
    backgroundColor: c.canvas,
    gap: 10
  },
  headerTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border
  },
  iconButton: {
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerTitle: { color: c.text, fontSize: 16.5, fontWeight: '700', letterSpacing: -0.2 },
  headerSub: { color: c.textFaint, fontSize: 12, marginTop: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  thread: { padding: 14, paddingBottom: 28, gap: 12 },
  presetWrap: { marginBottom: 2 },
  emptyState: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 24,
    paddingHorizontal: 8
  },
  emptyMark: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.accentMuted,
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 243, 0.3)'
  },
  emptyTitle: { color: c.text, fontSize: 20, fontWeight: '700', textAlign: 'center', letterSpacing: -0.3 },
  emptyText: { color: c.textMuted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  exampleList: { alignSelf: 'stretch', gap: 8, marginTop: 6 },
  exampleChip: {
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 13
  },
  exampleText: { color: c.text, fontSize: 13.5, lineHeight: 19 },
  emptyPrivacy: { color: c.textFaint, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 4 },
  streamingBubble: {
    backgroundColor: c.surface,
    borderColor: 'rgba(245, 245, 243, 0.35)',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 10
  },
  streamingHead: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  streamingLabel: { color: c.text, fontSize: 13, fontWeight: '700', flexShrink: 1 },
  streamingText: { color: c.text, fontSize: 15, lineHeight: 23 },
  streamingHint: { color: c.textMuted, fontSize: 13, lineHeight: 20 },
  streamingFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  streamingMeta: { color: c.textFaint, fontSize: 11.5, textTransform: 'capitalize' },
  composer: {
    borderTopWidth: 1,
    borderTopColor: c.border,
    backgroundColor: c.surface,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 14,
    gap: 9
  },
  pendingRow: { gap: 8, paddingBottom: 2 },
  pendingCard: {
    width: 92,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: c.canvas,
    overflow: 'hidden'
  },
  pendingImage: { width: '100%', height: 70, backgroundColor: c.surfaceRaised },
  pendingRemove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  pendingName: { color: c.textMuted, fontSize: 10.5, paddingHorizontal: 6, paddingVertical: 4 },
  composerTools: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  imageCount: { color: c.textFaint, fontSize: 11.5, marginLeft: 'auto' },
  questionInput: {
    minHeight: 70,
    maxHeight: 140,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: c.canvas,
    color: c.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    lineHeight: 21,
    textAlignVertical: 'top'
  },
  composerHint: { color: c.textFaint, fontSize: 11.5, lineHeight: 17 },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12 },
  missingTitle: { color: c.text, fontSize: 19, fontWeight: '700', textAlign: 'center' },
  missingText: { color: c.textMuted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  sheetText: { color: c.textMuted, fontSize: 13.5, lineHeight: 20 },
  sheetFine: { color: c.textFaint, fontSize: 12, lineHeight: 18 },
  sharePreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: c.canvas,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    padding: 9
  },
  shareThumb: { width: 58, height: 58, borderRadius: 8, backgroundColor: c.surfaceRaised },
  shareName: { color: c.text, fontSize: 13.5, fontWeight: '600' },
  shareMeta: { color: c.textFaint, fontSize: 11.5, marginTop: 2 }
})
