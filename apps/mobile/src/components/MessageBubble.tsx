import { useState } from 'react'
import { Image, Share, StyleSheet, TextInput, View } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import type { Attachment, Message } from '@aura/schemas'
import { colors, radii, spacing, textStyles } from '../theme'
import { formatClock } from '../lib/format'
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
    onCopied(isAssistant ? 'Result copied.' : 'Instruction copied.')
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
      <View style={styles.instructionCard}>
        <View style={styles.cardHead}>
          <View style={styles.labelRow}>
            <Icon name="arrow-forward-outline" size={14} color={c.textMuted} />
            <AppText variant="caption" tone="secondary" style={styles.cardLabel}>
              Instruction
            </AppText>
          </View>
          <AppText variant="footnote">{formatClock(message.createdAt)}</AppText>
        </View>
        {attachmentBlock}
        <AppText variant="body" selectable>
          {message.content}
        </AppText>
      </View>
    )
  }

  return (
    <View style={styles.resultCard}>
      <View style={styles.cardHead}>
        <View style={styles.labelRow}>
          <View style={styles.resultMark}>
            <Icon name="aperture-outline" size={13} color={c.accent} />
          </View>
          <AppText variant="caption" tone="secondary" style={styles.cardLabel}>
            Result
          </AppText>
        </View>
        <View style={styles.headMeta}>
          {wasEdited ? (
            <View style={styles.editedPill}>
              <AppText variant="caption" tone="secondary" style={styles.editedPillText}>
                Edited
              </AppText>
            </View>
          ) : null}
          <AppText variant="footnote">{formatClock(message.createdAt)}</AppText>
        </View>
      </View>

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
          <AppText variant="footnote">Your edit is saved on this phone. The original result is kept.</AppText>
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
              <AppText variant="caption" tone="secondary" style={styles.originalLabel}>
                Original result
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
          <AppButton
            label="Copy"
            icon="copy-outline"
            variant="ghost"
            size="sm"
            onPress={() => void copyText()}
          />
          <AppButton
            label="Share"
            icon="share-outline"
            variant="ghost"
            size="sm"
            onPress={() => void shareText()}
          />
          <AppButton
            label="Edit"
            icon="create-outline"
            variant="ghost"
            size="sm"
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
  instructionCard: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    backgroundColor: c.surface
  },
  resultCard: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderStrong,
    backgroundColor: c.surfaceRaised
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  cardLabel: { letterSpacing: 0.7 },
  resultMark: {
    width: 22,
    height: 22,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.accentMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderAccent
  },
  headMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  editedPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
    borderRadius: radii.full,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    backgroundColor: c.surface
  },
  editedPillText: { letterSpacing: 0.2 },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: c.borderSubtle,
    marginHorizontal: -spacing.sm
  },
  editInput: {
    minHeight: 120,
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
    width: '100%',
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: c.surfaceSunken,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle
  },
  attachmentImage: { width: '100%', height: 210 },
  attachmentAction: { position: 'absolute', right: spacing.sm, bottom: spacing.sm },
  attachmentPlaceholder: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    width: '100%',
    backgroundColor: c.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    borderRadius: radii.md
  }
})
