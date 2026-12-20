import { useState } from 'react'
import { Image, Pressable, Share, StyleSheet, TextInput, View } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import type { Attachment, Message } from '@aura/schemas'
import { colors, radii, spacing, textStyles } from '../theme'
import { formatClock } from '../lib/format'
import { Icon, type IconName } from './icon'
import { AppButton, AppText, IconButton } from './ui'

const c = colors

function QuietAction({
  icon,
  label,
  onPress
}: {
  icon: IconName
  label: string
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.quietAction, pressed && { opacity: 0.55 }]}
    >
      <Icon name={icon} size={16} color={c.textMuted} />
      <AppText variant="calloutStrong" tone="secondary">
        {label}
      </AppText>
    </Pressable>
  )
}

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
    onCopied(isAssistant ? 'Result copied.' : 'Question copied.')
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
      <View style={styles.instruction}>
        {attachmentBlock}
        <AppText variant="callout" selectable style={styles.question}>
          {message.content}
        </AppText>
      </View>
    )
  }

  return (
    <View style={styles.result}>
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
            accessibilityLabel="Edit result"
          />
          <AppText variant="footnote">Saved on this phone. The original result is kept.</AppText>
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
        <AppText variant="answer" selectable>
          {message.content}
        </AppText>
      )}

      {hasDistinctOriginal ? (
        <View style={styles.originalWrap}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={showOriginal ? 'Hide original result' : 'Show original result'}
            hitSlop={8}
            onPress={() => setShowOriginal((value) => !value)}
            style={({ pressed }) => [styles.originalToggle, pressed && { opacity: 0.6 }]}
          >
            <AppText variant="footnote" tone="secondary">
              {showOriginal ? 'Hide original' : 'Show original'}
            </AppText>
            <Icon
              name={showOriginal ? 'chevron-up-outline' : 'chevron-down-outline'}
              size={14}
              color={c.textMuted}
            />
          </Pressable>
          {showOriginal ? (
            <View style={styles.originalBlock}>
              <AppText variant="footnote" style={styles.originalLabel}>
                Original
              </AppText>
              <AppText variant="callout" selectable>
                {original}
              </AppText>
            </View>
          ) : null}
        </View>
      ) : null}

      {!editing ? (
        <View style={styles.footer}>
          <View style={styles.actionRow}>
            <QuietAction icon="copy-outline" label="Copy" onPress={() => void copyText()} />
            <QuietAction icon="share-outline" label="Share" onPress={() => void shareText()} />
            <QuietAction icon="create-outline" label="Edit" onPress={startEdit} />
          </View>
          <AppText variant="footnote" tone="tertiary">
            {wasEdited ? 'Edited · original kept' : formatClock(message.createdAt)}
          </AppText>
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
          accessibilityLabel={`Evidence photo ${attachment.filename}`}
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
  instruction: {
    gap: spacing.md
  },
  question: {
    paddingHorizontal: spacing.xs
  },
  result: {
    gap: spacing.md
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.xs
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginLeft: -spacing.sm
  },
  quietAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm
  },
  editInput: {
    minHeight: 120,
    maxHeight: 260,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: c.borderSubtle,
    backgroundColor: c.surface,
    color: c.text,
    padding: spacing.md,
    fontSize: textStyles.body.fontSize,
    lineHeight: textStyles.body.lineHeight,
    textAlignVertical: 'top'
  },
  editActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  originalWrap: { gap: spacing.xs, paddingHorizontal: spacing.xs },
  originalToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs
  },
  originalBlock: {
    borderLeftWidth: 1,
    borderLeftColor: c.borderStrong,
    paddingLeft: spacing.md,
    gap: spacing.xs
  },
  originalLabel: { letterSpacing: 0.7, textTransform: 'uppercase' },
  attachmentImageWrap: {
    width: '100%',
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: c.surfaceSunken
  },
  attachmentImage: { width: '100%', height: 230 },
  attachmentAction: { position: 'absolute', right: spacing.sm, bottom: spacing.sm },
  attachmentPlaceholder: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    width: '100%',
    backgroundColor: c.surface,
    borderRadius: radii.md
  }
})
