import { useMemo, useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import { isAuraError } from '@aura/core'
import type { CapabilityPreset, Handoff } from '@aura/schemas'
import { colors, layout, radii, spacing } from '../theme'
import { formatRelative } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { Icon } from '../components/icon'
import { AppButton, AppText, Banner, Group, Row, ScreenHeader, Separator } from '../components/ui'

const c = colors

function handoffError(error: unknown): string {
  if (isAuraError(error)) return error.userMessage
  if (error instanceof Error) return error.message
  return 'Could not open that handoff.'
}

export function ChatsScreen({
  aura,
  onOpenConversation,
  onOpenDevices,
  onStartConversation
}: {
  aura: AuraMobileController
  onOpenConversation: (conversationId: string) => void
  onOpenDevices: () => void
  onStartConversation: (preset: CapabilityPreset) => void
}) {
  const insets = useSafeAreaInsets()
  const [openingHandoffId, setOpeningHandoffId] = useState<string | null>(null)

  const conversationTitle = useMemo(() => {
    const map: Record<string, string> = {}
    for (const conversation of aura.data?.conversations ?? []) map[conversation.id] = conversation.title
    return map
  }, [aura.data?.conversations])

  const incoming = aura.handoffs.filter((handoff) => handoff.status !== 'revoked')

  const openHandoff = async (handoff: Handoff) => {
    if (openingHandoffId) return
    setOpeningHandoffId(handoff.id)
    try {
      const conversationId = await aura.openHandoff(handoff)
      onOpenConversation(conversationId)
    } catch (error) {
      aura.pushToast('error', handoffError(error))
    } finally {
      setOpeningHandoffId(null)
    }
  }

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.sm }
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <ScreenHeader
        title="Chats"
        trailing={
          aura.conversations.length > 0 ? (
            <AppButton
              label="New chat"
              icon="add-outline"
              size="sm"
              accessibilityLabel="New chat"
              onPress={() => onStartConversation('understand')}
            />
          ) : undefined
        }
      />

      {incoming.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <View style={styles.sectionRow}>
            <AppText variant="calloutStrong">Sent to you</AppText>
            <AppButton label="Devices" variant="ghost" size="sm" onPress={onOpenDevices} />
          </View>
          <Group>
            {incoming.slice(0, 3).map((handoff, index) => {
              const title = conversationTitle[handoff.conversationId] ?? 'Chat from another device'
              const busy = openingHandoffId === handoff.id
              return (
                <View key={handoff.id}>
                  {index > 0 ? <Separator inset={60} /> : null}
                  <Row
                    onPress={() => void openHandoff(handoff)}
                    disabled={openingHandoffId !== null}
                    accessibilityLabel={`Open ${title}`}
                    accessibilityState={{ busy }}
                  >
                    <View style={styles.leadingMark}>
                      <Icon
                        name={handoff.status === 'opened' ? 'mail-open-outline' : 'mail-unread-outline'}
                        size={19}
                        color={handoff.status === 'opened' ? c.textMuted : c.text}
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                      <AppText variant="headline" numberOfLines={1}>
                        {title}
                      </AppText>
                      <AppText variant="footnote" numberOfLines={1}>
                        {formatRelative(handoff.createdAt)}
                      </AppText>
                    </View>
                    {busy ? (
                      <ActivityIndicator size="small" color={c.textMuted} />
                    ) : (
                      <Icon name="chevron-forward" size={17} color={c.textFaint} />
                    )}
                  </Row>
                </View>
              )
            })}
          </Group>
        </View>
      ) : null}

      {aura.conversations.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyMark}>
            <Icon name="images-outline" size={30} color={c.text} />
          </View>
          <AppText variant="heading" style={{ textAlign: 'center' }}>
            Ask about a photo
          </AppText>
          <AppText variant="callout" style={{ textAlign: 'center', maxWidth: 290 }}>
            Pick a photo, screenshot or document and get a simple answer.
          </AppText>
          <AppButton
            label="Start a chat"
            icon="add-outline"
            onPress={() => onStartConversation('understand')}
            style={{ marginTop: spacing.sm }}
          />
        </View>
      ) : (
        <Group>
          {aura.conversations.map((conversation, index) => {
            const running = aura.activeRun?.conversationId === conversation.id
            return (
              <View key={conversation.id}>
                {index > 0 ? <Separator inset={spacing.lg} /> : null}
                <Row
                  onPress={() => onOpenConversation(conversation.id)}
                  accessibilityLabel={`Open chat ${conversation.title}`}
                >
                  <View style={styles.leadingMark}>
                    <Icon name="chatbubble-outline" size={18} color={c.textMuted} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                    <AppText variant="headline" numberOfLines={1}>
                      {conversation.title}
                    </AppText>
                    <AppText variant="footnote" numberOfLines={1}>
                      {formatRelative(conversation.updatedAt)}
                    </AppText>
                  </View>
                  {running ? (
                    <View style={styles.runningTag}>
                      <ActivityIndicator size="small" color={c.textMuted} />
                    </View>
                  ) : (
                    <Icon name="chevron-forward" size={17} color={c.textFaint} />
                  )}
                </Row>
              </View>
            )
          })}
        </Group>
      )}

      {aura.syncError ? (
        <Banner
          tone="danger"
          title="Sync needs attention"
          message={aura.syncError}
          actionLabel="Devices"
          onAction={onOpenDevices}
        />
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screen,
    paddingBottom: spacing.xxl,
    gap: spacing.xl
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    minHeight: spacing.xxxl
  },
  leadingMark: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: spacing.huge,
    paddingBottom: spacing.xl,
    gap: spacing.sm
  },
  emptyMark: {
    width: 72,
    height: 72,
    borderRadius: radii.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    marginBottom: spacing.xs
  },
  runningTag: { width: spacing.xl, alignItems: 'center' }
})
