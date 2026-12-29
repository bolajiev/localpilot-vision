import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle
} from 'react-native'
import { useSafeAreaInsets } from './safe-area'
import { CAPABILITY_ORDER } from '@aura/core'
import type { CapabilityPreset } from '@aura/schemas'
import { colors, elevation, layout, motion, radii, spacing, textStyles, type TextVariant } from '../theme'
import { MOBILE_PRESET_LABELS } from '../lib/vision-config'
import type { ToastItem, ToastKind } from '../types'
import { Icon, type IconName } from './icon'

const c = colors

/* -------------------------------------------------------------------------- */
/* Text                                                                       */
/* -------------------------------------------------------------------------- */

export type TextTone = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'inverted' | 'danger' | 'success'

const TONE_COLORS: Record<TextTone, string> = {
  primary: c.text,
  secondary: c.textMuted,
  tertiary: c.textFaint,
  accent: c.accent,
  inverted: c.onAccent,
  danger: c.danger,
  success: c.cobalt
}

export function AppText({
  variant = 'body',
  tone,
  style,
  selectable,
  children,
  ...rest
}: TextProps & { variant?: TextVariant; tone?: TextTone }) {
  return (
    <Text selectable={selectable} style={[textStyles[variant], tone ? { color: TONE_COLORS[tone] } : null, style]} {...rest}>
      {children}
    </Text>
  )
}

/* -------------------------------------------------------------------------- */
/* Buttons                                                                    */
/* -------------------------------------------------------------------------- */

export type ButtonVariant = 'primary' | 'capture' | 'answer' | 'secondary' | 'ghost' | 'danger' | 'dangerGhost'
export type ButtonSize = 'sm' | 'md'

const BUTTON_VARIANTS: Record<
  ButtonVariant,
  { backgroundColor: string; borderColor: string; color: string; pressedBackground: string }
> = {
  primary: {
    backgroundColor: c.orange,
    borderColor: c.orange,
    color: c.onOrange,
    pressedBackground: c.orangePressed
  },
  capture: {
    backgroundColor: c.orange,
    borderColor: c.orange,
    color: c.onOrange,
    pressedBackground: c.orangePressed
  },
  answer: {
    backgroundColor: c.cobalt,
    borderColor: c.cobalt,
    color: c.onCobalt,
    pressedBackground: c.cobaltPressed
  },
  secondary: {
    backgroundColor: c.surfaceRaised,
    borderColor: c.ruleStrong,
    color: c.text,
    pressedBackground: c.surfaceHover
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    color: c.textMuted,
    pressedBackground: c.surfaceHover
  },
  danger: {
    backgroundColor: 'transparent',
    borderColor: c.danger,
    color: c.danger,
    pressedBackground: c.dangerMuted
  },
  dangerGhost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    color: c.danger,
    pressedBackground: c.dangerMuted
  }
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  icon,
  iconPosition = 'left',
  style,
  textStyle,
  accessibilityLabel
}: {
  label: string
  onPress: () => void
  variant?: ButtonVariant
  size?: ButtonSize
  disabled?: boolean
  loading?: boolean
  icon?: IconName
  iconPosition?: 'left' | 'right'
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
  accessibilityLabel?: string
}) {
  const inactive = disabled || loading
  const palette = BUTTON_VARIANTS[variant]
  const compact = size === 'sm'
  const iconSize = compact ? 15 : 17
  const mutedDisabled = disabled && !loading
  const surfaceDisabled = variant === 'primary' || variant === 'capture' || variant === 'answer' || variant === 'secondary'
  const colorsForState = mutedDisabled
    ? {
        backgroundColor: surfaceDisabled ? c.surfaceRaised : 'transparent',
        borderColor: surfaceDisabled || variant === 'danger' ? c.borderSubtle : 'transparent',
        color: c.textFaint,
        pressedBackground: c.surfaceRaised
      }
    : palette
  const iconColor = colorsForState.color
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      hitSlop={compact ? layout.hitSlop : undefined}
      style={({ pressed }) => [
        styles.button,
        compact ? styles.buttonSm : styles.buttonMd,
        {
          backgroundColor:
            pressed && !inactive ? colorsForState.pressedBackground : colorsForState.backgroundColor,
          borderColor: colorsForState.borderColor
        },
        pressed && !inactive && styles.buttonPressed,
        loading && { opacity: 0.8 },
        style
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={palette.color} /> : null}
      {!loading && icon && iconPosition === 'left' ? <Icon name={icon} size={iconSize} color={iconColor} /> : null}
      <AppText
        variant={compact ? 'buttonSmall' : 'button'}
        style={[{ color: colorsForState.color }, textStyle]}
        numberOfLines={1}
      >
        {label}
      </AppText>
      {!loading && icon && iconPosition === 'right' ? <Icon name={icon} size={iconSize} color={iconColor} /> : null}
    </Pressable>
  )
}

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  variant = 'ghost',
  disabled = false,
  loading = false,
  size = 44,
  iconSize = 20,
  tint,
  style
}: {
  icon: IconName
  accessibilityLabel: string
  onPress: () => void
  variant?: 'ghost' | 'surface' | 'danger'
  disabled?: boolean
  loading?: boolean
  size?: number
  iconSize?: number
  tint?: string
  style?: StyleProp<ViewStyle>
}) {
  const inactive = disabled || loading
  const color = tint ?? (variant === 'danger' ? c.text : c.textMuted)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      hitSlop={layout.hitSlop}
      style={({ pressed }) => [
        styles.iconButton,
        { width: size, height: size, borderRadius: radii.full },
        variant === 'surface' && styles.iconButtonSurface,
        variant === 'danger' && styles.iconButtonDanger,
        pressed && !inactive && styles.iconButtonPressed,
        inactive && styles.buttonDisabled,
        style
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <Icon name={icon} size={iconSize} color={color} />
      )}
    </Pressable>
  )
}

/* -------------------------------------------------------------------------- */
/* Grouped lists / layout                                                     */
/* -------------------------------------------------------------------------- */

export function ScreenHeader({
  title,
  subtitle,
  trailing,
  style
}: {
  title: string
  subtitle?: string
  trailing?: ReactNode
  style?: StyleProp<ViewStyle>
}) {
  return (
    <View style={[styles.screenHeader, style]}>
      <View style={{ flex: 1, minWidth: 0, gap: spacing.xs }}>
        <AppText variant="title" accessibilityRole="header">
          {title}
        </AppText>
        {subtitle ? <AppText variant="callout">{subtitle}</AppText> : null}
      </View>
      {trailing ? <View style={styles.screenHeaderTrailing}>{trailing}</View> : null}
    </View>
  )
}

export function SectionHeader({
  title,
  subtitle,
  trailing,
  style
}: {
  title: string
  subtitle?: string
  trailing?: ReactNode
  style?: StyleProp<ViewStyle>
}) {
  return (
    <View style={[styles.sectionHeader, style]}>
      <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
        <AppText variant="subheading" style={styles.sectionHeaderTitle}>
          {title}
        </AppText>
        {subtitle ? <AppText variant="footnote">{subtitle}</AppText> : null}
      </View>
      {trailing ? <View style={styles.sectionHeaderTrailing}>{trailing}</View> : null}
    </View>
  )
}

export function Group({
  children,
  style,
  tone = 'surface'
}: {
  children: ReactNode
  style?: StyleProp<ViewStyle>
  tone?: 'surface' | 'sunken'
}) {
  return (
    <View style={[styles.group, tone === 'sunken' && { backgroundColor: c.surfaceSunken }, style]}>{children}</View>
  )
}

export function Row({
  children,
  onPress,
  disabled = false,
  accessibilityLabel,
  accessibilityRole,
  accessibilityState,
  style
}: {
  children: ReactNode
  onPress?: () => void
  disabled?: boolean
  accessibilityLabel?: string
  accessibilityRole?: 'button' | 'radio' | 'checkbox' | 'link'
  accessibilityState?: { selected?: boolean; checked?: boolean; disabled?: boolean; busy?: boolean }
  style?: StyleProp<ViewStyle>
}) {
  if (!onPress) {
    return <View style={[styles.row, style]}>{children}</View>
  }
  return (
    <Pressable
      accessibilityRole={accessibilityRole ?? 'button'}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ ...accessibilityState, disabled: disabled || accessibilityState?.disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && !disabled && styles.rowPressed, disabled && { opacity: 0.5 }, style]}
    >
      {children}
    </Pressable>
  )
}

export function Separator({ inset = spacing.lg }: { inset?: number }) {
  return <View style={[styles.separator, { marginLeft: inset }]} />
}

/* -------------------------------------------------------------------------- */
/* Status / feedback                                                          */
/* -------------------------------------------------------------------------- */

export type BadgeTone = 'local' | 'accent' | 'muted' | 'danger' | 'info' | 'offline'

const BADGE_PALETTE: Record<BadgeTone, { bg: string; fg: string }> = {
  local: { bg: c.cobaltWash, fg: c.cobalt },
  accent: { bg: c.orangeWash, fg: c.orange },
  muted: { bg: c.surfaceRaised, fg: c.textMuted },
  danger: { bg: c.dangerMuted, fg: c.danger },
  info: { bg: c.cobaltWash, fg: c.cobalt },
  offline: { bg: c.surfaceRaised, fg: c.textMuted }
}

export function Badge({ label, tone = 'muted' }: { label: string; tone?: BadgeTone }) {
  const palette = BADGE_PALETTE[tone]
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <AppText variant="badge" style={{ color: palette.fg }}>
        {label}
      </AppText>
    </View>
  )
}

const BANNER_META: Record<
  'info' | 'success' | 'warning' | 'danger',
  { icon: IconName; iconColor: string; background: string; border: string }
> = {
  info: { icon: 'information-circle-outline', iconColor: c.cobalt, background: c.paperRaised, border: c.rule },
  success: { icon: 'checkmark-circle-outline', iconColor: c.cobalt, background: c.paperRaised, border: c.rule },
  warning: { icon: 'warning-outline', iconColor: c.orange, background: c.paperRaised, border: c.rule },
  danger: { icon: 'alert-circle-outline', iconColor: c.danger, background: c.dangerMuted, border: c.danger }
}

export function Banner({
  tone = 'info',
  title,
  message,
  actionLabel,
  onAction,
  busy = false,
  style
}: {
  tone?: 'info' | 'success' | 'warning' | 'danger'
  title?: string
  message: string
  actionLabel?: string
  onAction?: () => void
  busy?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const meta = BANNER_META[tone]
  return (
    <View style={[styles.banner, { backgroundColor: meta.background, borderColor: meta.border }, style]}>
      <Icon name={meta.icon} size={19} color={meta.iconColor} />
      <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
        {title ? (
          <AppText variant="subheadStrong" selectable>
            {title}
          </AppText>
        ) : null}
        <AppText variant="subhead" tone="secondary" selectable>
          {message}
        </AppText>
        {actionLabel && onAction ? (
          <View style={{ alignSelf: 'flex-start', marginTop: spacing.xs }}>
            <AppButton
              label={actionLabel}
              variant="secondary"
              size="sm"
              loading={busy}
              onPress={onAction}
              style={{ marginTop: spacing.xs }}
            />
          </View>
        ) : null}
      </View>
    </View>
  )
}

export function Field({
  label,
  hint,
  style,
  onFocus,
  onBlur,
  ...inputProps
}: TextInputProps & { label: string; hint?: string }) {
  const [focused, setFocused] = useState(false)
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="subheadStrong" tone="secondary">
        {label}
      </AppText>
      <TextInput
        placeholderTextColor={c.textFaint}
        selectionColor={c.accent}
        onFocus={(event) => {
          setFocused(true)
          onFocus?.(event)
        }}
        onBlur={(event) => {
          setFocused(false)
          onBlur?.(event)
        }}
        style={[styles.input, focused && styles.inputFocused, style]}
        {...inputProps}
      />
      {hint ? (
        <AppText variant="footnote" tone="tertiary">
          {hint}
        </AppText>
      ) : null}
    </View>
  )
}

/* -------------------------------------------------------------------------- */
/* Progress                                                                   */
/* -------------------------------------------------------------------------- */

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    let alive = true
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((value) => {
        if (alive) setReduced(Boolean(value))
      })
      .catch(() => undefined)
    const subscription = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (value: boolean) => {
      setReduced(Boolean(value))
    })
    return () => {
      alive = false
      subscription?.remove?.()
    }
  }, [])
  return reduced
}

export function ProgressBar({ progress, tone = 'accent' }: { progress?: number; tone?: 'accent' | 'muted' }) {
  const clamped = progress === undefined ? undefined : Math.max(0, Math.min(100, progress))
  const reducedMotion = useReducedMotion()
  const [trackWidth, setTrackWidth] = useState(0)
  const translateX = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (clamped !== undefined || trackWidth <= 0 || reducedMotion) return
    translateX.setValue(0)
    const loop = Animated.loop(
      Animated.timing(translateX, {
        toValue: 1,
        duration: 1250,
        easing: Easing.linear,
        useNativeDriver: true
      })
    )
    loop.start()
    return () => loop.stop()
  }, [clamped, reducedMotion, trackWidth, translateX])

  const fillColor = tone === 'muted' ? c.textMuted : c.accent
  return (
    <View
      style={styles.progressTrack}
      onLayout={(event) => setTrackWidth(Math.round(event.nativeEvent.layout.width))}
      accessibilityRole="progressbar"
      accessibilityValue={
        clamped === undefined
          ? undefined
          : { min: 0, max: 100, now: Math.round(clamped) }
      }
    >
      {clamped !== undefined ? (
        <View style={[styles.progressFill, { width: `${clamped}%`, backgroundColor: fillColor }]} />
      ) : (
        <Animated.View
          style={[
            styles.progressFill,
            styles.progressIndeterminate,
            {
              backgroundColor: fillColor,
              transform: [
                {
                  translateX:
                    reducedMotion || trackWidth <= 0
                      ? 0
                      : translateX.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-trackWidth * 0.45, trackWidth]
                        })
                }
              ]
            }
          ]}
        />
      )}
    </View>
  )
}

/* -------------------------------------------------------------------------- */
/* Toasts                                                                     */
/* -------------------------------------------------------------------------- */

const TOAST_META: Record<ToastKind, { icon: IconName; color: string; label: string }> = {
  info: { icon: 'information-circle-outline', color: c.cobalt, label: 'Info' },
  success: { icon: 'checkmark-circle-outline', color: c.cobalt, label: 'Done' },
  warning: { icon: 'warning-outline', color: c.orange, label: 'Notice' },
  error: { icon: 'alert-circle-outline', color: c.danger, label: 'Problem' }
}

function ToastView({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: string) => void }) {
  const meta = TOAST_META[toast.kind]
  const reducedMotion = useReducedMotion()
  const opacity = useRef(new Animated.Value(0)).current
  const translateY = useRef(new Animated.Value(reducedMotion ? 0 : -8)).current
  const dismissing = useRef(false)

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: motion.base,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: motion.base,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      })
    ]).start()
    return () => {
      opacity.stopAnimation()
      translateY.stopAnimation()
    }
  }, [opacity, translateY])

  const dismiss = () => {
    if (dismissing.current) return
    dismissing.current = true
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: motion.quick,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.timing(translateY, {
        toValue: reducedMotion ? 0 : -6,
        duration: motion.quick,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      })
    ]).start(() => onDismiss(toast.id))
  }

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      <Pressable
        accessibilityRole="alert"
        accessibilityLabel={`${meta.label}: ${toast.message}. Double tap to dismiss.`}
        onPress={dismiss}
        style={({ pressed }) => [styles.toast, pressed && { backgroundColor: c.surfaceHover }]}
      >
        <Icon name={meta.icon} size={19} color={meta.color} />
        <AppText variant="calloutStrong" style={{ flex: 1, fontWeight: '500' }} selectable>
          {toast.message}
        </AppText>
        <Icon name="close" size={16} color={c.textFaint} />
      </Pressable>
    </Animated.View>
  )
}

export function ToastStack({ toasts, onDismiss }: { toasts: ToastItem[]; onDismiss: (id: string) => void }) {
  const insets = useSafeAreaInsets()
  if (toasts.length === 0) return null
  return (
    <View pointerEvents="box-none" style={[styles.toastStack, { top: insets.top + spacing.sm }]}>
      {toasts.map((toast) => (
        <ToastView key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </View>
  )
}

/* -------------------------------------------------------------------------- */
/* Sheets                                                                     */
/* -------------------------------------------------------------------------- */

export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  busy = false,
  scrollable = true
}: {
  visible: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children?: ReactNode
  footer?: ReactNode
  busy?: boolean
  scrollable?: boolean
}) {
  const insets = useSafeAreaInsets()
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={busy ? () => undefined : onClose}
    >
      <View style={styles.sheetBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={busy ? undefined : onClose} accessible={false} />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}
        >
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <View style={{ flex: 1, minWidth: 0, gap: spacing.xs }}>
              <AppText variant="subheading" accessibilityRole="header">
                {title}
              </AppText>
              {subtitle ? <AppText variant="subhead">{subtitle}</AppText> : null}
            </View>
            <IconButton
              icon="close"
              accessibilityLabel="Close"
              onPress={onClose}
              disabled={busy}
              variant="surface"
              size={36}
              iconSize={18}
            />
          </View>
          {scrollable ? (
            <ScrollView
              style={{ flexShrink: 1 }}
              contentContainerStyle={styles.sheetBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          ) : (
            <View style={styles.sheetBody}>{children}</View>
          )}
          {footer ? <View style={styles.sheetFooter}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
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
    <BottomSheet
      visible={visible}
      onClose={onCancel}
      title={title}
      busy={busy}
      footer={
        <>
          <AppButton label={cancelLabel} onPress={onCancel} variant="secondary" disabled={busy} style={{ flex: 1 }} />
          <AppButton
            label={confirmLabel}
            onPress={() => void onConfirm()}
            variant={tone === 'danger' ? 'danger' : 'primary'}
            loading={busy}
            style={{ flex: 1.25 }}
          />
        </>
      }
    >
      {children}
      {error ? (
        <View style={styles.inlineError} accessibilityRole="alert">
          <Icon name="alert-circle-outline" size={18} color={c.danger} />
          <AppText variant="subhead" tone="danger" style={{ flex: 1 }} selectable>
            {error}
          </AppText>
        </View>
      ) : null}
    </BottomSheet>
  )
}

/* -------------------------------------------------------------------------- */
/* Preset segmented control                                                   */
/* -------------------------------------------------------------------------- */

const PRESET_ICONS: Record<CapabilityPreset, IconName> = {
  understand: 'image-outline',
  read: 'document-text-outline',
  work: 'desktop-outline'
}

export const presetIcon = (preset: CapabilityPreset): IconName => PRESET_ICONS[preset]

export function PresetBar({
  value,
  onChange,
  disabled = false
}: {
  value: CapabilityPreset
  onChange: (preset: CapabilityPreset) => void
  disabled?: boolean
}) {
  return (
    <View style={styles.presetRow} accessibilityRole="tablist" accessibilityLabel="What are you sharing?">
      {CAPABILITY_ORDER.map((preset) => {
        const label = MOBILE_PRESET_LABELS[preset]
        const active = preset === value
        return (
          <Pressable
            key={preset}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: active, disabled }}
            disabled={disabled}
            onPress={() => onChange(preset)}
            style={({ pressed }) => [
              styles.presetButton,
              active && styles.presetButtonActive,
              pressed && !active && !disabled && { backgroundColor: c.surface },
              disabled && { opacity: 0.55 }
            ]}
          >
            <Icon name={PRESET_ICONS[preset]} size={16} color={active ? c.text : c.textFaint} />
            <AppText variant="buttonSmall" tone={active ? 'primary' : 'tertiary'}>
              {label}
            </AppText>
          </Pressable>
        )
      })}
    </View>
  )
}

/* -------------------------------------------------------------------------- */
/* Styles                                                                     */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  button: {
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm
  },
  buttonMd: { minHeight: layout.controlMinHeight + 2, paddingHorizontal: spacing.xl, paddingVertical: spacing.md },
  buttonSm: { minHeight: layout.smallControlMinHeight, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.sm },
  buttonPressed: { transform: [{ scale: 0.985 }], opacity: 0.9 },
  buttonDisabled: { opacity: 0.42 },

  iconButton: { alignItems: 'center', justifyContent: 'center' },
  iconButtonSurface: { backgroundColor: c.paperRaised, borderWidth: 1, borderColor: c.rule },
  iconButtonDanger: { backgroundColor: c.dangerMuted, borderWidth: 1, borderColor: c.danger },
  iconButtonPressed: { backgroundColor: c.surfaceHover },

  screenHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingHorizontal: 0,
    paddingBottom: spacing.sm
  },
  screenHeaderTrailing: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xs },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: 0,
    paddingTop: spacing.md,
    minHeight: 28
  },
  sectionHeaderTitle: { color: c.text },
  sectionHeaderTrailing: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },

  group: {
    backgroundColor: c.paperRaised,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: c.rule,
    overflow: 'hidden'
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.rowMinHeight,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2
  },
  rowPressed: { backgroundColor: c.surfacePressed },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: c.rule },

  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.xs + 2,
    borderWidth: 1,
    borderColor: c.borderSubtle
  },

  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1
  },

  input: {
    minHeight: layout.controlMinHeight + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radii.sm + 2,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    backgroundColor: c.paper,
    color: c.text,
    fontSize: textStyles.body.fontSize,
    lineHeight: 21
  },
  inputFocused: { borderColor: c.cobalt, backgroundColor: c.paperRaised },

  progressTrack: { height: 4, borderRadius: radii.full, backgroundColor: c.rule, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: radii.full },
  progressIndeterminate: { width: '38%' },

  toastStack: {
    position: 'absolute',
    left: layout.screen,
    right: layout.screen,
    gap: spacing.sm,
    zIndex: 50
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: c.paperRaised,
    borderWidth: 1,
    borderColor: c.ruleStrong,
    borderRadius: radii.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    minHeight: layout.rowMinHeight,
    boxShadow: elevation.floating
  },

  sheetBackdrop: {
    flex: 1,
    backgroundColor: c.modalScrim,
    justifyContent: 'flex-end'
  },
  sheet: {
    backgroundColor: c.paperRaised,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderTopWidth: 1,
    borderColor: c.ruleStrong,
    paddingTop: spacing.sm,
    maxHeight: '92%',
    boxShadow: elevation.sheet
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radii.full,
    backgroundColor: c.ruleStrong,
    marginBottom: spacing.sm
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md
  },
  sheetBody: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
    gap: spacing.lg
  },
  sheetFooter: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md
  },
  inlineError: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: c.dangerMuted,
    borderRadius: radii.md,
    borderLeftWidth: 3,
    borderLeftColor: c.danger,
    padding: spacing.md
  },

  presetRow: {
    flexDirection: 'row',
    backgroundColor: c.paperSunken,
    borderColor: c.rule,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: 3, // optical inset around the active segment
    gap: spacing.xxs
  },
  presetButton: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    borderRadius: radii.sm + 1,
    paddingHorizontal: spacing.sm
  },
  presetButtonActive: { backgroundColor: c.paperRaised }
})

