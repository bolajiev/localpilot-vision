import { useState } from 'react'
import { Image, Pressable, Share, StyleSheet, View } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import type { Attachment, Message } from '@aura/schemas'
import { colors, fonts, radii, spacing } from '../theme'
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
      <Icon name={icon} size={17} color={c.textMuted} />
      <AppText variant="action">{label}</AppText>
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
  onPreviewAttachment,
  onShareAttachment,
  onDownloadAttachment
}: {
  message: Message
  attachments: Attachment[]
  signedIn: boolean
  sharingId: string | null
  downloadingId: string | null
  onCopied: (label: string) => void
  onPreviewAttachment?: (uri: string, title: string) => void
  onShareAttachment: (attachment: Attachment) => void
  onDownloadAttachment: (attachment: Attachment) => void
}) {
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
            onPreview={
              attachment.localUri && onPreviewAttachment
                ? () => onPreviewAttachment(attachment.localUri!, attachment.filename)
                : undefined
            }
          />
        ))}
      </View>
    ) : null

  if (!isAssistant) {
    return (
      <View style={styles.instruction}>
        {attachmentBlock}
        {message.content.trim().length > 0 ? (
          <View style={styles.bubbleWrap}>
            <View style={styles.bubble}>
              <AppText variant="body" selectable style={{ color: c.text }}>
                {message.content}
              </AppText>
            </View>
          </View>
        ) : null}
      </View>
    )
  }

  return (
    <View style={styles.result}>
      <View style={styles.authorRow}>
        <View style={styles.dot} />
        <AppText variant="meta" style={styles.authorName}>
          LocalPilot Vision
        </AppText>
        <AppText variant="meta" style={{ color: c.textDim }}>
          · On-device
        </AppText>
      </View>

      <AppText variant="answer" selectable>
        {message.content}
      </AppText>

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

      <View style={styles.actionRow}>
        <QuietAction icon="copy-outline" label="Copy" onPress={() => void copyText()} />
        <QuietAction icon="share-outline" label="Share" onPress={() => void shareText()} />
      </View>
    </View>
  )
}

export function AttachmentCard({
  attachment,
  signedIn,
  sharing,
  downloading,
  onShare,
  onDownload,
  onPreview
}: {
  attachment: Attachment
  signedIn: boolean
  sharing: boolean
  downloading: boolean
  onShare: () => void
  onDownload: () => void
  onPreview?: () => void
}) {
  const hasLocal = Boolean(attachment.localUri)
  if (hasLocal) {
    return (
      <View style={styles.attachmentImageWrap}>
        {onPreview ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Preview photo ${attachment.filename}`}
            onPress={onPreview}
          >
            <Image
              source={{ uri: attachment.localUri }}
              style={styles.attachmentImage}
              resizeMode="cover"
              accessibilityLabel={`Evidence photo ${attachment.filename}`}
            />
          </Pressable>
        ) : (
          <Image
            source={{ uri: attachment.localUri }}
            style={styles.attachmentImage}
            resizeMode="cover"
            accessibilityLabel={`Evidence photo ${attachment.filename}`}
          />
        )}
        {signedIn && !attachment.sharedAcrossDevices ? (
          <IconButton
            icon="share-outline"
            accessibilityLabel={`Share photo ${attachment.filename}`}
            variant="surface"
            size={34}
            iconSize={16}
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
    gap: spacing.md
  },
  bubbleWrap: {
    alignItems: 'flex-end'
  },
  bubble: {
    maxWidth: '86%',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderBottomRightRadius: 4,
    backgroundColor: c.bubble
  },
  result: {
    gap: spacing.sm
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
    backgroundColor: c.orange
  },
  authorName: {
    color: c.text,
    fontFamily: fonts.bodyBold
  },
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
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs
  },
  quietAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 44,
    paddingRight: 12
  },
  attachmentImageWrap: {
    position: 'relative'
  },
  attachmentImage: {
    width: '100%',
    height: 200,
    borderRadius: radii.lg,
    backgroundColor: c.surfaceRaised
  },
  attachmentAction: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    backgroundColor: c.surfaceRaised
  },
  attachmentPlaceholder: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    width: '100%',
    backgroundColor: c.paperRaised,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: c.ruleStrong
  }
})
