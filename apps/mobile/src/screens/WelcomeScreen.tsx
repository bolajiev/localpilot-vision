import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import type { CapabilityPreset } from '@aura/schemas'
import { colors, radii, spacing } from '../theme'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { Icon } from '../components/icon'
import { AppButton, AppText } from '../components/ui'

const c = colors

export function WelcomeScreen({
  onStart
}: {
  aura: AuraMobileController
  onStart: (preset: CapabilityPreset) => void
}) {
  const insets = useSafeAreaInsets()
  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg }
      ]}
    >
      <View style={styles.brandRow}>
        <View style={styles.brandMark}>
          <Icon name="aperture-outline" size={22} color={c.accent} />
        </View>
        <AppText variant="subheading" style={styles.brandName}>
          LocalPilot Vision
        </AppText>
      </View>

      <View style={styles.hero}>
        <View style={styles.heroMark}>
          <Icon name="images-outline" size={34} color={c.text} />
        </View>
        <AppText variant="display" style={styles.title}>
          Understand anything you see.
        </AppText>
        <AppText variant="body" tone="secondary" style={styles.subtitle}>
          Take a photo or choose an image. Get a clear result on this phone, privately.
        </AppText>
      </View>

      <View style={styles.footer}>
        <AppButton label="Start with a photo" icon="camera-outline" onPress={() => onStart('understand')} />
        <View style={styles.privacyRow}>
          <Icon name="lock-closed-outline" size={14} color={c.textFaint} />
          <AppText variant="footnote" style={{ textAlign: 'center' }}>
            Works on this phone. Your photos stay private.
          </AppText>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: c.canvas,
    paddingHorizontal: spacing.xxl,
    justifyContent: 'space-between'
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.accentMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderAccent
  },
  brandName: { letterSpacing: 0.2, fontWeight: '700' },
  hero: { alignItems: 'center', gap: spacing.md },
  heroMark: {
    width: 76,
    height: 76,
    borderRadius: radii.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    marginBottom: spacing.sm
  },
  title: { textAlign: 'center' },
  subtitle: { textAlign: 'center', maxWidth: 300 },
  footer: { gap: spacing.md },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs
  }
})
