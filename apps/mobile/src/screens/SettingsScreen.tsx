import { useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View
} from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import { isAuraError } from '@aura/core'
import { colors, fonts, radii, spacing } from '../theme'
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
import { AppText, Banner, ConfirmSheet, ProgressBar } from '../components/ui'

const c = colors
const APP_VERSION = '0.4.0'

function errorText(error: unknown, fallback: string): string {
  if (isAuraError(error)) return error.userMessage
  if (error instanceof Error) return error.message
  return fallback
}

function StatCell({ label, value, grow = 1 }: { label: string; value: string; grow?: number }) {
  return (
    <View style={[styles.statCell, { flex: grow }]}>
      <AppText variant="statValue" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </AppText>
      <AppText variant="meta" style={styles.statLabel} numberOfLines={1}>
        {label}
      </AppText>
    </View>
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

  const aiDetail = aura.visionReady
    ? 'Ready on this phone'
    : loadingModel
      ? 'Setting up…'
      : 'Not set up'
  const linkDetail = !aura.syncConfigured
    ? 'Not set up'
    : !signedIn
      ? 'Not signed in'
      : aura.auth.email ?? 'Signed in'
  const updateDisabled = !otaReady && (!updateInfo.enabled || otaBusy)
  const updateHint = otaReady
    ? 'Downloaded. Restart to apply.'
    : !updateInfo.enabled
      ? 'Updates are not set up in this build.'
      : otaBusy
        ? 'Checking for an update…'
        : null

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.lg, paddingBottom: spacing.lg }
        ]}
        showsVerticalScrollIndicator={false}
      >
        <AppText variant="title" accessibilityRole="header">
          Settings
        </AppText>

        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.leading}>
              <Icon name="hardware-chip-outline" size={21} color={c.cobalt} />
            </View>
            <View style={styles.rowCopy}>
              <AppText variant="rowTitle">On-device AI</AppText>
              <AppText variant="footnote" style={styles.rowDetail}>
                {aiDetail}
              </AppText>
            </View>
            {!aura.visionReady && !loadingModel ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Set up on-device AI"
                onPress={() => void aura.prepareLocalModel()}
                style={({ pressed }) => [styles.pillButton, pressed && { opacity: 0.82 }]}
              >
                <AppText variant="buttonSmall" style={styles.pillLabel}>
                  Set up
                </AppText>
              </Pressable>
            ) : null}
            {loadingModel ? <ActivityIndicator size="small" color={c.cobalt} /> : null}
            {aura.visionReady ? <Icon name="checkmark-circle" size={20} color={c.cobalt} /> : null}
          </View>
          {loadingModel ? (
            <View style={styles.rowBlock}>
              <ProgressBar progress={status?.progress} />
            </View>
          ) : null}
          {aura.visionError ? (
            <View style={styles.rowBlock}>
              <Banner tone="danger" title="Could not set up" message={aura.visionError} />
            </View>
          ) : null}

          {Platform.OS === 'android' || orbSupported ? (
            <>
              <View style={styles.divider} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Screen orb settings, ${orbActive ? 'on' : 'off'}`}
                onPress={onOpenScreenOrb}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.surfaceRaised }]}
              >
                <View style={styles.leading}>
                  <Icon name="scan-circle-outline" size={21} color={c.cobalt} />
                </View>
                <View style={styles.rowCopy}>
                  <AppText variant="rowTitle">Screen orb</AppText>
                  {!orbSupported ? (
                    <AppText variant="footnote" style={styles.rowDetail}>
                      Available in the latest Android build
                    </AppText>
                  ) : null}
                </View>
                <Switch
                  accessibilityLabel="Screen orb"
                  value={orbActive}
                  disabled={!orbSupported}
                  onValueChange={() => onOpenScreenOrb()}
                  trackColor={{ false: c.trackOff, true: c.orange }}
                  thumbColor={c.toggleThumb}
                  ios_backgroundColor={c.trackOff}
                />
              </Pressable>
            </>
          ) : null}

          <View style={styles.divider} />
          <View style={styles.row}>
            <View style={styles.leading}>
              <Icon name="sync-outline" size={21} color={c.cobalt} />
            </View>
            <View style={styles.rowCopy}>
              <AppText variant="rowTitle">Sync sessions</AppText>
              <AppText variant="footnote" style={styles.rowDetail}>
                Text only
              </AppText>
            </View>
            <Switch
              accessibilityLabel="Sync sessions"
              value={syncEnabled}
              disabled={!aura.syncConfigured}
              onValueChange={aura.setSyncEnabled}
              trackColor={{ false: c.trackOff, true: c.orange }}
              thumbColor={c.toggleThumb}
              ios_backgroundColor={c.trackOff}
            />
          </View>

          <View style={styles.divider} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Desktop link, ${linkDetail}`}
            onPress={onOpenDevices}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.surfaceRaised }]}
          >
            <View style={styles.leading}>
              <Icon name="desktop-outline" size={21} color={c.cobalt} />
            </View>
            <View style={styles.rowCopy}>
              <AppText variant="rowTitle">Desktop link</AppText>
              <AppText variant="footnote" style={styles.rowDetail} numberOfLines={1}>
                {linkDetail}
              </AppText>
            </View>
            <Icon name="chevron-forward" size={18} color={c.textFaint} />
          </Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.statsRow}>
            <StatCell label="Sessions" value={String(stats.conversations)} />
            <StatCell label="Entries" value={String(stats.messages)} />
            <StatCell label="Photos" value={String(stats.attachments)} />
            <StatCell label="Used" value={formatBytes(stats.localBytes)} grow={1.35} />
          </View>
          <View style={styles.fullDivider} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear sessions and photos"
            accessibilityState={{ disabled: activeRun }}
            disabled={activeRun}
            onPress={() => {
              setClearError(null)
              setClearOpen(true)
            }}
            style={({ pressed }) => [
              styles.clearRow,
              pressed && !activeRun && { opacity: 0.72 },
              activeRun && { opacity: 0.45 }
            ]}
          >
            <Icon name="trash-outline" size={19} color={c.danger} />
            <AppText variant="calloutStrong" style={{ color: c.danger }}>
              Clear sessions and photos
            </AppText>
          </Pressable>
        </View>
        {activeRun ? (
          <AppText variant="footnote" style={styles.helper}>
            Stop the running answer before clearing data.
          </AppText>
        ) : null}
        {aura.saveError ? <Banner tone="warning" title="Save needs attention" message={aura.saveError} /> : null}

        <View style={styles.card}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={otaReady ? 'Restart to update' : 'Check for updates'}
            accessibilityState={{ disabled: updateDisabled, busy: otaBusy }}
            disabled={updateDisabled}
            onPress={() => void (otaReady ? applyUpdate() : checkUpdates())}
            style={({ pressed }) => [
              styles.row,
              pressed && !updateDisabled && { backgroundColor: c.surfaceRaised },
              updateDisabled && { opacity: 0.55 }
            ]}
          >
            <View style={styles.leading}>
              <Icon
                name={otaReady ? 'refresh-outline' : 'cloud-download-outline'}
                size={21}
                color={c.cobalt}
              />
            </View>
            <View style={styles.rowCopy}>
              <AppText variant="rowTitle">
                {otaReady ? 'Restart to update' : otaBusy ? 'Checking for updates…' : 'Check for updates'}
              </AppText>
              {updateHint ? (
                <AppText variant="footnote" style={styles.rowDetail}>
                  {updateHint}
                </AppText>
              ) : null}
            </View>
            {otaBusy ? (
              <ActivityIndicator size="small" color={c.cobalt} />
            ) : (
              <Icon name="chevron-forward" size={18} color={c.textFaint} />
            )}
          </Pressable>
          {otaMessage ? (
            <View style={styles.messageBlock}>
              <AppText variant="subhead" tone={otaReady ? 'primary' : 'secondary'}>
                {otaMessage}
              </AppText>
            </View>
          ) : null}
          {otaError ? (
            <View style={styles.messageBlock}>
              <View style={styles.errorBox} accessibilityRole="alert">
                <Icon name="alert-circle-outline" size={18} color={c.danger} />
                <AppText variant="subhead" tone="danger" style={{ flex: 1 }} selectable>
                  {otaError}
                </AppText>
              </View>
            </View>
          ) : null}
        </View>

        <View style={{ flexGrow: 1 }} />
        <AppText variant="meta" style={styles.version}>
          LocalPilot Vision {APP_VERSION} · {ACTIVE_MODEL.id} · {ACTIVE_MODEL.license}
        </AppText>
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

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    gap: 14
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
    gap: 14,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10
  },
  leading: {
    width: 22,
    alignItems: 'center',
    justifyContent: 'center'
  },
  rowCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1
  },
  rowDetail: {
    lineHeight: 15
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: c.rule,
    marginLeft: 51
  },
  fullDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: c.rule
  },
  pillButton: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: c.orange
  },
  pillLabel: {
    color: c.onOrange,
    fontFamily: fonts.bodyBold
  },
  rowBlock: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: spacing.lg
  },
  statCell: {
    minWidth: 0,
    gap: 2
  },
  statLabel: {
    color: c.textDim
  },
  clearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    height: 48,
    paddingHorizontal: spacing.lg
  },
  helper: {
    marginTop: -6
  },
  messageBlock: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: c.dangerMuted,
    borderRadius: radii.md,
    padding: spacing.md
  },
  version: {
    textAlign: 'center',
    color: c.textFaint,
    paddingTop: spacing.xs
  }
})
