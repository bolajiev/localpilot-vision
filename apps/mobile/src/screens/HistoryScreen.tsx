import { useMemo } from 'react'
import { Image, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import type { Attachment, Message } from '@aura/schemas'
import { colors, layout, radii, spacing } from '../theme'
import { formatRelative } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { Icon } from '../components/icon'
import { AppButton, AppText, Group, Row, ScreenHeader, Separator } from '../components/ui'

const c = colors

export function HistoryScreen({
  aura,
  onOpenSession,
  onOpenAssistant
}: {
  aura: AuraMobileController
  onOpenSession: (conversationId: string) => void
  onOpenAssistant: () => void
}) {
  const insets = useSafeAreaInsets()

  const summaries = useMemo(() => {
    const map = new Map<string, { result: Message | null; image: Attachment | null }>()
    for (const conversation of aura.conversations) {
      const messages = (aura.data?.messages ?? []).filter(
        (message) => message.conversationId === conversation.id
      )
      const result = [...messages].reverse().find((message) => message.role === 'assistant') ?? null
      const image =
        (aura.data?.attachments ?? []).find(
          (attachment) => attachment.conversationId === conversation.id && Boolean(attachment.localUri)
        ) ?? null
      map.set(conversation.id, { result, image })
    }
    return map
  }, [aura.conversations, aura.data?.attachments, aura.data?.messages])

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.sm, paddingBottom: spacing.xxl }
      ]}
      showsVerticalScrollIndicator={false}
    >
      <ScreenHeader title="History" subtitle="Saved captures and results on this phone." />

      {aura.conversations.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyMark}>
            <Icon name="file-tray-outline" size={26} color={c.textMuted} />
          </View>
          <AppText variant="heading" style={{ textAlign: 'center' }}>
            No results yet
          </AppText>
          <AppText variant="callout" style={{ textAlign: 'center', maxWidth: 280 }}>
            Capture a photo, document or screen from Assistant. Your results will stay here.
          </AppText>
          <AppButton
            label="Open Assistant"
            icon="aperture-outline"
            onPress={onOpenAssistant}
            style={{ marginTop: spacing.sm }}
          />
        </View>
      ) : (
        <Group>
          {aura.conversations.map((conversation, index) => {
            const summary = summaries.get(conversation.id)
            const thumbnail = summary?.image?.localUri
            const running = aura.activeRun?.conversationId === conversation.id
            return (
              <View key={conversation.id}>
                {index > 0 ? <Separator inset={spacing.lg + 46 + spacing.md} /> : null}
                <Row
                  onPress={() => onOpenSession(conversation.id)}
                  accessibilityLabel={`Open result ${conversation.title}`}
                >
                  {thumbnail ? (
                    <Image
                      source={{ uri: thumbnail }}
                      style={styles.thumb}
                      resizeMode="cover"
                      accessibilityLabel={`Preview image for ${conversation.title}`}
                    />
                  ) : (
                    <View style={styles.thumbFallback}>
                      <Icon name="image-outline" size={19} color={c.textMuted} />
                    </View>
                  )}
                  <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                    <AppText variant="headline" numberOfLines={1}>
                      {conversation.title}
                    </AppText>
                    <AppText variant="footnote" numberOfLines={2}>
                      {running
                        ? 'Analysis in progress…'
                        : summary?.result?.content?.replace(/\s+/g, ' ') ?? 'Waiting for result'}
                    </AppText>
                    <AppText variant="footnote">{formatRelative(conversation.updatedAt)}</AppText>
                  </View>
                  <Icon name="chevron-forward" size={17} color={c.textFaint} />
                </Row>
              </View>
            )
          })}
        </Group>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screen,
    gap: spacing.lg
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: spacing.giant,
    paddingBottom: spacing.xl,
    gap: spacing.sm
  },
  emptyMark: {
    width: 72,
    height: 72,
    borderRadius: radii.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    marginBottom: spacing.xs
  },
  thumb: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    backgroundColor: c.surfaceRaised
  },
  thumbFallback: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised
  }
})
