import { useEffect, useMemo, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { Conversation } from '@aura/schemas'
import { isAuraError } from '@aura/core'
import { theme } from '../theme'
import { formatBytes, formatRelative } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { AppButton, Badge, Card } from './ui'

const c = theme.colors

function handoffError(error: unknown): string {
  if (isAuraError(error)) return error.userMessage
  if (error instanceof Error) return error.message
  return 'The handoff could not be sent. Please try again.'
}

export function HandoffSheet({
  visible,
  aura,
  conversation,
  onClose,
  onOpenDevices,
  onOpenSettings
}: {
  visible: boolean
  aura: AuraMobileController
  conversation: Conversation
  onClose: () => void
  onOpenDevices: () => void
  onOpenSettings: () => void
}) {
  const currentDeviceId = aura.data?.deviceId ?? ''
  const eligibleDevices = useMemo(
    () => aura.devices.filter((device) => device.id !== currentDeviceId && !device.revokedAt),
    [aura.devices, currentDeviceId]
  )
  const attachments = useMemo(
    () =>
      (aura.data?.attachments ?? []).filter(
        (attachment) => attachment.conversationId === conversation.id && Boolean(attachment.localUri)
      ),
    [aura.data?.attachments, conversation.id]
  )

  const [targetDeviceId, setTargetDeviceId] = useState<string>('')
  const [shareIds, setShareIds] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!visible) return
    setError(null)
    setBusy(false)
    setShareIds({})
    setTargetDeviceId(eligibleDevices[0]?.id ?? '')
  }, [visible, eligibleDevices])

  const signedIn = aura.auth.status === 'signed_in'
  const syncOn = Boolean(aura.data?.settings.syncEnabled)
  const ready = aura.syncConfigured && signedIn && syncOn

  const toggleImage = (id: string) => {
    setShareIds((previous) => ({ ...previous, [id]: !previous[id] }))
  }

  const selectedAttachmentIds = attachments.filter((attachment) => shareIds[attachment.id]).map((item) => item.id)

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await aura.sendHandoffToDevice(conversation.id, targetDeviceId, selectedAttachmentIds)
      onClose()
    } catch (err) {
      setError(handoffError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={busy ? () => undefined : onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={busy ? undefined : onClose} accessible={false} />
        <View style={styles.sheet}>
          <View style={styles.head}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Send to your other device</Text>
              <Text style={styles.subtitle}>
                Hand off “{conversation.title}” so you can continue on your desktop with the same context.
              </Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close handoff sheet" onPress={onClose} style={styles.close}>
              <Text style={{ color: c.textMuted, fontSize: 20, lineHeight: 22 }}>×</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 8 }}>
            {!aura.syncConfigured ? (
              <Card tone="canvas">
                <Text style={styles.gateTitle}>Sync is not configured in this build</Text>
                <Text style={styles.gateText}>
                  Handoff needs Supabase (URL and anon key) configured in the app or build environment.
                </Text>
                <AppButton label="Open Devices & sync" variant="secondary" small onPress={onOpenDevices} />
              </Card>
            ) : !signedIn ? (
              <Card tone="canvas">
                <Text style={styles.gateTitle}>Sign in to send a handoff</Text>
                <Text style={styles.gateText}>
                  Sign in with the same account you use on your desktop, then pair your desktop from Devices.
                </Text>
                <AppButton label="Open Devices & sign in" variant="secondary" small onPress={onOpenDevices} />
              </Card>
            ) : !syncOn ? (
              <Card tone="canvas">
                <Text style={styles.gateTitle}>Conversation sync is turned off</Text>
                <Text style={styles.gateText}>
                  Turn on sync in Settings so this conversation’s text can reach your desktop. Images are only uploaded
                  here if you tick them below.
                </Text>
                <AppButton label="Open sync settings" variant="secondary" small onPress={onOpenSettings} />
              </Card>
            ) : eligibleDevices.length === 0 ? (
              <Card tone="canvas">
                <Text style={styles.gateTitle}>No other paired devices yet</Text>
                <Text style={styles.gateText}>
                  On your desktop, sign in and open Devices → Show pairing code. Then scan that code from the Devices tab
                  on this phone.
                </Text>
                <AppButton label="Open Devices" variant="secondary" small onPress={onOpenDevices} />
              </Card>
            ) : (
              <>
                <View style={{ gap: 6 }}>
                  <Text style={styles.sectionLabel}>SEND TO</Text>
                  {eligibleDevices.map((device) => {
                    const selected = device.id === targetDeviceId
                    return (
                      <Pressable
                        key={device.id}
                        accessibilityRole="radio"
                        accessibilityState={{ selected, disabled: busy }}
                        onPress={() => setTargetDeviceId(device.id)}
                        style={[styles.optionRow, selected && styles.optionRowSelected]}
                      >
                        <View style={[styles.radio, selected && styles.radioSelected]}>
                          {selected ? <View style={styles.radioDot} /> : null}
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={styles.optionTitle} numberOfLines={1}>
                            {device.deviceName}
                          </Text>
                          <Text style={styles.optionSub}>
                            {device.platform} · last seen {formatRelative(device.lastSeenAt)}
                          </Text>
                        </View>
                        {device.id === currentDeviceId ? <Badge label="THIS PHONE" tone="muted" /> : null}
                      </Pressable>
                    )
                  })}
                </View>

                <View style={{ gap: 6 }}>
                  <Text style={styles.sectionLabel}>IMAGES TO SHARE (OPTIONAL)</Text>
                  {attachments.length === 0 ? (
                    <Text style={styles.gateText}>This conversation has no local images to share. Text will be sent.</Text>
                  ) : (
                    attachments.map((attachment) => {
                      const checked = Boolean(shareIds[attachment.id])
                      return (
                        <Pressable
                          key={attachment.id}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked, disabled: busy }}
                          onPress={() => toggleImage(attachment.id)}
                          style={[styles.optionRow, checked && styles.optionRowSelected]}
                        >
                          <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                            {checked ? <Text style={{ color: c.onAccent, fontSize: 12, fontWeight: '800' }}>✓</Text> : null}
                          </View>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={styles.optionTitle} numberOfLines={1}>
                              {attachment.filename}
                            </Text>
                            <Text style={styles.optionSub}>
                              {formatBytes(attachment.fileSize)}
                              {attachment.sharedAcrossDevices ? ' · already uploaded' : ' · stays on this phone unless ticked'}
                            </Text>
                          </View>
                        </Pressable>
                      )
                    })
                  )}
                  <View style={styles.consentBox}>
                    <Text style={styles.consentText}>
                      {selectedAttachmentIds.length > 0
                        ? `${selectedAttachmentIds.length} selected image(s) will be uploaded from this phone to your private AURA storage bucket so the other device can download them.`
                        : 'Only the conversation text will be synced. No image will be uploaded.'}
                    </Text>
                  </View>
                </View>
              </>
            )}

            {error ? (
              <View style={styles.errorBox}>
                <Text style={{ color: c.danger, fontSize: 13, lineHeight: 19 }}>{error}</Text>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <AppButton label="Cancel" variant="secondary" onPress={onClose} disabled={busy} style={{ flex: 1 }} />
            {ready && eligibleDevices.length > 0 ? (
              <AppButton
                label={selectedAttachmentIds.length > 0 ? 'Upload & send handoff' : 'Send handoff'}
                onPress={() => void confirm()}
                loading={busy}
                disabled={!targetDeviceId}
                style={{ flex: 1.5 }}
              />
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.82)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: c.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: c.borderStrong,
    padding: 20,
    paddingBottom: 28,
    maxHeight: '92%',
    gap: 14
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  title: { color: c.text, fontSize: 19, fontWeight: '700', letterSpacing: -0.2 },
  subtitle: { color: c.textMuted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  close: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceRaised },
  sectionLabel: { color: c.textFaint, fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.canvas
  },
  optionRowSelected: { borderColor: 'rgba(245, 245, 243, 0.6)', backgroundColor: 'rgba(245, 245, 243, 0.08)' },
  optionTitle: { color: c.text, fontSize: 13.5, fontWeight: '600' },
  optionSub: { color: c.textFaint, fontSize: 11.5, lineHeight: 16, marginTop: 1 },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: c.borderStrong,
    alignItems: 'center',
    justifyContent: 'center'
  },
  radioSelected: { borderColor: c.accent },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.accent },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: c.borderStrong,
    alignItems: 'center',
    justifyContent: 'center'
  },
  checkboxChecked: { borderColor: c.accent, backgroundColor: c.accent },
  consentBox: {
    marginTop: 4,
    padding: 11,
    borderRadius: 12,
    backgroundColor: c.accentMuted,
    borderColor: 'rgba(245, 245, 243, 0.3)',
    borderWidth: 1
  },
  consentText: { color: c.text, fontSize: 12.5, lineHeight: 18 },
  gateTitle: { color: c.text, fontSize: 14.5, fontWeight: '700' },
  gateText: { color: c.textMuted, fontSize: 13, lineHeight: 19 },
  errorBox: {
    backgroundColor: c.dangerMuted,
    borderColor: 'rgba(245, 245, 243, 0.3)',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10
  },
  footer: { flexDirection: 'row', gap: 10 }
})
