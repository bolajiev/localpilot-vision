import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { isAuraError } from '@aura/core'
import type { Device, Handoff } from '@aura/schemas'
import { theme } from '../theme'
import { formatRelative } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { AppButton, Badge, Banner, Card, ConfirmSheet, Field, SectionTitle } from '../components/ui'
import { AuthForm } from '../components/AuthForm'
import { PairScanner } from '../components/PairScanner'

const c = theme.colors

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

export function DevicesScreen({
  aura,
  onOpenConversation
}: {
  aura: AuraMobileController
  onOpenConversation: (conversationId: string) => void
}) {
  const [url, setUrl] = useState('')
  const [anonKey, setAnonKey] = useState('')
  const [configBusy, setConfigBusy] = useState(false)
  const [configError, setConfigError] = useState<string | null>(null)
  const [scannerOpen, setScannerOpen] = useState(false)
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

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 4 }}>
          <Text style={styles.screenTitle}>Devices & sync</Text>
          <Text style={styles.screenLede}>
            AURA works without sync. Add your own Supabase project, sign in with the same account on desktop and phone,
            then pair the two for handoffs.
          </Text>
        </View>

        {!aura.syncConfigured ? (
          <>
            <Card tone="accent" style={{ gap: 8 }}>
              <Text style={styles.cardTitle}>Local-only right now</Text>
              <Text style={styles.bodyText}>
                Analysis, conversation history and images all work on this phone without any account. Sync and handoff
                stay off until you configure a Supabase project below.
              </Text>
            </Card>

            <Card style={{ gap: 12 }}>
              <Text style={styles.cardTitle}>Connect your Supabase project</Text>
              <Text style={styles.bodyText}>
                Use the same project URL and anon/public key as your desktop build. The anon key is stored on this phone
                and is protected by the same row-level security policies as the desktop app.
              </Text>
              <Field
                label="Supabase project URL"
                value={url}
                onChangeText={setUrl}
                placeholder="https://your-project.supabase.co"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                editable={!configBusy}
              />
              <Field
                label="Supabase anon/public key"
                value={anonKey}
                onChangeText={setAnonKey}
                placeholder="eyJhbGciOi…"
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                editable={!configBusy}
                hint="Only the anon/public key goes here — never a service-role key."
              />
              {configError ? (
                <View style={styles.errorBox}>
                  <Text style={{ color: c.danger, fontSize: 13, lineHeight: 19 }}>{configError}</Text>
                </View>
              ) : null}
              <AppButton
                label="Save sync configuration"
                onPress={() => void submitConfig()}
                loading={configBusy}
                disabled={!url.trim() || !anonKey.trim()}
              />
            </Card>

            <Text style={styles.footnote}>
              No Supabase project yet? See the README for local setup and the SQL migration in supabase/migrations.
            </Text>
          </>
        ) : (
          <>
            <Card tone="canvas" style={{ gap: 8 }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.cardTitle}>Sync project connected</Text>
                  <Text style={styles.bodyText} numberOfLines={1}>
                    {hostOf(aura.syncServiceUrl ?? '')}
                  </Text>
                </View>
                <Badge label={aura.syncEnvConfigured ? 'FROM BUILD ENV' : 'CONFIGURED'} tone="offline" />
              </View>
              {!signedIn && !authLoading && !aura.syncEnvConfigured ? (
                <AppButton
                  label="Change sync project"
                  variant="ghost"
                  small
                  style={{ alignSelf: 'flex-start' }}
                  loading={configBusy}
                  onPress={() => void disconnectProject()}
                />
              ) : null}
            </Card>

            {authLoading ? (
              <Card>
                <Text style={styles.bodyText}>Checking your saved session on this phone…</Text>
              </Card>
            ) : !signedIn ? (
              <Card style={{ gap: 12 }}>
                <View style={{ gap: 4 }}>
                  <Text style={styles.cardTitle}>Sign in to sync</Text>
                  <Text style={styles.bodyText}>
                    Create an account or sign in with the same email and password you use on your desktop. Session
                    tokens are kept in the phone’s secure keystore.
                  </Text>
                </View>
                <AuthForm onSignIn={aura.signIn} onSignUp={aura.signUp} />
              </Card>
            ) : (
              <>
                <Card style={{ gap: 10 }}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.cardTitle}>Signed in</Text>
                      <Text style={styles.bodyText} numberOfLines={1}>
                        {aura.auth.email ?? 'Account'}
                      </Text>
                    </View>
                    <AppButton label="Sign out" variant="secondary" small onPress={() => setSignOutOpen(true)} />
                  </View>
                  <View style={styles.divider} />
                  <Text style={styles.labelSmall}>THIS PHONE</Text>
                  <Text style={styles.deviceName}>{aura.data?.deviceName ?? 'Android phone'}</Text>
                  <Text style={styles.mono}>
                    ID {currentDeviceId.slice(0, 8)}… · {thisDevice?.revokedAt ? 'revoked for sync' : 'paired to your account'}
                  </Text>
                  {aura.deviceError ? (
                    <Banner
                      tone="danger"
                      title="Sync registration needs attention"
                      message={aura.deviceError}
                      actionLabel="Retry"
                      onAction={() => void aura.retryRegistration()}
                    />
                  ) : null}
                </Card>

                <Card style={{ gap: 10 }}>
                  <SectionTitle
                    title="Pair with your desktop"
                    subtitle="Pairing is one-time per device and makes handoffs possible."
                  />
                  <Text style={styles.bodyText}>
                    On your Windows desktop, sign in to the same account, open Devices, and choose Show pairing code.
                    Then scan it here.
                  </Text>
                  <AppButton label="Scan desktop QR code" onPress={() => setScannerOpen(true)} />
                  {aura.deviceError ? (
                    <Text style={styles.footnote}>
                      If your phone was revoked, pair it again from an active device or ask for a fresh pairing code.
                    </Text>
                  ) : null}
                </Card>

                <Card style={{ gap: 10 }}>
                  <SectionTitle
                    title="Your devices"
                    subtitle="Revoking a device blocks it from syncing and handoffs."
                    right={
                      <AppButton
                        label="Refresh"
                        variant="ghost"
                        small
                        loading={aura.devicesLoading}
                        onPress={() => void aura.refreshDevices()}
                      />
                    }
                  />
                  {otherDevices.length === 0 ? (
                    <Text style={styles.bodyText}>
                      No other devices yet. Sign in on your desktop with the same account; it will appear here after you
                      pair this phone.
                    </Text>
                  ) : (
                    otherDevices.map((device) => {
                      const revoked = Boolean(device.revokedAt)
                      return (
                        <View key={device.id} style={styles.deviceRow}>
                          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <Text style={styles.deviceName} numberOfLines={1}>
                                {device.deviceName}
                              </Text>
                              {revoked ? (
                                <Badge label="REVOKED" tone="danger" />
                              ) : (
                                <Badge label={device.platform.toUpperCase()} tone="accent" />
                              )}
                            </View>
                            <Text style={styles.deviceMeta}>
                              {revoked
                                ? `Revoked ${formatRelative(device.revokedAt ?? '')}`
                                : `Last seen ${formatRelative(device.lastSeenAt)} · app ${device.appVersion}`}
                            </Text>
                          </View>
                          {!revoked ? (
                            <AppButton
                              label="Revoke"
                              variant="dangerGhost"
                              small
                              onPress={() => {
                                setRevokeError(null)
                                setRevokeTarget(device)
                              }}
                            />
                          ) : null}
                        </View>
                      )
                    })
                  )}
                  <Text style={styles.footnote}>
                    Revoked devices keep whatever was already downloaded locally, but cannot sync or receive new handoffs.
                  </Text>
                </Card>

                <Card style={{ gap: 10 }}>
                  <SectionTitle
                    title="Handoffs for this phone"
                    subtitle="Conversations sent from your other devices, with text and optional shared images."
                    right={
                      <AppButton
                        label="Refresh"
                        variant="ghost"
                        small
                        loading={aura.handoffsLoading}
                        onPress={() => void aura.refreshHandoffs()}
                      />
                    }
                  />
                  <AppButton
                    label={pulling ? 'Pulling from your account…' : 'Pull conversations & handoffs'}
                    variant="secondary"
                    loading={pulling}
                    onPress={() => void pullEverything()}
                  />
                  {aura.handoffError ? (
                    <Banner tone="danger" title="Handoff inbox unavailable" message={aura.handoffError} />
                  ) : null}
                  {activeHandoffs.length === 0 ? (
                    <Text style={styles.bodyText}>
                      Nothing waiting. When you send a conversation from your desktop, it will appear here so you can
                      continue on this phone.
                    </Text>
                  ) : (
                    activeHandoffs.map((handoff) => {
                      const opened = handoff.status === 'opened'
                      const sourceName = deviceNames[handoff.sourceDeviceId] ?? 'Another device'
                      const title = conversationTitles[handoff.conversationId] ?? 'Conversation from your desktop'
                      const sharedCount = handoff.attachmentIdsShared.length
                      return (
                        <View key={handoff.id} style={styles.handoffCard}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <Text style={styles.handoffTitle} numberOfLines={1}>
                              {title}
                            </Text>
                            <Badge label={opened ? 'OPENED' : 'NEW'} tone={opened ? 'muted' : 'accent'} />
                          </View>
                          <Text style={styles.deviceMeta}>
                            From {sourceName} · {formatRelative(handoff.createdAt)}
                            {sharedCount > 0
                              ? ` · ${sharedCount} shared image${sharedCount === 1 ? '' : 's'}`
                              : ' · text only'}
                          </Text>
                          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                            <AppButton
                              label={opened ? 'Open again' : 'Open conversation'}
                              small
                              loading={openingHandoffId === handoff.id}
                              disabled={openingHandoffId !== null}
                              onPress={() => void openHandoff(handoff)}
                              style={{ flex: 1 }}
                            />
                            <AppButton
                              label="Revoke"
                              variant="dangerGhost"
                              small
                              onPress={() => setHandoffRevokeTarget(handoff)}
                            />
                          </View>
                        </View>
                      )
                    })
                  )}
                  <Text style={styles.footnote}>
                    Handoffs carry conversation text automatically. Images stay on the sending device unless that person
                    ticks them for upload when sending the handoff.
                  </Text>
                </Card>
              </>
            )}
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
        <Text style={styles.sheetText}>
          You will stop syncing and receiving handoffs on this phone. Your local conversations and image copies remain on
          this phone, and synced copies stay in your account.
        </Text>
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
        <Text style={styles.sheetText}>
          {revokeTarget?.deviceName ?? 'That device'} will lose access to sync and handoffs immediately. To use it with
          your account again, you will need to pair it from an active device. Its already-downloaded local data stays
          where it is.
        </Text>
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
        <Text style={styles.sheetText}>
          The receiving device will no longer be able to open this handoff from the inbox. Conversation text already
          synced to the account is not deleted by revoking a handoff.
        </Text>
      </ConfirmSheet>
    </View>
  )
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 44, gap: 18 },
  screenTitle: { color: c.text, fontSize: 27, fontWeight: '700', letterSpacing: -0.6 },
  screenLede: { color: c.textMuted, fontSize: 14, lineHeight: 21 },
  cardTitle: { color: c.text, fontSize: 16, fontWeight: '700', letterSpacing: -0.2 },
  bodyText: { color: c.textMuted, fontSize: 13.5, lineHeight: 20 },
  footnote: { color: c.textFaint, fontSize: 12, lineHeight: 18 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  divider: { height: 1, backgroundColor: c.border },
  labelSmall: { color: c.textFaint, fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  deviceName: { color: c.text, fontSize: 14.5, fontWeight: '600', flexShrink: 1 },
  deviceMeta: { color: c.textFaint, fontSize: 12, lineHeight: 17 },
  mono: { color: c.textFaint, fontSize: 11.5, lineHeight: 17 },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.canvas
  },
  handoffCard: {
    gap: 5,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 243, 0.3)',
    backgroundColor: 'rgba(245, 245, 243, 0.06)'
  },
  handoffTitle: { color: c.text, fontSize: 14.5, fontWeight: '700', flexShrink: 1 },
  errorBox: {
    backgroundColor: c.dangerMuted,
    borderColor: 'rgba(245, 245, 243, 0.3)',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10
  },
  sheetText: { color: c.textMuted, fontSize: 13.5, lineHeight: 20 }
})
