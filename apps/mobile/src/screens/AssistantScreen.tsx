import { useMemo, useState } from 'react'
import { Image, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import type { Attachment, CapabilityPreset, Message } from '@aura/schemas'
import { colors, layout, radii, spacing } from '../theme'
import { formatRelative } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { Icon } from '../components/icon'
import { AppButton, AppText, Group, PresetBar, Row, Separator } from '../components/ui'

const c = colors

export function AssistantScreen({
  aura,
  onStartSession,
  onOpenSession,
  onOpenHistory,
  onOpenDevices,
  orbActive,
  orbSupported,
  orbOverlayPermission,
  onOpenScreenOrb
}: {
  aura: AuraMobileController
  onStartSession: (preset: CapabilityPreset, capture: 'camera' | 'library') => void
  onOpenSession: (conversationId: string) => void
  onOpenHistory: () => void
  onOpenDevices: () => void
  orbActive: boolean
  orbSupported: boolean
  orbOverlayPermission: boolean
  onOpenScreenOrb: () => void
}) {
  const insets = useSafeAreaInsets()
  const [preset, setPreset] = useState<CapabilityPreset>('understand')
  const loading = aura.visionStatus?.phase === 'loading' || aura.visionStatus?.phase === 'checking'
  const recent = aura.conversations.slice(0, 3)
  const waitingHandoffs = aura.handoffs.filter(
    (handoff) => handoff.status === 'available' || handoff.status === 'pending'
  ).length
  const signedIn = aura.auth.status === 'signed_in'

  const summaries = useMemo(() => {
    const byConversation = new Map<string, { result: Message | null; image: Attachment | null }>()
    for (const conversation of recent) {
      const messages = (aura.data?.messages ?? []).filter(
        (message) => message.conversationId === conversation.id
      )
      const result = [...messages].reverse().find((message) => message.role === 'assistant') ?? null
      const image =
        (aura.data?.attachments ?? []).find(
          (attachment) => attachment.conversationId === conversation.id && Boolean(attachment.localUri)
        ) ?? null
      byConversation.set(conversation.id, { result, image })
    }
    return byConversation
  }, [aura.data?.attachments, aura.data?.messages, recent])

  let linkText: string
  let linkAction: string
  if (!aura.syncConfigured) {
    linkText = 'Link your desktop to send sessions and receive handoffs.'
    linkAction = 'Set up'
  } else if (!signedIn) {
    linkText = 'Sign in to pair this phone with your desktop.'
    linkAction = 'Sign in'
  } else if (waitingHandoffs > 0) {
    linkText = `${waitingHandoffs} handoff${waitingHandoffs === 1 ? '' : 's'} waiting from your desktop.`
    linkAction = 'Open'
  } else {
    linkText = `Signed in as ${aura.auth.email ?? 'your account'} · pair your desktop with one QR scan.`
    linkAction = 'Link desktop'
  }

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.md, paddingBottom: spacing.xxl }
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topRow}>
        <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
          <AppText variant="caption" tone="secondary" style={styles.kicker}>
            LocalPilot Vision
          </AppText>
          <AppText variant="title" accessibilityRole="header">
            Assistant
          </AppText>
        </View>
        <View style={styles.statusPill} accessibilityLabel={`Local model ${aura.visionReady ? 'ready' : loading ? 'preparing' : 'on demand'}`}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: aura.visionReady ? c.local : loading ? c.warning : c.textFaint }
            ]}
          />
          <AppText variant="caption" tone="secondary" style={styles.statusText}>
            {aura.visionReady ? 'READY' : loading ? 'PREPARING' : 'LOCAL'}
          </AppText>
        </View>
      </View>

      <View style={styles.capturePanel}>
        <View style={styles.captureHead}>
          <View style={styles.captureMark}>
            <Icon name="scan-outline" size={24} color={c.text} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: spacing.xs }}>
            <AppText variant="heading">Understand anything you see.</AppText>
            <AppText variant="callout">
              Take a photo or choose an image. Get a clear, private result on this phone.
            </AppText>
          </View>
        </View>

        <View style={styles.presetBlock}>
          <AppText variant="footnote" tone="secondary">
            What are you capturing?
          </AppText>
          <PresetBar value={preset} onChange={setPreset} />
        </View>

        <View style={styles.captureActions}>
          <AppButton
            label="Take photo"
            icon="camera-outline"
            onPress={() => onStartSession(preset, 'camera')}
            style={{ flex: 1 }}
          />
          <AppButton
            label="Choose image"
            icon="images-outline"
            variant="secondary"
            onPress={() => onStartSession(preset, 'library')}
            style={{ flex: 1 }}
          />
        </View>
      </View>

      {Platform.OS === 'android' || orbSupported ? (
        <View style={styles.orbPanel}>
          <View style={[styles.orbMark, orbActive ? styles.orbMarkActive : null]}>
            <View style={styles.orbMarkRing}>
              <Icon name="scan-outline" size={20} color={c.text} />
            </View>
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
            <View style={styles.orbTitleRow}>
              <AppText variant="headline">Screen orb</AppText>
              {orbActive ? (
                <AppText variant="caption" tone="secondary" style={styles.orbStatus}>
                  ON
                </AppText>
              ) : null}
            </View>
            <AppText variant="footnote">
              {orbActive
                ? 'Tap the floating orb over any app to explain that screen.'
                : orbSupported
                  ? 'Scan other apps with one tap using a floating button.'
                  : 'Available in the latest Android app build.'}
            </AppText>
          </View>
          <AppButton
            label={orbActive ? 'On' : orbOverlayPermission ? 'Turn on' : 'Set up'}
            variant="secondary"
            size="sm"
            onPress={onOpenScreenOrb}
          />
        </View>
      ) : null}

      <View style={styles.linkPanel}>
        <View style={styles.linkMark}>
          <Icon name="desktop-outline" size={19} color={c.text} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
          <AppText variant="headline">Desktop link</AppText>
          <AppText variant="footnote">{linkText}</AppText>
        </View>
        <AppButton label={linkAction} variant="secondary" size="sm" onPress={onOpenDevices} />
      </View>

      <View style={{ gap: spacing.sm }}>
        <View style={styles.sectionRow}>
          <AppText variant="headline">Recent results</AppText>
          {recent.length > 0 ? (
            <AppButton label="History" variant="ghost" size="sm" onPress={onOpenHistory} />
          ) : null}
        </View>

        {recent.length === 0 ? (
          <View style={styles.emptyResults}>
            <View style={styles.emptyMark}>
              <Icon name="file-tray-outline" size={20} color={c.textMuted} />
            </View>
            <View style={{ flex: 1, gap: spacing.xxs }}>
              <AppText variant="calloutStrong">No results yet</AppText>
              <AppText variant="footnote">Your captures and results will be saved here on this phone.</AppText>
            </View>
          </View>
        ) : (
          <Group>
            {recent.map((conversation, index) => {
              const summary = summaries.get(conversation.id)
              const thumbnail = summary?.image?.localUri
              return (
                <View key={conversation.id}>
                  {index > 0 ? <Separator inset={spacing.lg + 42 + spacing.md} /> : null}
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
                        <Icon name="image-outline" size={18} color={c.textMuted} />
                      </View>
                    )}
                    <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                      <AppText variant="headline" numberOfLines={1}>
                        {conversation.title}
                      </AppText>
                      <AppText variant="footnote" numberOfLines={1}>
                        {summary?.result?.content?.replace(/\s+/g, ' ') ?? 'Analysis in progress'}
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
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screen,
    gap: spacing.xl
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md
  },
  kicker: { letterSpacing: 0.8, textTransform: 'uppercase' },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    backgroundColor: c.surface
  },
  statusDot: { width: 7, height: 7, borderRadius: radii.full },
  statusText: { letterSpacing: 0.6 },
  capturePanel: {
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    backgroundColor: c.surface
  },
  captureHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md
  },
  captureMark: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle
  },
  presetBlock: { gap: spacing.sm },
  captureActions: { flexDirection: 'row', gap: spacing.sm },
  orbPanel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    backgroundColor: c.surface
  },
  orbMark: {
    width: 46,
    height: 46,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceSunken,
    borderWidth: 1,
    borderColor: c.borderStrong
  },
  orbMarkActive: {
    borderColor: c.text,
    backgroundColor: c.surfaceRaised
  },
  orbMarkRing: {
    width: 32,
    height: 32,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: c.borderSubtle
  },
  orbTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  orbStatus: {
    letterSpacing: 0.6,
    color: c.text
  },
  linkPanel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    backgroundColor: c.surfaceSunken
  },
  linkMark: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: spacing.xxxl,
    paddingHorizontal: spacing.xs
  },
  emptyResults: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    backgroundColor: c.surface
  },
  emptyMark: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised
  },
  thumb: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    backgroundColor: c.surfaceRaised
  },
  thumbFallback: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised
  }
})
