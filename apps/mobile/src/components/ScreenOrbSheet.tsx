import { Platform, StyleSheet, View } from 'react-native'
import { colors, radii, spacing } from '../theme'
import type { ScreenOrbController } from '../hooks/useScreenOrb'
import { Icon, type IconName } from './icon'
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
      <View style={styles.stepIcon}>
        <Icon name={done ? 'checkmark-circle-outline' : icon} size={21} color={done ? c.local : c.textMuted} />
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
      subtitle="Tap once. The answer appears right over your screen."
      busy={busy}
      footer={footer}
    >
      {!orb.supported ? (
        <Banner tone="info" title="Not available in this build" message={unsupportedCopy} />
      ) : (
        <>
          <View style={styles.hero}>
            <View
              style={[styles.orbPreview, active ? styles.orbPreviewActive : null]}
              accessibilityLabel={active ? 'Screen orb is on' : 'Floating scan orb preview'}
            >
              <View style={[styles.orbRing, active ? styles.orbRingActive : null]}>
                <Icon name="scan-outline" size={24} color={c.text} />
              </View>
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: spacing.xs }}>
              <AppText variant="heading">{active ? 'Orb is on' : "Scan what's on your screen"}</AppText>
              <AppText variant="callout">
                {active
                  ? 'Leave LocalPilot Vision, tap the orb over any app, and the answer pops up there. Pull the result down to close it.'
                  : 'Turn on a small floating button. Tap it over any app and the answer appears right there — no need to switch back here.'}
              </AppText>
            </View>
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
              <Icon name="hand-left-outline" size={16} color={c.textFaint} />
              <AppText variant="footnote" style={{ flex: 1 }}>
                Drag the orb to move it. Tap it once to scan.
              </AppText>
            </View>
          ) : null}
        </>
      )}

      {orb.error ? <Banner tone="warning" title="One more step" message={orb.error} /> : null}

      <View style={styles.privacyRow}>
        <Icon name="lock-closed-outline" size={15} color={c.textFaint} />
        <AppText variant="footnote" style={{ flex: 1 }}>
          Only the moment you tap is captured. The image, answer and history stay on this phone.
        </AppText>
      </View>
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg
  },
  orbPreview: {
    width: 64,
    height: 64,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceSunken,
    borderWidth: 1,
    borderColor: c.borderSubtle
  },
  orbPreviewActive: {
    borderColor: c.borderAccent,
    backgroundColor: c.surfaceRaised
  },
  orbRing: {
    width: 46,
    height: 46,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: c.borderStrong
  },
  orbRingActive: { borderColor: c.text },
  steps: { gap: spacing.xs },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.sm
  },
  stepIcon: { width: 26, alignItems: 'center', paddingTop: 1 },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: c.borderSubtle, marginLeft: 34 },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs
  }
})
