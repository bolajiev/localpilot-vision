import type { ReactNode } from 'react'
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle
} from 'react-native'
import { CAPABILITIES, CAPABILITY_ORDER } from '@aura/core'
import type { CapabilityPreset } from '@aura/schemas'
import { controlRadius, screenPadding, theme } from '../theme'
import type { ToastItem, ToastKind } from '../types'

const c = theme.colors

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerGhost'

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  small = false,
  style,
  textStyle,
  accessibilityLabel
}: {
  label: string
  onPress: () => void
  variant?: ButtonVariant
  disabled?: boolean
  loading?: boolean
  small?: boolean
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
  accessibilityLabel?: string
}) {
  const inactive = disabled || loading
  const backgroundColor =
    variant === 'primary'
      ? c.accent
      : variant === 'secondary'
        ? c.surfaceRaised
        : variant === 'danger'
          ? c.danger
          : 'transparent'
  const borderColor =
    variant === 'primary'
      ? c.accent
      : variant === 'secondary'
        ? c.borderStrong
        : variant === 'danger'
          ? c.danger
          : variant === 'dangerGhost'
            ? 'transparent'
            : 'transparent'
  const color =
    variant === 'primary'
      ? c.onAccent
      : variant === 'danger'
        ? c.onAccent
        : variant === 'dangerGhost'
          ? c.danger
          : variant === 'ghost'
            ? c.textMuted
            : c.text
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor, borderColor },
        pressed && !inactive && styles.buttonPressed,
        inactive && styles.buttonDisabled,
        style
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={color} /> : null}
      <Text style={[styles.buttonText, small && styles.buttonTextSmall, { color }, textStyle]}>{label}</Text>
    </Pressable>
  )
}

export function Card({
  children,
  style,
  tone = 'default'
}: {
  children: ReactNode
  style?: StyleProp<ViewStyle>
  tone?: 'default' | 'raised' | 'canvas' | 'accent' | 'danger'
}) {
  const toneStyle: ViewStyle =
    tone === 'raised'
      ? { backgroundColor: c.surfaceRaised }
      : tone === 'canvas'
        ? { backgroundColor: c.canvas }
        : tone === 'accent'
          ? { backgroundColor: c.accentMuted, borderColor: 'rgba(245, 245, 243, 0.32)' }
          : tone === 'danger'
            ? { backgroundColor: c.dangerMuted, borderColor: 'rgba(245, 245, 243, 0.32)' }
            : {}
  return <View style={[styles.card, toneStyle, style]}>{children}</View>
}

type BadgeTone = 'local' | 'accent' | 'muted' | 'danger' | 'info' | 'offline'

export function Badge({ label, tone = 'muted' }: { label: string; tone?: BadgeTone }) {
  const palette: Record<BadgeTone, { bg: string; fg: string; border: string }> = {
    local: { bg: c.localMuted, fg: c.local, border: 'rgba(217, 217, 213, 0.3)' },
    accent: { bg: c.accentMuted, fg: c.accent, border: 'rgba(245, 245, 243, 0.34)' },
    muted: { bg: c.surfaceHover, fg: c.textMuted, border: c.border },
    danger: { bg: c.dangerMuted, fg: c.danger, border: 'rgba(245, 245, 243, 0.34)' },
    info: { bg: 'rgba(207, 207, 203, 0.14)', fg: c.info, border: 'rgba(207, 207, 203, 0.3)' },
    offline: { bg: 'rgba(118, 118, 114, 0.16)', fg: c.textMuted, border: 'rgba(118, 118, 114, 0.3)' }
  }
  const tonePalette = palette[tone]
  return (
    <View style={[styles.badge, { backgroundColor: tonePalette.bg, borderColor: tonePalette.border }]}>
      <Text style={[styles.badgeText, { color: tonePalette.fg }]}>{label}</Text>
    </View>
  )
}

export function SectionTitle({
  title,
  subtitle,
  right
}: {
  title: string
  subtitle?: string
  right?: ReactNode
}) {
  return (
    <View style={styles.sectionTitleRow}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  )
}

export function Banner({
  tone = 'info',
  title,
  message,
  actionLabel,
  onAction,
  busy = false
}: {
  tone?: 'info' | 'success' | 'warning' | 'danger'
  title?: string
  message: string
  actionLabel?: string
  onAction?: () => void
  busy?: boolean
}) {
  const palette = {
    info: { bg: c.surfaceRaised, border: c.border, fg: c.info },
    success: { bg: c.localMuted, border: 'rgba(217, 217, 213, 0.32)', fg: c.local },
    warning: { bg: 'rgba(232, 232, 228, 0.12)', border: 'rgba(232, 232, 228, 0.34)', fg: c.warning },
    danger: { bg: c.dangerMuted, border: 'rgba(245, 245, 243, 0.34)', fg: c.danger }
  }[tone]
  return (
    <View style={[styles.banner, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        {title ? <Text style={[styles.bannerTitle, { color: palette.fg }]}>{title}</Text> : null}
        <Text style={styles.bannerMessage}>{message}</Text>
      </View>
      {actionLabel && onAction ? (
        <AppButton label={actionLabel} onPress={onAction} variant="secondary" small loading={busy} />
      ) : null}
    </View>
  )
}

export function Field({
  label,
  hint,
  style,
  ...inputProps
}: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={c.textFaint}
        selectionColor={c.accent}
        style={[styles.input, style]}
        {...inputProps}
      />
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  )
}

export function PresetBar({
  value,
  onChange,
  disabled = false
}: {
  value: CapabilityPreset
  onChange: (preset: CapabilityPreset) => void
  disabled?: boolean
}) {
  const current = CAPABILITIES[value]
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.presetRow} accessibilityRole="tablist">
        {CAPABILITY_ORDER.map((preset) => {
          const definition = CAPABILITIES[preset]
          const active = preset === value
          return (
            <Pressable
              key={preset}
              accessibilityRole="tab"
              accessibilityState={{ selected: active, disabled }}
              disabled={disabled}
              onPress={() => onChange(preset)}
              style={[styles.presetButton, active && styles.presetButtonActive, disabled && { opacity: 0.55 }]}
            >
              <Text style={[styles.presetButtonText, active && styles.presetButtonTextActive]}>
                {definition.label}
              </Text>
            </Pressable>
          )
        })}
      </View>
      <Text style={styles.presetCaption} numberOfLines={2}>
        {current.tagline} · {current.description}
      </Text>
    </View>
  )
}

export function ConfirmSheet({
  visible,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'default',
  busy = false,
  error = null,
  onCancel,
  onConfirm
}: {
  visible: boolean
  title: string
  children?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  tone?: 'default' | 'danger'
  busy?: boolean
  error?: string | null
  onCancel: () => void
  onConfirm: () => void | Promise<void>
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={busy ? () => undefined : onCancel}>
      <View style={styles.modalBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={busy ? undefined : onCancel} accessible={false} />
        <View style={styles.sheet} accessibilityViewIsModal>
          <Text style={styles.sheetTitle}>{title}</Text>
          <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ gap: 10 }}>
            {children}
          </ScrollView>
          {error ? (
            <View style={styles.sheetError}>
              <Text style={{ color: c.danger, fontSize: 13, lineHeight: 19 }}>{error}</Text>
            </View>
          ) : null}
          <View style={styles.sheetActions}>
            <AppButton label={cancelLabel} onPress={onCancel} variant="secondary" disabled={busy} style={{ flex: 1 }} />
            <AppButton
              label={confirmLabel}
              onPress={() => void onConfirm()}
              variant={tone === 'danger' ? 'danger' : 'primary'}
              loading={busy}
              style={{ flex: 1.2 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  )
}

const toastPalette: Record<ToastKind, { border: string; label: string }> = {
  info: { border: c.info, label: 'Info' },
  success: { border: c.local, label: 'Done' },
  warning: { border: c.warning, label: 'Notice' },
  error: { border: c.danger, label: 'Problem' }
}

export function ToastStack({ toasts, onDismiss }: { toasts: ToastItem[]; onDismiss: (id: string) => void }) {
  if (toasts.length === 0) return null
  return (
    <View pointerEvents="box-none" style={styles.toastStack}>
      {toasts.map((toast) => {
        const palette = toastPalette[toast.kind]
        return (
          <Pressable
            key={toast.id}
            accessibilityRole="alert"
            accessibilityLabel={`${palette.label}: ${toast.message}. Tap to dismiss.`}
            onPress={() => onDismiss(toast.id)}
            style={[styles.toast, { borderLeftColor: palette.border }]}
          >
            <Text style={{ flex: 1, color: c.text, fontSize: 13, lineHeight: 19 }}>{toast.message}</Text>
            <Text style={{ color: c.textFaint, fontSize: 12 }}>Dismiss</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function ProgressBar({ progress }: { progress?: number }) {
  const clamped = progress === undefined ? undefined : Math.max(0, Math.min(100, progress))
  return (
    <View
      style={styles.progressTrack}
      accessibilityRole="progressbar"
      accessibilityValue={clamped === undefined ? undefined : { min: 0, max: 100, now: Math.round(clamped) }}
    >
      <View style={[styles.progressFill, { width: clamped === undefined ? '35%' : `${clamped}%` }]} />
    </View>
  )
}

export function mutedText(extra?: StyleProp<TextStyle>): StyleProp<TextStyle> {
  return [{ color: c.textMuted, fontSize: 13, lineHeight: 20 }, extra]
}

const styles = StyleSheet.create({
  button: {
    minHeight: 46,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: controlRadius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8
  },
  buttonSmall: { minHeight: 36, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  buttonPressed: { opacity: 0.82 },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { fontSize: 15, fontWeight: '600' },
  buttonTextSmall: { fontSize: 13 },
  card: {
    backgroundColor: c.surface,
    borderColor: c.border,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 10
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1
  },
  badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  sectionTitle: { color: c.text, fontSize: 17, fontWeight: '700', letterSpacing: -0.2 },
  sectionSubtitle: { color: c.textMuted, fontSize: 13, lineHeight: 19, marginTop: 2 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1
  },
  bannerTitle: { fontSize: 13, fontWeight: '700', marginBottom: 2 },
  bannerMessage: { color: c.text, fontSize: 13, lineHeight: 19, flexShrink: 1 },
  fieldLabel: { color: c.textMuted, fontSize: 13, fontWeight: '600' },
  fieldHint: { color: c.textFaint, fontSize: 12, lineHeight: 17 },
  input: {
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: controlRadius,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: c.canvas,
    color: c.text,
    fontSize: 15
  },
  presetRow: {
    flexDirection: 'row',
    backgroundColor: c.canvas,
    borderColor: c.border,
    borderWidth: 1,
    borderRadius: controlRadius,
    padding: 3,
    gap: 3
  },
  presetButton: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  presetButtonActive: { backgroundColor: c.surfaceRaised },
  presetButtonText: { color: c.textMuted, fontSize: 13.5, fontWeight: '600' },
  presetButtonTextActive: { color: c.text },
  presetCaption: { color: c.textFaint, fontSize: 12, lineHeight: 17 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    justifyContent: 'center',
    padding: 20
  },
  sheet: {
    backgroundColor: c.surface,
    borderColor: c.borderStrong,
    borderWidth: 1,
    borderRadius: 20,
    padding: 20,
    gap: 14
  },
  sheetTitle: { color: c.text, fontSize: 18, fontWeight: '700', letterSpacing: -0.2 },
  sheetError: {
    backgroundColor: c.dangerMuted,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(245, 245, 243, 0.3)'
  },
  sheetActions: { flexDirection: 'row', gap: 10 },
  toastStack: {
    position: 'absolute',
    top: 56,
    left: screenPadding,
    right: screenPadding,
    gap: 8,
    zIndex: 50
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: c.surfaceRaised,
    borderColor: c.borderStrong,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6
  },
  progressTrack: {
    height: 5,
    borderRadius: 4,
    backgroundColor: c.surfaceHover,
    overflow: 'hidden'
  },
  progressFill: { height: '100%', backgroundColor: c.accent, borderRadius: 4 }
})
