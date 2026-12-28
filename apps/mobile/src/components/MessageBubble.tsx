import { useState } from 'react'
import { Image, Pressable, Share, StyleSheet, TextInput, View } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import type { Attachment, Message } from '@aura/schemas'
import { colors, radii, spacing, textStyles } from '../theme'
import { formatClock } from '../lib/format'
import { Icon, type IconName } from './icon'
import { BrandMark } from './BrandMark'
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
      <Icon name={icon} size={16} color={c.cobalt} />
      <AppText variant="calloutStrong" style={{ color: c.cobalt }}>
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
        <View style={styles.questionHead}>
          <AppText variant="caption" style={{ color: c.cobalt }}>
            You asked
          </AppText>
          <AppText variant="footnote">{formatClock(message.createdAt)}</AppText>
        </View>
        <AppText variant="subheading" selectable style={styles.question}>
          {message.content}
        </AppText>
      </View>
    )
  }

  return (
    <View style={styles.result}>
      <View style={styles.resultHead}>
        <BrandMark size={26} />
        <AppText variant="calloutStrong">LocalPilot Vision</AppText>
        <View style={styles.localSeal}>
          <Icon name="lock-closed-outline" size={11} color={c.cobalt} />
          <AppText variant="badge" style={{ color: c.cobalt }}>
            Kept local
          </AppText>
        </View>
        <AppText variant="footnote" style={styles.resultTime}>
          {formatClock(message.createdAt)}
        </AppText>
      </View>

      <View style={styles.answerSheet}>
        {editing ? (
          <View style={{ gap: spacing.sm }}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              multiline
              autoFocus
              style={styles.editInput}
              selectionColor={c.cobalt}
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
              <AppButton label="Save" variant="answer" size="sm" onPress={saveEdit} disabled={!draft.trim()} />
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
                <AppText variant="caption" tone="secondary">
                  Original
                </AppText>
                <AppText variant="callout" selectable>
                  {original}
                </AppText>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      {!editing ? (
        <View style={styles.footer}>
          <View style={styles.actionRow}>
            <QuietAction icon="copy-outline" label="Copy" onPress={() => void copyText()} />
            <QuietAction icon="share-outline" label="Share" onPress={() => void shareText()} />
            <QuietAction icon="create-outline" label="Edit" onPress={startEdit} />
          </View>
          <AppText variant="footnote" tone="tertiary">
            {wasEdited ? 'Edited · original kept' : 'Answered on this phone'}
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
        <View style={styles.attachmentPrint}>
          <Image
            source={{ uri: attachment.localUri }}
            style={styles.attachmentImage}
            resizeMode="cover"
            accessibilityLabel={`Evidence photo ${attachment.filename}`}
          />
          <View style={styles.attachmentPin} />
          {signedIn && !attachment.sharedAcrossDevices ? (
            <IconButton
              icon="share-outline"
              accessibilityLabel={`Share photo ${attachment.filename}`}
              variant="surface"
              size={36}
              iconSize={17}
              loading={sharing}
              tint={c.ink}
              onPress={onShare}
              style={styles.attachmentAction}
            />
          ) : null}
        </View>
        <View style={styles.attachmentCaption}>
          <AppText variant="footnote" tone="secondary" numberOfLines={1} style={{ flex: 1 }}>
            Evidence · {attachment.filename}
          </AppText>
        </View>
      </View>
    )
  }
  return (
    <View style={styles.attachmentPlaceholder}>
      <Icon name="cloud-download-outline" size={22} color={c.cobalt} />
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
    gap: spacing.sm
  },
  questionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs
  },
  question: {
    paddingLeft: spacing.md,
    borderLeftWidth: 2,
    borderLeftColor: c.orange,
    lineHeight: 25
  },
  result: {
    gap: spacing.md
  },
  resultHead: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm
  },
  localSeal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 2,
    borderRadius: radii.xs + 1,
    borderWidth: 1,
    borderColor: c.cobalt,
    backgroundColor: c.cobaltWash
  },
  resultTime: {
    marginLeft: 'auto'
  },
  answerSheet: {
    gap: spacing.md,
    paddingLeft: spacing.md,
    borderLeftWidth: 2,
    borderLeftColor: c.cobalt
  },
  footer: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: c.rule
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginLeft: -spacing.xs
  },
  quietAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs
  },
  editInput: {
    minHeight: 124,
    maxHeight: 260,
    borderRadius: radii.sm + 2,
    borderWidth: 1,
    borderColor: c.ink,
    backgroundColor: c.paperRaised,
    color: c.text,
    padding: spacing.md,
    fontSize: textStyles.body.fontSize,
    lineHeight: textStyles.body.lineHeight,
    textAlignVertical: 'top'
  },
  editActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  originalWrap: { gap: spacing.xs },
  originalToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs
  },
  originalBlock: {
    borderLeftWidth: 2,
    borderLeftColor: c.ruleStrong,
    paddingLeft: spacing.md,
    gap: spacing.xs
  },
  attachmentImageWrap: {
    gap: spacing.xs
  },
  attachmentPrint: {
    width: '100%',
    padding: spacing.sm - 1,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    backgroundColor: c.paperRaised
  },
  attachmentImage: { width: '100%', height: 244, borderRadius: radii.xs + 2, backgroundColor: c.paperSunken },
  attachmentPin: {
    position: 'absolute',
    top: spacing.xs + 1,
    right: spacing.md,
    width: 10,
    height: 10,
    borderRadius: radii.full,
    backgroundColor: c.orange,
    borderWidth: 2,
    borderColor: c.paperRaised
  },
  attachmentAction: { position: 'absolute', right: spacing.sm + 2, bottom: spacing.sm + 2 },
  attachmentCaption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs
  },
  attachmentPlaceholder: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    width: '100%',
    backgroundColor: c.paperRaised,
    borderRadius: radii.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: c.ruleStrong
  }
})
