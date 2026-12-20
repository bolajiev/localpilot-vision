import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import { colors, radii, spacing } from '../theme'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { Icon } from '../components/icon'
import { AppText } from '../components/ui'

const c = colors

export function AssistantScreen({
  aura,
  onStartSession,
  onOpenDevices,
  orbActive,
  orbSupported,
  orbOverlayPermission,
  onOpenScreenOrb
}: {
  aura: AuraMobileController
  onStartSession: (capture: 'camera' | 'library') => void
  onOpenDevices: () => void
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
    linkText = `Signed in as ${aura.auth.email ?? 'your account'} · pair with one QR scan.`
    linkAction = 'Link'
  }

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.lg, paddingBottom: spacing.xxxl }
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topRow}>
        <AppText variant="caption" tone="secondary" style={styles.kicker}>
          LocalPilot Vision
        </AppText>
        <View
          style={styles.status}
          accessibilityLabel={`Local model ${aura.visionReady ? 'ready' : loading ? 'preparing' : 'on demand'}`}
        >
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

      <View style={styles.hero}>
        <AppText variant="display" accessibilityRole="header">
          What do you see?
        </AppText>
        <AppText variant="body" tone="secondary" style={styles.heroCopy}>
          Snap it, pick it, or scan any screen. Explained privately on this phone.
        </AppText>
      </View>

      <View style={styles.captureStage}>
        <View style={styles.captureHalo}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Take photo"
            onPress={() => onStartSession('camera')}
            style={({ pressed }) => [styles.captureButton, pressed && styles.captureButtonPressed]}
          >
            <Icon name="camera-outline" size={38} color={c.onAccent} />
          </Pressable>
        </View>
        <AppText variant="headline" style={styles.captureLabel}>
          Take photo
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Choose from library"
          hitSlop={8}
          onPress={() => onStartSession('library')}
          style={({ pressed }) => [styles.secondaryAction, pressed && { opacity: 0.6 }]}
        >
          <Icon name="images-outline" size={17} color={c.textMuted} />
          <AppText variant="calloutStrong" tone="secondary">
            Choose from library
          </AppText>
        </Pressable>
      </View>

      <View style={styles.rows}>
        {Platform.OS === 'android' || orbSupported ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Screen orb${orbActive ? ', on' : ''}`}
              onPress={onOpenScreenOrb}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <View style={[styles.orbGlyph, orbActive ? styles.orbGlyphActive : null]}>
                <View style={[styles.orbGlyphRing, orbActive ? styles.orbGlyphRingActive : null]}>
                  <Icon name="scan-outline" size={18} color={c.text} />
                </View>
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                <AppText variant="headline">Screen orb</AppText>
                <AppText variant="footnote">
                  {orbActive
                    ? 'On · tap it over any app for a pop-up answer.'
                    : orbSupported
                      ? 'One floating button. Answers appear right over any app.'
                      : 'Available in the latest Android app build.'}
                </AppText>
              </View>
              <AppText variant="calloutStrong" tone={orbActive ? 'primary' : 'secondary'}>
                {orbActive ? 'On' : orbOverlayPermission ? 'Turn on' : 'Set up'}
              </AppText>
            </Pressable>
            <View style={styles.hairline} />
          </>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Desktop link. ${linkText}`}
          onPress={onOpenDevices}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
        >
          <View style={styles.plainIcon}>
            <Icon name="desktop-outline" size={22} color={c.textMuted} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
            <AppText variant="headline">Desktop link</AppText>
            <AppText variant="footnote">{linkText}</AppText>
          </View>
          <AppText variant="calloutStrong" tone="secondary">
            {linkAction}
          </AppText>
        </Pressable>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.xxl,
    gap: spacing.xxl
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md
  },
  kicker: { letterSpacing: 1, textTransform: 'uppercase' },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs
  },
  statusDot: { width: 6, height: 6, borderRadius: radii.full },
  statusText: { letterSpacing: 0.8 },
  hero: { gap: spacing.sm, marginTop: spacing.lg },
  heroCopy: { maxWidth: 310 },
  captureStage: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md
  },
  captureHalo: {
    width: 164,
    height: 164,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle
  },
  captureButton: {
    width: 128,
    height: 128,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.accent
  },
  captureButtonPressed: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  captureLabel: { letterSpacing: -0.1, marginTop: spacing.xs },
  secondaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md
  },
  rows: { marginTop: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.lg
  },
  rowPressed: { backgroundColor: c.surface },
  orbGlyph: {
    width: 42,
    height: 42,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceSunken,
    borderWidth: 1,
    borderColor: c.borderStrong
  },
  orbGlyphActive: {
    borderColor: c.text,
    backgroundColor: c.surfaceRaised
  },
  orbGlyphRing: {
    width: 28,
    height: 28,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: c.borderSubtle
  },
  orbGlyphRingActive: { borderColor: c.text },
  plainIcon: {
    width: 42,
    alignItems: 'center',
    justifyContent: 'center'
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: c.borderSubtle,
    marginHorizontal: spacing.xs
  }
})
