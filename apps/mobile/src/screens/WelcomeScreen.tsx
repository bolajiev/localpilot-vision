import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import { colors, radii, spacing } from '../theme'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { Icon } from '../components/icon'
import { BrandMark } from '../components/BrandMark'
import { AppButton, AppText } from '../components/ui'

const c = colors

export function WelcomeScreen({
  onStart
}: {
  aura: AuraMobileController
  onStart: () => void
}) {
  const insets = useSafeAreaInsets()
  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xl }
      ]}
    >
      <View style={styles.brandRow}>
        <BrandMark size={30} />
        <AppText variant="brand">LocalPilot Vision</AppText>
      </View>

      <View style={styles.hero}>
        <View style={styles.instrument} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={styles.ringOuter} />
          <View style={styles.ringMiddle} />
          <View style={styles.ringInner} />
          <View style={styles.sun} />
          <AppText variant="meta" style={styles.noteTop}>
            On-device
          </AppText>
          <AppText variant="meta" style={styles.noteBottom}>
            On this phone
          </AppText>
        </View>

        <AppText variant="display" style={styles.title}>
          See it. Know it.{'\n'}Keep it local.
        </AppText>
        <AppText variant="callout" style={styles.subtitle}>
          Take a photo, choose an image, or scan your screen. Get a clear answer on this phone,
          privately.
        </AppText>
      </View>

      <View style={styles.footer}>
        <AppButton
          label="Start with a photo"
          icon="scan-outline"
          variant="capture"
          onPress={onStart}
          style={{ minHeight: 56 }}
        />
        <View style={styles.privacyRow}>
          <Icon name="lock-closed-outline" size={14} color={c.cobalt} />
          <AppText variant="footnote" style={{ textAlign: 'center', color: c.textFaint }}>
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
    paddingHorizontal: spacing.lg,
    justifyContent: 'space-between'
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  hero: { alignItems: 'center', gap: spacing.lg },
  instrument: {
    width: '100%',
    maxWidth: 330,
    height: 220,
    borderRadius: radii.xl,
    backgroundColor: c.paperRaised,
    borderWidth: 1,
    borderColor: c.rule,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: spacing.xs
  },
  ringOuter: {
    position: 'absolute',
    width: 168,
    height: 168,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: c.inkLineStrong
  },
  ringMiddle: {
    position: 'absolute',
    width: 118,
    height: 118,
    borderRadius: radii.full,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: c.inkLineStrong
  },
  ringInner: {
    position: 'absolute',
    width: 74,
    height: 74,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: c.cobaltWash
  },
  sun: {
    width: 38,
    height: 38,
    borderRadius: radii.full,
    backgroundColor: c.orange,
    borderWidth: 6,
    borderColor: c.orangeHalo
  },
  noteTop: { position: 'absolute', top: spacing.lg, left: 30, color: c.textDim },
  noteBottom: { position: 'absolute', bottom: spacing.lg, left: 30, color: c.textMuted },
  title: { textAlign: 'center' },
  subtitle: { textAlign: 'center', maxWidth: 310 },
  footer: { gap: spacing.lg },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6
  }
})
