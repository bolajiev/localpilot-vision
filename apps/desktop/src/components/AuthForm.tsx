import { useState, type FormEvent } from 'react'
import type { SyncController } from '../hooks/useSync'
import { getErrorInfo } from '../lib/format'
import { Icon } from './Icons'

interface AuthFormProps {
  sync: SyncController
  onSuccess?: () => void
  compact?: boolean
}

export function AuthForm({ sync, onSuccess, compact = false }: AuthFormProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setNotice(null)
    if (!email.trim() || password.length < 6) {
      setError('Enter your email and a password of at least 6 characters.')
      return
    }
    setBusy(true)
    try {
      if (mode === 'signin') {
        await sync.signIn(email, password)
        setPassword('')
        onSuccess?.()
      } else {
        const result = await sync.signUp(email, password)
        setPassword('')
        if (result.needsConfirmation) {
          setNotice('Check your email to confirm the account, then switch to Sign in.')
          setMode('signin')
        } else {
          onSuccess?.()
        }
      }
    } catch (caught) {
      setError(getErrorInfo(caught).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className={`auth-form${compact ? ' auth-form-compact' : ''}`} onSubmit={(event) => void submit(event)}>
      <div className="segmented" role="tablist" aria-label="Account mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signin'}
          className={mode === 'signin' ? 'segmented-btn segmented-active' : 'segmented-btn'}
          onClick={() => {
            setMode('signin')
            setError(null)
            setNotice(null)
          }}
        >
          Sign in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signup'}
          className={mode === 'signup' ? 'segmented-btn segmented-active' : 'segmented-btn'}
          onClick={() => {
            setMode('signup')
            setError(null)
            setNotice(null)
          }}
        >
          Create account
        </button>
      </div>
      <label className="field">
        <span>Email</span>
        <input
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          required
          disabled={busy}
        />
      </label>
      <label className="field">
        <span>Password</span>
        <input
          type="password"
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
          minLength={6}
          required
          disabled={busy}
        />
      </label>
      {error ? (
        <p className="inline-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="inline-notice" role="status">
          <Icon name="info" size={14} /> {notice}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? 'Connecting…' : mode === 'signin' ? 'Sign in' : 'Create account'}
      </button>
      <p className="form-note">
        Sync is optional. Only text conversations and handoffs sync; images stay local unless you
        share them one by one.
      </p>
    </form>
  )
}
