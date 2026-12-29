import { useMemo } from 'react'
import { Image, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import { colors, fonts, radii, spacing } from '../theme'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { formatRelativeShort } from '../lib/format'
import { Icon } from '../components/icon'
import { BrandMark } from '../components/BrandMark'
import { AppText, ProgressBar } from '../components/ui'
import { PressableScale, Reveal } from '../components/motion'

const c = colors

export function AssistantScreen({
  aura,
  onStartSession,
  onOpenDevices,
  onOpenSession,
  orbActive,
  orbSupported,
  orbOverlayPermission,
  onOpenScreenOrb
}: {
  aura: AuraMobileController
  onStartSession: (capture: 'camera' | 'library') => void
  onOpenDevices: () => void
  onOpenSession: (conversationId: string) => void
  orbActive: boolean
  orbSupported: boolean
  orbOverlayPermission: boolean
  onOpenScreenOrb: () => void
}) {
  const insets = useSafeAreaInsets()
  const loading = aura.visionStatus?.phase === 'loading' || aura.visionStatus?.phase === 'checking'
  const waitingHandoffs = aura.handoffs.filter(
    (handoff) => handoff.status === 'available' || handoff.status === 'pending'
  ).length
  const signedIn = aura.auth.status === 'signed_in'

  let linkSummary: string
  if (!aura.syncConfigured) {
    linkSummary = 'Desktop link, not set up'
  } else if (!signedIn) {
    linkSummary = 'Desktop link, not signed in'
  } else if (waitingHandoffs > 0) {
    linkSummary = `Desktop link, ${waitingHandoffs} handoff${waitingHandoffs === 1 ? '' : 's'} waiting`
  } else {
    linkSummary = `Desktop link, signed in as ${aura.auth.email ?? 'your account'}`
  }

  const readyLabel = aura.visionReady ? 'On-device' : loading ? 'Preparing' : 'On demand'
  const readyA11y = `Local model ${aura.visionReady ? 'ready on-device' : loading ? 'preparing' : 'on demand'}`

  const recent = useMemo(
    () =>
      aura.conversations.slice(0, 3).map((conversation) => {
        const messages = (aura.data?.messages ?? []).filter(
          (message) => message.conversationId === conversation.id
        )
        const result = [...messages].reverse().find((message) => message.role === 'assistant') ?? null
        const image =
          (aura.data?.attachments ?? []).find(
            (attachment) =>
              attachment.conversationId === conversation.id && Boolean(attachment.localUri)
          ) ?? null
        const running = aura.activeRun?.conversationId === conversation.id
        return { conversation, result, image, running }
      }),
    [aura.conversations, aura.data?.messages, aura.data?.attachments, aura.activeRun]
  )

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.canvas }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.lg, paddingBottom: spacing.xxl }
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <BrandMark size={28} />
          <AppText variant="brand" accessibilityRole="header">
            LocalPilot Vision
          </AppText>
        </View>
        <View style={styles.statusPill} accessibilityLabel={readyA11y}>
          <Icon name="lock-closed-outline" size={13} color={c.cobalt} />
          <AppText variant="pill">{readyLabel}</AppText>
        </View>
      </View>

      {loading ? (
        <ProgressBar progress={aura.visionStatus?.progress} />
      ) : null}

      <AppText variant="title" accessibilityRole="header" style={styles.title}>
        Photo scanner
      </AppText>

      <View style={styles.actions}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Scan photo"
          onPress={() => onStartSession('camera')}
          scaleTo={0.92}
          style={styles.primaryButton}
        >
          <Icon name="scan-outline" size={22} color={c.onOrange} />
          <AppText variant="button" style={{ color: c.onOrange }}>
            Scan photo
          </AppText>
        </PressableScale>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Import from library"
          onPress={() => onStartSession('library')}
          scaleTo={0.96}
          style={styles.secondaryButton}
        >
          <Icon name="images-outline" size={20} color={c.text} />
          <AppText variant="rowTitle">Import from library</AppText>
        </PressableScale>
      </View>

      <View style={styles.card}>
        {Platform.OS === 'android' || orbSupported ? (
          <>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`Screen orb settings, ${orbActive ? 'on' : 'off'}${
                orbOverlayPermission ? '' : ', display permission needed'
              }`}
              onPress={onOpenScreenOrb}
              scaleTo={0.985}
              style={styles.row}
            >
              <View style={styles.rowIcon}>
                <Icon name="scan-circle-outline" size={22} color={c.cobalt} />
              </View>
              <AppText variant="rowTitle" style={styles.rowLabel}>
                Screen orb
              </AppText>
              <View
                style={[styles.toggle, orbActive ? styles.toggleOn : null]}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <View style={styles.toggleKnob} />
              </View>
            </PressableScale>
            <View style={styles.hairline} />
          </>
        ) : null}

        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={linkSummary}
          onPress={onOpenDevices}
          scaleTo={0.985}
          style={styles.row}
        >
          <View style={styles.rowIcon}>
            <Icon name="desktop-outline" size={22} color={c.cobalt} />
          </View>
          <AppText variant="rowTitle" style={styles.rowLabel}>
            Desktop link
          </AppText>
          {waitingHandoffs > 0 ? (
            <View style={styles.handoffPill}>
              <AppText variant="badge" style={{ color: c.onOrange }}>
                {waitingHandoffs > 9 ? '9+' : String(waitingHandoffs)}
              </AppText>
            </View>
          ) : null}
          <Icon name="chevron-forward" size={18} color={c.textFaint} />
        </PressableScale>
      </View>

      <View style={styles.recent}>
        <AppText variant="subheadStrong" style={styles.recentTitle}>
          Recent scans
        </AppText>
        {recent.length === 0 ? (
          <View style={styles.emptyBox}>
            <Icon name="scan-outline" size={28} color={c.textFaint} />
            <AppText variant="subhead" style={{ color: c.textFaint }}>
              No scans yet
            </AppText>
          </View>
        ) : (
          <View style={styles.recentList}>
            {recent.map((item, index) => {
              const incomplete = !item.result
              const preview = item.running
                ? 'Reading this frame locally…'
                : item.result?.content?.replace(/\s+/g, ' ') ?? 'Waiting for result'
              const meta = item.running
                ? `Reading · ${formatRelativeShort(item.conversation.updatedAt)}`
                : incomplete
                  ? `Incomplete · ${formatRelativeShort(item.conversation.updatedAt)}`
                  : formatRelativeShort(item.conversation.updatedAt)
              return (
                <Reveal key={item.conversation.id} delay={Math.min(index, 3) * 30}>
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${item.conversation.title}`}
                    onPress={() => onOpenSession(item.conversation.id)}
                    scaleTo={0.98}
                    style={styles.recentCard}
                  >
                    {item.image?.localUri ? (
                      <Image
                        source={{ uri: item.image.localUri }}
                        style={styles.recentThumb}
                        resizeMode="cover"
                        accessibilityLabel={`Evidence photo for ${item.conversation.title}`}
                      />
                    ) : (
                      <View style={[styles.recentThumb, styles.recentThumbFallback]}>
                        <BrandMark size={28} />
                      </View>
                    )}
                    <View style={styles.recentCopy}>
                      <AppText variant="cardTitle" numberOfLines={1}>
                        {item.conversation.title}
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
        )}
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    gap: 14
  },
  header: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minWidth: 0
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: radii.full,
    backgroundColor: c.surfaceRaised
  },
  title: {
    marginTop: spacing.sm
  },
  actions: {
    gap: 10
  },
  primaryButton: {
    height: 56,
    borderRadius: 14,
    backgroundColor: c.orange,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10
  },
  secondaryButton: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    backgroundColor: c.paperRaised,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10
  },
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: c.rule,
    backgroundColor: c.paperRaised,
    overflow: 'hidden'
  },
  row: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: spacing.lg
  },
  rowIcon: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center'
  },
  rowLabel: {
    flex: 1,
    minWidth: 0
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: c.rule,
    marginLeft: 54
  },
  toggle: {
    width: 42,
    height: 24,
    borderRadius: radii.full,
    padding: 3,
    backgroundColor: c.trackOff,
    justifyContent: 'center',
    alignItems: 'flex-start'
  },
  toggleOn: {
    backgroundColor: c.orange,
    alignItems: 'flex-end'
  },
  toggleKnob: {
    width: 18,
    height: 18,
    borderRadius: radii.full,
    backgroundColor: c.toggleThumb
  },
  handoffPill: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: radii.full,
    backgroundColor: c.orange,
    alignItems: 'center',
    justifyContent: 'center'
  },
  recent: {
    flexGrow: 1,
    gap: 10,
    marginTop: 6
  },
  recentTitle: {
    fontFamily: fonts.bodySemiBold
  },
  emptyBox: {
    flexGrow: 1,
    minHeight: 220,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: c.ruleStrong,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10
  },
  recentList: {
    gap: 10
  },
  recentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 10,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: c.rule,
    backgroundColor: c.paperRaised
  },
  recentThumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: c.surfaceRaised
  },
  recentThumbFallback: {
    alignItems: 'center',
    justifyContent: 'center'
  },
  recentCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3
  }
})
