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
        { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg }
      ]}
    >
      <View style={styles.brandRow}>
        <BrandMark size={34} />
        <AppText variant="subheading">LocalPilot Vision</AppText>
      </View>

      <View style={styles.hero}>
        <View style={styles.instrument} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />
          <View style={styles.ringOuter} />
          <View style={styles.ringMiddle} />
          <View style={styles.ringInner} />
          <View style={styles.sun} />
          <AppText variant="mono" style={styles.noteTop}>
            Daylight optics
          </AppText>
          <AppText variant="mono" style={styles.noteBottom}>
            On this phone
          </AppText>
        </View>

        <AppText variant="display" style={styles.title}>
          See it. Know it.{'\n'}Keep it local.
        </AppText>
        <AppText variant="body" tone="secondary" style={styles.subtitle}>
          Take a photo, choose an image, or scan your screen. Get a clear answer on this phone,
          privately.
        </AppText>
      </View>

      <View style={styles.footer}>
        <AppButton label="Start with a photo" icon="camera-outline" variant="capture" onPress={onStart} />
        <View style={styles.privacyRow}>
          <Icon name="lock-closed-outline" size={14} color={c.cobalt} />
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
  hero: { alignItems: 'center', gap: spacing.lg },
  instrument: {
    width: '100%',
    maxWidth: 330,
    height: 250,
    borderRadius: radii.xl,
    backgroundColor: c.inkSurface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: spacing.sm
  },
  corner: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderColor: c.inkLineStrong
  },
  cornerTL: { top: spacing.md, left: spacing.md, borderTopWidth: 2, borderLeftWidth: 2, borderTopLeftRadius: 4 },
  cornerTR: { top: spacing.md, right: spacing.md, borderTopWidth: 2, borderRightWidth: 2, borderTopRightRadius: 4 },
  cornerBL: { bottom: spacing.md, left: spacing.md, borderBottomWidth: 2, borderLeftWidth: 2, borderBottomLeftRadius: 4 },
  cornerBR: { bottom: spacing.md, right: spacing.md, borderBottomWidth: 2, borderRightWidth: 2, borderBottomRightRadius: 4 },
  ringOuter: {
    position: 'absolute',
    width: 182,
    height: 182,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: c.inkLineStrong
  },
  ringMiddle: {
    position: 'absolute',
    width: 132,
    height: 132,
    borderRadius: radii.full,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: c.inkLine
  },
  ringInner: {
    position: 'absolute',
    width: 86,
    height: 86,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: c.inkLine
  },
  sun: {
    width: 38,
    height: 38,
    borderRadius: radii.full,
    backgroundColor: c.orange,
    borderWidth: 7,
    borderColor: c.orangeHalo
  },
  noteTop: { position: 'absolute', top: spacing.md + 6, left: spacing.xxxl + spacing.sm, color: c.onInkMuted },
  noteBottom: {
    position: 'absolute',
    bottom: spacing.md + 5,
    left: spacing.xxxl + spacing.sm,
    color: c.onInkMuted
  },
  title: { textAlign: 'center' },
  subtitle: { textAlign: 'center', maxWidth: 310 },
  footer: { gap: spacing.md },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs
  }
})
