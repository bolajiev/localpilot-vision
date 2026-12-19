import { useState } from 'react'
import { Image, Share, StyleSheet, Text, TextInput, View } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import type { Attachment, Message } from '@aura/schemas'
import { theme } from '../theme'
import { formatBytes, formatClock, formatDuration } from '../lib/format'
import { AppButton, Badge } from './ui'

const c = theme.colors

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

  return (
    <View style={[styles.bubble, isAssistant ? styles.bubbleAssistant : styles.bubbleUser]}>
      <View style={styles.headerRow}>
        <View style={[styles.avatar, isAssistant ? styles.avatarAssistant : styles.avatarUser]}>
          <Text style={[styles.avatarText, { color: isAssistant ? c.accent : c.textMuted }]}>
            {isAssistant ? 'A' : 'You'}
          </Text>
        </View>
        <Text style={styles.author}>{isAssistant ? 'AURA' : 'You'}</Text>
        {isAssistant ? <Badge label="LOCAL · VISIONPSY2" tone="local" /> : null}
        {wasEdited ? <Badge label="EDITED" tone="info" /> : null}
        <Text style={styles.time}>{formatClock(message.createdAt)}</Text>
      </View>

      {attachments.length > 0 ? (
        <View style={styles.attachments}>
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
      ) : null}

      {editing ? (
        <View style={styles.editBox}>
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
          <Text style={styles.editNote}>
            Your edit is saved with this device. The original model output stays preserved and can be viewed later.
          </Text>
          <View style={styles.editActions}>
            <AppButton
              label="Cancel"
              variant="ghost"
              small
              onPress={() => {
                setDraft(message.content)
                setEditing(false)
              }}
            />
            <AppButton label="Save edit" small onPress={saveEdit} disabled={!draft.trim()} />
          </View>
        </View>
      ) : (
        <Text style={styles.messageText} selectable>
          {message.content}
        </Text>
      )}

      {hasDistinctOriginal ? (
        <View style={styles.originalWrap}>
          <AppButton
            label={showOriginal ? 'Hide original model output' : 'View original model output'}
            variant="ghost"
            small
            style={{ alignSelf: 'flex-start' }}
            onPress={() => setShowOriginal((value) => !value)}
          />
          {showOriginal ? <Text style={styles.originalText}>{original}</Text> : null}
        </View>
      ) : null}

      {!editing ? (
        <View style={styles.footer}>
          <View style={styles.metaRow}>
            {isAssistant && message.modelId ? (
              <Text style={styles.metaText}>
                {message.modelId}
                {message.durationMs !== undefined && message.durationMs !== null
                  ? ` · ${formatDuration(message.durationMs)}`
                  : ''}
              </Text>
            ) : null}
          </View>
          <View style={styles.actionRow}>
            <AppButton label="Copy" variant="ghost" small onPress={() => void copyText()} />
            <AppButton label="Share text" variant="ghost" small onPress={() => void shareText()} />
            {isAssistant ? <AppButton label="Edit" variant="ghost" small onPress={startEdit} /> : null}
          </View>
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
        <Image source={{ uri: attachment.localUri }} style={styles.attachmentImage} resizeMode="cover" />
      ) : (
        <View style={styles.attachmentPlaceholder}>
          <Text style={styles.placeholderTitle}>Image on another device</Text>
          <Text style={styles.placeholderText}>
            {attachment.sharedAcrossDevices
              ? 'Shared to your private account storage. Download it to analyse or view it here.'
              : 'This image was not shared, so it cannot be downloaded on this phone.'}
          </Text>
        </View>
      )}
      <View style={styles.attachmentMeta}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.attachmentName} numberOfLines={1}>
            {attachment.filename}
          </Text>
          <Text style={styles.attachmentSub}>
            {formatBytes(attachment.fileSize)}
            {attachment.sharedAcrossDevices ? ' · Shared with your devices' : ' · Local to this phone'}
          </Text>
        </View>
        {hasLocal && !attachment.sharedAcrossDevices ? (
          <AppButton
            label="Share image"
            variant="secondary"
            small
            loading={sharing}
            onPress={onShare}
          />
        ) : null}
        {hasLocal && attachment.sharedAcrossDevices ? <Badge label="SHARED" tone="accent" /> : null}
        {!hasLocal && attachment.sharedAcrossDevices ? (
          <AppButton
            label={signedIn ? 'Download' : 'Sign in to download'}
            variant="secondary"
            small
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
  bubble: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10
  },
  bubbleAssistant: { backgroundColor: c.surface, borderColor: c.border, alignSelf: 'stretch' },
  bubbleUser: { backgroundColor: c.surfaceRaised, borderColor: c.borderStrong, alignSelf: 'flex-end', maxWidth: '94%' },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  avatar: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1
  },
  avatarAssistant: { backgroundColor: c.accentMuted, borderColor: 'rgba(245, 245, 243, 0.3)' },
  avatarUser: { backgroundColor: c.surfaceHover, borderColor: c.border },
  avatarText: { fontSize: 10, fontWeight: '800' },
  author: { color: c.text, fontSize: 13, fontWeight: '700' },
  time: { color: c.textFaint, fontSize: 11.5, marginLeft: 'auto' },
  messageText: { color: c.text, fontSize: 15, lineHeight: 23 },
  attachments: { gap: 8 },
  attachmentCard: {
    backgroundColor: c.canvas,
    borderColor: c.border,
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden'
  },
  attachmentImage: { width: '100%', height: 170, backgroundColor: c.surfaceRaised },
  attachmentPlaceholder: { padding: 14, gap: 4, backgroundColor: c.surfaceRaised },
  placeholderTitle: { color: c.text, fontSize: 13.5, fontWeight: '600' },
  placeholderText: { color: c.textMuted, fontSize: 12.5, lineHeight: 18 },
  attachmentMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, flexWrap: 'wrap' },
  attachmentName: { color: c.text, fontSize: 12.5, fontWeight: '600' },
  attachmentSub: { color: c.textFaint, fontSize: 11.5, marginTop: 1 },
  editBox: { gap: 8 },
  editInput: {
    minHeight: 120,
    maxHeight: 260,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: c.canvas,
    color: c.text,
    padding: 12,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: 'top'
  },
  editNote: { color: c.textFaint, fontSize: 12, lineHeight: 17 },
  editActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  originalWrap: {
    borderTopWidth: 1,
    borderTopColor: c.border,
    borderStyle: 'dashed',
    paddingTop: 6,
    gap: 6
  },
  originalText: {
    color: c.textMuted,
    fontSize: 13,
    lineHeight: 20,
    backgroundColor: c.canvas,
    borderColor: c.border,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12
  },
  footer: { gap: 4, borderTopWidth: 1, borderTopColor: c.border, paddingTop: 6 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { color: c.textFaint, fontSize: 11.5 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, marginLeft: -8 }
})
