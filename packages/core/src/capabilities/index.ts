import type { CapabilityPreset } from '@aura/schemas'

export interface CapabilityDefinition {
  id: CapabilityPreset
  label: string
  tagline: string
  description: string
  placeholder: string
  exampleQuestions: string[]
}

export const CAPABILITIES: Readonly<Record<CapabilityPreset, CapabilityDefinition>> = {
  understand: {
    id: 'understand',
    label: 'Understand',
    tagline: 'Ask about what you see',
    description: 'Photos of objects, components, diagrams and everyday scenes.',
    placeholder: 'Ask what this is, what it does, or what details you can identify…',
    exampleQuestions: [
      'What is this object and what details can you actually identify?',
      'Explain what is happening in this picture.'
    ]
  },
  read: {
    id: 'read',
    label: 'Read',
    tagline: 'Make sense of documents',
    description: 'Letters, invoices, forms, receipts and charts. Extracted values stay unverified until you confirm them.',
    placeholder: 'Ask for a summary or to extract specific fields…',
    exampleQuestions: [
      'Summarise this document in simple language.',
      'Extract the date, supplier and total. Mark anything unreadable.'
    ]
  },
  work: {
    id: 'work',
    label: 'Work',
    tagline: 'Understand your screen',
    description: 'Screenshots of applications and errors. AURA explains and suggests; it never acts on its own.',
    placeholder: 'Ask what this screen shows or what the error means…',
    exampleQuestions: [
      'Explain this error message in plain language.',
      'What does this screen show and what is a safe next step?'
    ]
  }
}

export const CAPABILITY_ORDER: CapabilityPreset[] = ['understand', 'read', 'work']
