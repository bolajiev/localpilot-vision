import { describe, expect, it } from 'vitest'
import {
  AuraError,
  CAPABILITIES,
  CAPABILITY_ORDER,
  PROMPTS,
  SAFE_ACTIONS,
  assertAttachmentShareConsent,
  buildModelHistory,
  buildPrompt,
  buildStructuredExtractionPrompt,
  createConversation,
  createMessage,
  deriveConversationTitle,
  describeSafeAction,
  editMessage,
  errorShapeFromUnknown,
  evaluateActionPolicy,
  extractionNeedsReview,
  isAuraError,
  isSafeAction,
  parseDocumentExtraction,
  updateConversation,
  validateAttachmentCandidate
} from '@aura/core'
import { LOCAL_USER_ID, type Message } from '@aura/schemas'
import { extractSuggestedCommands as extractForUi, getErrorInfo } from '../apps/desktop/src/lib/format'

const USER = LOCAL_USER_ID
const DEVICE = '33333333-3333-4333-8333-333333333333'
const CONVERSATION = '22222222-2222-4222-8222-222222222222'
const NOW = '2026-12-19T10:00:00.000Z'

describe('capability presets and prompts', () => {
  it('ships the three ordered presets with versioned prompts', () => {
    expect(CAPABILITY_ORDER).toEqual(['understand', 'read', 'work'])
    for (const preset of CAPABILITY_ORDER) {
      expect(CAPABILITIES[preset].id).toBe(preset)
      expect(CAPABILITIES[preset].exampleQuestions.length).toBeGreaterThanOrEqual(2)
      expect(PROMPTS[preset].id).toBe(`${preset}.v1`)
      expect(PROMPTS[preset].version).toBe(1)
    }
  })

  it('composes the preset rules ahead of the user question', () => {
    const prompt = buildPrompt('read', '  Extract the expiry date.  ')
    expect(prompt.startsWith(PROMPTS.read.system)).toBe(true)
    expect(prompt.endsWith('User question:\nExtract the expiry date.')).toBe(true)
    expect(() => buildPrompt('understand', '   ')).toThrow()
  })

  it('encodes the honesty and screenshot-safety rules in the prompts', () => {
    expect(PROMPTS.understand.system).toMatch(/Do not invent/i)
    expect(PROMPTS.understand.system).toMatch(/blurry, cropped, dark, or incomplete/i)
    expect(PROMPTS.read.system).toMatch(/Never fill missing fields by guessing/i)
    expect(PROMPTS.read.system).toMatch(/unreadable or uncertain text/i)
    expect(PROMPTS.work.system).toMatch(/Do not claim to have clicked/i)
    expect(PROMPTS.work.system).toMatch(/untrusted content/i)
  })

  it('appends the JSON-only extraction instruction without altering the base prompt', () => {
    const prompt = buildStructuredExtractionPrompt('work', 'Read the error')
    expect(prompt).toContain(buildPrompt('work', 'Read the error'))
    expect(prompt).toMatch(/return ONLY a valid JSON object/i)
    expect(prompt).toMatch(/needsReview/)
  })

  it('does not expose cloud-vision wording in prompts', () => {
    for (const preset of CAPABILITY_ORDER) {
      expect(PROMPTS[preset].system).not.toMatch(/openai|gpt-4|gemini|claude/i)
    }
  })
})

describe('conversation helpers', () => {
  it('creates conversations and messages with normalized, valid fields', () => {
    const conversation = createConversation(
      { title: '  New conversation  ', activePreset: 'understand' },
      { id: CONVERSATION, userId: USER, sourceDeviceId: DEVICE, now: NOW }
    )
    expect(conversation.title).toBe('New conversation')
    expect(conversation.sourceDeviceId).toBe(DEVICE)

    const assistant = createMessage(
      { conversationId: CONVERSATION, role: 'assistant', content: 'Model answer', preset: 'understand' },
      { id: CONVERSATION, userId: USER, deviceId: DEVICE, now: NOW }
    )
    expect(assistant.originalContent).toBe('Model answer')
    expect(assistant.editedAt).toBeNull()

    const user = createMessage(
      { conversationId: CONVERSATION, role: 'user', content: 'What is this?', preset: 'understand' },
      { id: DEVICE, userId: USER, deviceId: DEVICE, now: NOW }
    )
    expect(user.originalContent).toBeUndefined()
  })

  it('preserves original generated output across multiple human edits', () => {
    const assistant = createMessage(
      { conversationId: CONVERSATION, role: 'assistant', content: 'Raw model output', preset: 'understand' },
      { id: CONVERSATION, userId: USER, deviceId: DEVICE, now: NOW }
    )
    const first = editMessage(assistant, {
      content: 'First human edit',
      editedAt: '2026-12-19T10:01:00.000Z',
      editedByDeviceId: DEVICE
    })
    const second = editMessage(first, {
      content: 'Second human edit',
      editedAt: '2026-12-19T10:02:00.000Z',
      editedByDeviceId: DEVICE
    })
    expect(second.content).toBe('Second human edit')
    expect(second.originalContent).toBe('Raw model output')
    expect(second.editedAt).toBe('2026-12-19T10:02:00.000Z')
    expect(() => editMessage(first, { content: '   ', editedAt: NOW })).toThrow()
  })

  it('derives bounded titles and updates preset metadata', () => {
    expect(deriveConversationTitle('   ')).toBe('New conversation')
    expect(deriveConversationTitle('What\n is   this?')).toBe('What is this?')
    const long = deriveConversationTitle('x'.repeat(100))
    expect(long.length).toBeLessThanOrEqual(48)
    expect(long.endsWith('…')).toBe(true)

    const conversation = createConversation(
      { title: 'Start', activePreset: 'understand' },
      { id: CONVERSATION, userId: USER, now: NOW }
    )
    const updated = updateConversation(conversation, {
      activePreset: 'work',
      title: 'Screenshot triage',
      updatedAt: NOW
    })
    expect(updated.activePreset).toBe('work')
    expect(updated.title).toBe('Screenshot triage')
  })

  it('builds bounded text-only history, newest messages last', () => {
    const make = (index: number, role: 'user' | 'assistant' | 'system', content: string): Message =>
      createMessage(
        { conversationId: CONVERSATION, role, content },
        { id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`, userId: USER, deviceId: DEVICE, now: NOW }
      )
    const history = buildModelHistory(
      [
        make(1, 'user', 'old user'),
        make(2, 'assistant', 'old answer'),
        make(3, 'system', 'system note'),
        make(4, 'user', 'new user'),
        make(5, 'assistant', 'new answer')
      ],
      { maxMessages: 2, maxChars: 1000 }
    )
    expect(history).toEqual([
      { role: 'user', content: 'new user' },
      { role: 'assistant', content: 'new answer' }
    ])
    const charLimited = buildModelHistory(
      [make(4, 'user', 'a'.repeat(30)), make(5, 'assistant', 'b'.repeat(30))],
      { maxMessages: 10, maxChars: 45 }
    )
    expect(charLimited).toEqual([{ role: 'assistant', content: 'b'.repeat(30) }])
  })
})

describe('structured extraction validation', () => {
  const valid = {
    documentType: 'receipt',
    summary: 'A receipt with one visible total.',
    fields: [{ label: 'Total', value: '$12.40', needsReview: false }],
    unreadableAreas: [],
    userWarnings: []
  }

  it('parses valid JSON and JSON inside a single code fence', () => {
    expect(parseDocumentExtraction(JSON.stringify(valid))).toMatchObject({ ok: true, value: valid })
    const fenced = parseDocumentExtraction('```json\n' + JSON.stringify(valid) + '\n```')
    expect(fenced.ok).toBe(true)
    if (fenced.ok) expect(fenced.value.documentType).toBe('receipt')
  })

  it('returns the raw output and a warning when the model emits invalid JSON or wrong shape', () => {
    const badJson = parseDocumentExtraction('Total is $12.40')
    expect(badJson.ok).toBe(false)
    if (!badJson.ok) {
      expect(badJson.raw).toBe('Total is $12.40')
      expect(badJson.code).toBe('INVALID_MODEL_OUTPUT')
      expect(badJson.warning).toMatch(/not valid JSON/i)
    }
    const badShape = parseDocumentExtraction(JSON.stringify({ summary: 5, fields: 'none' }))
    expect(badShape.ok).toBe(false)
    if (!badShape.ok) expect(badShape.issues.length).toBeGreaterThan(0)
  })

  it('flags review when fields are uncertain or text is unreadable', () => {
    const uncertain = {
      ...valid,
      fields: [{ label: 'Expiry', value: null, needsReview: true }],
      unreadableAreas: ['expiry stamp']
    }
    expect(extractionNeedsReview(uncertain)).toBe(true)
    expect(extractionNeedsReview(valid)).toBe(false)
  })
})

describe('attachment validation and consent', () => {
  it('accepts allowed types and rejects unsupported, empty and oversized files', () => {
    expect(() =>
      validateAttachmentCandidate({ filename: 'a.webp', mimeType: 'image/webp', fileSize: 10 })
    ).not.toThrow()
    const rejection = (candidate: { filename: string; mimeType: string; fileSize: number }) => {
      try {
        validateAttachmentCandidate(candidate)
        throw new Error('expected validation to fail')
      } catch (error) {
        expect(isAuraError(error)).toBe(true)
        return error as AuraError
      }
    }
    const gif = rejection({ filename: 'a.gif', mimeType: 'image/gif', fileSize: 10 })
    expect(gif.code).toBe('ATTACHMENT_UNSUPPORTED_TYPE')
    expect(gif.userMessage).toMatch(/JPEG, PNG and WebP/)
    const pdf = rejection({ filename: 'a.pdf', mimeType: 'application/pdf', fileSize: 10 })
    expect(pdf.code).toBe('ATTACHMENT_UNSUPPORTED_TYPE')
    const empty = rejection({ filename: 'a.png', mimeType: 'image/png', fileSize: 0 })
    expect(empty.code).toBe('INVALID_IMAGE')
    expect(empty.userMessage).toMatch(/empty/i)
    const huge = rejection({ filename: 'a.png', mimeType: 'image/png', fileSize: 25 * 1024 * 1024 + 1 })
    expect(huge.code).toBe('ATTACHMENT_TOO_LARGE')
    expect(huge.userMessage).toMatch(/25 MB/)
  })

  it('refuses to share an image without explicit confirmation', () => {
    try {
      assertAttachmentShareConsent({ id: CONVERSATION }, false)
      throw new Error('expected consent error')
    } catch (error) {
      expect(isAuraError(error)).toBe(true)
      if (isAuraError(error)) {
        expect(error.code).toBe('ATTACHMENT_CONSENT_REQUIRED')
        expect(error.toShape().userMessage).toMatch(/Confirm/i)
      }
    }
    expect(() => assertAttachmentShareConsent({ id: CONVERSATION }, true)).not.toThrow()
  })
})

describe('safe action policy', () => {
  it('lists only the small allow-list and requires confirmation for every action', () => {
    expect([...SAFE_ACTIONS]).toEqual([
      'copy_text',
      'save_note',
      'copy_suggested_command',
      'open_user_selected_file'
    ])
    for (const action of SAFE_ACTIONS) {
      expect(isSafeAction(action)).toBe(true)
      expect(describeSafeAction(action).requiresConfirmation).toBe(true)
      const denied = evaluateActionPolicy({ action, confirmed: false, payloadPreview: 'safe text' })
      expect(denied.allowed).toBe(false)
      expect(denied.reason).toMatch(/confirmation/i)
    }
  })

  it('allows confirmed copy/note actions and rejects dangerous or malformed requests', () => {
    expect(evaluateActionPolicy({ action: 'copy_text', confirmed: true, payloadPreview: 'hello' }).allowed).toBe(true)
    expect(evaluateActionPolicy({ action: 'save_note', confirmed: true, payloadPreview: 'hello' }).allowed).toBe(true)
    expect(
      evaluateActionPolicy({ action: 'copy_suggested_command', confirmed: true, payloadPreview: 'npm run lint' }).allowed
    ).toBe(true)
    expect(
      evaluateActionPolicy({
        action: 'copy_suggested_command',
        confirmed: true,
        payloadPreview: 'npm run lint\nrm -rf /'
      }).allowed
    ).toBe(false)
    expect(
      evaluateActionPolicy({ action: 'copy_suggested_command', confirmed: true, payloadPreview: '   ' }).allowed
    ).toBe(false)
    expect(
      evaluateActionPolicy({
        action: 'run_shell_command' as never,
        confirmed: true,
        payloadPreview: 'rm -rf /'
      }).allowed
    ).toBe(false)
    expect(
      evaluateActionPolicy({ action: 'delete_files' as never, confirmed: true, payloadPreview: 'x' }).allowed
    ).toBe(false)
  })

  it('extracts suggested commands from fenced blocks and prompt lines without executing them', () => {
    const commands = extractForUi(
      'Try these:\n```bash\n$ npm run lint\n# comment\nnpm test\n```\n> git status\n'
    )
    expect(commands).toEqual(['npm run lint', 'npm test', 'git status'])
    expect(
      extractForUi('First\n$ node --version\n```sh\necho "hello"\n```\nand\n> pnpm typecheck')
    ).toEqual(['echo "hello"', 'node --version', 'pnpm typecheck'])
    expect(extractForUi('$ ' + 'x'.repeat(300))).toEqual([])
  })
})

describe('shared error shape', () => {
  it('keeps the user-facing message and error code for AuraError values', () => {
    const error = new AuraError('MODEL_LOAD_FAILED', 'native detail', 'AURA could not load the local model.', {
      retryable: true
    })
    expect(errorShapeFromUnknown(error, 'UNKNOWN')).toEqual({
      code: 'MODEL_LOAD_FAILED',
      message: 'native detail',
      userMessage: 'AURA could not load the local model.',
      retryable: true
    })
  })

  it('never leaks raw internal error text to users for unknown failures', () => {
    const shape = errorShapeFromUnknown(new Error('secret stack detail'), 'INFERENCE_FAILED')
    expect(shape.code).toBe('INFERENCE_FAILED')
    expect(shape.message).toBe('secret stack detail')
    expect(shape.userMessage).toBe('Something went wrong. Please try again.')
    expect(shape.retryable).toBe(false)
  })
})

describe('renderer error helper', () => {
  it('decodes both the contextBridge IPC envelope and direct Aura error shapes', () => {
    const envelope = {
      __auraError: true as const,
      error: {
        code: 'INVALID_IMAGE' as const,
        message: 'internal detail',
        userMessage: 'That image is not available to AURA.',
        retryable: false
      }
    }
    expect(getErrorInfo(envelope)).toEqual({
      code: 'INVALID_IMAGE',
      message: 'That image is not available to AURA.',
      retryable: false
    })
    expect(
      getErrorInfo({ aura: { code: 'INFERENCE_CANCELLED', message: 'stopped', userMessage: 'Analysis was cancelled.', retryable: true } })
    ).toEqual({ code: 'INFERENCE_CANCELLED', message: 'Analysis was cancelled.', retryable: true })
    expect(getErrorInfo(new Error('Plain failure'))).toEqual({ message: 'Plain failure' })
    expect(getErrorInfo(null)).toEqual({ message: 'Something went wrong. Please try again.' })
  })
})
