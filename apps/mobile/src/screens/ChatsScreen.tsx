import { useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { CAPABILITIES, CAPABILITY_ORDER, isAuraError } from '@aura/core'
import type { CapabilityPreset, Handoff } from '@aura/schemas'
import { theme } from '../theme'
import { formatRelative } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { AppButton, Badge, Banner, Card, SectionTitle } from '../components/ui'

const c = theme.colors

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
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {!aura.syncConfigured ? (
        <Banner
          tone="info"
          title="Local-only mode"
          message="Analysis works fully on this phone. Set up optional sync in Devices to hand conversations to your desktop."
          actionLabel="Devices"
          onAction={onOpenDevices}
        />
      ) : !signedIn ? (
        <Banner
          tone="info"
          title="Sync is optional"
          message="Sign in with your account on both devices to sync conversation text and send handoffs."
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
        <Banner
          tone="success"
          title={`Synced as ${aura.auth.email ?? 'your account'}`}
          message="Conversation text mirrors to your account. Images stay on the phone that has them unless you share them."
        />
      )}

      {signedIn && incoming.length > 0 ? (
        <View style={{ gap: 8 }}>
          <SectionTitle
            title="Handoffs for you"
            subtitle="Conversations sent from your other devices."
            right={<Badge label={`${incoming.length} NEW`} tone="accent" />}
          />
          {incoming.slice(0, 3).map((handoff) => (
            <Card key={handoff.id} tone="canvas" style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Text style={styles.handoffTitle} numberOfLines={1}>
                  {conversationTitle[handoff.conversationId] ?? 'Conversation from another device'}
                </Text>
                <Badge
                  label={handoff.status === 'opened' ? 'OPENED' : 'READY'}
                  tone={handoff.status === 'opened' ? 'muted' : 'accent'}
                />
              </View>
              <Text style={styles.handoffSub}>
                {formatRelative(handoff.createdAt)}
                {handoff.attachmentIdsShared.length > 0
                  ? ` · ${handoff.attachmentIdsShared.length} shared image(s) you can download`
                  : ' · text only'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <AppButton
                  label="Open conversation"
                  small
                  loading={openingHandoffId === handoff.id}
                  disabled={openingHandoffId !== null}
                  onPress={() => void openHandoff(handoff)}
                />
                <AppButton label="All handoffs" small variant="ghost" onPress={onOpenDevices} />
              </View>
            </Card>
          ))}
        </View>
      ) : null}

      <View style={{ gap: 10 }}>
        <SectionTitle
          title="Conversations"
          subtitle="Your local chats on this phone."
          right={
            signedIn && syncOn ? (
              <AppButton label={pulling ? 'Pulling…' : 'Pull'} variant="secondary" small loading={pulling} onPress={() => void pull()} />
            ) : undefined
          }
        />
        <AppButton label="+ New conversation" onPress={() => onStartConversation('understand')} />

        {aura.conversations.length === 0 ? (
          <Card style={{ gap: 10 }}>
            <Text style={styles.emptyTitle}>Start with an image or screenshot</Text>
            <Text style={styles.emptyText}>
              Pick a mode, add a photo or screenshot, and ask a question. AURA answers locally with VisionPsy2-850M.
              Follow-up questions reuse the last image in the conversation.
            </Text>
            <View style={{ gap: 8, marginTop: 2 }}>
              {CAPABILITY_ORDER.map((preset) => {
                const capability = CAPABILITIES[preset]
                return (
                  <Pressable
                    key={preset}
                    accessibilityRole="button"
                    accessibilityLabel={`New ${capability.label} conversation`}
                    onPress={() => onStartConversation(preset)}
                    style={({ pressed }) => [styles.emptyPreset, pressed && { borderColor: c.accent }]}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.emptyPresetTitle}>{capability.label}</Text>
                      <Text style={styles.emptyPresetSub}>{capability.tagline}</Text>
                    </View>
                    <Text style={{ color: c.accent, fontSize: 18, fontWeight: '600' }}>›</Text>
                  </Pressable>
                )
              })}
            </View>
          </Card>
        ) : (
          <View style={{ gap: 8 }}>
            {aura.conversations.map((conversation) => {
              const running = aura.activeRun?.conversationId === conversation.id
              const count = messageCounts[conversation.id] ?? 0
              return (
                <Pressable
                  key={conversation.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Open conversation ${conversation.title}`}
                  onPress={() => onOpenConversation(conversation.id)}
                  style={({ pressed }) => [styles.convRow, pressed && { backgroundColor: c.surfaceRaised }]}
                >
                  <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                    <Text style={styles.convTitle} numberOfLines={1}>
                      {conversation.title}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Badge label={CAPABILITIES[conversation.activePreset].label.toUpperCase()} tone="muted" />
                      <Text style={styles.convMeta}>
                        {count} message{count === 1 ? '' : 's'} · {formatRelative(conversation.updatedAt)}
                      </Text>
                    </View>
                  </View>
                  {running ? <Badge label="ANALYSING" tone="local" /> : null}
                  <Text style={{ color: c.textFaint, fontSize: 20 }}>›</Text>
                </Pressable>
              )
            })}
          </View>
        )}
      </View>

      {aura.syncError ? (
        <Banner tone="danger" title="Sync needs attention" message={aura.syncError} actionLabel="Retry pull" onAction={() => void pull()} busy={pulling} />
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 36, gap: 20 },
  handoffTitle: { color: c.text, fontSize: 14.5, fontWeight: '700', flexShrink: 1 },
  handoffSub: { color: c.textMuted, fontSize: 12.5, lineHeight: 18 },
  emptyTitle: { color: c.text, fontSize: 17, fontWeight: '700' },
  emptyText: { color: c.textMuted, fontSize: 13.5, lineHeight: 20 },
  emptyPreset: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.canvas
  },
  emptyPresetTitle: { color: c.text, fontSize: 14, fontWeight: '700' },
  emptyPresetSub: { color: c.textMuted, fontSize: 12.5, marginTop: 1 },
  convRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: c.surface,
    borderColor: c.border,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14
  },
  convTitle: { color: c.text, fontSize: 15, fontWeight: '600' },
  convMeta: { color: c.textFaint, fontSize: 11.5 }
})
