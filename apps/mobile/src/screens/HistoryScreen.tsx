import { useMemo } from 'react'
import { Image, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import type { Attachment, Message } from '@aura/schemas'
import { colors, radii, spacing } from '../theme'
import { formatRelative } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { BrandMark } from '../components/BrandMark'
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
      style={{ flex: 1, backgroundColor: c.canvas }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.md, paddingBottom: spacing.xxxl }
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.head}>
        <ScreenHeader title="History" subtitle="Contact sheet of observations kept on this phone." />
        {aura.conversations.length > 0 ? (
          <View style={styles.countStamp}>
            <AppText variant="mono" style={{ color: c.ink }}>
              {String(aura.conversations.length).padStart(2, '0')} frames
            </AppText>
          </View>
        ) : null}
      </View>

      {aura.conversations.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyMark}>
            <BrandMark size={78} />
          </View>
          <AppText variant="heading" style={{ textAlign: 'center' }}>
            No observations yet
          </AppText>
          <AppText variant="callout" style={{ textAlign: 'center', maxWidth: 280 }}>
            Take a photo or scan your screen. Every result becomes a frame on this contact sheet, kept
            on this phone.
          </AppText>
          <AppButton
            label="Open Assistant"
            icon="aperture-outline"
            variant="capture"
            onPress={onOpenAssistant}
            style={{ marginTop: spacing.md }}
          />
        </View>
      ) : (
        <View style={styles.grid}>
          {aura.conversations.map((conversation, index) => {
            const summary = summaries.get(conversation.id)
            const thumbnail = summary?.image?.localUri
            const running = aura.activeRun?.conversationId === conversation.id
            return (
              <Reveal key={conversation.id} delay={Math.min(index, 5) * 36} style={styles.cell}>
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={`Open result ${conversation.title}`}
                  onPress={() => onOpenSession(conversation.id)}
                  scaleTo={0.97}
                >
                  <View style={[styles.print, thumbnail ? styles.printWithImage : null]}>
                    {thumbnail ? (
                      <Image
                        source={{ uri: thumbnail }}
                        style={styles.image}
                        resizeMode="cover"
                        accessibilityLabel={`Evidence photo for ${conversation.title}`}
                      />
                    ) : (
                      <BrandMark size={48} cutout={c.paperSunken} />
                    )}
                    <View style={styles.pin} />
                    <View style={styles.indexStamp}>
                      <AppText variant="mono" style={styles.indexText}>
                        {String(index + 1).padStart(2, '0')}
                      </AppText>
                    </View>
                  </View>
                  <View style={styles.caption}>
                    <AppText variant="subheading" numberOfLines={1}>
                      {conversation.title}
                    </AppText>
                    <AppText variant="callout" numberOfLines={2} style={{ color: c.textMuted }}>
                      {running
                        ? 'Reading this frame locally…'
                        : summary?.result?.content?.replace(/\s+/g, ' ') ?? 'Waiting for result'}
                    </AppText>
                    <View style={styles.metaRow}>
                      <AppText variant="footnote">{formatRelative(conversation.updatedAt)}</AppText>
                      <View style={[styles.metaDot, running ? { backgroundColor: c.orange } : null]} />
                      <AppText variant="footnote" style={{ color: running ? c.orange : c.cobalt }}>
                        {running ? 'Reading' : summary?.result ? 'Answer ready' : 'Incomplete'}
                      </AppText>
                    </View>
                  </View>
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
    paddingHorizontal: spacing.xl,
    gap: spacing.lg
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md
  },
  countStamp: {
    marginTop: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    backgroundColor: c.paperRaised
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.xl,
    gap: spacing.sm
  },
  emptyMark: {
    width: 118,
    height: 118,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.paperRaised,
    borderWidth: 1,
    borderColor: c.rule,
    marginBottom: spacing.sm
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.xl + spacing.xs
  },
  cell: {
    width: '48%'
  },
  print: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: radii.sm + 1,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    backgroundColor: c.paperSunken,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden'
  },
  printWithImage: {
    backgroundColor: c.inkSurface,
    padding: 0
  },
  image: {
    width: '100%',
    height: '100%'
  },
  pin: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 8,
    height: 8,
    borderRadius: radii.full,
    backgroundColor: c.orange,
    borderWidth: 1.5,
    borderColor: c.paperRaised
  },
  indexStamp: {
    position: 'absolute',
    left: spacing.xs,
    bottom: spacing.xs,
    paddingHorizontal: spacing.xs,
    paddingVertical: 1,
    borderRadius: radii.xs,
    backgroundColor: c.paperRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.rule
  },
  indexText: {
    color: c.inkMuted
  },
  caption: {
    paddingTop: spacing.sm,
    gap: spacing.xxs
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xxs
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: radii.full,
    backgroundColor: c.ruleStrong
  }
})
