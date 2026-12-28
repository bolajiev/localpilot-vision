import { Platform, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import { colors, radii, spacing } from '../theme'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { Icon } from '../components/icon'
import { BrandMark } from '../components/BrandMark'
import { AppText } from '../components/ui'
import { PressableScale, Reveal } from '../components/motion'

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

  const readyLabel = aura.visionReady ? 'Ready locally' : loading ? 'Preparing' : 'On demand'

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.canvas }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.md, paddingBottom: spacing.xxxl }
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topRow}>
        <View style={styles.brandRow}>
          <BrandMark size={32} />
          <AppText variant="subheading" accessibilityRole="header">
            LocalPilot Vision
          </AppText>
        </View>
        <View
          style={styles.statusSeal}
          accessibilityLabel={`Local model ${aura.visionReady ? 'ready' : loading ? 'preparing' : 'on demand'}`}
        >
          <View style={[styles.statusDot, { backgroundColor: aura.visionReady ? c.cobalt : loading ? c.orange : c.textFaint }]} />
          <AppText variant="caption" tone="secondary">
            {readyLabel}
          </AppText>
        </View>
      </View>

      <View style={styles.hero}>
        <AppText variant="subheadStrong" tone="success" style={styles.tagline}>
          See it. Know it. Keep it local.
        </AppText>
        <AppText variant="display" accessibilityRole="header">
          What do you see?
        </AppText>
        <AppText variant="body" tone="secondary" style={styles.heroCopy}>
          Point at anything, or scan your screen. Explained privately on this phone.
        </AppText>
      </View>

      <Reveal delay={40}>
        <View style={styles.instrument}>
          <View style={styles.instrumentHead}>
            <AppText variant="subheadStrong" style={{ color: c.onInk }}>
              Viewfinder
            </AppText>
            <View style={styles.instrumentStatus}>
              <View style={styles.instrumentLed} />
              <AppText variant="footnote" style={{ color: c.onInkMuted }}>
                Daylight optics
              </AppText>
            </View>
          </View>

          <View style={styles.glass} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
            <View style={styles.ringOuter} />
            <View style={styles.ringMiddle} />
            <View style={styles.ringDashed} />
            <View style={styles.reticleH} />
            <View style={styles.reticleV} />
            <View style={styles.reticleSun}>
              <View style={styles.reticleCrossH} />
              <View style={styles.reticleCrossV} />
            </View>
            <AppText variant="mono" style={styles.glassNoteTop}>
              Aperture open
            </AppText>
            <AppText variant="mono" style={styles.glassNoteBottom}>
              Frame it. We explain it.
            </AppText>
          </View>

          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Take photo"
            onPress={() => onStartSession('camera')}
            scaleTo={0.92}
            style={styles.shutterBar}
          >
            <View style={styles.shutterGlyph}>
              <View style={styles.shutterGlyphInner} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText variant="subheading" style={{ color: c.onOrange }}>
                Take photo
              </AppText>
              <AppText variant="footnote" style={{ color: c.onOrange, opacity: 0.68 }}>
                Tap the shutter, or pick an image below
              </AppText>
            </View>
            <Icon name="camera-outline" size={22} color={c.onOrange} />
          </PressableScale>
        </View>
      </Reveal>

      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Choose from library"
        onPress={() => onStartSession('library')}
        scaleTo={0.97}
        style={styles.libraryButton}
      >
        <View style={styles.libraryIcon}>
          <Icon name="images-outline" size={19} color={c.ink} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="calloutStrong">Choose from library</AppText>
          <AppText variant="footnote">Use a screenshot or photo already on this phone</AppText>
        </View>
        <Icon name="arrow-forward-outline" size={18} color={c.inkMuted} />
      </PressableScale>

      <View style={styles.rows}>
        {Platform.OS === 'android' || orbSupported ? (
          <>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`Screen orb${orbActive ? ', on' : ''}`}
              onPress={onOpenScreenOrb}
              scaleTo={0.985}
              style={[styles.row, orbActive ? styles.rowActive : null]}
            >
              <View style={styles.orbGlyph}>
                <BrandMark size={40} cutout={orbActive ? c.orangeWash : c.paperRaised} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                <AppText variant="headline">Screen orb</AppText>
                <AppText variant="footnote">
                  {orbActive
                    ? 'On · tap the floating lens over any app for a field-note answer.'
                    : orbSupported
                      ? 'One floating lens. Answers appear right over any app.'
                      : 'Available in the latest Android app build.'}
                </AppText>
              </View>
              <AppText variant="calloutStrong" style={{ color: orbActive ? c.cobalt : c.ink }}>
                {orbActive ? 'On' : orbOverlayPermission ? 'Turn on' : 'Set up'}
              </AppText>
            </PressableScale>
            <View style={styles.hairline} />
          </>
        ) : null}

        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`Desktop link. ${linkText}`}
          onPress={onOpenDevices}
          scaleTo={0.985}
          style={styles.row}
        >
          <View style={styles.rowIcon}>
            <Icon name="desktop-outline" size={21} color={c.inkMuted} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
            <AppText variant="headline">Desktop link</AppText>
            <AppText variant="footnote">{linkText}</AppText>
          </View>
          <AppText variant="calloutStrong" style={{ color: c.cobalt }}>
            {linkAction}
          </AppText>
        </PressableScale>
      </View>

      <View style={styles.privacySeal}>
        <View style={styles.privacyMark}>
          <Icon name="lock-closed-outline" size={16} color={c.cobalt} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
          <AppText variant="subheadStrong">Kept on this phone</AppText>
          <AppText variant="footnote">Photos, answers and screen frames stay on this device.</AppText>
        </View>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.xl,
    gap: spacing.lg
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  statusSeal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: c.rule,
    backgroundColor: c.paperRaised
  },
  statusDot: { width: 7, height: 7, borderRadius: radii.full },
  hero: { gap: spacing.xs },
  tagline: { marginBottom: spacing.xs },
  heroCopy: { maxWidth: 330, marginTop: spacing.xs },
  instrument: {
    borderRadius: radii.xl,
    backgroundColor: c.inkSurface,
    borderWidth: 1.5,
    borderColor: c.inkSurface,
    padding: spacing.md
  },
  instrumentHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    paddingBottom: spacing.sm
  },
  instrumentStatus: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  instrumentLed: { width: 6, height: 6, borderRadius: radii.full, backgroundColor: c.cobalt },
  glass: {
    height: 254,
    borderRadius: radii.lg,
    backgroundColor: c.inkRaised,
    borderWidth: 1,
    borderColor: c.inkLine,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden'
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
    width: 180,
    height: 180,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: c.inkLineStrong
  },
  ringMiddle: {
    position: 'absolute',
    width: 128,
    height: 128,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: c.inkLine
  },
  ringDashed: {
    position: 'absolute',
    width: 86,
    height: 86,
    borderRadius: radii.full,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: c.inkLineStrong
  },
  reticleH: {
    position: 'absolute',
    width: 218,
    height: 1,
    backgroundColor: c.inkLine
  },
  reticleV: {
    position: 'absolute',
    width: 1,
    height: 218,
    backgroundColor: c.inkLine
  },
  reticleSun: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: c.orange,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 6,
    borderColor: c.orangeHalo
  },
  reticleCrossH: { width: 18, height: 2, backgroundColor: c.onOrange, borderRadius: 1 },
  reticleCrossV: { position: 'absolute', width: 2, height: 18, backgroundColor: c.onOrange, borderRadius: 1 },
  glassNoteTop: { position: 'absolute', top: spacing.md + 2, left: spacing.xxxl + spacing.sm, color: c.onInkMuted },
  glassNoteBottom: { position: 'absolute', bottom: spacing.md + 1, left: spacing.xxxl + spacing.sm, color: c.onInkMuted },
  shutterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 62,
    marginTop: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: c.orange
  },
  shutterGlyph: {
    width: 34,
    height: 34,
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: c.onOrange,
    alignItems: 'center',
    justifyContent: 'center'
  },
  shutterGlyphInner: {
    width: 14,
    height: 14,
    borderRadius: radii.full,
    backgroundColor: c.onOrange
  },
  libraryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    backgroundColor: c.paperRaised
  },
  libraryIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.sm + 1,
    backgroundColor: c.paperSunken,
    alignItems: 'center',
    justifyContent: 'center'
  },
  rows: {
    borderTopWidth: 1,
    borderColor: c.rule
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: c.rule
  },
  rowActive: {
    backgroundColor: c.orangeWash,
    borderLeftWidth: 3,
    borderLeftColor: c.orange,
    borderBottomColor: c.orange
  },
  orbGlyph: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center'
  },
  rowIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center'
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: c.rule
  },
  privacySeal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    backgroundColor: c.paperRaised
  },
  privacyMark: {
    width: 36,
    height: 36,
    borderRadius: radii.full,
    backgroundColor: c.cobaltWash,
    alignItems: 'center',
    justifyContent: 'center'
  }
})
