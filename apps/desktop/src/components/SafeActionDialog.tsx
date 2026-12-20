import { useState } from 'react'
import { getErrorInfo } from '../lib/format'
import type { SafeActionRequest } from '../types'
import { Icon } from './Icons'
import { Modal } from './Modal'

interface SafeActionDialogProps {
  action: SafeActionRequest
  onCancel: () => void
  onConfirm: (action: SafeActionRequest) => Promise<void>
}

export function SafeActionDialog({ action, onCancel, onConfirm }: SafeActionDialogProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await onConfirm(action)
    } catch (caught) {
      setError(getErrorInfo(caught).message)
      setBusy(false)
    }
  }

  return (
    <Modal
      title={action.label}
      subtitle="Confirm this action before LocalPilot Vision does it."
      onClose={() => {
        if (!busy) onCancel()
      }}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void confirm()} disabled={busy} data-autofocus>
            {busy ? 'Working…' : `Confirm ${action.label.toLowerCase()}`}
          </button>
        </>
      }
    >
      <div className="safe-action">
        <div className="safe-action-row">
          <span className="safe-action-icon" aria-hidden="true">
            <Icon
              name={action.action === 'save_note' ? 'note' : action.action === 'copy_suggested_command' ? 'terminal' : 'copy'}
              size={19}
            />
          </span>
          <p>{action.description}</p>
        </div>
        <div className="safe-preview">
          <span className="safe-preview-label">What will be used</span>
          <pre>{action.preview}</pre>
        </div>
        <p className="safe-action-foot">
          <Icon name="shield" size={14} /> Only this single action runs. LocalPilot Vision never executes suggested
          commands, deletes files, submits forms, or changes system settings.
        </p>
        {error ? (
          <p className="inline-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}
