import { useMemo } from 'react'
import { Image, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import type { Attachment, Message } from '@aura/schemas'
import { colors, layout, radii, spacing } from '../theme'
import { formatRelative } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { Icon } from '../components/icon'
import { AppButton, AppText, ScreenHeader } from '../components/ui'
import { PressableScale, Reveal } from '../components/motion'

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
        { paddingTop: insets.top + spacing.lg, paddingBottom: spacing.xxxl }
      ]}
      showsVerticalScrollIndicator={false}
    >
      <ScreenHeader title="History" subtitle="Results saved on this phone." />

      {aura.conversations.length === 0 ? (
        <View style={styles.emptyState}>
          <Icon name="time-outline" size={34} color={c.textMuted} />
          <AppText variant="heading" style={{ textAlign: 'center' }}>
            Nothing here yet
          </AppText>
          <AppText variant="callout" style={{ textAlign: 'center', maxWidth: 270 }}>
            Capture something from Assistant. Your results will stay here on this phone.
          </AppText>
          <AppButton
            label="Open Assistant"
            icon="aperture-outline"
            onPress={onOpenAssistant}
            style={{ marginTop: spacing.md }}
          />
        </View>
      ) : (
        <View>
          {aura.conversations.map((conversation, index) => {
            const summary = summaries.get(conversation.id)
            const thumbnail = summary?.image?.localUri
            const running = aura.activeRun?.conversationId === conversation.id
            return (
              <Reveal key={conversation.id} delay={Math.min(index, 5) * 30}>
                {index > 0 ? <View style={styles.separator} /> : null}
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={`Open result ${conversation.title}`}
                  onPress={() => onOpenSession(conversation.id)}
                  scaleTo={0.985}
                  style={styles.item}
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
                      <Icon name="image-outline" size={20} color={c.textMuted} />
                    </View>
                  )}
                  <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                    <AppText variant="headline" numberOfLines={1}>
                      {conversation.title}
                    </AppText>
                    <AppText variant="callout" numberOfLines={2}>
                      {running
                        ? 'Analysing…'
                        : summary?.result?.content?.replace(/\s+/g, ' ') ?? 'Waiting for result'}
                    </AppText>
                    <AppText variant="footnote" style={{ marginTop: spacing.xs }}>
                      {formatRelative(conversation.updatedAt)}
                    </AppText>
                  </View>
                  <Icon name="chevron-forward" size={17} color={c.textFaint} />
                </PressableScale>
              </Reveal>
            )
          })}
        </View>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screen,
    gap: spacing.sm
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: spacing.giant,
    paddingBottom: spacing.xl,
    gap: spacing.sm
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.lg
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: c.borderSubtle,
    marginLeft: 54 + spacing.md,
    marginVertical: spacing.xs
  },
  thumb: {
    width: 54,
    height: 54,
    borderRadius: radii.md,
    backgroundColor: c.surfaceRaised
  },
  thumbFallback: {
    width: 54,
    height: 54,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised
  }
})
