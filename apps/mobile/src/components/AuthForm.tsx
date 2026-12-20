import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { isAuraError } from '@aura/core'
import { colors, radii, spacing } from '../theme'
import { Icon } from './icon'
import { AppButton, AppText, Field } from './ui'

const c = colors

function authError(error: unknown): string {
  if (isAuraError(error)) return error.userMessage
  if (error instanceof Error) return error.message
  return 'Authentication failed. Please try again.'
}

export function AuthForm({
  onSignIn,
  onSignUp
}: {
  onSignIn: (email: string, password: string) => Promise<void>
  onSignUp: (email: string, password: string) => Promise<{ needsConfirmation: boolean }>
}) {
  const [mode, setMode] = useState<'sign_in' | 'sign_up'>('sign_in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    setNotice(null)
    const cleanEmail = email.trim()
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Enter your email address.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    setBusy(true)
    try {
      if (mode === 'sign_in') {
        await onSignIn(cleanEmail, password)
      } else {
        const result = await onSignUp(cleanEmail, password)
        if (result.needsConfirmation) {
          setNotice('Check your email to confirm your account, then sign in here.')
          setMode('sign_in')
        }
      }
    } catch (err) {
      setError(authError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.form}>
      <View style={styles.segment} accessibilityRole="tablist">
        {(['sign_in', 'sign_up'] as const).map((value) => {
          const active = mode === value
          return (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: active, disabled: busy }}
              disabled={busy}
              onPress={() => {
                setMode(value)
                setError(null)
                setNotice(null)
              }}
              style={[styles.segmentItem, active && styles.segmentItemActive]}
            >
              <AppText variant="buttonSmall" tone={active ? 'primary' : 'tertiary'}>
                {value === 'sign_in' ? 'Sign in' : 'Create account'}
              </AppText>
            </Pressable>
          )
        })}
      </View>

      <AppText variant="subhead">
        Use the same account on your desktop and phone so conversation text and handoffs can reach both devices.
      </AppText>

      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        placeholder="you@example.com"
        editable={!busy}
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete={mode === 'sign_in' ? 'password' : 'new-password'}
        placeholder="At least 6 characters"
        editable={!busy}
        onSubmitEditing={() => void submit()}
        returnKeyType="go"
      />

      {error ? (
        <View style={styles.errorBox} accessibilityRole="alert">
          <Icon name="alert-circle-outline" size={18} color={c.danger} />
          <AppText variant="subhead" tone="danger" style={{ flex: 1 }} selectable>
            {error}
          </AppText>
        </View>
      ) : null}
      {notice ? (
        <View style={styles.noticeBox}>
          <Icon name="mail-unread-outline" size={18} color={c.local} />
          <AppText variant="subhead" style={{ flex: 1 }} selectable>
            {notice}
          </AppText>
        </View>
      ) : null}

      <AppButton
        label={mode === 'sign_in' ? 'Sign in' : 'Create account'}
        icon={mode === 'sign_in' ? 'log-in-outline' : 'person-add-outline'}
        onPress={() => void submit()}
        loading={busy}
        disabled={!email.trim() || !password}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  segment: {
    flexDirection: 'row',
    backgroundColor: c.surfaceSunken,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderSubtle,
    padding: 3, // optical inset around the active segment
    gap: spacing.xxs,
    alignSelf: 'stretch'
  },
  segmentItem: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm + 1
  },
  segmentItemActive: { backgroundColor: c.surfaceRaised },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: c.dangerMuted,
    borderRadius: radii.md,
    padding: spacing.md
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: c.surfaceRaised,
    borderRadius: radii.md,
    padding: spacing.md
  }
})
