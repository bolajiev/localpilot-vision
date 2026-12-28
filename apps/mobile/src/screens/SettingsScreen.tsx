import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import { isAuraError } from '@aura/core'
import { colors, layout, radii, spacing, textStyles } from '../theme'
import { formatBytes } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { ACTIVE_MODEL } from '../services/vision'
import {
  checkForOtaUpdate,
  getUpdateInfo,
  reloadAfterUpdate,
  type MobileUpdateInfo
} from '../services/updates'
import { Icon, type IconName } from '../components/icon'
import { BrandMark } from '../components/BrandMark'
import {
  AppButton,
  AppText,
  Badge,
  Banner,
  ConfirmSheet,
  ProgressBar,
  ScreenHeader
} from '../components/ui'

const c = colors
const APP_VERSION = '0.4.0'

function errorText(error: unknown, fallback: string): string {
  if (isAuraError(error)) return error.userMessage
  if (error instanceof Error) return error.message
  return fallback
}

function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="subheading" style={styles.sectionTitle}>
        {title}
      </AppText>
      {children}
    </View>
  )
}

function SettingsRow({
  icon,
  iconTint = c.inkMuted,
  title,
  detail,
  trailing,
  onPress,
  accessibilityLabel
}: {
  icon: IconName
  iconTint?: string
  title: string
  detail: string
  trailing?: ReactNode
  onPress?: () => void
  accessibilityLabel?: string
}) {
  const content = (
    <>
      <View style={styles.leadingMark}>
        <Icon name={icon} size={19} color={iconTint} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
        <AppText variant="headline">{title}</AppText>
        <AppText variant="footnote">{detail}</AppText>
      </View>
      {trailing}
    </>
  )
  if (onPress) {
    return (
      <AppPressableRow onPress={onPress} accessibilityLabel={accessibilityLabel ?? title}>
        {content}
      </AppPressableRow>
    )
  }
  return <View style={styles.row}>{content}</View>
}

function AppPressableRow({
  children,
  onPress,
  accessibilityLabel
}: {
  children: ReactNode
  onPress: () => void
  accessibilityLabel: string
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.paperSunken }]}
    >
      {children}
    </Pressable>
  )
}

export function SettingsScreen({
  aura,
  onOpenDevices,
  onOpenScreenOrb,
  orbActive,
  orbSupported
}: {
  aura: AuraMobileController
  onOpenDevices: () => void
  onOpenScreenOrb: () => void
  orbActive: boolean
  orbSupported: boolean
}) {
  const insets = useSafeAreaInsets()
  const [clearOpen, setClearOpen] = useState(false)
  const [clearBusy, setClearBusy] = useState(false)
  const [clearError, setClearError] = useState<string | null>(null)
  const [updateInfo, setUpdateInfo] = useState<MobileUpdateInfo>(() => getUpdateInfo())
  const [otaBusy, setOtaBusy] = useState(false)
  const [otaReady, setOtaReady] = useState(false)
  const [otaMessage, setOtaMessage] = useState<string | null>(null)
  const [otaError, setOtaError] = useState<string | null>(null)

  useEffect(() => {
    setUpdateInfo(getUpdateInfo())
  }, [])

  const checkUpdates = async () => {
    setOtaBusy(true)
    setOtaError(null)
    setOtaMessage(null)
    const result = await checkForOtaUpdate()
    setOtaBusy(false)
    setUpdateInfo(result.info)
    setOtaMessage(result.message)
    if (result.status === 'downloaded') setOtaReady(true)
    if (result.status === 'error') setOtaError(result.message)
  }

  const applyUpdate = async () => {
    setOtaBusy(true)
    setOtaError(null)
    try {
      await reloadAfterUpdate()
    } catch (error) {
      setOtaBusy(false)
      setOtaError(
        errorText(error, 'Could not restart. Close and reopen LocalPilot Vision to apply the update.')
      )
    }
  }

  const status = aura.visionStatus
  const loadingModel = status?.phase === 'loading' || status?.phase === 'checking'
  const syncEnabled = Boolean(aura.data?.settings.syncEnabled)
  const signedIn = aura.auth.status === 'signed_in'
  const activeRun = Boolean(aura.activeRun)

  const stats = useMemo(() => {
    const conversations = aura.conversations.length
    const messages = aura.data?.messages.length ?? 0
    const attachments = aura.data?.attachments ?? []
    const localBytes = attachments.reduce((total, attachment) => total + (attachment.fileSize || 0), 0)
    return { conversations, messages, attachments: attachments.length, localBytes }
  }, [aura.conversations.length, aura.data?.attachments, aura.data?.messages.length])

  const confirmClear = async () => {
    setClearBusy(true)
    setClearError(null)
    try {
      await aura.clearLocalData()
      setClearOpen(false)
    } catch (error) {
      setClearError(errorText(error, 'Could not clear data. Close the running answer and try again.'))
    } finally {
      setClearBusy(false)
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.md }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.head}>
          <ScreenHeader title="Settings" subtitle="A private instrument, tuned on this phone." />
          <View style={styles.headMark}>
            <BrandMark size={38} />
          </View>
        </View>

        <SettingsSection title="On-device AI">
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={[styles.leadingMark, { backgroundColor: c.cobaltWash, borderColor: c.cobaltWash }]}>
                <Icon name="hardware-chip-outline" size={19} color={c.cobalt} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                <AppText variant="headline">
                  {aura.visionReady ? 'Ready to answer' : loadingModel ? 'Getting ready…' : 'Not set up yet'}
                </AppText>
                <AppText variant="footnote">
                  {aura.visionReady
                    ? 'LocalPilot Vision answers on this phone, even offline.'
                    : loadingModel
                      ? 'Preparing the on-device AI.'
                      : 'Downloads once the first time you ask.'}
                </AppText>
              </View>
              {!aura.visionReady && !loadingModel ? (
                <AppButton
                  label="Set up"
                  variant="capture"
                  size="sm"
                  onPress={() => void aura.prepareLocalModel()}
                />
              ) : null}
            </View>
            {loadingModel ? (
              <View style={styles.paddedBlock}>
                <ProgressBar progress={status?.progress} />
              </View>
            ) : null}
            {aura.visionError ? (
              <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.lg }}>
                <Banner tone="danger" title="Could not set up" message={aura.visionError} />
              </View>
            ) : null}
          </View>
        </SettingsSection>

        {Platform.OS === 'android' || orbSupported ? (
          <SettingsSection title="Screen orb">
            <View style={styles.card}>
              <SettingsRow
                icon="scan-outline"
                iconTint={orbActive ? c.orange : c.inkMuted}
                title={orbActive ? 'Screen orb is on' : 'Screen orb'}
                detail={
                  orbActive
                    ? 'Tap the floating lens over any app. The answer pops up there.'
                    : orbSupported
                      ? 'Turn on a floating lens with on-screen answers.'
                      : 'Available in the latest Android app build.'
                }
                accessibilityLabel="Screen orb settings"
                onPress={onOpenScreenOrb}
                trailing={
                  <View style={styles.rowTrailing}>
                    {orbSupported ? (
                      <Badge label={orbActive ? 'On' : 'Off'} tone={orbActive ? 'local' : 'muted'} />
                    ) : null}
                    <Icon name="chevron-forward" size={17} color={c.textFaint} />
                  </View>
                }
              />
            </View>
          </SettingsSection>
        ) : null}

        <SettingsSection title="Devices & sync">
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.leadingMark}>
                <Icon name="sync-outline" size={19} color={c.inkMuted} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                <AppText variant="headline">Sync sessions</AppText>
                <AppText variant="footnote">Text only. Photos stay on this phone.</AppText>
              </View>
              <Switch
                accessibilityLabel="Sync sessions"
                value={syncEnabled}
                disabled={!aura.syncConfigured}
                onValueChange={aura.setSyncEnabled}
                trackColor={{ false: c.rule, true: c.cobalt }}
                thumbColor={c.paperRaised}
                ios_backgroundColor={c.rule}
              />
            </View>
            <View style={styles.rowDivider} />
            <View style={styles.row}>
              <View style={styles.leadingMark}>
                <Icon
                  name={
                    !aura.syncConfigured
                      ? 'cloud-offline-outline'
                      : signedIn
                        ? 'cloud-done-outline'
                        : 'cloud-outline'
                  }
                  size={19}
                  color={signedIn && aura.syncConfigured ? c.cobalt : c.inkMuted}
                />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                <AppText variant="calloutStrong">
                  {!aura.syncConfigured
                    ? 'Not set up'
                    : !signedIn
                      ? 'Not signed in'
                      : signedIn && syncEnabled
                        ? 'Syncing across your devices'
                        : 'Sync is paused'}
                </AppText>
                <AppText variant="footnote">
                  {!aura.syncConfigured
                    ? 'Use Devices to connect your computer.'
                    : signedIn
                      ? aura.auth.email ?? 'Signed in'
                      : 'Sign in on Devices to turn sync on.'}
                </AppText>
              </View>
              <AppButton
                label={!aura.syncConfigured ? 'Set up' : signedIn ? 'Devices' : 'Sign in'}
                variant="secondary"
                size="sm"
                onPress={onOpenDevices}
              />
            </View>
          </View>
        </SettingsSection>

        <SettingsSection title="Storage">
          <View style={styles.readout}>
            <View style={styles.readoutHead}>
              <AppText variant="subheadStrong" style={{ color: c.onInk }}>
                On this phone
              </AppText>
              <AppText variant="mono" style={{ color: c.onInkMuted }}>
                Local only
              </AppText>
            </View>
            <View style={styles.statsRow}>
              <StatCell label="Sessions" value={String(stats.conversations)} first />
              <StatCell label="Entries" value={String(stats.messages)} />
              <StatCell label="Photos" value={String(stats.attachments)} />
              <StatCell label="Local" value={formatBytes(stats.localBytes)} />
            </View>
          </View>
          <View style={styles.storageFoot}>
            {aura.saveError ? <Banner tone="warning" title="Save needs attention" message={aura.saveError} /> : null}
            {activeRun ? (
              <AppText variant="footnote">Stop the running answer before clearing data.</AppText>
            ) : null}
            <AppButton
              label="Clear sessions and photos"
              icon="trash-outline"
              variant="dangerGhost"
              size="sm"
              disabled={activeRun}
              onPress={() => {
                setClearError(null)
                setClearOpen(true)
              }}
              style={{ alignSelf: 'flex-start' }}
            />
          </View>
        </SettingsSection>

        <SettingsSection title="App updates">
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.leadingMark}>
                <Icon name="cloud-download-outline" size={19} color={c.inkMuted} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                <AppText variant="headline">Keep LocalPilot Vision up to date</AppText>
                <AppText variant="footnote">
                  {updateInfo.enabled
                    ? 'Updates install over the air. Your sessions and AI stay.'
                    : 'Updates are not set up in this build.'}
                </AppText>
              </View>
            </View>
            <View style={styles.paddedBlock}>
              {otaMessage ? (
                <AppText variant="subhead" tone={otaReady ? 'primary' : 'secondary'}>
                  {otaMessage}
                </AppText>
              ) : null}
              {otaError ? (
                <View style={styles.inlineError} accessibilityRole="alert">
                  <Icon name="alert-circle-outline" size={18} color={c.danger} />
                  <AppText variant="subhead" tone="danger" style={{ flex: 1 }} selectable>
                    {otaError}
                  </AppText>
                </View>
              ) : null}
              <AppButton
                label={otaReady ? 'Restart to update' : 'Check for updates'}
                icon={otaReady ? 'refresh-outline' : 'cloud-download-outline'}
                variant={otaReady ? 'answer' : 'secondary'}
                loading={otaBusy}
                disabled={!otaReady && !updateInfo.enabled}
                onPress={() => void (otaReady ? applyUpdate() : checkUpdates())}
                style={{ alignSelf: 'flex-start' }}
              />
            </View>
          </View>
        </SettingsSection>

        <View style={styles.aboutBlock}>
          <BrandMark size={34} />
          <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
            <AppText variant="calloutStrong">LocalPilot Vision {APP_VERSION}</AppText>
            <AppText variant="footnote">See it. Know it. Keep it local.</AppText>
            <AppText variant="footnote">
              {ACTIVE_MODEL.id} · {ACTIVE_MODEL.license}
            </AppText>
          </View>
        </View>
      </ScrollView>

      <ConfirmSheet
        visible={clearOpen}
        title="Clear sessions and photos?"
        confirmLabel="Clear data"
        tone="danger"
        busy={clearBusy}
        error={clearError}
        onCancel={() => {
          if (!clearBusy) setClearOpen(false)
        }}
        onConfirm={confirmClear}
      >
        <AppText variant="callout">
          This deletes all sessions and photos from this phone and signs you out. It cannot be undone.
        </AppText>
      </ConfirmSheet>
    </View>
  )
}

function StatCell({ label, value, first = false }: { label: string; value: string; first?: boolean }) {
  return (
    <View style={[styles.statCell, !first && styles.statCellDivider]}>
      <AppText variant="heading" style={[styles.statValue, { fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
        {value}
      </AppText>
      <AppText variant="footnote" style={{ color: c.onInkMuted }}>
        {label}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screen,
    paddingBottom: spacing.giant,
    gap: spacing.lg
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md
  },
  headMark: {
    width: 52,
    height: 52,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.paperRaised,
    borderWidth: 1,
    borderColor: c.rule,
    marginTop: spacing.xs
  },
  section: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1.5,
    borderTopColor: c.ink
  },
  sectionTitle: {
    marginTop: spacing.xs
  },
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: c.rule,
    backgroundColor: c.paperRaised,
    overflow: 'hidden'
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: c.rule,
    marginLeft: spacing.md + 40 + spacing.md
  },
  rowTrailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs
  },
  leadingMark: {
    width: 38,
    height: 38,
    borderRadius: radii.sm + 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.paperSunken,
    borderWidth: 1,
    borderColor: c.rule,
    flexShrink: 0
  },
  paddedBlock: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm
  },
  inlineError: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: c.dangerMuted,
    borderRadius: radii.sm,
    padding: spacing.md
  },
  readout: {
    borderRadius: radii.lg,
    backgroundColor: c.inkSurface,
    padding: spacing.lg,
    gap: spacing.md
  },
  readoutHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'stretch'
  },
  statCell: {
    flex: 1,
    gap: spacing.xxs,
    paddingHorizontal: spacing.xs
  },
  statCellDivider: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: c.inkLine,
    paddingLeft: spacing.md
  },
  statValue: {
    color: c.onInk,
    fontSize: textStyles.heading.fontSize,
    lineHeight: textStyles.heading.lineHeight
  },
  storageFoot: {
    gap: spacing.sm,
    paddingHorizontal: spacing.xs
  },
  aboutBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: c.rule
  }
})
