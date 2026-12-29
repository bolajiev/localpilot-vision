import { useMemo } from 'react'
import { Image, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import type { Attachment, Message } from '@aura/schemas'
import { colors, radii, spacing } from '../theme'
import { formatRelativeShort } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { BrandMark } from '../components/BrandMark'
import { AppButton, AppText } from '../components/ui'
import { PressableScale, Reveal } from '../components/motion'

const c = colors

type DayGroup = 'Today' | 'Yesterday' | 'Earlier'
const GROUP_ORDER: DayGroup[] = ['Today', 'Yesterday', 'Earlier']

function dayGroup(iso: string): DayGroup {
  const date = new Date(iso)
  const now = new Date()
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const at = date.getTime()
  if (Number.isNaN(at)) return 'Earlier'
  if (at >= startToday) return 'Today'
  if (at >= startToday - 24 * 60 * 60 * 1000) return 'Yesterday'
  return 'Earlier'
}

interface HistoryItem {
  id: string
  title: string
  updatedAt: string
  result: Message | null
  image: Attachment | null
  running: boolean
}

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

  const groups = useMemo(() => {
    const items: HistoryItem[] = [...aura.conversations]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((conversation) => {
        const messages = (aura.data?.messages ?? []).filter(
          (message) => message.conversationId === conversation.id
        )
        const result = [...messages].reverse().find((message) => message.role === 'assistant') ?? null
        const image =
          (aura.data?.attachments ?? []).find(
            (attachment) =>
              attachment.conversationId === conversation.id && Boolean(attachment.localUri)
          ) ?? null
        return {
          id: conversation.id,
          title: conversation.title,
          updatedAt: conversation.updatedAt,
          result,
          image,
          running: aura.activeRun?.conversationId === conversation.id
        }
      })
    return GROUP_ORDER.map((label) => ({
      label,
      items: items.filter((item) => dayGroup(item.updatedAt) === label)
    })).filter((group) => group.items.length > 0)
  }, [
    aura.conversations,
    aura.data?.messages,
    aura.data?.attachments,
    aura.activeRun?.conversationId
  ])

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.canvas }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.lg, paddingBottom: spacing.xxxl }
      ]}
      showsVerticalScrollIndicator={false}
    >
      <AppText variant="title" accessibilityRole="header">
        History
      </AppText>

      {groups.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyBox}>
            <BrandMark size={44} />
            <AppText variant="subheading">No scans yet</AppText>
            <AppText variant="bodySmall" style={styles.emptyCopy}>
              Take a photo or scan your screen. Every result lands here, kept on this phone.
            </AppText>
          </View>
          <AppButton label="Scan photo" icon="scan-outline" variant="capture" onPress={onOpenAssistant} />
        </View>
      ) : (
        <View style={styles.groups}>
          {groups.map((group) => (
            <View key={group.label} style={styles.group}>
              <AppText variant="subheadStrong" style={styles.groupTitle}>
                {group.label}
              </AppText>
              {group.items.map((item, index) => {
                const incomplete = !item.result
                const preview = item.running
                  ? 'Reading this frame locally…'
                  : item.result?.content?.replace(/\s+/g, ' ') ?? 'Waiting for result'
                const meta = item.running
                  ? `Reading · ${formatRelativeShort(item.updatedAt)}`
                  : incomplete
                    ? `Incomplete · ${formatRelativeShort(item.updatedAt)}`
                    : formatRelativeShort(item.updatedAt)
                return (
                  <Reveal key={item.id} delay={Math.min(index, 5) * 32}>
                    <PressableScale
                      accessibilityRole="button"
                      accessibilityLabel={`Open result ${item.title}`}
                      onPress={() => onOpenSession(item.id)}
                      scaleTo={0.98}
                      style={styles.card}
                    >
                      {item.image?.localUri ? (
                        <Image
                          source={{ uri: item.image.localUri }}
                          style={styles.thumb}
                          resizeMode="cover"
                          accessibilityLabel={`Evidence photo for ${item.title}`}
                        />
                      ) : (
                        <View style={[styles.thumb, styles.thumbFallback]}>
                          <BrandMark size={30} />
                        </View>
                      )}
                      <View style={styles.copy}>
                        <AppText variant="cardTitle" numberOfLines={1}>
                          {item.title}
                        </AppText>
                        <AppText variant="bodySmall" numberOfLines={1}>
                          {preview}
                        </AppText>
                        <AppText
                          variant="meta"
                          style={item.running || incomplete ? { color: c.orangeSoft } : undefined}
                        >
                          {meta}
                        </AppText>
                      </View>
                    </PressableScale>
                  </Reveal>
                )
              })}
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    gap: 14
  },
  groups: {
    gap: 10
  },
  group: {
    gap: 10
  },
  groupTitle: {
    marginTop: spacing.xs,
    color: c.textMuted
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 10,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: c.rule,
    backgroundColor: c.paperRaised
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: c.surfaceRaised,
    flexShrink: 0
  },
  thumbFallback: {
    alignItems: 'center',
    justifyContent: 'center'
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 4
  },
  emptyState: {
    flexGrow: 1,
    gap: spacing.lg
  },
  emptyBox: {
    flexGrow: 1,
    minHeight: 260,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: c.ruleStrong,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: spacing.xl
  },
  emptyCopy: {
    textAlign: 'center',
    maxWidth: 280
  }
})
