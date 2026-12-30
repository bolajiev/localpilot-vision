import { useCallback, useEffect, useRef, useState } from 'react'
import type { Device } from '@aura/schemas'
import type { AppConfig } from '../../electron/shared/ipc'
import type { SyncController } from '../hooks/useSync'
import { formatRelative, getErrorInfo } from '../lib/format'
import { AuthForm } from './AuthForm'
import { ConfirmDialog } from './ConfirmDialog'
import { Icon } from './Icons'
import { Modal } from './Modal'

interface PairDeviceModalProps {
  sync: SyncController
  config: AppConfig
  currentDeviceId: string
  onClose: () => void
  onOpenSettings: () => void
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds)
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

export function PairDeviceModal({ sync, config, currentDeviceId, onClose, onOpenSettings }: PairDeviceModalProps) {
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [now, setNow] = useState(Date.now())
  const [revokeTarget, setRevokeTarget] = useState<Device | null>(null)
  const autoStartedForUser = useRef<string | null>(null)

  const beginPairing = useCallback(async () => {
    setStarting(true)
    setStartError(null)
    setCopied(false)
    try {
      await sync.startPairing()
    } catch (caught) {
      setStartError(getErrorInfo(caught).message)
    } finally {
      setStarting(false)
    }
  }, [sync])

  useEffect(() => {
    if (!sync.configured || !sync.signedIn) return
    const userId = sync.auth.userId
    if (!userId || sync.pairing) return
    if (autoStartedForUser.current === userId) return
    autoStartedForUser.current = userId
    void beginPairing()
  }, [sync.configured, sync.signedIn, sync.auth.userId, sync.pairing, beginPairing])

  useEffect(() => {
    if (!sync.signedIn) return
    void sync.refreshDevices()
    // Refresh device list once on open.
  }, [sync.signedIn])

  useEffect(() => {
    if (!sync.pairing || sync.pairing.status !== 'waiting') return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [sync.pairing])

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  const copyPairingUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      await window.aura.safe.copyText(url)
    }
    setCopied(true)
  }

  const pairing = sync.pairing
  const secondsLeft = pairing
    ? Math.max(0, Math.floor((new Date(pairing.session.expiresAt).getTime() - now) / 1000))
    : 0

  return (
    <>
      <Modal
        title="Pair your phone"
        subtitle="Open LocalPilot on your phone and scan or paste this one-time link. Text syncs by default; images need your approval."
        onClose={onClose}
        size="lg"
        footer={
          <>
            <p className="modal-footer-note">
              <Icon name="lock" size={14} /> Pairing codes are single-use and expire after 5 minutes.
            </p>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Close
            </button>
          </>
        }
      >
        {!sync.configured ? (
          <div className="empty-panel">
            <Icon name="cloudOff" size={26} />
            <h3>Sync is not configured in this build</h3>
            <p>
              Device pairing uses your own Supabase project for authentication, RLS and private
              attachment storage. Add the project URL and anon key to enable it.
            </p>
            <button type="button" className="btn btn-primary" onClick={onOpenSettings}>
              Open sync settings
            </button>
          </div>
        ) : sync.auth.status === 'loading' ? (
          <p className="inline-notice">
            <span className="spinner" aria-hidden="true" /> Checking your session…
          </p>
        ) : !sync.signedIn ? (
          <div className="pair-auth">
            <div className="pair-auth-intro">
              <span className="empty-mark" aria-hidden="true">
                <Icon name="aura" size={24} />
              </span>
              <h3>Sign in to pair this computer</h3>
              <p>
                Use the same account on your phone and desktop. Pairing links the two devices so
                handoffs can reach them. Conversation text syncs; images stay local unless shared.
              </p>
            </div>
            <AuthForm sync={sync} />
          </div>
        ) : (
          <div className="pair-body">
            <div className="pair-layout">
              <section className="pair-panel" aria-label="Pairing code">
                <h3>Pair a phone</h3>
                {pairing && pairing.status === 'waiting' ? (
                  <>
                    <div className="pair-qr-wrap">
                      <img
                        className="pair-qr"
                        src={pairing.qrDataUrl}
                        alt={`Pairing QR code for ${config.deviceName}`}
                        draggable={false}
                      />
                      <div className="pair-qr-info">
                        <p className="pair-instruction">
                          On your Android phone, open <strong>LocalPilot Vision → Devices → Scan pairing code</strong> and scan
                          this code.
                        </p>
                        <div className="pair-url-row">
                          <code className="pair-url" title={pairing.url}>
                            {pairing.url}
                          </code>
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            onClick={() => void copyPairingUrl(pairing.url)}
                          >
                            <Icon name={copied ? 'check' : 'copy'} size={14} />
                            {copied ? 'Copied' : 'Copy link'}
                          </button>
                        </div>
                        <p className="pair-expiry">
                          <span className="spinner spinner-small" aria-hidden="true" />
                          Waiting for your phone… · expires in {formatCountdown(secondsLeft)}
                        </p>
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          onClick={() => void beginPairing()}
                          disabled={starting}
                        >
                          <Icon name="refresh" size={14} /> Generate new code
                        </button>
                      </div>
                    </div>
                    <p className="pair-note">
                      The code contains only a short-lived, single-use pairing token — never your
                      password or account tokens. Any previous code stops working.
                    </p>
                  </>
                ) : pairing && pairing.status === 'paired' ? (
                  <div className="pair-success" role="status">
                    <span className="pair-success-icon" aria-hidden="true">
                      <Icon name="check" size={26} />
                    </span>
                    <h3>Paired with {pairing.pairedDevice?.deviceName ?? 'your phone'}</h3>
                    <p>
                      This computer is now linked to your account. Conversations you hand off will
                      arrive on your phone with their context, and handoffs from your phone appear
                      in the Handoff inbox.
                    </p>
                    <div className="pair-success-actions">
                      <button type="button" className="btn btn-secondary" onClick={() => void beginPairing()} disabled={starting}>
                        <Icon name="qr" size={15} /> Pair another device
                      </button>
                      <button type="button" className="btn btn-primary" onClick={onClose}>
                        Done
                      </button>
                    </div>
                  </div>
                ) : pairing && pairing.status === 'expired' ? (
                  <div className="pair-expired">
                    <span className="pair-expired-icon" aria-hidden="true">
                      <Icon name="alert" size={22} />
                    </span>
                    <h3>This pairing code expired</h3>
                    <p>Pairing codes last 5 minutes. Generate a fresh one to keep going.</p>
                    <button type="button" className="btn btn-primary" onClick={() => void beginPairing()} disabled={starting}>
                      <Icon name="refresh" size={15} /> {starting ? 'Creating…' : 'Generate new code'}
                    </button>
                  </div>
                ) : (
                  <div className="pair-empty">
                    {starting ? (
                      <p className="inline-notice">
                        <span className="spinner" aria-hidden="true" /> Creating a one-time pairing code…
                      </p>
                    ) : (
                      <>
                        {startError ? (
                          <p className="inline-error" role="alert">
                            {startError}
                          </p>
                        ) : null}
                        <button type="button" className="btn btn-primary" onClick={() => void beginPairing()} disabled={starting}>
                          <Icon name="qr" size={15} /> Show pairing QR code
                        </button>
                      </>
                    )}
                  </div>
                )}
                {sync.deviceError ? (
                  <div className="inline-error-box" role="alert">
                    <Icon name="alert" size={16} />
                    <span>{sync.deviceError}</span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-tiny"
                      onClick={() => void sync.retryRegistration()}
                    >
                      Retry
                    </button>
                  </div>
                ) : null}
              </section>

              <section className="pair-panel" aria-label="Your devices">
                <div className="pair-panel-head">
                  <h3>Your devices</h3>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => void sync.refreshDevices()}
                    disabled={sync.devicesLoading}
                    aria-label="Refresh devices"
                    title="Refresh devices"
                  >
                    <Icon name="refresh" size={16} />
                  </button>
                </div>
                {sync.devices.length === 0 ? (
                  <p className="form-muted">No devices registered yet.</p>
                ) : (
                  <ul className="device-list">
                    {sync.devices.map((device) => {
                      const isThis = device.id === currentDeviceId
                      const isPhone = device.platform === 'android' || device.platform === 'ios'
                      return (
                        <li key={device.id} className={`device-row${device.revokedAt ? ' device-row-revoked' : ''}`}>
                          <span className="device-icon" aria-hidden="true">
                            <Icon name={isPhone ? 'phone' : 'laptop'} size={18} />
                          </span>
                          <div className="device-main">
                            <div className="device-name-row">
                              <strong>{device.deviceName}</strong>
                              {isThis ? <span className="badge badge-local">This device</span> : null}
                              {device.revokedAt ? <span className="badge badge-danger">Revoked</span> : null}
                            </div>
                            <span className="device-meta">
                              {device.platform} · v{device.appVersion} · seen {formatRelative(device.lastSeenAt)}
                            </span>
                          </div>
                          {!isThis && !device.revokedAt ? (
                            <button
                              type="button"
                              className="btn btn-ghost btn-tiny btn-danger-text"
                              onClick={() => setRevokeTarget(device)}
                            >
                              Revoke
                            </button>
                          ) : null}
                        </li>
                      )
                    })}
                  </ul>
                )}
                <p className="pair-note">
                  A revoked device keeps its local data but can no longer sync or receive handoffs
                  until you pair it again from an active device.
                </p>
              </section>
            </div>
          </div>
        )}
      </Modal>

      {revokeTarget ? (
        <ConfirmDialog
          title="Revoke this device?"
          confirmLabel="Revoke device"
          tone="danger"
          onCancel={() => setRevokeTarget(null)}
          onConfirm={async () => {
            await sync.revokeDevice(revokeTarget.id)
            setRevokeTarget(null)
          }}
        >
          <p>
            <strong>{revokeTarget.deviceName}</strong> will stop syncing conversations and receiving
            handoffs. Data already on that device stays there. You can pair it again later from an
            active device.
          </p>
        </ConfirmDialog>
      ) : null}
    </>
  )
}
