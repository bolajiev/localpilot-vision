import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { CAPABILITIES, CAPABILITY_ORDER } from '@aura/core'
import type { CapabilityPreset } from '@aura/schemas'
import { theme } from '../theme'
import type { AuraMobileController } from '../hooks/useAuraMobile'
import { ACTIVE_MODEL, MOBILE_RUNTIME_LABEL } from '../services/vision'
import { AppButton, Badge, Card, ProgressBar } from '../components/ui'

const c = theme.colors

export function WelcomeScreen({
  aura,
  onStart
}: {
  aura: AuraMobileController
  onStart: (preset: CapabilityPreset) => void
}) {
  const status = aura.visionStatus
  const loading = status?.phase === 'loading' || status?.phase === 'checking'
  const phaseLabel = aura.visionReady
    ? 'Ready on this phone'
    : loading
      ? 'Preparing local model…'
      : status?.phase === 'error'
        ? 'Could not load yet'
        : 'Loads on first analysis'

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.brandRow}>
        <View style={styles.brandMark}>
          <Text style={{ color: c.accent, fontSize: 20, fontWeight: '800' }}>A</Text>
        </View>
        <View>
          <Text style={styles.brandName}>AURA</Text>
          <Text style={styles.brandSub}>Visual assistant · local-first</Text>
        </View>
      </View>

      <View style={{ gap: 12 }}>
        <Text style={styles.eyebrow}>SEE IT · UNDERSTAND IT · CONTINUE ANYWHERE</Text>
        <Text style={styles.hero}>A calm visual assistant that runs on your phone.</Text>
        <Text style={styles.lede}>
          Snap a photo or pick an image. AURA runs the real VisionPsy2-850M model locally to explain what it sees, read
          documents, and make sense of screenshots. Then hand the conversation to your desktop when you want a bigger
          screen.
        </Text>
      </View>

      <Card>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.cardTitle}>Local analysis · {ACTIVE_MODEL.id}</Text>
            <Text style={styles.cardText}>
              QVAC runtime on this device ({MOBILE_RUNTIME_LABEL}). No cloud vision API is called.
            </Text>
          </View>
          <Badge label={aura.visionReady ? 'LOCAL · READY' : loading ? 'LOCAL · LOADING' : 'LOCAL'} tone="local" />
        </View>
        {loading ? <ProgressBar progress={status?.progress} /> : null}
        {status?.message ? <Text style={styles.statusText}>{status.message}</Text> : null}
        {aura.visionError ? <Text style={styles.errorText}>{aura.visionError}</Text> : null}
        <View style={styles.rowBetween}>
          <Text style={styles.phaseText}>{phaseLabel}</Text>
          {!aura.visionReady && !loading ? (
            <AppButton label="Prepare model now" variant="secondary" small onPress={() => void aura.prepareLocalModel()} />
          ) : null}
        </View>
        <Text style={styles.finePrint}>
          The first load takes a little while and downloads model weights through the QVAC runtime if they are not
          already cached. The model is licensed Apache-2.0.
        </Text>
      </Card>

      <View style={{ gap: 10 }}>
        <Text style={styles.sectionLabel}>CHOOSE A MODE TO START</Text>
        {CAPABILITY_ORDER.map((preset) => {
          const capability = CAPABILITIES[preset]
          return (
            <Pressable
              key={preset}
              accessibilityRole="button"
              accessibilityLabel={`Start a ${capability.label} conversation`}
              onPress={() => onStart(preset)}
              style={({ pressed }) => [styles.presetCard, pressed && { borderColor: c.accent, backgroundColor: c.surfaceRaised }]}
            >
              <View style={styles.presetMark}>
                <Text style={{ color: c.accent, fontSize: 14, fontWeight: '800' }}>{capability.label.slice(0, 1)}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <Text style={styles.presetLabel}>{capability.label}</Text>
                <Text style={styles.presetTagline}>{capability.tagline}</Text>
                <Text style={styles.presetDescription}>{capability.description}</Text>
                <Text style={styles.presetExample}>“{capability.exampleQuestions[0]}”</Text>
              </View>
              <Text style={{ color: c.accent, fontSize: 20, fontWeight: '600' }}>›</Text>
            </Pressable>
          )
        })}
      </View>

      <Card tone="canvas">
        <Text style={styles.cardTitle}>Optional sync and handoff</Text>
        <Text style={styles.cardText}>
          AURA works without an account. If you want to continue a conversation on your Windows desktop, sign in with
          the same account on both devices and pair them from Devices. Conversation text syncs; images stay on this
          phone unless you explicitly choose to share one.
        </Text>
      </Card>

      <Text style={styles.footnote}>
        Images stay in AURA’s private app storage on this phone. AURA explains and suggests — it never clicks, sends,
        buys, or runs commands for you.
      </Text>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 40, gap: 20 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandMark: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.accentMuted,
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 243, 0.35)'
  },
  brandName: { color: c.text, fontSize: 15, fontWeight: '800', letterSpacing: 2 },
  brandSub: { color: c.textFaint, fontSize: 11.5, marginTop: 1 },
  eyebrow: { color: c.accent, fontSize: 11.5, fontWeight: '700', letterSpacing: 1.1 },
  hero: { color: c.text, fontSize: 32, lineHeight: 37, fontWeight: '700', letterSpacing: -0.8 },
  lede: { color: c.textMuted, fontSize: 15, lineHeight: 23 },
  cardTitle: { color: c.text, fontSize: 14.5, fontWeight: '700' },
  cardText: { color: c.textMuted, fontSize: 13, lineHeight: 19, marginTop: 3 },
  statusText: { color: c.textMuted, fontSize: 12.5, lineHeight: 18 },
  errorText: { color: c.danger, fontSize: 12.5, lineHeight: 18 },
  phaseText: { color: c.textMuted, fontSize: 12.5, fontWeight: '600' },
  finePrint: { color: c.textFaint, fontSize: 11.5, lineHeight: 17 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  sectionLabel: { color: c.textFaint, fontSize: 11, fontWeight: '700', letterSpacing: 0.9 },
  presetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: c.surface,
    borderColor: c.border,
    borderWidth: 1,
    borderRadius: 16,
    padding: 15
  },
  presetMark: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.accentMuted,
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 243, 0.28)'
  },
  presetLabel: { color: c.text, fontSize: 17, fontWeight: '700' },
  presetTagline: { color: c.accent, fontSize: 12.5, fontWeight: '600' },
  presetDescription: { color: c.textMuted, fontSize: 13, lineHeight: 19 },
  presetExample: { color: c.textFaint, fontSize: 12, lineHeight: 17, fontStyle: 'italic', marginTop: 2 },
  footnote: { color: c.textFaint, fontSize: 12, lineHeight: 18 }
})
