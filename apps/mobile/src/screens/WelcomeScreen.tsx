import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CAPABILITIES, CAPABILITY_ORDER } from '@aura/core'
import type { CapabilityPreset } from '@aura/schemas'
import { colors, layout, radii, spacing } from '../theme'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { ACTIVE_MODEL, MOBILE_RUNTIME_LABEL } from '../services/vision'
import { Icon } from '../components/icon'
import { AppButton, AppText, Badge, Group, ProgressBar, SectionHeader, presetIcon } from '../components/ui'

const c = colors

export function WelcomeScreen({
  aura,
  onStart
}: {
  aura: AuraMobileController
  onStart: (preset: CapabilityPreset) => void
}) {
  const insets = useSafeAreaInsets()
  const status = aura.visionStatus
  const loading = status?.phase === 'loading' || status?.phase === 'checking'
  const phaseLabel = aura.visionReady
    ? 'Ready on this phone'
    : loading
      ? 'Preparing local model…'
      : status?.phase === 'error'
        ? 'Could not load yet'
        : 'Loads on first analysis'

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.xxxl }
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.brandRow}>
        <View style={styles.brandMark}>
          <Icon name="aperture-outline" size={22} color={c.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="subheading" style={{ letterSpacing: 2.4, fontWeight: '700' }}>
            AURA
          </AppText>
          <AppText variant="footnote">Local-first visual assistant</AppText>
        </View>
        <View style={styles.localPill}>
          <Icon name="lock-closed-outline" size={12} color={c.textMuted} />
          <AppText variant="caption" tone="secondary" style={{ letterSpacing: 0.5 }}>
            ON-DEVICE
          </AppText>
        </View>
      </View>

      <View style={{ gap: spacing.md }}>
        <AppText variant="caption" tone="secondary">
          SEE IT · UNDERSTAND IT · CONTINUE ANYWHERE
        </AppText>
        <AppText variant="display">What do you want to look at?</AppText>
        <AppText variant="body" tone="secondary">
          Analyse a photo, document or screenshot with VisionPsy2-850M running on this phone. Continue on your desktop
          whenever you want.
        </AppText>
      </View>

      <Group style={styles.modelGroup}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
            <AppText variant="subheadStrong">Local analysis · {ACTIVE_MODEL.id}</AppText>
            <AppText variant="footnote">QVAC {MOBILE_RUNTIME_LABEL} · no cloud vision API</AppText>
          </View>
          <Badge
            label={aura.visionReady ? 'READY' : loading ? 'LOADING' : status?.phase === 'error' ? 'ERROR' : 'LOCAL'}
            tone={aura.visionReady ? 'local' : status?.phase === 'error' ? 'danger' : 'muted'}
          />
        </View>
        {loading ? <ProgressBar progress={status?.progress} /> : null}
        {status?.message && !loading ? <AppText variant="subhead">{status.message}</AppText> : null}
        {aura.visionError ? (
          <AppText variant="subhead" tone="danger" selectable>
            {aura.visionError}
          </AppText>
        ) : null}
        <View style={styles.rowBetween}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2, flex: 1, minWidth: 0 }}>
            <Icon
              name={aura.visionReady ? 'checkmark-circle-outline' : 'time-outline'}
              size={15}
              color={aura.visionReady ? c.local : c.textMuted}
            />
            <AppText variant="footnote" style={{ flex: 1 }}>
              {phaseLabel}
            </AppText>
          </View>
          {!aura.visionReady && !loading ? (
            <AppButton
              label="Prepare model"
              icon="download-outline"
              variant="secondary"
              size="sm"
              onPress={() => void aura.prepareLocalModel()}
            />
          ) : null}
        </View>
        <AppText variant="footnote">
          First load downloads model weights once through QVAC and caches them in app documents, so app updates reuse
          them. Apache-2.0.
        </AppText>
      </Group>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Choose a mode" />
        <Group>
          {CAPABILITY_ORDER.map((preset, index) => {
            const capability = CAPABILITIES[preset]
            return (
              <View key={preset}>
                {index > 0 ? <View style={styles.insetSeparator} /> : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Start a ${capability.label} conversation`}
                  onPress={() => onStart(preset)}
                  style={({ pressed }) => [styles.modeRow, pressed && { backgroundColor: c.surfacePressed }]}
                >
                  <View style={styles.modeIcon}>
                    <Icon name={presetIcon(preset)} size={21} color={c.text} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                    <AppText variant="subheading">{capability.label}</AppText>
                    <AppText variant="subhead" style={{ color: c.textMuted }}>
                      {capability.tagline}
                    </AppText>
                    <AppText variant="footnote" style={{ marginTop: 1 }}>
                      {capability.description}
                    </AppText>
                  </View>
                  <Icon name="chevron-forward" size={18} color={c.textFaint} />
                </Pressable>
              </View>
            )
          })}
        </Group>
      </View>

      <View style={{ gap: spacing.md }}>
        <View style={styles.privacyRow}>
          <Icon name="shield-checkmark-outline" size={17} color={c.textMuted} />
          <AppText variant="footnote" style={{ flex: 1 }}>
            Images stay in AURA’s private app storage. Optional sync carries conversation text to your desktop; images
            only leave this phone when you explicitly share one.
          </AppText>
        </View>
        <View style={styles.privacyRow}>
          <Icon name="lock-closed-outline" size={17} color={c.textMuted} />
          <AppText variant="footnote" style={{ flex: 1 }}>
            AURA explains and suggests. It never clicks, sends, buys or runs commands on its own.
          </AppText>
        </View>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screen,
    gap: spacing.xxl
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  brandMark: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.accentMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderAccent
  },
  localPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle
  },
  modelGroup: { padding: spacing.lg, gap: spacing.md },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap'
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg - 2,
    minHeight: 76
  },
  modeIcon: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle
  },
  insetSeparator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: c.borderSubtle,
    marginLeft: spacing.lg + 42 + spacing.md
  },
  privacyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingHorizontal: spacing.xs }
})
