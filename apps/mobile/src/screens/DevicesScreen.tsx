import { useMemo, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from '../components/safe-area'
import { isAuraError } from '@aura/core'
import type { Device, Handoff } from '@aura/schemas'
import { colors, layout, radii, spacing } from '../theme'
import { useAndroidKeyboardInset } from '../hooks/useAndroidKeyboardInset'
import { formatRelative } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { Icon, type IconName } from '../components/icon'
import {
  AppButton,
  AppText,
  Badge,
  Banner,
  ConfirmSheet,
  Field,
  Group,
  IconButton,
  Row,
  ScreenHeader,
  SectionHeader,
  Separator
} from '../components/ui'
import { AuthForm } from '../components/AuthForm'
import { PairScanner } from '../components/PairScanner'

const c = colors

function errorText(error: unknown, fallback: string): string {
  if (isAuraError(error)) return error.userMessage
  if (error instanceof Error) return error.message
  return fallback
}

function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

function platformIcon(platform: Device['platform']): IconName {
  if (platform === 'android' || platform === 'ios') return 'phone-portrait-outline'
  return 'desktop-outline'
}

export function DevicesScreen({
  aura,
  openScannerOnMount = false,
  onBack,
  onOpenConversation
}: {
  aura: AuraMobileController
  openScannerOnMount?: boolean
  onBack?: () => void
  onOpenConversation: (conversationId: string) => void
}) {
  const keyboardInset = useAndroidKeyboardInset()
  const insets = useSafeAreaInsets()
  const [url, setUrl] = useState('')
  const [anonKey, setAnonKey] = useState('')
  const [configBusy, setConfigBusy] = useState(false)
  const [configError, setConfigError] = useState<string | null>(null)
  const [scannerOpen, setScannerOpen] = useState(openScannerOnMount)
  const [pulling, setPulling] = useState(false)
  const [openingHandoffId, setOpeningHandoffId] = useState<string | null>(null)
  const [signOutOpen, setSignOutOpen] = useState(false)
  const [signOutBusy, setSignOutBusy] = useState(false)
  const [revokeTarget, setRevokeTarget] = useState<Device | null>(null)
  const [revokeBusy, setRevokeBusy] = useState(false)
  const [revokeError, setRevokeError] = useState<string | null>(null)
  const [handoffRevokeTarget, setHandoffRevokeTarget] = useState<Handoff | null>(null)
  const [handoffRevokeBusy, setHandoffRevokeBusy] = useState(false)

  const signedIn = aura.auth.status === 'signed_in'
  const authLoading = aura.auth.status === 'loading'
  const currentDeviceId = aura.data?.deviceId ?? ''

  const deviceNames = useMemo(() => {
    const map: Record<string, string> = {}
    for (const device of aura.devices) map[device.id] = device.deviceName
    return map
  }, [aura.devices])

  const conversationTitles = useMemo(() => {
    const map: Record<string, string> = {}
    for (const conversation of aura.data?.conversations ?? []) map[conversation.id] = conversation.title
    return map
  }, [aura.data?.conversations])

  const otherDevices = aura.devices.filter((device) => device.id !== currentDeviceId)
  const thisDevice = aura.devices.find((device) => device.id === currentDeviceId)
  const activeHandoffs = aura.handoffs.filter((handoff) => handoff.status !== 'revoked')

  const submitConfig = async () => {
    setConfigError(null)
    setConfigBusy(true)
    try {
      await aura.configureSync(url, anonKey)
      setUrl('')
      setAnonKey('')
    } catch (error) {
      setConfigError(errorText(error, 'Sync configuration could not be saved.'))
    } finally {
      setConfigBusy(false)
    }
  }

  const disconnectProject = async () => {
    setConfigBusy(true)
    setConfigError(null)
    try {
      await aura.signOut().catch(() => undefined)
      await aura.clearSyncConfig()
    } catch (error) {
      setConfigError(errorText(error, 'The sync project could not be cleared.'))
    } finally {
      setConfigBusy(false)
    }
  }

  const pullEverything = async () => {
    setPulling(true)
    try {
      await aura.pullRemote(false)
      await aura.refreshHandoffs()
    } finally {
      setPulling(false)
    }
  }

  const openHandoff = async (handoff: Handoff) => {
    if (openingHandoffId) return
    setOpeningHandoffId(handoff.id)
    try {
      const conversationId = await aura.openHandoff(handoff)
      onOpenConversation(conversationId)
    } catch (error) {
      aura.pushToast('error', errorText(error, 'That handoff could not be opened.'))
    } finally {
      setOpeningHandoffId(null)
    }
  }

  const confirmSignOut = async () => {
    setSignOutBusy(true)
    try {
      await aura.signOut()
      setSignOutOpen(false)
      aura.pushToast('success', 'Signed out on this phone. Local conversations and images were kept.')
    } catch (error) {
      aura.pushToast('error', errorText(error, 'Sign out did not finish cleanly.'))
      setSignOutOpen(false)
    } finally {
      setSignOutBusy(false)
    }
  }

  const confirmRevokeDevice = async () => {
    if (!revokeTarget) return
    setRevokeBusy(true)
    setRevokeError(null)
    try {
      await aura.revokeDevice(revokeTarget.id)
      setRevokeTarget(null)
    } catch (error) {
      setRevokeError(errorText(error, 'That device could not be revoked. Check your connection and try again.'))
    } finally {
      setRevokeBusy(false)
    }
  }

  const confirmRevokeHandoff = async () => {
    if (!handoffRevokeTarget) return
    setHandoffRevokeBusy(true)
    try {
      await aura.revokeHandoff(handoffRevokeTarget.id)
      setHandoffRevokeTarget(null)
    } catch (error) {
      aura.pushToast('error', errorText(error, 'That handoff could not be revoked.'))
      setHandoffRevokeTarget(null)
    } finally {
      setHandoffRevokeBusy(false)
    }
  }

  const projectRow = aura.syncConfigured ? (
    <Group>
      <Row>
        <View style={styles.leadingMark}>
          <Icon name="cloud-done-outline" size={19} color={c.text} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          <AppText variant="headline">Sync project</AppText>
          <AppText variant="footnote" numberOfLines={1}>
            {hostOf(aura.syncServiceUrl ?? '')}
          </AppText>
        </View>
        <Badge label={aura.syncEnvConfigured ? 'BUILD ENV' : 'SAVED'} tone="muted" />
      </Row>
      {!signedIn && !authLoading && !aura.syncEnvConfigured ? (
        <>
          <Separator inset={60} />
          <Row>
            <View style={{ flex: 1 }}>
              <AppButton
                label="Change sync project"
                variant="ghost"
                size="sm"
                icon="swap-horizontal-outline"
                loading={configBusy}
                onPress={() => void disconnectProject()}
                style={{ alignSelf: 'flex-start', marginLeft: -spacing.md }}
              />
            </View>
          </Row>
        </>
      ) : null}
    </Group>
  ) : null

  return (
    <KeyboardAvoidingView
      style={[{ flex: 1, backgroundColor: c.canvas }, keyboardInset > 0 ? { paddingBottom: keyboardInset } : null]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.sm }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.titleRow}>
          {onBack ? (
            <IconButton
              icon="chevron-back"
              accessibilityLabel="Back"
              onPress={onBack}
              tint={c.text}
              iconSize={24}
              style={{ marginLeft: -spacing.sm }}
            />
          ) : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            <ScreenHeader
              title="Desktop link"
              subtitle="Link LocalPilot Vision on this phone with your computer."
              style={{ paddingHorizontal: 0, paddingBottom: 0 }}
            />
          </View>
        </View>

        {!aura.syncConfigured ? (
          <>
            <View style={styles.introBlock}>
              <View style={styles.introIcon}>
                <Icon name="cloud-offline-outline" size={22} color={c.text} />
              </View>
              <View style={{ flex: 1, gap: spacing.xxs }}>
                <AppText variant="subheading">Works on this phone</AppText>
                <AppText variant="callout">
                  LocalPilot Vision works without an account. Set up sync only if you want to use it on more than one device.
                </AppText>
              </View>
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Connect sync" />
              <Group style={{ padding: spacing.lg, gap: spacing.lg }}>
                <AppText variant="subhead">
                  Enter the same project details you use on your computer.
                </AppText>
                <Field
                  label="Project URL"
                  value={url}
                  onChangeText={setUrl}
                  placeholder="https://your-project.supabase.co"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  editable={!configBusy}
                />
                <Field
                  label="Public key"
                  value={anonKey}
                  onChangeText={setAnonKey}
                  placeholder="eyJhbGciOi…"
                  autoCapitalize="none"
                  autoCorrect={false}
                  secureTextEntry
                  editable={!configBusy}
                  hint="Use the public key only."
                />
                {configError ? (
                  <View style={styles.inlineError} accessibilityRole="alert">
                    <Icon name="alert-circle-outline" size={18} color={c.danger} />
                    <AppText variant="subhead" tone="danger" style={{ flex: 1 }} selectable>
                      {configError}
                    </AppText>
                  </View>
                ) : null}
                <AppButton
                  label="Save sync configuration"
                  icon="link-outline"
                  onPress={() => void submitConfig()}
                  loading={configBusy}
                  disabled={!url.trim() || !anonKey.trim()}
                />
              </Group>
              <AppText variant="footnote" style={{ paddingHorizontal: spacing.xs }}>
                Need setup help? See the README.
              </AppText>
            </View>
          </>
        ) : authLoading ? (
          <>
            {projectRow}
            <Group>
              <Row>
                <ActivityIndicator size="small" color={c.textMuted} />
                <AppText variant="callout" style={{ flex: 1 }}>
                  Checking your saved session on this phone…
                </AppText>
              </Row>
            </Group>
          </>
        ) : !signedIn ? (
          <>
            {projectRow}
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Sign in" />
              <Group style={{ padding: spacing.lg, gap: spacing.lg }}>
                <AppText variant="callout">
                  Use the same account you use on your computer.
                </AppText>
                <AuthForm onSignIn={aura.signIn} onSignUp={aura.signUp} />
              </Group>
            </View>
          </>
        ) : (
          <>
            {projectRow}

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Account" />
              <Group>
                <Row>
                  <View style={styles.leadingMark}>
                    <Icon name="person-circle-outline" size={20} color={c.text} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                    <AppText variant="headline">Signed in</AppText>
                    <AppText variant="footnote" numberOfLines={1}>
                      {aura.auth.email ?? 'Account'}
                    </AppText>
                  </View>
                  <AppButton label="Sign out" variant="secondary" size="sm" onPress={() => setSignOutOpen(true)} />
                </Row>
                <Separator inset={60} />
                <Row>
                  <View style={styles.leadingMark}>
                    <Icon name="phone-portrait-outline" size={20} color={c.text} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                    <AppText variant="headline">{aura.data?.deviceName ?? 'Android phone'}</AppText>
                    <AppText variant="footnote" numberOfLines={1}>
                      {thisDevice?.revokedAt ? 'Sync is off for this phone' : 'This phone'}
                    </AppText>
                  </View>
                </Row>
              </Group>
              {aura.deviceError ? (
                <Banner
                  tone="danger"
                  title="Sync registration needs attention"
                  message={aura.deviceError}
                  actionLabel="Retry"
                  onAction={() => void aura.retryRegistration()}
                />
              ) : null}
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Pair a desktop" />
              <Group>
                <Row
                  onPress={() => setScannerOpen(true)}
                  accessibilityLabel="Scan desktop QR code"
                >
                  <View style={styles.leadingMark}>
                    <Icon name="qr-code-outline" size={20} color={c.text} />
                  </View>
                  <View style={{ flex: 1, gap: spacing.xxs }}>
                    <AppText variant="headline">Scan desktop QR code</AppText>
                    <AppText variant="footnote">
                      On your computer, open Devices and show the pairing code. Then scan it here.
                    </AppText>
                  </View>
                  <Icon name="chevron-forward" size={17} color={c.textFaint} />
                </Row>
              </Group>
              {aura.deviceError ? (
                <AppText variant="footnote" style={{ paddingHorizontal: spacing.xs }}>
                  If this phone was revoked, pair it again from an active device or ask for a fresh pairing code.
                </AppText>
              ) : null}
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title="Paired devices"
                trailing={
                  <IconButton
                    icon="refresh-outline"
                    accessibilityLabel="Refresh devices"
                    loading={aura.devicesLoading}
                    onPress={() => void aura.refreshDevices()}
                    size={36}
                    iconSize={18}
                  />
                }
              />
              <Group>
                {otherDevices.length === 0 ? (
                  <Row>
                    <View style={styles.leadingMark}>
                      <Icon name="desktop-outline" size={20} color={c.textMuted} />
                    </View>
                    <View style={{ flex: 1, gap: spacing.xxs }}>
                      <AppText variant="calloutStrong">No other devices yet</AppText>
                      <AppText variant="footnote">
                        Sign in on your computer with the same account, then pair this phone.
                      </AppText>
                    </View>
                  </Row>
                ) : (
                  otherDevices.map((device, index) => {
                    const revoked = Boolean(device.revokedAt)
                    return (
                      <View key={device.id}>
                        {index > 0 ? <Separator inset={60} /> : null}
                        <Row>
                          <View style={styles.leadingMark}>
                            <Icon name={platformIcon(device.platform)} size={20} color={revoked ? c.textFaint : c.text} />
                          </View>
                          <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                            <AppText variant="headline" numberOfLines={1} style={revoked ? { color: c.textMuted } : undefined}>
                              {device.deviceName}
                            </AppText>
                            <AppText variant="footnote" numberOfLines={1}>
                              {revoked
                                ? `Revoked ${formatRelative(device.revokedAt ?? '')}`
                                : `Last seen ${formatRelative(device.lastSeenAt)} · app ${device.appVersion}`}
                            </AppText>
                          </View>
                          {revoked ? (
                            <Badge label="REVOKED" tone="muted" />
                          ) : (
                            <AppButton
                              label="Revoke"
                              variant="dangerGhost"
                              size="sm"
                              onPress={() => {
                                setRevokeError(null)
                                setRevokeTarget(device)
                              }}
                            />
                          )}
                        </Row>
                      </View>
                    )
                  })
                )}
              </Group>
              <AppText variant="footnote" style={{ paddingHorizontal: spacing.xs }}>
                Revoking turns off sync for that device. Sessions already on it stay there.
              </AppText>
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title="Handoffs"
                trailing={
                  <IconButton
                    icon="refresh-outline"
                    accessibilityLabel="Refresh handoffs"
                    loading={aura.handoffsLoading}
                    onPress={() => void aura.refreshHandoffs()}
                    size={36}
                    iconSize={18}
                  />
                }
              />
              <AppButton
                label={pulling ? 'Pulling from your account…' : 'Pull sessions & handoffs'}
                icon="download-outline"
                variant="secondary"
                loading={pulling}
                onPress={() => void pullEverything()}
              />
              {aura.handoffError ? (
                <Banner tone="danger" title="Handoff inbox unavailable" message={aura.handoffError} />
              ) : null}
              <Group>
                {activeHandoffs.length === 0 ? (
                  <Row>
                    <View style={styles.leadingMark}>
                      <Icon name="file-tray-outline" size={20} color={c.textMuted} />
                    </View>
                    <View style={{ flex: 1, gap: spacing.xxs }}>
                      <AppText variant="calloutStrong">No handoffs waiting</AppText>
                      <AppText variant="footnote">
                        Send a session from your computer and it will appear here.
                      </AppText>
                    </View>
                  </Row>
                ) : (
                  activeHandoffs.map((handoff, index) => {
                    const opened = handoff.status === 'opened'
                    const sourceName = deviceNames[handoff.sourceDeviceId] ?? 'Another device'
                    const title = conversationTitles[handoff.conversationId] ?? 'Session from your desktop'
                    const sharedCount = handoff.attachmentIdsShared.length
                    const busy = openingHandoffId === handoff.id
                    return (
                      <View key={handoff.id}>
                        {index > 0 ? <Separator inset={60} /> : null}
                        <View style={styles.handoffRow}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Open handoff ${title}`}
                            accessibilityState={{ busy, disabled: openingHandoffId !== null }}
                            disabled={openingHandoffId !== null}
                            onPress={() => void openHandoff(handoff)}
                            style={({ pressed }) => [
                              styles.handoffMain,
                              pressed && !busy && { backgroundColor: c.surfacePressed },
                              openingHandoffId !== null && !busy && { opacity: 0.55 }
                            ]}
                          >
                            <View style={styles.leadingMark}>
                              <Icon
                                name={opened ? 'mail-open-outline' : 'mail-unread-outline'}
                                size={20}
                                color={opened ? c.textMuted : c.text}
                              />
                            </View>
                            <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                              <AppText variant="headline" numberOfLines={1}>
                                {title}
                              </AppText>
                              <AppText variant="footnote" numberOfLines={2}>
                                From {sourceName} · {formatRelative(handoff.createdAt)}
                                {sharedCount > 0
                                  ? ` · ${sharedCount} shared image${sharedCount === 1 ? '' : 's'}`
                                  : ' · text only'}
                              </AppText>
                            </View>
                            {busy ? (
                              <ActivityIndicator size="small" color={c.textMuted} />
                            ) : (
                              <Icon name="chevron-forward" size={17} color={c.textFaint} />
                            )}
                          </Pressable>
                          <View style={styles.handoffTrail}>
                            <IconButton
                              icon="trash-outline"
                              accessibilityLabel="Revoke handoff"
                              size={36}
                              iconSize={17}
                              onPress={() => setHandoffRevokeTarget(handoff)}
                            />
                          </View>
                        </View>
                      </View>
                    )
                  })
                )}
              </Group>
              <AppText variant="footnote" style={{ paddingHorizontal: spacing.xs }}>
                Text is sent automatically. Photos stay on the sending device unless you choose to share them.
              </AppText>
            </View>
          </>
        )}
      </ScrollView>

      <PairScanner
        visible={scannerOpen}
        onRedeem={aura.redeemPairing}
        onPaired={() => {
          void aura.refreshDevices()
        }}
        onClose={() => setScannerOpen(false)}
      />

      <ConfirmSheet
        visible={signOutOpen}
        title="Sign out on this phone?"
        confirmLabel="Sign out"
        busy={signOutBusy}
        onCancel={() => {
          if (!signOutBusy) setSignOutOpen(false)
        }}
        onConfirm={confirmSignOut}
      >
        <AppText variant="callout">
          You will stop syncing and receiving handoffs on this phone. Local conversations and image copies remain here,
          and synced copies stay in your account.
        </AppText>
      </ConfirmSheet>

      <ConfirmSheet
        visible={Boolean(revokeTarget)}
        title="Revoke this device?"
        confirmLabel="Revoke device"
        tone="danger"
        busy={revokeBusy}
        error={revokeError}
        onCancel={() => {
          if (!revokeBusy) setRevokeTarget(null)
        }}
        onConfirm={confirmRevokeDevice}
      >
        <AppText variant="callout">
          {revokeTarget?.deviceName ?? 'That device'} will lose access to sync and handoffs immediately. To use it with
          your account again, pair it from an active device. Its already-downloaded local data stays where it is.
        </AppText>
      </ConfirmSheet>

      <ConfirmSheet
        visible={Boolean(handoffRevokeTarget)}
        title="Revoke this handoff?"
        confirmLabel="Revoke handoff"
        tone="danger"
        busy={handoffRevokeBusy}
        onCancel={() => {
          if (!handoffRevokeBusy) setHandoffRevokeTarget(null)
        }}
        onConfirm={confirmRevokeHandoff}
      >
        <AppText variant="callout">
          The receiving device will no longer be able to open this handoff from the inbox. Conversation text already
          synced to the account is not deleted by revoking a handoff.
        </AppText>
      </ConfirmSheet>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs
  },
  content: {
    paddingHorizontal: layout.screen,
    paddingBottom: spacing.xxxl,
    gap: spacing.xl
  },
  introBlock: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, paddingHorizontal: spacing.xs },
  introIcon: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle
  },
  leadingMark: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised
  },
  handoffRow: { flexDirection: 'row', alignItems: 'center' },
  handoffMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.rowMinHeight,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    paddingVertical: spacing.md
  },
  handoffTrail: { paddingRight: spacing.sm },
  inlineError: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: c.dangerMuted,
    borderRadius: radii.md,
    padding: spacing.md
  }
})
