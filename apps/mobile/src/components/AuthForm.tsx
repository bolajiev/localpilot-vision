import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { isAuraError } from '@aura/core'
import { theme } from '../theme'
import { AppButton, Field } from './ui'

const c = theme.colors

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
      <View style={styles.segment}>
        {(['sign_in', 'sign_up'] as const).map((value) => {
          const active = mode === value
          return (
            <Text
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={busy ? undefined : () => {
                setMode(value)
                setError(null)
                setNotice(null)
              }}
              style={[styles.segmentItem, active && styles.segmentItemActive]}
            >
              {value === 'sign_in' ? 'Sign in' : 'Create account'}
            </Text>
          )
        })}
      </View>
      <Text style={styles.help}>
        Use the same account on your desktop and phone so text conversations and handoffs can reach both devices.
      </Text>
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
        <View style={styles.errorBox}>
          <Text style={{ color: c.danger, fontSize: 13, lineHeight: 19 }}>{error}</Text>
        </View>
      ) : null}
      {notice ? (
        <View style={styles.noticeBox}>
          <Text style={{ color: c.local, fontSize: 13, lineHeight: 19 }}>{notice}</Text>
        </View>
      ) : null}
      <AppButton
        label={mode === 'sign_in' ? 'Sign in' : 'Create account'}
        onPress={() => void submit()}
        loading={busy}
        disabled={!email.trim() || !password}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  segment: {
    flexDirection: 'row',
    backgroundColor: c.canvas,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: c.border,
    padding: 3,
    alignSelf: 'flex-start',
    gap: 3
  },
  segmentItem: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 7,
    color: c.textMuted,
    fontSize: 13,
    fontWeight: '600',
    overflow: 'hidden'
  },
  segmentItemActive: { backgroundColor: c.surfaceRaised, color: c.text },
  help: { color: c.textMuted, fontSize: 13, lineHeight: 19 },
  errorBox: {
    backgroundColor: c.dangerMuted,
    borderColor: 'rgba(245, 245, 243, 0.3)',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10
  },
  noticeBox: {
    backgroundColor: c.localMuted,
    borderColor: 'rgba(217, 217, 213, 0.3)',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10
  }
})
