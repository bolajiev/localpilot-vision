import { useMemo, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CAPABILITIES, CAPABILITY_ORDER, isAuraError } from '@aura/core'
import type { CapabilityPreset, Handoff } from '@aura/schemas'
import { colors, layout, radii, spacing } from '../theme'
import { formatRelative } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { Icon } from '../components/icon'
import {
  AppButton,
  AppText,
  Banner,
  Group,
  Row,
  ScreenHeader,
  SectionHeader,
  Separator,
  presetIcon
} from '../components/ui'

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
  onOpenSettings,
  onStartConversation
}: {
  aura: AuraMobileController
  onOpenConversation: (conversationId: string) => void
  onOpenDevices: () => void
  onOpenSettings: () => void
  onStartConversation: (preset: CapabilityPreset) => void
}) {
  const insets = useSafeAreaInsets()
  const [openingHandoffId, setOpeningHandoffId] = useState<string | null>(null)
  const [pulling, setPulling] = useState(false)

  const messageCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const message of aura.data?.messages ?? []) {
      counts[message.conversationId] = (counts[message.conversationId] ?? 0) + 1
    }
    return counts
  }, [aura.data?.messages])

  const conversationTitle = useMemo(() => {
    const map: Record<string, string> = {}
    for (const conversation of aura.data?.conversations ?? []) map[conversation.id] = conversation.title
    return map
  }, [aura.data?.conversations])

  const incoming = aura.handoffs.filter((handoff) => handoff.status !== 'revoked')

  const pull = async () => {
    setPulling(true)
    try {
      await aura.pullRemote(false)
    } finally {
      setPulling(false)
    }
  }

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

  const signedIn = aura.auth.status === 'signed_in'
  const syncOn = Boolean(aura.data?.settings.syncEnabled)

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.sm },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <ScreenHeader
        title="Chats"
        trailing={
          <AppButton
            label="New"
            icon="add-outline"
            size="sm"
            accessibilityLabel="New conversation"
            onPress={() => onStartConversation('understand')}
          />
        }
      />

      {!aura.syncConfigured ? (
        <Banner
          tone="info"
          title="Local-only mode"
          message="Analysis works fully on this phone. Set up optional sync to hand conversations to your desktop."
          actionLabel="Set up"
          onAction={onOpenDevices}
        />
      ) : !signedIn ? (
        <Banner
          tone="info"
          title="Sync is optional"
          message="Sign in with the same account on both devices to sync conversation text and send handoffs."
          actionLabel="Sign in"
          onAction={onOpenDevices}
        />
      ) : !syncOn ? (
        <Banner
          tone="warning"
          title="Sync is turned off"
          message="You are signed in, but conversation text is staying on this phone until you turn sync back on."
          actionLabel="Settings"
          onAction={onOpenSettings}
        />
      ) : (
        <View style={styles.syncedRow}>
          <Icon name="cloud-done-outline" size={16} color={c.local} />
          <AppText variant="footnote" style={{ flex: 1 }} numberOfLines={1}>
            Synced as {aura.auth.email ?? 'your account'} · images stay local
          </AppText>
        </View>
      )}

      {signedIn && incoming.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader
            title="Handoffs for you"
            trailing={
              <AppButton label="View all" variant="ghost" size="sm" onPress={onOpenDevices} />
            }
          />
          <Group>
            {incoming.slice(0, 3).map((handoff, index) => {
              const title = conversationTitle[handoff.conversationId] ?? 'Conversation from another device'
              const busy = openingHandoffId === handoff.id
              const shared = handoff.attachmentIdsShared.length
              return (
                <View key={handoff.id}>
                  {index > 0 ? <Separator inset={60} /> : null}
                  <Row
                    onPress={() => void openHandoff(handoff)}
                    disabled={openingHandoffId !== null}
                    accessibilityLabel={`Open handoff ${title}`}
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
                        {formatRelative(handoff.createdAt)} · {shared > 0 ? `${shared} shared image${shared === 1 ? '' : 's'}` : 'Text only'}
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

      <View style={{ gap: spacing.sm }}>
        <SectionHeader
          title="Conversations"
          trailing={
            signedIn && syncOn ? (
              <AppButton
                label={pulling ? 'Syncing…' : 'Sync'}
                icon="refresh-outline"
                variant="ghost"
                size="sm"
                loading={pulling}
                accessibilityLabel="Pull conversations from your account"
                onPress={() => void pull()}
              />
            ) : undefined
          }
        />

        {aura.conversations.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyMark}>
              <Icon name="chatbubble-ellipses-outline" size={26} color={c.text} />
            </View>
            <AppText variant="heading" style={{ textAlign: 'center' }}>
              Start with an image
            </AppText>
            <AppText variant="callout" style={{ textAlign: 'center', maxWidth: 300 }}>
              Pick a mode, add a photo or screenshot, and ask a question. AURA answers locally with VisionPsy2-850M.
            </AppText>
            <View style={{ alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.md }}>
              <SectionHeader title="Choose a mode" style={{ paddingHorizontal: 0 }} />
              <Group>
                {CAPABILITY_ORDER.map((preset, index) => {
                  const capability = CAPABILITIES[preset]
                  return (
                    <View key={preset}>
                      {index > 0 ? <Separator inset={60} /> : null}
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`New ${capability.label} conversation`}
                        onPress={() => onStartConversation(preset)}
                        style={({ pressed }) => [styles.modeRow, pressed && { backgroundColor: c.surfacePressed }]}
                      >
                        <View style={styles.leadingMark}>
                          <Icon name={presetIcon(preset)} size={19} color={c.text} />
                        </View>
                        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                          <AppText variant="headline">{capability.label}</AppText>
                          <AppText variant="subhead" numberOfLines={1}>
                            {capability.tagline}
                          </AppText>
                        </View>
                        <Icon name="chevron-forward" size={17} color={c.textFaint} />
                      </Pressable>
                    </View>
                  )
                })}
              </Group>
            </View>
          </View>
        ) : (
          <Group>
            {aura.conversations.map((conversation, index) => {
              const running = aura.activeRun?.conversationId === conversation.id
              const count = messageCounts[conversation.id] ?? 0
              const preset = CAPABILITIES[conversation.activePreset]
              return (
                <View key={conversation.id}>
                  {index > 0 ? <Separator inset={60} /> : null}
                  <Row
                    onPress={() => onOpenConversation(conversation.id)}
                    accessibilityLabel={`Open conversation ${conversation.title}`}
                  >
                    <View style={styles.leadingMark}>
                      <Icon name={presetIcon(conversation.activePreset)} size={19} color={c.text} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                      <AppText variant="headline" numberOfLines={1}>
                        {conversation.title}
                      </AppText>
                      <AppText variant="footnote" numberOfLines={1}>
                        {preset.label} · {count} message{count === 1 ? '' : 's'} · {formatRelative(conversation.updatedAt)}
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
      </View>

      {aura.syncError ? (
        <Banner
          tone="danger"
          title="Sync needs attention"
          message={aura.syncError}
          actionLabel="Retry"
          onAction={() => void pull()}
          busy={pulling}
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
  syncedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
    marginTop: -spacing.sm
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
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    gap: spacing.sm
  },
  emptyMark: {
    width: 56,
    height: 56,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    marginBottom: spacing.xs
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 60
  },
  runningTag: { width: 20, alignItems: 'center' }
})
