import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const migration = readFileSync(resolve(process.cwd(), 'supabase/migrations/0001_init.sql'), 'utf8')
const seed = readFileSync(resolve(process.cwd(), 'supabase/seed.sql'), 'utf8')
const envExample = readFileSync(resolve(process.cwd(), '.env.example'), 'utf8')

const TABLES = [
  'profiles',
  'devices',
  'conversations',
  'messages',
  'attachments',
  'handoffs',
  'model_runs',
  'pairing_sessions',
  'device_pairings'
]

describe('Supabase migration security invariants', () => {
  it('enables row level security on every application table', () => {
    for (const table of TABLES) {
      expect(migration).toMatch(new RegExp(`alter table public\\.${table} enable row level security;`))
    }
  })

  it('gives every table at least one policy scoped to auth.uid()', () => {
    for (const table of TABLES) {
      const policyPattern = new RegExp(`create policy "[^"]+" on public\\.${table} for (select|insert|update|delete)[\\s\\S]*?;`, 'g')
      const policies = migration.match(policyPattern) ?? []
      expect(policies.length, `${table} should have policies`).toBeGreaterThan(0)
      expect(policies.some((policy) => policy.includes('auth.uid()'))).toBe(true)
    }
  })

  it('creates a private attachment bucket with MIME and size limits and owner-only object policies', () => {
    expect(migration).toMatch(/insert into storage\.buckets[\s\S]*'aura-attachments', 'aura-attachments', false, 26214400, array\['image\/jpeg', 'image\/png', 'image\/webp'\]/)
    expect(migration).toMatch(/create policy "aura_attachments_select_own" on storage\.objects for select to authenticated[\s\S]*storage\.foldername\(name\)\)\[1\] = auth\.uid\(\)::text/)
    expect(migration).toMatch(/create policy "aura_attachments_insert_own" on storage\.objects for insert to authenticated/)
    expect(migration).toMatch(/create policy "aura_attachments_delete_own" on storage\.objects for delete to authenticated/)
    expect(migration).not.toMatch(/to anon\b/)
  })

  it('restricts pairing and edit RPCs to authenticated users', () => {
    for (const fn of [
      'create_pairing_session\\(uuid\\)',
      'redeem_pairing_session\\(text, uuid, uuid\\)',
      'revoke_device\\(uuid\\)',
      'update_message_content\\(uuid, text, timestamptz, uuid\\)',
      'delete_own_data\\(\\)'
    ]) {
      expect(migration).toMatch(new RegExp(`revoke all on function public\\.${fn} from public;`))
      expect(migration).toMatch(new RegExp(`grant execute on function public\\.${fn} to authenticated;`))
    }
    expect(migration).toMatch(/create or replace function public\.redeem_pairing_session[\s\S]*?v_session\.used_at is not null[\s\S]*?v_session\.expires_at <= v_now[\s\S]*?p_target_device_id = v_session\.source_device_id/)
  })

  it('stores only a hash of pairing tokens and rate limits pairing creation', () => {
    expect(migration).toMatch(/token_hash text not null unique/)
    expect(migration).not.toMatch(/token text not null unique/)
    expect(migration).toMatch(/encode\(digest\(v_token, 'sha256'\), 'hex'\)/)
    expect(migration).toMatch(/v_recent >= 10/)
  })

  it('enforces attachment share consistency and message/device integrity in SQL', () => {
    expect(migration).toMatch(/constraint shared_requires_storage check \(not shared_across_devices or storage_path is not null\)/)
    expect(migration).toMatch(/file_size bigint not null check \(file_size > 0 and file_size <= 26214400\)/)
    expect(migration).toMatch(/mime_type text not null check \(mime_type in \('image\/jpeg', 'image\/png', 'image\/webp'\)\)/)
    expect(migration).toMatch(/edited_by_device_id uuid references public\.devices\(id\)/)
    expect(migration).toMatch(/original_content = coalesce\(m\.original_content, m\.content\)/)
    expect(migration).toMatch(/if v_message\.edited_at is not null and p_edited_at <= v_message\.edited_at then/)
  })

  it('gates messages, handoffs, and conversation source devices on non-revoked devices', () => {
    expect(migration).toMatch(/create policy "messages_insert_own" on public\.messages for insert with check \([\s\S]*?d\.revoked_at is null/)
    expect(migration).toMatch(/create policy "handoffs_insert_own" on public\.handoffs for insert with check \([\s\S]*?d\.revoked_at is null/)
    expect(migration).toMatch(/create policy "conversations_insert_own" on public\.conversations for insert with check \([\s\S]*?source_device_id is null or exists/)
  })
})

describe('repository hygiene', () => {
  it('ships placeholder-only environment examples and ignores real env files and models', () => {
    expect(envExample).not.toMatch(/eyJ[a-zA-Z0-9_-]{10,}/)
    const values = new Map<string, string>()
    for (const line of envExample.split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const match = /^([A-Z0-9_]+)=(.*)$/.exec(trimmed)
      expect(match, trimmed).not.toBeNull()
      if (match) values.set(match[1]!, match[2]!)
    }
    for (const key of [
      'EXPO_PUBLIC_SUPABASE_URL',
      'EXPO_PUBLIC_SUPABASE_ANON_KEY',
      'SUPABASE_URL',
      'SUPABASE_ANON_KEY',
      'SUPABASE_SERVICE_ROLE_KEY',
      'AURA_MODEL_PATH',
      'AURA_MMPROJ_PATH'
    ]) {
      expect(values.has(key), key).toBe(true)
      expect(values.get(key), key).toBe('')
    }
    expect(values.get('AURA_MODEL_ID')).toBe('VisionPsy2-850M')
    expect(values.get('AURA_MODEL_DEVICE')).toBe('cpu')
    const gitignore = readFileSync(resolve(process.cwd(), '.gitignore'), 'utf8')
    expect(gitignore).toMatch(/^\.env$/m)
    expect(gitignore).toMatch(/^\.models\/$/m)
  })

  it('does not expose the service-role key variable to client applications', () => {
    const clientRoots = ['apps/mobile/src', 'apps/mobile/App.tsx', 'apps/desktop/src', 'apps/desktop/electron/preload']
    const offenders: string[] = []
    const walk = (path: string) => {
      const stat = readFileSync(resolve(process.cwd(), path), 'utf8')
      if (stat.includes('SERVICE_ROLE')) offenders.push(path)
    }
    for (const root of clientRoots) {
      if (root.endsWith('.tsx') || root.endsWith('.ts')) walk(root)
    }
    for (const file of [
      'apps/mobile/App.tsx',
      'apps/mobile/src/hooks/useAuraMobile.ts',
      'apps/mobile/src/screens/SettingsScreen.tsx',
      'apps/mobile/src/services/storage.ts',
      'apps/desktop/src/hooks/useSync.ts',
      'apps/desktop/electron/preload/index.ts'
    ]) {
      walk(file)
    }
    expect(offenders).toEqual([])
  })

  it('does not embed cloud vision API providers in app packages', () => {
    const files = [
      'packages/ai/src/qvac/qvac-provider.ts',
      'packages/ai/src/service.ts',
      'apps/desktop/electron/main/vision-engine.ts',
      'apps/mobile/src/services/vision.ts'
    ]
    for (const file of files) {
      const source = readFileSync(resolve(process.cwd(), file), 'utf8')
      expect(source, file).not.toMatch(/api\.openai\.com|generativelanguage\.googleapis\.com|api\.anthropic\.com/i)
    }
  })

  it('seed creates no account credentials or private data', () => {
    expect(seed).not.toMatch(/insert into auth\.users|insert into public\./i)
    expect(seed).not.toMatch(/eyJ[a-zA-Z0-9_-]{10,}|supabase_service_role/)
    expect(seed).toMatch(/no demo secrets are seeded/i)
  })
})
