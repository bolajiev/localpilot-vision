import { useState } from 'react'
import { Image, Share, StyleSheet, TextInput, View } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import type { Attachment, Message } from '@aura/schemas'
import { colors, radii, spacing, textStyles } from '../theme'
import { formatBytes, formatClock, formatDuration } from '../lib/format'
import { Icon } from './icon'
import { AppButton, AppText, Badge } from './ui'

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
    onCopied(isAssistant ? 'Answer copied to the clipboard.' : 'Message copied to the clipboard.')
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

  const actions = (
    <View style={[styles.actionRow, !isAssistant && { justifyContent: 'flex-end' }]}>
      <AppButton label="Copy" icon="copy-outline" variant="ghost" size="sm" onPress={() => void copyText()} />
      <AppButton label="Share" icon="share-outline" variant="ghost" size="sm" onPress={() => void shareText()} />
      {isAssistant ? (
        <AppButton label="Edit" icon="create-outline" variant="ghost" size="sm" onPress={startEdit} />
      ) : null}
    </View>
  )

  if (!isAssistant) {
    return (
      <View style={styles.userWrap}>
        <View style={styles.userBubble}>
          {attachmentBlock}
          <AppText variant="body" selectable>
            {message.content}
          </AppText>
        </View>
        <View style={styles.userMeta}>
          <AppText variant="footnote">{formatClock(message.createdAt)}</AppText>
          {actions}
        </View>
      </View>
    )
  }

  return (
    <View style={styles.assistantWrap}>
      <View style={styles.headerRow}>
        <View style={styles.avatar}>
          <Icon name="aperture-outline" size={17} color={c.accent} />
        </View>
        <AppText variant="subheadStrong">AURA</AppText>
        {wasEdited ? <Badge label="EDITED" tone="muted" /> : null}
        <View style={{ flex: 1 }} />
        <AppText variant="footnote">{formatClock(message.createdAt)}</AppText>
      </View>

      {attachmentBlock}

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
          <AppText variant="footnote">
            Saved on this phone. The original model output stays preserved and can be viewed later.
          </AppText>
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
            <AppButton label="Save edit" size="sm" onPress={saveEdit} disabled={!draft.trim()} />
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
            label={showOriginal ? 'Hide original model output' : 'View original model output'}
            icon={showOriginal ? 'chevron-up-outline' : 'chevron-down-outline'}
            variant="ghost"
            size="sm"
            style={{ alignSelf: 'flex-start', marginLeft: -spacing.sm }}
            onPress={() => setShowOriginal((value) => !value)}
          />
          {showOriginal ? (
            <View style={styles.originalBox}>
              <AppText variant="footnote" style={styles.originalLabel}>
                ORIGINAL MODEL OUTPUT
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
          {message.modelId ? (
            <View style={styles.metaRow}>
              <Icon name="hardware-chip-outline" size={13} color={c.textFaint} />
              <AppText variant="footnote">
                {message.modelId}
                {message.durationMs !== undefined && message.durationMs !== null
                  ? ` · ${formatDuration(message.durationMs)}`
                  : ''}
                {' · local'}
              </AppText>
            </View>
          ) : null}
          {actions}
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
  return (
    <View style={styles.attachmentCard}>
      {hasLocal ? (
        <Image
          source={{ uri: attachment.localUri }}
          style={styles.attachmentImage}
          resizeMode="cover"
          accessibilityLabel={`Attached image ${attachment.filename}`}
        />
      ) : (
        <View style={styles.attachmentPlaceholder}>
          <Icon name={attachment.sharedAcrossDevices ? 'cloud-download-outline' : 'cloud-offline-outline'} size={22} color={c.textMuted} />
          <View style={{ flex: 1, gap: spacing.xxs }}>
            <AppText variant="calloutStrong">Image on another device</AppText>
            <AppText variant="subhead">
              {attachment.sharedAcrossDevices
                ? 'Shared to your private account storage. Download it to view or analyse it here.'
                : 'This image was not shared, so it cannot be downloaded on this phone.'}
            </AppText>
          </View>
        </View>
      )}
      <View style={styles.attachmentMeta}>
        <Icon name="image-outline" size={18} color={c.textMuted} />
        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          <AppText variant="subheadStrong" numberOfLines={1}>
            {attachment.filename}
          </AppText>
          <AppText variant="footnote" numberOfLines={1}>
            {formatBytes(attachment.fileSize)}
            {attachment.sharedAcrossDevices ? ' · Shared with your devices' : ' · Local to this phone'}
          </AppText>
        </View>
        {hasLocal && !attachment.sharedAcrossDevices ? (
          <AppButton
            label="Share"
            icon="cloud-upload-outline"
            variant="secondary"
            size="sm"
            loading={sharing}
            onPress={onShare}
          />
        ) : null}
        {hasLocal && attachment.sharedAcrossDevices ? <Badge label="SHARED" tone="muted" /> : null}
        {!hasLocal && attachment.sharedAcrossDevices ? (
          <AppButton
            label={signedIn ? 'Download' : 'Sign in'}
            icon="download-outline"
            variant="secondary"
            size="sm"
            loading={downloading}
            disabled={!signedIn}
            onPress={onDownload}
          />
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  assistantWrap: { gap: spacing.sm, paddingHorizontal: spacing.xs },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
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
  userWrap: { alignItems: 'flex-end', gap: spacing.xs },
  userBubble: {
    maxWidth: '88%',
    backgroundColor: c.surfaceRaised,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.lg - 2,
    paddingVertical: spacing.md,
    gap: spacing.sm
  },
  userMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    flexWrap: 'wrap',
    paddingHorizontal: spacing.xs
  },
  footer: { gap: spacing.xs, paddingTop: spacing.xs },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 1, marginTop: spacing.xs },
  actionRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 0, marginLeft: -spacing.sm },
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
  attachmentCard: {
    backgroundColor: c.surface,
    borderColor: c.borderSubtle,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    overflow: 'hidden'
  },
  attachmentImage: { width: '100%', height: 190, backgroundColor: c.surfaceRaised },
  attachmentPlaceholder: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: c.surfaceSunken
  },
  attachmentMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    flexWrap: 'wrap'
  }
})
