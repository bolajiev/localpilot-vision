import { useEffect, useState } from 'react'
import type { Handoff } from '@aura/schemas'
import type { SyncController } from '../hooks/useSync'
import { formatRelative, getErrorInfo } from '../lib/format'
import { Icon } from './Icons'
import { Modal } from './Modal'

interface HandoffInboxModalProps {
  sync: SyncController
  onClose: () => void
  onOpenConversation: (conversationId: string) => void
  onOpenSyncSettings: () => void
}

export function HandoffInboxModal({
  sync,
  onClose,
  onOpenConversation,
  onOpenSyncSettings
}: HandoffInboxModalProps) {
  const [openingId, setOpeningId] = useState<string | null>(null)
  const [revokingId, setRevokingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (sync.signedIn) void sync.refreshHandoffs()
    // Refresh once when the inbox opens.
  }, [])

  const open = async (handoff: Handoff) => {
    setOpeningId(handoff.id)
    setError(null)
    try {
      const conversationId = await sync.openHandoff(handoff)
      onOpenConversation(conversationId)
      onClose()
    } catch (caught) {
      setError(getErrorInfo(caught).message)
    } finally {
      setOpeningId(null)
    }
  }

  const revoke = async (handoff: Handoff) => {
    setRevokingId(handoff.id)
    setError(null)
    try {
      await sync.revokeHandoff(handoff.id)
    } catch (caught) {
      setError(getErrorInfo(caught).message)
    } finally {
      setRevokingId(null)
    }
  }

  const deviceName = (deviceId: string): string => {
    const found = sync.devices.find((device) => device.id === deviceId)
    return found?.deviceName ?? 'Paired device'
  }

  return (
    <Modal
      title="Handoff inbox"
      subtitle="Conversations sent from your other devices. Context and messages arrive together."
      onClose={onClose}
      size="md"
      footer={
        <>
          <p className="modal-footer-note">
            <Icon name="lock" size={14} /> Incoming handoffs are checked while sync is on.
          </p>
          {sync.signedIn ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void sync.refreshHandoffs()}
              disabled={sync.handoffsLoading}
            >
              <Icon name="refresh" size={15} />
              {sync.handoffsLoading ? 'Checking…' : 'Check now'}
            </button>
          ) : null}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      {!sync.configured ? (
        <div className="empty-panel">
          <Icon name="cloudOff" size={26} />
          <h3>Sync is not configured</h3>
          <p>Add your Supabase project settings to send and receive handoffs between devices.</p>
          <button type="button" className="btn btn-primary" onClick={onOpenSyncSettings}>
            Open sync settings
          </button>
        </div>
      ) : !sync.signedIn ? (
        <div className="empty-panel">
          <Icon name="cloudOff" size={26} />
          <h3>Sign in to use handoffs</h3>
          <p>Handoffs travel through your account so only your paired devices can open them.</p>
          <button type="button" className="btn btn-primary" onClick={onOpenSyncSettings}>
            Open sync settings
          </button>
        </div>
      ) : (
        <div className="inbox">
          {sync.handoffError ? (
            <div className="inline-error-box" role="alert">
              <Icon name="alert" size={17} />
              <span>{sync.handoffError}</span>
            </div>
          ) : null}
          {error ? (
            <p className="inline-error" role="alert">
              {error}
            </p>
          ) : null}
          {sync.handoffs.length === 0 && !sync.handoffsLoading ? (
            <div className="empty-panel">
              <span className="empty-mark" aria-hidden="true">
                <Icon name="inbox" size={26} />
              </span>
              <h3>No handoffs waiting</h3>
              <p>
                On your phone, open a conversation and choose “Continue on desktop” (or Share to
                computer). It will appear here within a few seconds while sync is on.
              </p>
            </div>
          ) : (
            <ul className="handoff-list">
              {sync.handoffs.map((handoff) => {
                const waiting = handoff.status === 'pending' || handoff.status === 'available'
                return (
                  <li key={handoff.id} className={`handoff-item${waiting ? ' handoff-item-new' : ''}`}>
                    <span className="handoff-icon" aria-hidden="true">
                      <Icon name="phone" size={19} />
                    </span>
                    <div className="handoff-main">
                      <div className="handoff-title-row">
                        <strong>From {deviceName(handoff.sourceDeviceId)}</strong>
                        <span className={`badge ${waiting ? 'badge-accent' : 'badge-muted'}`}>
                          {waiting ? 'Waiting' : 'Opened'}
                        </span>
                        <time dateTime={handoff.createdAt} title={new Date(handoff.createdAt).toLocaleString()}>
                          {formatRelative(handoff.createdAt)}
                        </time>
                      </div>
                      <p className="handoff-sub">
                        {handoff.attachmentIdsShared.length > 0
                          ? `${handoff.attachmentIdsShared.length} image${handoff.attachmentIdsShared.length === 1 ? '' : 's'} shared · download them after opening`
                          : 'Text and context only · images stay on the sending device'}
                      </p>
                      <div className="handoff-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-small"
                          onClick={() => void open(handoff)}
                          disabled={Boolean(openingId) || Boolean(revokingId)}
                        >
                          <Icon name="arrowRight" size={15} />
                          {openingId === handoff.id ? 'Opening…' : 'Open conversation'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          onClick={() => void revoke(handoff)}
                          disabled={Boolean(openingId) || Boolean(revokingId)}
                        >
                          {revokingId === handoff.id ? 'Revoking…' : 'Dismiss'}
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </Modal>
  )
}
