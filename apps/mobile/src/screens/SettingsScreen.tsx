import { useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Switch, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { isAuraError } from '@aura/core'
import { colors, layout, radii, spacing } from '../theme'
import { formatBytes, formatDuration } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { ACTIVE_MODEL, MOBILE_RUNTIME_LABEL } from '../services/vision'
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
const APP_VERSION = '0.2.0'

function errorText(error: unknown, fallback: string): string {
  if (isAuraError(error)) return error.userMessage
  if (error instanceof Error) return error.message
  return fallback
}

export function SettingsScreen({ aura, onOpenDevices }: { aura: AuraMobileController; onOpenDevices: () => void }) {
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
      setOtaError(errorText(error, 'Could not reload into the new update. Close and reopen AURA to apply it.'))
    }
  }

  const status = aura.visionStatus
  const loadingModel = status?.phase === 'loading' || status?.phase === 'checking'
  const modelError = status?.phase === 'error' || Boolean(aura.visionError)
  const syncEnabled = Boolean(aura.data?.settings.syncEnabled)
  const signedIn = aura.auth.status === 'signed_in'
  const activeRun = Boolean(aura.activeRun)

  const stats = useMemo(() => {
    const conversations = aura.conversations.length
    const messages = aura.data?.messages.length ?? 0
    const attachments = aura.data?.attachments ?? []
    const localBytes = attachments.reduce((total, attachment) => total + (attachment.fileSize || 0), 0)
    const latestRun = aura.data?.runs.at(-1)
    return { conversations, messages, attachments: attachments.length, localBytes, latestRun }
  }, [aura.conversations.length, aura.data?.attachments, aura.data?.messages.length, aura.data?.runs])

  const confirmClear = async () => {
    setClearBusy(true)
    setClearError(null)
    try {
      await aura.clearLocalData()
      setClearOpen(false)
    } catch (error) {
      setClearError(errorText(error, 'Local data could not be cleared. Close the running analysis and try again.'))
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
        <ScreenHeader title="Settings" subtitle="Model, privacy, storage and app updates on this phone." />

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Local model" />
          <Group>
            <Row>
              <View style={styles.leadingMark}>
                <Icon name="hardware-chip-outline" size={20} color={c.text} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                <AppText variant="headline">{ACTIVE_MODEL.id}</AppText>
                <AppText variant="footnote">Runs on this phone’s CPU · no cloud vision API</AppText>
              </View>
              <Badge
                label={aura.visionReady ? 'READY' : loadingModel ? 'LOADING' : modelError ? 'ERROR' : 'LOCAL'}
                tone={aura.visionReady ? 'local' : modelError ? 'danger' : 'muted'}
              />
            </Row>
            {loadingModel ? (
              <View style={styles.paddedBlock}>
                <ProgressBar progress={status?.progress} />
                <AppText variant="subhead">{status?.message || 'Preparing the local model…'}</AppText>
              </View>
            ) : null}
            {aura.visionError ? (
              <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.lg }}>
                <Banner tone="danger" title="Local model could not be prepared" message={aura.visionError} />
              </View>
            ) : null}
            <Separator inset={60} />
            <Row>
              <View style={styles.leadingMark}>
                <Icon
                  name={aura.visionReady ? 'checkmark-circle-outline' : 'download-outline'}
                  size={20}
                  color={aura.visionReady ? c.local : c.textMuted}
                />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                <AppText variant="calloutStrong">
                  {aura.visionReady
                    ? 'Loaded and ready'
                    : loadingModel
                      ? 'Preparing model'
                      : 'Loads on first image question'}
                </AppText>
                <AppText variant="footnote">
                  {aura.visionReady
                    ? 'First analysis warms up the runtime; later questions are faster.'
                    : 'Prepare while on Wi-Fi so weights are cached before you need them.'}
                </AppText>
              </View>
              {!aura.visionReady && !loadingModel ? (
                <AppButton
                  label="Prepare"
                  icon="download-outline"
                  variant="secondary"
                  size="sm"
                  onPress={() => void aura.prepareLocalModel()}
                />
              ) : null}
            </Row>
            <Separator inset={60} />
            <View style={styles.detailBlock}>
              <DetailRow label="Model" value={ACTIVE_MODEL.id} />
              <DetailRow label="Quantization" value={ACTIVE_MODEL.quantization} />
              <DetailRow label="Runtime" value={MOBILE_RUNTIME_LABEL} />
              <DetailRow label="License" value={`${ACTIVE_MODEL.license} · qvac/VisionPsy2-850M-GGUF`} />
            </View>
          </Group>
          <AppText variant="footnote" style={styles.sectionNote}>
            Model weights download once and stay cached in app documents, so app updates and OTA JS updates reuse them.
            Analysis images stay on this phone.
          </AppText>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Sync & privacy" />
          <Group>
            <Row>
              <View style={styles.leadingMark}>
                <Icon name="sync-outline" size={20} color={c.text} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                <AppText variant="headline">Sync conversation text</AppText>
                <AppText variant="footnote">
                  Mirrors titles, messages and edits when signed in. Images never upload from this switch.
                </AppText>
              </View>
              <Switch
                accessibilityLabel="Sync conversation text"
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
              <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                <AppText variant="calloutStrong">
                  {!aura.syncConfigured
                    ? 'Local-only mode'
                    : !signedIn
                      ? 'Signed out'
                      : `Signed in as ${aura.auth.email ?? 'your account'}`}
                </AppText>
                <AppText variant="footnote">
                  {!aura.syncConfigured
                    ? 'Add a Supabase project in Devices to enable sync and handoffs.'
                    : !signedIn
                      ? 'Nothing is syncing until you sign in on Devices.'
                      : syncEnabled
                        ? 'Text-only sync is active.'
                        : 'Text sync is paused.'}
                </AppText>
              </View>
              <AppButton
                label={!aura.syncConfigured ? 'Set up' : signedIn ? 'Devices' : 'Sign in'}
                variant="secondary"
                size="sm"
                onPress={onOpenDevices}
              />
            </Row>
            <Separator inset={60} />
            <Row>
              <View style={styles.leadingMark}>
                <Icon name="images-outline" size={20} color={c.text} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                <AppText variant="calloutStrong">Images on this phone</AppText>
                <AppText variant="footnote">
                  {stats.attachments === 0
                    ? 'No images stored yet. Images only leave when you confirm an upload.'
                    : `${stats.attachments} image${stats.attachments === 1 ? '' : 's'} (${formatBytes(stats.localBytes)}). They stay local unless you confirm “Upload image” or tick them in a handoff.`}
                </AppText>
              </View>
            </Row>
          </Group>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Storage" />
          <Group>
            <View style={styles.statsRow}>
              <StatCell label="Chats" value={String(stats.conversations)} first />
              <StatCell label="Messages" value={String(stats.messages)} />
              <StatCell label="Images" value={String(stats.attachments)} />
              <StatCell label="Local" value={formatBytes(stats.localBytes)} />
            </View>
            <Separator inset={0} />
            <Row>
              <View style={styles.leadingMark}>
                <Icon name="pulse-outline" size={20} color={c.text} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                <AppText variant="calloutStrong">Local data</AppText>
                <AppText variant="footnote">
                  {stats.latestRun
                    ? `Last analysis: ${stats.latestRun.modelId} · ${stats.latestRun.success ? 'completed' : 'failed'} in ${formatDuration(stats.latestRun.durationMs)} on ${stats.latestRun.devicePlatform}.`
                    : 'No analysis has run on this phone yet.'}
                </AppText>
              </View>
            </Row>
            <Separator inset={60} />
            <View style={styles.paddedBlock}>
              {aura.saveError ? <Banner tone="warning" title="Local save needs attention" message={aura.saveError} /> : null}
              {activeRun ? (
                <AppText variant="footnote">
                  Stop the running analysis in its conversation before clearing local data.
                </AppText>
              ) : null}
              <AppButton
                label="Clear local data…"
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
              <AppText variant="footnote">
                Removes conversations, messages, local images and this phone’s identity, and signs you out. Synced
                copies in your account are not deleted here; delete conversations individually or use the
                account-deletion function in the README.
              </AppText>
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
              <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                <AppText variant="headline">Over-the-air JS updates</AppText>
                <AppText variant="footnote">
                  {updateInfo.enabled
                    ? `Channel ${updateInfo.channel ?? 'default'}${updateInfo.runtimeVersion ? ` · runtime ${updateInfo.runtimeVersion}` : ''}${updateInfo.updateId ? ` · ${updateInfo.updateId.slice(0, 8)}` : ' · embedded'}`
                    : 'Not configured in this build'}
                </AppText>
              </View>
              <Badge label={updateInfo.enabled ? 'OTA ON' : 'OTA OFF'} tone={updateInfo.enabled ? 'info' : 'offline'} />
            </Row>
            <Separator inset={60} />
            <View style={styles.paddedBlock}>
              <AppText variant="subhead">
                {updateInfo.enabled
                  ? 'Updates replace only the JS bundle. Conversations and the cached model are kept.'
                  : 'EAS builds receive JS updates over the air. Native dependency changes need a new build.'}
              </AppText>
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
                label={otaReady ? 'Reload to apply update' : 'Check for updates'}
                icon={otaReady ? 'refresh-outline' : 'cloud-download-outline'}
                variant={otaReady ? 'primary' : 'secondary'}
                loading={otaBusy}
                disabled={!otaReady && !updateInfo.enabled}
                onPress={() => void (otaReady ? applyUpdate() : checkUpdates())}
                style={{ alignSelf: 'flex-start' }}
              />
              <AppText variant="footnote">
                Native dependency changes require a new EAS build with a higher app version.
              </AppText>
            </View>
          </Group>
        </View>

        <View style={styles.aboutBlock}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Icon name="aperture-outline" size={18} color={c.textMuted} />
            <AppText variant="calloutStrong">AURA {APP_VERSION} for Android</AppText>
          </View>
          <AppText variant="footnote">
            Local-first visual assistant. Explains and suggests; it never clicks, types, sends, buys or runs commands on
            your behalf.
          </AppText>
          <AppText variant="footnote">
            VisionPsy2-850M and projector · Apache-2.0 · QVAC SDK {MOBILE_RUNTIME_LABEL.replace('@qvac/sdk@', 'v').replace('+expo', '')}
          </AppText>
        </View>
      </ScrollView>

      <ConfirmSheet
        visible={clearOpen}
        title="Clear all local data?"
        confirmLabel="Clear local data"
        tone="danger"
        busy={clearBusy}
        error={clearError}
        onCancel={() => {
          if (!clearBusy) setClearOpen(false)
        }}
        onConfirm={confirmClear}
      >
        <AppText variant="callout">
          This removes {stats.conversations} conversation{stats.conversations === 1 ? '' : 's'}, {stats.messages} message
          {stats.messages === 1 ? '' : 's'} and {stats.attachments} local image cop
          {stats.attachments === 1 ? 'y' : 'ies'} from this phone, resets this phone’s device identity, and signs it out.
        </AppText>
        <AppText variant="callout">
          Synced text in your account is kept unless you delete those conversations first. This cannot be undone on this
          phone.
        </AppText>
      </ConfirmSheet>
    </View>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <AppText variant="footnote" style={{ width: 92 }}>
        {label}
      </AppText>
      <AppText variant="subhead" style={{ flex: 1 }} selectable>
        {value}
      </AppText>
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
  detailBlock: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.sm
  },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  inlineError: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: c.dangerMuted,
    borderRadius: radii.md,
    padding: spacing.md
  },
  sectionNote: { paddingHorizontal: spacing.xs },
  statsRow: { flexDirection: 'row', alignItems: 'stretch', paddingVertical: spacing.lg, paddingHorizontal: spacing.md },
  statCell: { flex: 1, alignItems: 'center', gap: spacing.xxs, paddingHorizontal: spacing.xs },
  statCellDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: c.borderSubtle },
  aboutBlock: { gap: spacing.sm, paddingHorizontal: spacing.xs, paddingTop: spacing.xs }
})
