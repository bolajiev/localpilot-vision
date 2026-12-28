import { Platform, StyleSheet, View } from 'react-native'
import { colors, radii, spacing } from '../theme'
import type { ScreenOrbController } from '../hooks/useScreenOrb'
import { Icon, type IconName } from './icon'
import { BrandMark } from './BrandMark'
import { AppButton, AppText, Banner, BottomSheet } from './ui'

const c = colors

function StepRow({
  icon,
  title,
  detail,
  done = false
}: {
  icon: IconName
  title: string
  detail: string
  done?: boolean
}) {
  return (
    <View style={styles.stepRow}>
      <View style={[styles.stepIcon, done ? styles.stepIconDone : null]}>
        <Icon name={done ? 'checkmark' : icon} size={17} color={done ? c.cobalt : c.inkMuted} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
        <AppText variant="headline">{title}</AppText>
        <AppText variant="footnote">{detail}</AppText>
      </View>
    </View>
  )
}

export function ScreenOrbSheet({
  visible,
  orb,
  onClose
}: {
  visible: boolean
  orb: ScreenOrbController
  onClose: () => void
}) {
  const busy = Boolean(orb.busy)
  const active = orb.orbActive
  const close = () => {
    if (busy) return
    orb.clearError()
    onClose()
  }

  const unsupportedCopy =
    Platform.OS === 'android'
      ? 'Update to the latest LocalPilot Vision Android build to turn on the floating screen orb.'
      : 'Screen orb is available in LocalPilot Vision on Android.'

  let footer
  if (!orb.supported) {
    footer = <AppButton label="Close" onPress={close} style={{ flex: 1 }} />
  } else if (!orb.overlayPermission) {
    footer = (
      <>
        <AppButton label="Close" variant="secondary" onPress={close} disabled={busy} style={{ flex: 1 }} />
        <AppButton
          label="Allow display"
          icon="open-outline"
          variant="capture"
          loading={orb.busy === 'overlay'}
          onPress={() => void orb.openOverlaySettings()}
          style={{ flex: 1.25 }}
        />
      </>
    )
  } else if (!active) {
    footer = (
      <>
        <AppButton label="Not now" variant="secondary" onPress={close} disabled={busy} style={{ flex: 1 }} />
        <AppButton
          label="Turn on orb"
          icon="play-outline"
          variant="capture"
          loading={orb.busy === 'enable'}
          onPress={() => void orb.enable()}
          style={{ flex: 1.25 }}
        />
      </>
    )
  } else {
    footer = (
      <>
        <AppButton label="Done" variant="secondary" onPress={close} disabled={busy} style={{ flex: 1 }} />
        <AppButton
          label="Turn off"
          icon="stop-outline"
          variant="danger"
          loading={orb.busy === 'disable'}
          onPress={() => void orb.disable()}
          style={{ flex: 1.1 }}
        />
      </>
    )
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={close}
      title="Screen orb"
      subtitle="Tap once. The answer pops up there."
      busy={busy}
      footer={footer}
    >
      {!orb.supported ? (
        <Banner tone="info" title="Not available in this build" message={unsupportedCopy} />
      ) : (
        <>
          <View style={[styles.stage, active ? styles.stageActive : null]}>
            <View style={styles.stageCopy} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <View style={styles.fakeLineWide} />
              <View style={styles.fakeLine} />
              <View style={styles.fakeLineShort} />
              <View style={styles.fakePhoto} />
              <AppText variant="mono" style={styles.stageNote}>
                any app · one tap
              </AppText>
            </View>
            <View
              style={styles.orbPreview}
              accessibilityLabel={active ? 'Screen orb is on' : 'Floating scan orb preview'}
            >
              <BrandMark size={46} cutout={c.inkSurface} />
              <View style={[styles.orbPin, active ? { backgroundColor: c.orange } : null]} />
            </View>
          </View>

          <View style={{ gap: spacing.xs }}>
            <AppText variant="heading">{active ? 'Orb is on' : "Scan what's on your screen"}</AppText>
            <AppText variant="callout">
              {active
                ? 'Leave LocalPilot Vision, tap the orb over any app, and the answer pops up there. Pull the result down to close it.'
                : 'Turn on a small floating lens. Tap it over any app and the answer appears right there — no need to switch back here.'}
            </AppText>
          </View>

          {!orb.overlayResultSupported ? (
            <Banner
              tone="info"
              title="On-screen answers need the latest build"
              message="This build opens the screen here in LocalPilot Vision instead."
            />
          ) : null}

          <View style={styles.steps}>
            <StepRow
              icon="phone-portrait-outline"
              title="Display over other apps"
              detail={
                orb.overlayPermission
                  ? 'Allowed. The orb and result can show above other apps.'
                  : 'Needed so the orb and its answer can appear above other apps.'
              }
              done={orb.overlayPermission}
            />
            <View style={styles.hairline} />
            <StepRow
              icon="layers-outline"
              title="Screen capture"
              detail={
                active
                  ? 'On. One screen is captured only when you tap the orb; drag the result down to dismiss.'
                  : orb.overlayPermission
                    ? 'Android asks once when you turn the orb on. You can stop it any time from the notification or here.'
                    : 'Android asks once after display permission is allowed.'
              }
              done={active}
            />
          </View>

          {active ? (
            <View style={styles.tipRow}>
              <Icon name="hand-left-outline" size={16} color={c.orange} />
              <AppText variant="footnote" style={{ flex: 1 }}>
                Drag the orb to move it. Tap it once to scan.
              </AppText>
            </View>
          ) : null}
        </>
      )}

      {orb.error ? <Banner tone="warning" title="One more step" message={orb.error} /> : null}

      <View style={styles.privacyRow}>
        <View style={styles.privacyMark}>
          <Icon name="lock-closed-outline" size={15} color={c.cobalt} />
        </View>
        <AppText variant="footnote" style={{ flex: 1 }}>
          Only the moment you tap is captured. The image, answer and history stay on this phone.
        </AppText>
      </View>
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  stage: {
    height: 156,
    borderRadius: radii.lg,
    backgroundColor: c.inkSurface,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: c.inkSurface
  },
  stageActive: {
    borderColor: c.orange
  },
  stageCopy: {
    position: 'absolute',
    left: spacing.lg,
    top: spacing.lg,
    width: 150,
    gap: spacing.sm
  },
  fakeLineWide: { height: 8, width: 118, borderRadius: 4, backgroundColor: c.inkLineStrong },
  fakeLine: { height: 6, width: 92, borderRadius: 3, backgroundColor: c.inkLine },
  fakeLineShort: { height: 6, width: 64, borderRadius: 3, backgroundColor: c.inkLine },
  fakePhoto: {
    height: 34,
    width: 72,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: c.inkLine,
    backgroundColor: c.inkRaised
  },
  stageNote: {
    position: 'absolute',
    left: 0,
    top: 124,
    color: c.onInkMuted,
    width: 200
  },
  orbPreview: {
    position: 'absolute',
    right: spacing.xl,
    top: 34,
    width: 76,
    height: 76,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.inkRaised,
    borderWidth: 1,
    borderColor: c.inkLineStrong
  },
  orbPin: {
    position: 'absolute',
    right: 7,
    bottom: 9,
    width: 9,
    height: 9,
    borderRadius: radii.full,
    backgroundColor: c.inkLineStrong
  },
  steps: { gap: spacing.xs },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm + 2,
    paddingVertical: spacing.sm
  },
  stepIcon: {
    width: 32,
    height: 32,
    borderRadius: radii.sm + 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.paperSunken,
    borderWidth: 1,
    borderColor: c.rule
  },
  stepIconDone: {
    backgroundColor: c.cobaltWash,
    borderColor: c.cobaltWash
  },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: c.rule, marginLeft: 40 },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.sm + 2,
    backgroundColor: c.orangeWash
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  privacyMark: {
    width: 32,
    height: 32,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.cobaltWash
  }
})
