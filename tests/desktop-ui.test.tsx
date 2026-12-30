// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Attachment, Message } from '@aura/schemas'
import { AuthForm } from '../apps/desktop/src/components/AuthForm'
import { ConfirmDialog } from '../apps/desktop/src/components/ConfirmDialog'
import { HandoffDialog } from '../apps/desktop/src/components/HandoffDialog'
import { MessageItem } from '../apps/desktop/src/components/MessageItem'
import { SafeActionDialog } from '../apps/desktop/src/components/SafeActionDialog'
import type { SyncController } from '../apps/desktop/src/hooks/useSync'

afterEach(() => {
  cleanup()
})

const USER = '00000000-0000-4000-8000-000000000000'
const CONVERSATION = '22222222-2222-4222-8222-222222222222'
const CURRENT_DEVICE = '33333333-3333-4333-8333-333333333333'
const PHONE = '44444444-4444-4444-8444-444444444444'
const REVOKED_PHONE = '55555555-5555-4555-8555-555555555555'
const ATTACHMENT_A = '66666666-6666-4666-8666-666666666666'
const ATTACHMENT_B = '77777777-7777-4777-8777-777777777777'
const NOW = '2026-12-19T10:00:00.000Z'
const LATER = '2026-12-19T10:05:00.000Z'

function baseMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: '88888888-8888-4888-8888-888888888888',
    conversationId: CONVERSATION,
    userId: USER,
    deviceId: CURRENT_DEVICE,
    role: 'assistant',
    content: 'Visible label reads AURA DEV BOARD.',
    originalContent: 'Visible label reads AURA DEV BOARD.',
    preset: 'understand',
    modelId: 'VisionPsy2-850M',
    runtime: '@qvac/sdk@0.27.0+test',
    durationMs: 1500,
    createdAt: NOW,
    editedAt: null,
    attachmentIds: [],
    ...overrides
  }
}

function attachment(overrides: Partial<Attachment> = {}): Attachment {
  return {
    id: ATTACHMENT_A,
    conversationId: CONVERSATION,
    userId: USER,
    filename: 'board.png',
    mimeType: 'image/png',
    fileSize: 2048,
    localUri: '/home/user/.config/AURA/attachments/board.png',
    storagePath: null,
    sharedAcrossDevices: false,
    createdAt: NOW,
    deletedAt: null,
    ...overrides
  }
}

describe('accessible confirmation modal', () => {
  it('focuses the confirm action, closes on Escape and restores focus', () => {
    const trigger = document.createElement('button')
    trigger.textContent = 'Open'
    document.body.appendChild(trigger)
    trigger.focus()
    const onCancel = vi.fn()
    const { unmount } = render(
      <ConfirmDialog
        title="Delete this conversation?"
        confirmLabel="Delete conversation"
        tone="danger"
        onCancel={onCancel}
        onConfirm={vi.fn()}
      >
        <p>This cannot be undone.</p>
      </ConfirmDialog>
    )
    expect(screen.getByRole('dialog', { name: 'Delete this conversation?' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete conversation' })).toHaveFocus()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onCancel).toHaveBeenCalledTimes(1)
    unmount()
    expect(trigger).toHaveFocus()
    trigger.remove()
  })

  it('keeps the dialog open, shows an inline error, and re-enables the action after failure', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn().mockRejectedValue(new Error('Cloud sync is unreachable.'))
    render(
      <ConfirmDialog title="Delete this conversation?" confirmLabel="Delete everywhere" onCancel={vi.fn()} onConfirm={onConfirm}>
        <p>Remove it everywhere?</p>
      </ConfirmDialog>
    )
    const confirm = screen.getByRole('button', { name: 'Delete everywhere' })
    await user.click(confirm)
    expect(await screen.findByRole('alert')).toHaveTextContent('Cloud sync is unreachable.')
    expect(confirm).toBeEnabled()
    expect(confirm).toHaveTextContent('Delete everywhere')
  })
})

describe('generated answer review and preview', () => {
  const baseProps = {
    attachmentMap: {},
    imageUrls: {},
    onSafeAction: vi.fn(),
    onShareAttachment: vi.fn(),
    onDownloadAttachment: vi.fn(),
    sharingId: null,
    downloadingId: null
  }

  it('shows legacy edit metadata, preserves the original for review, and has no Edit button', async () => {
    const user = userEvent.setup()
    render(
      <MessageItem
        {...baseProps}
        message={baseMessage({
          content: 'Visible label reads AURA DEV BOARD, model A-850.',
          originalContent: 'Visible label reads AURA DEV BOARD.',
          editedAt: LATER
        })}
      />
    )
    expect(screen.getByText('Edited · original kept')).toBeInTheDocument()
    expect(screen.getByText('VisionPsy2-850M')).toBeInTheDocument()
    expect(screen.getByText('1.5 s')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /view original model output/i }))
    expect(screen.getByText('Visible label reads AURA DEV BOARD.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /hide original model output/i })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.queryByRole('button', { name: /edit answer/i })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Edit answer text')).not.toBeInTheDocument()
  })

  it('opens a full-size preview when an attachment image is clicked', async () => {
    const user = userEvent.setup()
    const local = attachment()
    render(
      <MessageItem
        {...baseProps}
        attachmentMap={{ [ATTACHMENT_A]: local }}
        imageUrls={{ [ATTACHMENT_A]: 'data:image/png;base64,AAAA' }}
        message={baseMessage({
          role: 'user',
          content: 'What is this?',
          attachmentIds: [ATTACHMENT_A],
          modelId: null,
          durationMs: null
        })}
      />
    )
    await user.click(screen.getByRole('button', { name: 'Preview image: board.png' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByAltText('Preview image: board.png')).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByAltText('Preview image: board.png')).not.toBeInTheDocument())
  })

  it('routes copy, note and suggested-command actions through explicit confirmation requests', async () => {
    const user = userEvent.setup()
    const onSafeAction = vi.fn()
    render(
      <MessageItem
        {...baseProps}
        onSafeAction={onSafeAction}
        message={baseMessage({
          content: 'The error is a network timeout.\n```bash\nnpm run lint\n```\nTry again safely.'
        })}
      />
    )
    await user.click(screen.getByRole('button', { name: /^copy$/i }))
    expect(onSafeAction).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: 'copy_text', payload: expect.stringContaining('network timeout') })
    )
    await user.click(screen.getByRole('button', { name: /save note/i }))
    expect(onSafeAction).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: 'save_note', title: 'LocalPilot Vision answer' })
    )
    expect(screen.getByText('Suggested command · copied only, never run')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /copy command/i }))
    expect(onSafeAction).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: 'copy_suggested_command', payload: 'npm run lint' })
    )
  })

  it('never offers a share button for a local image; sharing stays an explicit request', async () => {
    const user = userEvent.setup()
    const onShareAttachment = vi.fn()
    const local = attachment()
    render(
      <MessageItem
        {...baseProps}
        attachmentMap={{ [ATTACHMENT_A]: local }}
        imageUrls={{ [ATTACHMENT_A]: 'data:image/png;base64,AAAA' }}
        onShareAttachment={onShareAttachment}
        message={baseMessage({
          role: 'user',
          content: 'What is this?',
          attachmentIds: [ATTACHMENT_A],
          modelId: null,
          durationMs: null
        })}
      />
    )
    expect(screen.getByAltText('Attached image: board.png')).toBeInTheDocument()
    expect(screen.queryByText('Shared')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /share image/i }))
    expect(onShareAttachment).toHaveBeenCalledWith(local)
  })

  it('explains when a synced image has not been downloaded and offers download', async () => {
    const user = userEvent.setup()
    const onDownloadAttachment = vi.fn()
    const shared = attachment({
      localUri: undefined,
      storagePath: `${USER}/${CONVERSATION}/${ATTACHMENT_A}`,
      sharedAcrossDevices: true
    })
    render(
      <MessageItem
        {...baseProps}
        attachmentMap={{ [ATTACHMENT_A]: shared }}
        onDownloadAttachment={onDownloadAttachment}
        message={baseMessage({ role: 'user', content: 'Continue', attachmentIds: [ATTACHMENT_A], modelId: null, durationMs: null })}
      />
    )
    expect(screen.getByText(/Not downloaded to this computer yet/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Download image' }))
    expect(onDownloadAttachment).toHaveBeenCalledWith(shared)
  })
})

describe('handoff dialog', () => {
  const conversation = {
    id: CONVERSATION,
    userId: USER,
    title: 'Board label',
    activePreset: 'understand' as const,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null
  }
  const devices = [
    { id: CURRENT_DEVICE, userId: USER, deviceName: 'Linux desktop', platform: 'linux' as const, appVersion: '0.1.0', lastSeenAt: NOW, createdAt: NOW, revokedAt: null },
    { id: PHONE, userId: USER, deviceName: 'Pixel phone', platform: 'android' as const, appVersion: '0.1.0', lastSeenAt: NOW, createdAt: NOW, revokedAt: null },
    { id: REVOKED_PHONE, userId: USER, deviceName: 'Old phone', platform: 'android' as const, appVersion: '0.1.0', lastSeenAt: NOW, createdAt: NOW, revokedAt: LATER }
  ]

  function syncStub(overrides: Record<string, unknown> = {}): SyncController {
    return {
      configured: true,
      signedIn: true,
      auth: { status: 'signed_in', userId: USER, email: 'user@example.com' },
      ...overrides
    } as unknown as SyncController
  }

  it('sends a text-only handoff when no image is ticked and lists only active target devices', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn().mockResolvedValue(undefined)
    render(
      <HandoffDialog
        conversation={conversation}
        attachments={[attachment()]}
        devices={devices}
        currentDeviceId={CURRENT_DEVICE}
        sync={syncStub()}
        onClose={vi.fn()}
        onOpenSettings={vi.fn()}
        onOpenPair={vi.fn()}
        onConfirm={onConfirm}
      />
    )
    expect(screen.getByText('Pixel phone')).toBeInTheDocument()
    expect(screen.queryByText('Old phone')).not.toBeInTheDocument()
    expect(screen.queryByText('Linux desktop')).not.toBeInTheDocument()
    expect(screen.queryByText(/Sending will upload/i)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /send handoff/i }))
    expect(onConfirm).toHaveBeenCalledWith(PHONE, [])
  })

  it('only includes an explicitly ticked image in the upload consent', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn().mockResolvedValue(undefined)
    const shared = attachment({
      id: ATTACHMENT_B,
      filename: 'already-shared.png',
      storagePath: `${USER}/${CONVERSATION}/${ATTACHMENT_B}`,
      sharedAcrossDevices: true
    })
    render(
      <HandoffDialog
        conversation={conversation}
        attachments={[attachment(), shared]}
        devices={devices}
        currentDeviceId={CURRENT_DEVICE}
        sync={syncStub()}
        onClose={vi.fn()}
        onOpenSettings={vi.fn()}
        onOpenPair={vi.fn()}
        onConfirm={onConfirm}
      />
    )
    expect(screen.queryByRole('checkbox')).not.toBeChecked()
    await user.click(screen.getByRole('checkbox'))
    expect(screen.getByText(/Sending will upload this image/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /send handoff/i }))
    expect(onConfirm).toHaveBeenCalledWith(PHONE, [ATTACHMENT_A])
  })

  it('explains when sync is unconfigured and cannot send', async () => {
    const user = userEvent.setup()
    const onOpenSettings = vi.fn()
    render(
      <HandoffDialog
        conversation={conversation}
        attachments={[]}
        devices={[]}
        currentDeviceId={CURRENT_DEVICE}
        sync={syncStub({ configured: false, signedIn: false })}
        onClose={vi.fn()}
        onOpenSettings={onOpenSettings}
        onOpenPair={vi.fn()}
        onConfirm={vi.fn()}
      />
    )
    expect(screen.getByText('Sync is not configured in this build')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /send handoff/i })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Open sync settings' }))
    expect(onOpenSettings).toHaveBeenCalledTimes(1)
  })
})

describe('safe action confirmation and auth form validation', () => {
  it('shows the exact payload and only runs after confirmation', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn().mockResolvedValue(undefined)
    const action = {
      action: 'copy_suggested_command' as const,
      label: 'Copy suggested command',
      description: 'Copies a command to the clipboard without running it.',
      preview: 'npm run lint',
      payload: 'npm run lint'
    }
    render(<SafeActionDialog action={action} onCancel={vi.fn()} onConfirm={onConfirm} />)
    expect(screen.getByText('npm run lint')).toBeInTheDocument()
    expect(screen.getByText(/LocalPilot Vision never executes suggested commands/i)).toBeInTheDocument()
    expect(onConfirm).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: /confirm copy suggested command/i }))
    expect(onConfirm).toHaveBeenCalledWith(action)
  })

  it('validates required fields before calling sync sign-in', async () => {
    const user = userEvent.setup()
    const signIn = vi.fn().mockResolvedValue(undefined)
    const sync = {
      auth: { status: 'signed_out' },
      signIn,
      signUp: vi.fn()
    } as unknown as SyncController
    render(<AuthForm sync={sync} />)
    fireEvent.submit(screen.getByRole('button', { name: 'Sign in' }).closest('form')!)
    expect(screen.getByRole('alert')).toHaveTextContent('at least 6 characters')
    expect(signIn).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Email'), 'user@example.com')
    await user.type(screen.getByLabelText('Password'), 'secret123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(signIn).toHaveBeenCalledWith('user@example.com', 'secret123'))
  })
})
