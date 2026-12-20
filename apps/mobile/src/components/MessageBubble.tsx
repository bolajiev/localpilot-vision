import { useState } from 'react'
import { Image, Share, StyleSheet, TextInput, View } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import type { Attachment, Message } from '@aura/schemas'
import { colors, radii, spacing, textStyles } from '../theme'
import { Icon } from './icon'
import { AppButton, AppText, IconButton } from './ui'

const c = colors

export function MessageBubble({
  message,
  attachments,
  signedIn,
  sharingId,
  downloadingId,
  onCopied,
  onSaveEdit,
  onShareAttachment,
  onDownloadAttachment
}: {
  message: Message
  attachments: Attachment[]
  signedIn: boolean
  sharingId: string | null
  downloadingId: string | null
  onCopied: (label: string) => void
  onSaveEdit: (message: Message, content: string) => void
  onShareAttachment: (attachment: Attachment) => void
  onDownloadAttachment: (attachment: Attachment) => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(message.content)
  const [showOriginal, setShowOriginal] = useState(false)

  const isAssistant = message.role === 'assistant'
  const wasEdited = Boolean(message.editedAt)
  const original = message.originalContent ?? message.content
  const hasDistinctOriginal = wasEdited && original !== message.content

  const copyText = async () => {
    await Clipboard.setStringAsync(message.content)
    onCopied(isAssistant ? 'Answer copied.' : 'Message copied.')
  }

  const shareText = async () => {
    try {
      await Share.share({ message: message.content })
    } catch {
      // The user dismissed the share sheet or sharing is unavailable.
    }
  }

  const startEdit = () => {
    setDraft(message.content)
    setShowOriginal(false)
    setEditing(true)
  }

  const saveEdit = () => {
    const trimmed = draft.trim()
    if (!trimmed) return
    onSaveEdit(message, trimmed)
    setEditing(false)
  }

  const attachmentBlock =
    attachments.length > 0 ? (
      <View style={{ gap: spacing.sm }}>
        {attachments.map((attachment) => (
          <AttachmentCard
            key={attachment.id}
            attachment={attachment}
            signedIn={signedIn}
            sharing={sharingId === attachment.id}
            downloading={downloadingId === attachment.id}
            onShare={() => onShareAttachment(attachment)}
            onDownload={() => onDownloadAttachment(attachment)}
          />
        ))}
      </View>
    ) : null

  if (!isAssistant) {
    return (
      <View style={styles.userWrap}>
        {attachmentBlock}
        <View style={styles.userBubble}>
          <AppText variant="body" selectable>
            {message.content}
          </AppText>
        </View>
      </View>
    )
  }

  return (
    <View style={styles.assistantWrap}>
      {editing ? (
        <View style={{ gap: spacing.sm }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            multiline
            autoFocus
            style={styles.editInput}
            selectionColor={c.accent}
            placeholderTextColor={c.textFaint}
            accessibilityLabel="Edit answer"
          />
          <AppText variant="footnote">Your edit is saved on this phone. The original answer is kept.</AppText>
          <View style={styles.editActions}>
            <AppButton
              label="Cancel"
              variant="ghost"
              size="sm"
              onPress={() => {
                setDraft(message.content)
                setEditing(false)
              }}
            />
            <AppButton label="Save" size="sm" onPress={saveEdit} disabled={!draft.trim()} />
          </View>
        </View>
      ) : (
        <AppText variant="body" selectable>
          {message.content}
        </AppText>
      )}

      {wasEdited && !editing ? <AppText variant="footnote">Edited</AppText> : null}

      {hasDistinctOriginal ? (
        <View style={styles.originalWrap}>
          <AppButton
            label={showOriginal ? 'Hide original' : 'Show original'}
            icon={showOriginal ? 'chevron-up-outline' : 'chevron-down-outline'}
            variant="ghost"
            size="sm"
            style={{ alignSelf: 'flex-start', marginLeft: -spacing.sm }}
            onPress={() => setShowOriginal((value) => !value)}
          />
          {showOriginal ? (
            <View style={styles.originalBox}>
              <AppText variant="footnote" style={styles.originalLabel}>
                Original answer
              </AppText>
              <AppText variant="callout" selectable>
                {original}
              </AppText>
            </View>
          ) : null}
        </View>
      ) : null}

      {!editing ? (
        <View style={styles.actionRow}>
          <IconButton
            icon="copy-outline"
            accessibilityLabel="Copy answer"
            size={36}
            iconSize={17}
            onPress={() => void copyText()}
          />
          <IconButton
            icon="share-outline"
            accessibilityLabel="Share answer"
            size={36}
            iconSize={17}
            onPress={() => void shareText()}
          />
          <IconButton
            icon="create-outline"
            accessibilityLabel="Edit answer"
            size={36}
            iconSize={17}
            onPress={startEdit}
          />
        </View>
      ) : null}
    </View>
  )
}

export function AttachmentCard({
  attachment,
  signedIn,
  sharing,
  downloading,
  onShare,
  onDownload
}: {
  attachment: Attachment
  signedIn: boolean
  sharing: boolean
  downloading: boolean
  onShare: () => void
  onDownload: () => void
}) {
  const hasLocal = Boolean(attachment.localUri)
  if (hasLocal) {
    return (
      <View style={styles.attachmentImageWrap}>
        <Image
          source={{ uri: attachment.localUri }}
          style={styles.attachmentImage}
          resizeMode="cover"
          accessibilityLabel={`Attached photo ${attachment.filename}`}
        />
        {signedIn && !attachment.sharedAcrossDevices ? (
          <IconButton
            icon="share-outline"
            accessibilityLabel={`Share photo ${attachment.filename}`}
            variant="surface"
            size={36}
            iconSize={17}
            loading={sharing}
            tint={c.text}
            onPress={onShare}
            style={styles.attachmentAction}
          />
        ) : null}
      </View>
    )
  }
  return (
    <View style={styles.attachmentPlaceholder}>
      <Icon name="cloud-download-outline" size={22} color={c.textMuted} />
      <View style={{ flex: 1, gap: spacing.xs }}>
        <AppText variant="calloutStrong">Photo on another device</AppText>
        {attachment.sharedAcrossDevices ? (
          <AppButton
            label={signedIn ? 'Download' : 'Sign in to download'}
            icon="download-outline"
            variant="secondary"
            size="sm"
            loading={downloading}
            disabled={!signedIn}
            onPress={onDownload}
          />
        ) : (
          <AppText variant="footnote">This photo stayed on the other device.</AppText>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  assistantWrap: { gap: spacing.xs, paddingHorizontal: spacing.xs },
  userWrap: { alignItems: 'flex-end', gap: spacing.xs },
  userBubble: {
    maxWidth: '88%',
    backgroundColor: c.surfaceRaised,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.lg - 2,
    paddingVertical: spacing.md
  },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginLeft: -spacing.sm },
  editInput: {
    minHeight: 110,
    maxHeight: 260,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: c.surfaceSunken,
    color: c.text,
    padding: spacing.md,
    fontSize: textStyles.body.fontSize,
    lineHeight: textStyles.body.lineHeight,
    textAlignVertical: 'top'
  },
  editActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  originalWrap: { gap: spacing.xs },
  originalBox: {
    backgroundColor: c.surfaceSunken,
    borderLeftWidth: 2,
    borderLeftColor: c.borderStrong,
    borderRadius: radii.sm,
    padding: spacing.md,
    gap: spacing.xs
  },
  originalLabel: { letterSpacing: 0.7 },
  attachmentImageWrap: {
    width: 260,
    maxWidth: '100%',
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: c.surfaceRaised
  },
  attachmentImage: { width: '100%', height: 180 },
  attachmentAction: { position: 'absolute', right: spacing.sm, bottom: spacing.sm },
  attachmentPlaceholder: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    width: 260,
    maxWidth: '100%',
    backgroundColor: c.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    borderRadius: radii.lg
  }
})
