import { useEffect, useMemo, useState } from 'react'
import { Platform, ScrollView, StyleSheet, Switch, View } from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import { isAuraError } from '@aura/core'
import { colors, layout, radii, spacing } from '../theme'
import { formatBytes } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { ACTIVE_MODEL } from '../services/vision'
import {
  checkForOtaUpdate,
  getUpdateInfo,
  reloadAfterUpdate,
  type MobileUpdateInfo
} from '../services/updates'
import { Icon } from '../components/icon'
import {
  AppButton,
  AppText,
  Badge,
  Banner,
  ConfirmSheet,
  Group,
  ProgressBar,
  Row,
  ScreenHeader,
  SectionHeader,
  Separator
} from '../components/ui'

const c = colors
const APP_VERSION = '0.4.0'

function errorText(error: unknown, fallback: string): string {
  if (isAuraError(error)) return error.userMessage
  if (error instanceof Error) return error.message
  return fallback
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
      setOtaError(errorText(error, 'Could not restart. Close and reopen LocalPilot Vision to apply the update.'))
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
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.sm }]}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader title="Settings" />

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="On-device AI" />
          <Group>
            <Row>
              <View style={styles.leadingMark}>
                <Icon name="hardware-chip-outline" size={20} color={c.text} />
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
                  variant="secondary"
                  size="sm"
                  onPress={() => void aura.prepareLocalModel()}
                />
              ) : null}
            </Row>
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
          </Group>
        </View>

        {Platform.OS === 'android' || orbSupported ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Screen orb" />
            <Group>
              <Row onPress={onOpenScreenOrb} accessibilityLabel="Screen orb settings">
                <View style={styles.leadingMark}>
                  <Icon name="scan-outline" size={20} color={c.text} />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                  <AppText variant="headline">{orbActive ? 'Screen orb is on' : 'Screen orb'}</AppText>
                  <AppText variant="footnote">
                    {orbActive
                      ? 'Tap the floating button over any app. The answer pops up there.'
                      : orbSupported
                        ? 'Turn on a floating scan button with on-screen answers.'
                        : 'Available in the latest Android app build.'}
                  </AppText>
                </View>
                {orbSupported ? <Badge label={orbActive ? 'ON' : 'OFF'} tone={orbActive ? 'local' : 'muted'} /> : null}
                <Icon name="chevron-forward" size={17} color={c.textFaint} />
              </Row>
            </Group>
          </View>
        ) : null}

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Devices & sync" />
          <Group>
            <Row>
              <View style={styles.leadingMark}>
                <Icon name="sync-outline" size={20} color={c.text} />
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
                trackColor={{ false: c.surfaceHover, true: c.accent }}
                thumbColor={syncEnabled ? c.canvas : c.textMuted}
                ios_backgroundColor={c.surfaceHover}
              />
            </Row>
            <Separator inset={60} />
            <Row>
              <View style={styles.leadingMark}>
                <Icon
                  name={!aura.syncConfigured ? 'cloud-offline-outline' : signedIn ? 'cloud-done-outline' : 'cloud-outline'}
                  size={20}
                  color={signedIn && aura.syncConfigured ? c.local : c.textMuted}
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
            </Row>
          </Group>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Storage" />
          <Group>
            <View style={styles.statsRow}>
              <StatCell label="Sessions" value={String(stats.conversations)} first />
              <StatCell label="Entries" value={String(stats.messages)} />
              <StatCell label="Photos" value={String(stats.attachments)} />
              <StatCell label="Local" value={formatBytes(stats.localBytes)} />
            </View>
            <Separator inset={0} />
            <View style={styles.paddedBlock}>
              {aura.saveError ? <Banner tone="warning" title="Save needs attention" message={aura.saveError} /> : null}
              {activeRun ? <AppText variant="footnote">Stop the running answer before clearing data.</AppText> : null}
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
                style={{ alignSelf: 'flex-start', marginLeft: -spacing.md }}
              />
            </View>
          </Group>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="App updates" />
          <Group>
            <Row>
              <View style={styles.leadingMark}>
                <Icon name="cloud-download-outline" size={20} color={c.text} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                <AppText variant="headline">Keep LocalPilot Vision up to date</AppText>
                <AppText variant="footnote">
                  {updateInfo.enabled
                    ? 'Updates install over the air. Your sessions and AI stay.'
                    : 'Updates are not set up in this build.'}
                </AppText>
              </View>
            </Row>
            <Separator inset={60} />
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
                variant={otaReady ? 'primary' : 'secondary'}
                loading={otaBusy}
                disabled={!otaReady && !updateInfo.enabled}
                onPress={() => void (otaReady ? applyUpdate() : checkUpdates())}
                style={{ alignSelf: 'flex-start' }}
              />
            </View>
          </Group>
        </View>

        <View style={styles.aboutBlock}>
          <AppText variant="calloutStrong">LocalPilot Vision {APP_VERSION}</AppText>
          <AppText variant="footnote">Private visual assistant for your phone.</AppText>
          <AppText variant="footnote">{ACTIVE_MODEL.id} · {ACTIVE_MODEL.license}</AppText>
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
      <AppText variant="subheading" style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </AppText>
      <AppText variant="footnote">{label}</AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screen,
    paddingBottom: spacing.xxxl,
    gap: spacing.xl
  },
  leadingMark: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised
  },
  paddedBlock: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.md
  },
  inlineError: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: c.dangerMuted,
    borderRadius: radii.md,
    padding: spacing.md
  },
  statsRow: { flexDirection: 'row', alignItems: 'stretch', paddingVertical: spacing.lg, paddingHorizontal: spacing.md },
  statCell: { flex: 1, alignItems: 'center', gap: spacing.xxs, paddingHorizontal: spacing.xs },
  statCellDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: c.borderSubtle },
  aboutBlock: { gap: spacing.xs, paddingHorizontal: spacing.xs, paddingTop: spacing.xs }
})
