import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import type { Conversation } from '@aura/schemas'
import { isAuraError } from '@aura/core'
import { colors, radii, spacing } from '../theme'
import { formatBytes, formatRelative } from '../lib/format'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { Icon, type IconName } from '../components/icon'
import { AppButton, AppText, BottomSheet, Group, Row, Separator } from './ui'

const c = colors

function handoffError(error: unknown): string {
  if (isAuraError(error)) return error.userMessage
  if (error instanceof Error) return error.message
  return 'The handoff could not be sent. Please try again.'
}

function Gate({
  icon,
  title,
  text,
  buttonLabel,
  onPress
}: {
  icon: IconName
  title: string
  text: string
  buttonLabel: string
  onPress: () => void
}) {
  return (
    <View style={styles.gate}>
      <View style={styles.gateMark}>
        <Icon name={icon} size={24} color={c.text} />
      </View>
      <AppText variant="subheading" style={{ textAlign: 'center' }}>
        {title}
      </AppText>
      <AppText variant="callout" style={{ textAlign: 'center', maxWidth: 310 }}>
        {text}
      </AppText>
      <AppButton label={buttonLabel} variant="secondary" size="sm" onPress={onPress} style={{ marginTop: spacing.sm }} />
    </View>
  )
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
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Send to your other device"
      subtitle={`Continue “${conversation.title}” on your desktop with the same context.`}
      busy={busy}
      footer={
        <>
          <AppButton label="Cancel" variant="secondary" onPress={onClose} disabled={busy} style={{ flex: 1 }} />
          {ready && eligibleDevices.length > 0 ? (
            <AppButton
              label={selectedAttachmentIds.length > 0 ? 'Upload & send' : 'Send handoff'}
              onPress={() => void confirm()}
              loading={busy}
              disabled={!targetDeviceId}
              style={{ flex: 1.4 }}
            />
          ) : null}
        </>
      }
    >
      {!aura.syncConfigured ? (
        <Gate
          icon="cloud-offline-outline"
          title="Sync is not configured"
          text="Handoff needs your Supabase project URL and anon key in the app or build environment."
          buttonLabel="Open Devices & sync"
          onPress={onOpenDevices}
        />
      ) : !signedIn ? (
        <Gate
          icon="log-in-outline"
          title="Sign in to send a handoff"
          text="Sign in with the same account you use on your desktop, then pair your desktop from Devices."
          buttonLabel="Open Devices & sign in"
          onPress={onOpenDevices}
        />
      ) : !syncOn ? (
        <Gate
          icon="pause-circle-outline"
          title="Conversation sync is turned off"
          text="Turn on sync in Settings so the conversation text can reach your desktop. Images upload only if you tick them here."
          buttonLabel="Open sync settings"
          onPress={onOpenSettings}
        />
      ) : eligibleDevices.length === 0 ? (
        <Gate
          icon="desktop-outline"
          title="No other paired devices yet"
          text="On your desktop, sign in and open Devices → Show pairing code. Then scan that code from the Devices tab on this phone."
          buttonLabel="Open Devices"
          onPress={onOpenDevices}
        />
      ) : (
        <>
          <View style={{ gap: spacing.sm }}>
            <AppText variant="caption" tone="secondary" style={styles.sectionLabel}>
              SEND TO
            </AppText>
            <Group>
              {eligibleDevices.map((device, index) => {
                const selected = device.id === targetDeviceId
                return (
                  <View key={device.id}>
                    {index > 0 ? <Separator inset={spacing.lg} /> : null}
                    <Row
                      onPress={() => setTargetDeviceId(device.id)}
                      disabled={busy}
                      accessibilityRole="radio"
                      accessibilityLabel={`Send to ${device.deviceName}`}
                      accessibilityState={{ selected, disabled: busy }}
                      style={selected ? { backgroundColor: c.surfaceRaised } : undefined}
                    >
                      <View style={[styles.radio, selected && styles.radioSelected]}>
                        {selected ? <View style={styles.radioDot} /> : null}
                      </View>
                      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                        <AppText variant="calloutStrong" numberOfLines={1}>
                          {device.deviceName}
                        </AppText>
                        <AppText variant="footnote">
                          {device.platform} · last seen {formatRelative(device.lastSeenAt)}
                        </AppText>
                      </View>
                      <Icon
                        name={device.platform === 'android' || device.platform === 'ios' ? 'phone-portrait-outline' : 'desktop-outline'}
                        size={18}
                        color={c.textFaint}
                      />
                    </Row>
                  </View>
                )
              })}
            </Group>
          </View>

          <View style={{ gap: spacing.sm }}>
            <AppText variant="caption" tone="secondary" style={styles.sectionLabel}>
              IMAGES TO SHARE (OPTIONAL)
            </AppText>
            {attachments.length === 0 ? (
              <AppText variant="subhead">This conversation has no local images to share. Text will be sent.</AppText>
            ) : (
              <Group>
                {attachments.map((attachment, index) => {
                  const checked = Boolean(shareIds[attachment.id])
                  return (
                    <View key={attachment.id}>
                      {index > 0 ? <Separator inset={spacing.lg} /> : null}
                      <Row
                        onPress={() => toggleImage(attachment.id)}
                        disabled={busy}
                        accessibilityRole="checkbox"
                        accessibilityLabel={`Share ${attachment.filename}`}
                        accessibilityState={{ checked, disabled: busy }}
                        style={checked ? { backgroundColor: c.surfaceRaised } : undefined}
                      >
                        <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                          {checked ? <Icon name="checkmark" size={14} color={c.onAccent} /> : null}
                        </View>
                        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                          <AppText variant="calloutStrong" numberOfLines={1}>
                            {attachment.filename}
                          </AppText>
                          <AppText variant="footnote" numberOfLines={1}>
                            {formatBytes(attachment.fileSize)} ·{' '}
                            {attachment.sharedAcrossDevices ? 'already uploaded' : 'stays local unless ticked'}
                          </AppText>
                        </View>
                      </Row>
                    </View>
                  )
                })}
              </Group>
            )}
            <View style={styles.consentBox}>
              <Icon name="shield-checkmark-outline" size={18} color={c.textMuted} />
              <AppText variant="subhead" style={{ flex: 1 }}>
                {selectedAttachmentIds.length > 0
                  ? `${selectedAttachmentIds.length} selected image${selectedAttachmentIds.length === 1 ? '' : 's'} will upload from this phone to your private LocalPilot Vision storage bucket so the other device can download ${selectedAttachmentIds.length === 1 ? 'it' : 'them'}.`
                  : 'Only the conversation text will be synced. No image will be uploaded.'}
              </AppText>
            </View>
          </View>
        </>
      )}

      {error ? (
        <View style={styles.errorBox} accessibilityRole="alert">
          <Icon name="alert-circle-outline" size={18} color={c.danger} />
          <AppText variant="subhead" tone="danger" style={{ flex: 1 }} selectable>
            {error}
          </AppText>
        </View>
      ) : null}
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  gate: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl, paddingHorizontal: spacing.sm },
  gateMark: {
    width: 52,
    height: 52,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    marginBottom: spacing.xs
  },
  sectionLabel: { textTransform: 'uppercase', paddingHorizontal: spacing.xs },
  radio: {
    width: 22,
    height: 22,
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: c.borderStrong,
    alignItems: 'center',
    justifyContent: 'center'
  },
  radioSelected: { borderColor: c.accent },
  radioDot: { width: 10, height: 10, borderRadius: radii.full, backgroundColor: c.accent },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: radii.xs,
    borderWidth: 2,
    borderColor: c.borderStrong,
    alignItems: 'center',
    justifyContent: 'center'
  },
  checkboxChecked: { borderColor: c.accent, backgroundColor: c.accent },
  consentBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: c.surfaceSunken,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: c.dangerMuted,
    borderRadius: radii.md,
    padding: spacing.md
  }
})
