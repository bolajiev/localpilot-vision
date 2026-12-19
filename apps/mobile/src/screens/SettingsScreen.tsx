import { useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native'
import { isAuraError } from '@aura/core'
import { theme } from '../theme'
import { formatBytes, formatDuration } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { ACTIVE_MODEL, MOBILE_RUNTIME_LABEL } from '../services/vision'
import {
  checkForOtaUpdate,
  getUpdateInfo,
  reloadAfterUpdate,
  type MobileUpdateInfo
} from '../services/updates'
import { AppButton, Badge, Banner, Card, ConfirmSheet, ProgressBar, SectionTitle } from '../components/ui'

const c = theme.colors
const APP_VERSION = '0.1.0'

function errorText(error: unknown, fallback: string): string {
  if (isAuraError(error)) return error.userMessage
  if (error instanceof Error) return error.message
  return fallback
}

export function SettingsScreen({ aura, onOpenDevices }: { aura: AuraMobileController; onOpenDevices: () => void }) {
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
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        <View style={{ gap: 4 }}>
          <Text style={styles.screenTitle}>Settings</Text>
          <Text style={styles.screenLede}>Local model, privacy controls and what lives on this phone.</Text>
        </View>

        <Card style={{ gap: 12 }}>
          <SectionTitle
            title="Local vision model"
            subtitle="Runs on this phone’s CPU. No cloud vision API is used."
            right={
              <Badge
                label={aura.visionReady ? 'READY' : loadingModel ? 'LOADING' : modelError ? 'NEEDS ATTENTION' : 'NOT LOADED'}
                tone={aura.visionReady ? 'local' : modelError ? 'danger' : 'muted'}
              />
            }
          />
          <View style={styles.keyValueList}>
            <KeyValue label="Model" value={ACTIVE_MODEL.id} />
            <KeyValue label="Quantization" value={ACTIVE_MODEL.quantization} />
            <KeyValue label="Runtime" value={MOBILE_RUNTIME_LABEL} />
            <KeyValue label="License" value={ACTIVE_MODEL.license} />
          </View>

          {loadingModel ? (
            <View style={{ gap: 6 }}>
              <ProgressBar progress={status?.progress} />
              <Text style={styles.smallText}>{status?.message || 'Preparing the local model…'}</Text>
            </View>
          ) : aura.visionReady ? (
            <Text style={styles.smallText}>
              Model is loaded and ready. The first analysis warms up the runtime; later questions are faster.
            </Text>
          ) : (
            <Text style={styles.smallText}>
              The model loads automatically on your first image question. You can prepare it now while you are on Wi-Fi
              so model files are cached before you need them.
            </Text>
          )}

          {aura.visionError ? (
            <Banner tone="danger" title="Local model could not be prepared" message={aura.visionError} />
          ) : null}

          {!aura.visionReady && !loadingModel ? (
            <AppButton label="Prepare model now" variant="secondary" onPress={() => void aura.prepareLocalModel()} />
          ) : null}
          <Text style={styles.finePrint}>
            Model files are distributed once by the QVAC runtime from {ACTIVE_MODEL.source.replace('https://', '')} and
            cached in AURA’s private app documents. App updates and OTA JS updates reuse this cache, so you do not
            re-download the model for every update. Images sent for analysis stay on this phone.
          </Text>
        </Card>

        <Card style={{ gap: 12 }}>
          <SectionTitle
            title="Sync & privacy"
            subtitle="Text sync is separate from image sharing."
            right={<Badge label={syncEnabled ? 'SYNC ON' : 'SYNC OFF'} tone={syncEnabled ? 'info' : 'offline'} />}
          />
          <View style={styles.switchRow}>
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <Text style={styles.rowTitle}>Sync conversation text</Text>
              <Text style={styles.rowSub}>
                Mirrors conversation titles, messages and your edits to your Supabase account when you are signed in.
                Images are never uploaded by this setting.
              </Text>
            </View>
            <Switch
              accessibilityLabel="Sync conversation text"
              value={syncEnabled}
              disabled={!aura.syncConfigured}
              onValueChange={aura.setSyncEnabled}
              trackColor={{ false: c.surfaceHover, true: 'rgba(245, 245, 243, 0.45)' }}
              thumbColor={syncEnabled ? c.accent : c.textMuted}
            />
          </View>
          {!aura.syncConfigured ? (
            <Banner
              tone="info"
              title="Sync is not configured"
              message="AURA is running local-only. Add a Supabase project URL and anon key in Devices to turn on optional sync and handoffs."
              actionLabel="Open Devices"
              onAction={onOpenDevices}
            />
          ) : !signedIn ? (
            <Banner
              tone="info"
              message="You are signed out, so nothing is syncing right now. Sign in from Devices to use sync and handoffs."
              actionLabel="Open Devices"
              onAction={onOpenDevices}
            />
          ) : (
            <Text style={styles.smallText}>
              Signed in as {aura.auth.email ?? 'your account'}. {syncEnabled
                ? 'Text-only sync is active.'
                : 'Text sync is paused until you turn this back on.'}
            </Text>
          )}
          <View style={styles.divider} />
          <Text style={styles.rowTitle}>Images</Text>
          <Text style={styles.rowSub}>
            {stats.attachments === 0
              ? 'No images are stored on this phone yet.'
              : `${stats.attachments} image${stats.attachments === 1 ? '' : 's'} (${formatBytes(stats.localBytes)}) are stored locally on this phone or downloaded from your private storage. An image only leaves this phone when you confirm “Upload image” or tick it in a handoff.`}
          </Text>
        </Card>

        <Card style={{ gap: 12 }}>
          <SectionTitle title="Local data" subtitle="Stored in AURA’s private app documents on this phone." />
          <View style={styles.statsRow}>
            <Stat label="Conversations" value={String(stats.conversations)} />
            <Stat label="Messages" value={String(stats.messages)} />
            <Stat label="Images" value={String(stats.attachments)} />
            <Stat label="Local images" value={formatBytes(stats.localBytes)} />
          </View>
          {stats.latestRun ? (
            <Text style={styles.smallText}>
              Last analysis: {stats.latestRun.modelId} · {stats.latestRun.success ? 'completed' : 'failed'} in{' '}
              {formatDuration(stats.latestRun.durationMs)} on {stats.latestRun.devicePlatform}.
            </Text>
          ) : (
            <Text style={styles.smallText}>No analysis has run on this phone yet.</Text>
          )}
          {aura.saveError ? (
            <Banner tone="warning" title="Local save needs attention" message={aura.saveError} />
          ) : null}
          {activeRun ? (
            <Text style={styles.finePrint}>
              Cancel the running analysis in its conversation before clearing local data.
            </Text>
          ) : null}
          <AppButton
            label="Clear local data…"
            variant="dangerGhost"
            disabled={activeRun}
            onPress={() => {
              setClearError(null)
              setClearOpen(true)
            }}
          />
          <Text style={styles.finePrint}>
            Clearing removes conversations, messages, local image copies and this phone’s device identity, and signs you
            out. Copies already synced to your account (and shared images in your private storage) are not deleted by
            this button; delete conversations individually or use the account deletion function described in the README.
          </Text>
        </Card>

        <Card style={{ gap: 12 }}>
          <SectionTitle
            title="App updates (over the air)"
            subtitle="JS and UI updates via EAS Update, without rebuilding."
            right={
              <Badge
                label={updateInfo.enabled ? 'OTA ON' : 'OTA OFF'}
                tone={updateInfo.enabled ? 'info' : 'offline'}
              />
            }
          />
          <Text style={styles.smallText}>
            {updateInfo.enabled
              ? `Channel ${updateInfo.channel ?? 'default'}${updateInfo.runtimeVersion ? ` · runtime ${updateInfo.runtimeVersion}` : ''}${updateInfo.updateId ? ` · update ${updateInfo.updateId.slice(0, 8)}` : ' · embedded build'}. Updates replace only the JS bundle; the cached model and conversations are kept.`
              : 'This build has no update channel configured (local/development or embedded build). Add EXPO_UPDATES_URL and EAS_PROJECT_ID when building with EAS to enable over-the-air JS updates.'}
          </Text>
          {otaMessage ? <Text style={styles.smallText}>{otaMessage}</Text> : null}
          {otaReady ? (
            <AppButton label="Reload to apply update" onPress={() => void applyUpdate()} loading={otaBusy} />
          ) : (
            <AppButton
              label="Check for updates"
              variant="secondary"
              onPress={() => void checkUpdates()}
              loading={otaBusy}
              disabled={!updateInfo.enabled}
            />
          )}
          {otaError ? <Text style={styles.errorText}>{otaError}</Text> : null}
          <Text style={styles.finePrint}>
            Native dependency changes still require a new EAS build with a higher app version. JavaScript, styling,
            copy and prompt changes ship as OTA updates on the same runtime version.
          </Text>
        </Card>

        <Card tone="canvas" style={{ gap: 8 }}>
          <Text style={styles.rowTitle}>About AURA</Text>
          <Text style={styles.smallText}>
            AURA {APP_VERSION} for Android · local-first visual assistant. It explains what it sees, reads documents and
            suggests next steps. It never clicks, types, sends, buys or runs commands on your behalf.
          </Text>
          <Text style={styles.finePrint}>
            VisionPsy2-850M and its vision projector are Apache-2.0 licensed. QVAC SDK {MOBILE_RUNTIME_LABEL.replace('@qvac/sdk@', 'v').replace('+expo', '')}.
          </Text>
        </Card>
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
        <Text style={styles.sheetText}>
          This removes {stats.conversations} conversation{stats.conversations === 1 ? '' : 's'}, {stats.messages} message
          {stats.messages === 1 ? '' : 's'} and {stats.attachments} local image cop
          {stats.attachments === 1 ? 'y' : 'ies'} from this phone, resets this phone’s device identity, and signs it
          out.
        </Text>
        <Text style={styles.sheetText}>
          Synced text in your account is kept unless you delete those conversations first. This cannot be undone on this
          phone.
        </Text>
      </ConfirmSheet>
    </View>
  )
}

function KeyValue({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.keyValueRow}>
      <Text style={styles.keyLabel}>{label}</Text>
      <Text style={styles.keyValue}>{value}</Text>
    </View>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statBox}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 44, gap: 18 },
  screenTitle: { color: c.text, fontSize: 27, fontWeight: '700', letterSpacing: -0.6 },
  screenLede: { color: c.textMuted, fontSize: 14, lineHeight: 21 },
  keyValueList: { gap: 6 },
  keyValueRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  keyLabel: { color: c.textFaint, fontSize: 12, width: 96, paddingTop: 1 },
  keyValue: { color: c.text, fontSize: 12.5, lineHeight: 18, flex: 1, fontWeight: '600' },
  smallText: { color: c.textMuted, fontSize: 13, lineHeight: 19 },
  errorText: { color: c.danger, fontSize: 12.5, lineHeight: 18 },
  finePrint: { color: c.textFaint, fontSize: 11.5, lineHeight: 17 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTitle: { color: c.text, fontSize: 14, fontWeight: '700' },
  rowSub: { color: c.textMuted, fontSize: 12.5, lineHeight: 18 },
  divider: { height: 1, backgroundColor: c.border },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statBox: {
    flexGrow: 1,
    flexBasis: '45%',
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    backgroundColor: c.canvas,
    padding: 10,
    gap: 2
  },
  statValue: { color: c.text, fontSize: 17, fontWeight: '700' },
  statLabel: { color: c.textFaint, fontSize: 11.5 },
  sheetText: { color: c.textMuted, fontSize: 13.5, lineHeight: 20 }
})
