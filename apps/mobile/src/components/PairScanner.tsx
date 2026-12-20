import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { isPairingExpired, parsePairingUrl, type PairingPayload } from '@aura/schemas'
import { isAuraError } from '@aura/core'
import { colors, radii, spacing } from '../theme'
import type { PairResult } from '../types'
import { Icon } from './icon'
import { AppButton, AppText, BottomSheet, Group } from './ui'

const c = colors

function pairError(error: unknown): string {
  if (isAuraError(error)) return error.userMessage
  if (error instanceof Error) return error.message
  return 'Pairing failed. Please try again.'
}

/**
 * QR scanner + explicit pairing confirmation. Only a short-lived, single-use
 * pairing token is ever in the QR code; permanent credentials never leave
 * secure storage.
 */
export function PairScanner({
  visible,
  initialCode,
  onRedeem,
  onPaired,
  onClose
}: {
  visible: boolean
  initialCode?: string | null
  onRedeem: (code: string) => Promise<PairResult>
  onPaired: (result: PairResult) => void
  onClose: () => void
}) {
  const [permission, requestPermission] = useCameraPermissions()
  const [code, setCode] = useState<string | null>(null)
  const [payload, setPayload] = useState<PairingPayload | null>(null)
  const [scanError, setScanError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<PairResult | null>(null)
  const lockRef = useRef(false)

  const acceptCode = (raw: string) => {
    const parsed = parsePairingUrl(raw)
    if (!parsed) {
      setScanError('That QR code is not an LocalPilot Vision pairing code.')
      return
    }
    if (isPairingExpired(parsed)) {
      setScanError('This pairing code has expired. Ask your desktop to show a new one.')
      return
    }
    setScanError(null)
    setSubmitError(null)
    setPayload(parsed)
    setCode(raw)
  }

  useEffect(() => {
    if (!visible) {
      lockRef.current = false
      setCode(null)
      setPayload(null)
      setScanError(null)
      setSubmitError(null)
      setBusy(false)
      setResult(null)
      return
    }
    if (initialCode) {
      lockRef.current = true
      acceptCode(initialCode)
    }
  }, [visible, initialCode])

  useEffect(() => {
    if (visible && permission && !permission.granted && permission.canAskAgain) {
      void requestPermission()
    }
  }, [visible, permission, requestPermission])

  const handleBarcode = (data: string) => {
    if (lockRef.current || busy) return
    lockRef.current = true
    acceptCode(data)
  }

  const resetScan = () => {
    lockRef.current = false
    setCode(null)
    setPayload(null)
    setScanError(null)
    setSubmitError(null)
  }

  const confirm = async () => {
    if (!code) return
    setBusy(true)
    setSubmitError(null)
    try {
      const paired = await onRedeem(code)
      setResult(paired)
      onPaired(paired)
    } catch (error) {
      setSubmitError(pairError(error))
    } finally {
      setBusy(false)
    }
  }

  const title = result ? 'Phone paired' : payload ? 'Confirm pairing' : 'Scan desktop QR code'
  const subtitle = result
    ? 'This phone is now linked to your account.'
    : payload
      ? 'Check that this code matches your desktop, then confirm.'
      : 'Open LocalPilot Vision on your desktop → Devices → Show pairing code.'

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      busy={busy}
      footer={
        result ? (
          <AppButton label="Done" onPress={onClose} style={{ flex: 1 }} />
        ) : payload ? (
          <>
            <AppButton label="Scan again" variant="secondary" onPress={resetScan} disabled={busy} style={{ flex: 1 }} />
            <AppButton
              label="Pair this phone"
              icon="link-outline"
              onPress={() => void confirm()}
              loading={busy}
              style={{ flex: 1.35 }}
            />
          </>
        ) : (
          <AppButton label="Cancel" variant="secondary" onPress={onClose} disabled={busy} style={{ flex: 1 }} />
        )
      }
    >
      {result ? (
        <View style={styles.success}>
          <View style={styles.successMark}>
            <Icon name="checkmark" size={28} color={c.local} />
          </View>
          <AppText variant="subheading" style={{ textAlign: 'center' }}>
            Pairing confirmed
          </AppText>
          <AppText variant="callout" style={{ textAlign: 'center', maxWidth: 310 }}>
            Conversations and handoffs you send from your desktop will now appear in the Handoffs inbox on this phone.
          </AppText>
        </View>
      ) : payload ? (
        <View style={{ gap: spacing.md }}>
          <Group style={styles.metaGroup}>
            <View style={styles.metaRow}>
              <AppText variant="footnote" style={{ width: 120 }}>
                Pairing code
              </AppText>
              <AppText variant="calloutStrong">Expires {new Date(payload.expiresAt).toLocaleTimeString()}</AppText>
            </View>
            <View style={styles.metaDivider} />
            <View style={styles.metaRow}>
              <AppText variant="footnote" style={{ width: 120 }}>
                Desktop device
              </AppText>
              <AppText variant="calloutStrong">{payload.sourceDeviceId.slice(0, 8)}…</AppText>
            </View>
          </Group>
          <AppText variant="subhead">
            Pairing links this phone to the same account as the desktop that generated the code. The code works once
            and expires after a few minutes.
          </AppText>
          {submitError ? (
            <View style={styles.errorBox} accessibilityRole="alert">
              <Icon name="alert-circle-outline" size={18} color={c.danger} />
              <AppText variant="subhead" tone="danger" style={{ flex: 1 }} selectable>
                {submitError}
              </AppText>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={{ gap: spacing.md }}>
          <View style={styles.cameraFrame}>
            {permission?.granted ? (
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={({ data }: { data: string }) => handleBarcode(data)}
              />
            ) : (
              <View style={styles.permissionBox}>
                <View style={styles.permissionMark}>
                  <Icon name="camera-outline" size={26} color={c.text} />
                </View>
                <AppText variant="subheading" style={{ textAlign: 'center' }}>
                  {permission ? 'Camera permission needed' : 'Checking camera permission…'}
                </AppText>
                <AppText variant="callout" style={{ textAlign: 'center', maxWidth: 270 }}>
                  LocalPilot Vision uses the camera only while this scanner is open, to read the pairing QR code.
                </AppText>
                {permission && permission.canAskAgain ? (
                  <AppButton label="Allow camera" size="sm" onPress={() => void requestPermission()} />
                ) : permission ? (
                  <AppText variant="footnote" style={{ textAlign: 'center' }}>
                    Camera access is blocked in system settings. Enable it for LocalPilot Vision, then reopen this scanner.
                  </AppText>
                ) : null}
              </View>
            )}
            {permission?.granted ? (
              <View pointerEvents="none" style={styles.reticle}>
                <View style={[styles.corner, styles.cornerTopLeft]} />
                <View style={[styles.corner, styles.cornerTopRight]} />
                <View style={[styles.corner, styles.cornerBottomLeft]} />
                <View style={[styles.corner, styles.cornerBottomRight]} />
              </View>
            ) : null}
          </View>
          {scanError ? (
            <View style={styles.errorBox} accessibilityRole="alert">
              <Icon name="alert-circle-outline" size={18} color={c.danger} />
              <AppText variant="subhead" tone="danger" style={{ flex: 1 }} selectable>
                {scanError}
              </AppText>
            </View>
          ) : (
            <View style={styles.noteRow}>
              <Icon name="scan-outline" size={17} color={c.textMuted} />
              <AppText variant="subhead" style={{ flex: 1 }}>
                Point the camera at the QR code shown in LocalPilot Vision on your desktop.
              </AppText>
            </View>
          )}
          {scanError ? (
            <AppButton label="Try scanning again" icon="refresh-outline" variant="secondary" onPress={resetScan} />
          ) : null}
        </View>
      )}
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  cameraFrame: {
    height: 280,
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: c.canvas,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderAccent,
    alignItems: 'center',
    justifyContent: 'center'
  },
  permissionBox: { padding: spacing.xl, alignItems: 'center', gap: spacing.sm },
  permissionMark: {
    width: 52,
    height: 52,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised,
    marginBottom: spacing.xs
  },
  reticle: { position: 'absolute', width: 190, height: 190 },
  corner: { position: 'absolute', width: 28, height: 28, borderColor: c.accent },
  cornerTopLeft: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 8 },
  cornerTopRight: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 8 },
  cornerBottomLeft: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 8 },
  cornerBottomRight: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 8 },
  metaGroup: { paddingVertical: spacing.xs },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md
  },
  metaDivider: { height: StyleSheet.hairlineWidth, backgroundColor: c.borderSubtle, marginHorizontal: spacing.lg },
  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  success: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  successMark: {
    width: 62,
    height: 62,
    borderRadius: radii.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderAccent,
    marginBottom: spacing.xs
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
