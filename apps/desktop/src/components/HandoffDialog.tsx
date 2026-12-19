import { useState } from 'react'
import type { Attachment, Conversation, Device } from '@aura/schemas'
import type { SyncController } from '../hooks/useSync'
import { formatBytes, getErrorInfo } from '../lib/format'
import { AuthForm } from './AuthForm'
import { Icon } from './Icons'
import { Modal } from './Modal'

interface HandoffDialogProps {
  conversation: Conversation
  attachments: Attachment[]
  devices: Device[]
  currentDeviceId: string
  sync: SyncController
  onClose: () => void
  onOpenSettings: () => void
  onOpenPair: () => void
  onConfirm: (targetDeviceId: string | null, shareIds: string[]) => Promise<void>
}

export function HandoffDialog({
  conversation,
  attachments,
  devices,
  currentDeviceId,
  sync,
  onClose,
  onOpenSettings,
  onOpenPair,
  onConfirm
}: HandoffDialogProps) {
  const activeDevices = devices.filter(
    (device) => device.id !== currentDeviceId && !device.revokedAt && device.platform !== 'windows' && device.platform !== 'linux' && device.platform !== 'macos'
  )
  const anyDevices = devices.filter((device) => device.id !== currentDeviceId && !device.revokedAt)
  const candidateDevices = activeDevices.length > 0 ? activeDevices : anyDevices
  const [target, setTarget] = useState<string>(candidateDevices[0]?.id ?? 'any')
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const localAttachments = attachments.filter((attachment) => Boolean(attachment.localUri))
  const shareIds = localAttachments
    .filter((attachment) => selected[attachment.id] && !attachment.sharedAcrossDevices)
    .map((attachment) => attachment.id)

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await onConfirm(target === 'any' ? null : target, shareIds)
    } catch (caught) {
      setError(getErrorInfo(caught).message)
      setBusy(false)
    }
  }

  if (!sync.configured) {
    return (
      <Modal
        title="Continue on phone"
        onClose={onClose}
        size="md"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={onOpenSettings}>
              Open sync settings
            </button>
          </>
        }
      >
        <div className="empty-panel">
          <Icon name="cloudOff" size={26} />
          <h3>Sync is not configured in this build</h3>
          <p>
            Handoff carries conversation text between devices through your own Supabase project.
            Add the project URL and anon key in settings to turn it on.
          </p>
        </div>
      </Modal>
    )
  }

  if (!sync.signedIn) {
    return (
      <Modal title="Continue on phone" subtitle="Sign in on this computer to hand off the conversation." onClose={onClose} size="md">
        {sync.auth.status === 'loading' ? (
          <p className="inline-notice">
            <span className="spinner" aria-hidden="true" /> Checking your session…
          </p>
        ) : (
          <AuthForm sync={sync} />
        )}
      </Modal>
    )
  }

  return (
    <Modal
      title="Continue on phone"
      subtitle="Carry this conversation's text and context to your other device."
      onClose={() => {
        if (!busy) onClose()
      }}
      size="md"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void confirm()} disabled={busy}>
            <Icon name="send" size={15} />
            {busy ? 'Sending…' : 'Send handoff'}
          </button>
        </>
      }
    >
      <div className="handoff-form">
        <section className="form-section">
          <h3>What carries over</h3>
          <p className="form-text">
            “{conversation.title}” and its messages sync to your private account so the other device
            can continue the conversation with the same context. Later questions sync back too when
            sync is on.
          </p>
        </section>

        <section className="form-section">
          <h3>Send to</h3>
          {candidateDevices.length > 0 ? (
            <div className="radio-list" role="radiogroup" aria-label="Target device">
              {candidateDevices.map((device) => (
                <label key={device.id} className="radio-row">
                  <input
                    type="radio"
                    name="handoff-target"
                    value={device.id}
                    checked={target === device.id}
                    onChange={() => setTarget(device.id)}
                    disabled={busy}
                  />
                  <span className="radio-main">
                    <Icon name={device.platform === 'android' || device.platform === 'ios' ? 'phone' : 'laptop'} size={16} />
                    <span>{device.deviceName}</span>
                    <span className="meta-chip">{device.platform}</span>
                  </span>
                </label>
              ))}
              <label className="radio-row">
                <input
                  type="radio"
                  name="handoff-target"
                  value="any"
                  checked={target === 'any'}
                  onChange={() => setTarget('any')}
                  disabled={busy}
                />
                <span className="radio-main">
                  <span>Any device I open it on next</span>
                </span>
              </label>
            </div>
          ) : (
            <div className="inline-panel">
              <p>
                No phone is paired yet. You can send the handoff now and open it on the next device
                you pair with this account.
              </p>
              <button type="button" className="btn btn-secondary btn-small" onClick={onOpenPair} disabled={busy}>
                <Icon name="qr" size={15} /> Pair a phone
              </button>
            </div>
          )}
        </section>

        <section className="form-section">
          <h3>Images</h3>
          <p className="form-text">
            Images stay on this computer unless you explicitly choose to share them. Shared images
            are uploaded to private storage in your account so your other device can download them.
          </p>
          {localAttachments.length === 0 ? (
            <p className="form-muted">This conversation has no local images to share.</p>
          ) : (
            <div className="share-list">
              {localAttachments.map((attachment) => {
                const alreadyShared = attachment.sharedAcrossDevices && Boolean(attachment.storagePath)
                return (
                  <label key={attachment.id} className={`share-row${alreadyShared ? ' share-row-done' : ''}`}>
                    {alreadyShared ? (
                      <span className="share-check" aria-hidden="true">
                        <Icon name="cloud" size={16} />
                      </span>
                    ) : (
                      <input
                        type="checkbox"
                        checked={Boolean(selected[attachment.id])}
                        onChange={(event) =>
                          setSelected((previous) => ({ ...previous, [attachment.id]: event.target.checked }))
                        }
                        disabled={busy}
                      />
                    )}
                    <span className="share-main">
                      <strong>{attachment.filename}</strong>
                      <span>
                        {formatBytes(attachment.fileSize)} ·{' '}
                        {alreadyShared
                          ? 'Already shared to private storage'
                          : 'Stays on this computer unless ticked'}
                      </span>
                    </span>
                  </label>
                )
              })}
            </div>
          )}
          {shareIds.length > 0 ? (
            <p className="consent-note">
              <Icon name="info" size={14} />
              Sending will upload {shareIds.length === 1 ? 'this image' : `these ${shareIds.length} images`} to
              your private storage bucket. By pressing Send handoff you confirm this upload.
            </p>
          ) : null}
        </section>

        {error ? (
          <p className="inline-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}
