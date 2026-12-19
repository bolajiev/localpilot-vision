import { useEffect, useRef, useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { isPairingExpired, parsePairingUrl, type PairingPayload } from '@aura/schemas'
import { isAuraError } from '@aura/core'
import { theme } from '../theme'
import type { PairResult } from '../types'
import { AppButton, Card } from './ui'

const c = theme.colors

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
      setScanError('That QR code is not an AURA pairing code.')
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

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={busy ? () => undefined : onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.head}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{result ? 'Phone paired' : payload ? 'Confirm pairing' : 'Scan desktop QR code'}</Text>
              <Text style={styles.subtitle}>
                {result
                  ? 'This phone is now linked to your account.'
                  : payload
                    ? 'Check that this code is shown on your desktop, then confirm.'
                    : 'Open AURA on your desktop → Devices → Show pairing code.'}
              </Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close scanner" onPress={onClose} style={styles.close}>
              <Text style={{ color: c.textMuted, fontSize: 20, lineHeight: 22 }}>×</Text>
            </Pressable>
          </View>

          {result ? (
            <Card tone="accent" style={{ alignItems: 'center', paddingVertical: 26 }}>
              <View style={styles.successMark}>
                <Text style={{ color: c.local, fontSize: 22, fontWeight: '800' }}>✓</Text>
              </View>
              <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>Pairing confirmed</Text>
              <Text style={{ color: c.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'center' }}>
                Conversations and handoffs you send from your desktop will now appear in the Handoffs inbox on this
                phone.
              </Text>
              <AppButton label="Done" onPress={onClose} style={{ alignSelf: 'stretch', marginTop: 6 }} />
            </Card>
          ) : payload ? (
            <View style={{ gap: 12 }}>
              <Card tone="canvas">
                <Text style={styles.metaLabel}>PAIRING CODE</Text>
                <Text style={styles.metaValue}>Expires {new Date(payload.expiresAt).toLocaleTimeString()}</Text>
                <Text style={styles.metaLabel}>DESKTOP DEVICE</Text>
                <Text style={styles.metaValue}>{payload.sourceDeviceId.slice(0, 8)}…</Text>
              </Card>
              <Text style={styles.note}>
                Pairing links this phone to the same account as the desktop that generated the code. The code works once
                and expires after a few minutes.
              </Text>
              {submitError ? (
                <View style={styles.errorBox}>
                  <Text style={{ color: c.danger, fontSize: 13, lineHeight: 19 }}>{submitError}</Text>
                </View>
              ) : null}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <AppButton label="Scan again" variant="secondary" onPress={resetScan} disabled={busy} style={{ flex: 1 }} />
                <AppButton label="Pair this phone" onPress={() => void confirm()} loading={busy} style={{ flex: 1.3 }} />
              </View>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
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
                    <Text style={{ color: c.text, fontSize: 14, fontWeight: '600' }}>
                      {permission ? 'Camera permission needed' : 'Checking camera permission…'}
                    </Text>
                    <Text style={{ color: c.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'center' }}>
                      AURA uses the camera only while this scanner is open, to read the pairing QR code.
                    </Text>
                    {permission && permission.canAskAgain ? (
                      <AppButton label="Allow camera" small onPress={() => void requestPermission()} />
                    ) : permission ? (
                      <Text style={{ color: c.textFaint, fontSize: 12.5, lineHeight: 18, textAlign: 'center' }}>
                        Camera access is blocked in system settings. Enable it for AURA, then reopen this scanner.
                      </Text>
                    ) : null}
                  </View>
                )}
                <View pointerEvents="none" style={styles.reticle} />
              </View>
              {scanError ? (
                <View style={styles.errorBox}>
                  <Text style={{ color: c.danger, fontSize: 13, lineHeight: 19 }}>{scanError}</Text>
                </View>
              ) : (
                <Text style={styles.note}>Point the camera at the QR code shown in AURA on your desktop.</Text>
              )}
              {scanError ? <AppButton label="Try scanning again" variant="secondary" onPress={resetScan} /> : null}
            </View>
          )}
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.9)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: c.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: c.borderStrong,
    padding: 20,
    paddingBottom: 30,
    gap: 14,
    maxHeight: '92%'
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  title: { color: c.text, fontSize: 19, fontWeight: '700', letterSpacing: -0.2 },
  subtitle: { color: c.textMuted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  close: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceRaised },
  cameraFrame: {
    height: 300,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#000000',
    borderWidth: 1,
    borderColor: c.borderStrong,
    alignItems: 'center',
    justifyContent: 'center'
  },
  permissionBox: { padding: 22, alignItems: 'center', gap: 10 },
  reticle: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: 'rgba(245, 245, 243, 0.85)'
  },
  metaLabel: { color: c.textFaint, fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  metaValue: { color: c.text, fontSize: 14, fontWeight: '600' },
  note: { color: c.textMuted, fontSize: 13, lineHeight: 19 },
  errorBox: {
    backgroundColor: c.dangerMuted,
    borderColor: 'rgba(245, 245, 243, 0.3)',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10
  },
  successMark: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.localMuted,
    borderWidth: 1,
    borderColor: 'rgba(217, 217, 213, 0.35)'
  }
})
