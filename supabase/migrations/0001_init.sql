-- AURA initial schema, RLS policies, pairing RPCs and private attachment bucket.
-- Apply with: supabase db push  (or psql -f supabase/migrations/0001_init.sql)

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.devices (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  device_name text not null check (char_length(device_name) between 1 and 80),
  platform text not null check (platform in ('android', 'ios', 'windows', 'macos', 'linux', 'web')),
  app_version text not null,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table if not exists public.conversations (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  active_preset text not null check (active_preset in ('understand', 'read', 'work')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  source_device_id uuid references public.devices(id) on delete set null
);

create table if not exists public.messages (
  id uuid primary key,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  device_id uuid not null references public.devices(id) on delete restrict,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null check (char_length(content) between 1 and 32000),
  original_content text check (original_content is null or char_length(original_content) <= 32000),
  preset text check (preset is null or preset in ('understand', 'read', 'work')),
  model_id text,
  runtime text,
  duration_ms integer check (duration_ms is null or duration_ms >= 0),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  edited_by_device_id uuid references public.devices(id) on delete set null,
  extraction jsonb,
  extraction_warning text check (extraction_warning is null or char_length(extraction_warning) <= 500),
  attachment_ids uuid[] not null default '{}'
);

create table if not exists public.attachments (
  id uuid primary key,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text,
  filename text not null check (char_length(filename) between 1 and 200),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_size bigint not null check (file_size > 0 and file_size <= 26214400),
  shared_across_devices boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint shared_requires_storage check (not shared_across_devices or storage_path is not null)
);

create table if not exists public.handoffs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  source_device_id uuid not null references public.devices(id) on delete cascade,
  target_device_id uuid references public.devices(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'available', 'opened', 'revoked')),
  attachment_ids_shared uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  revoked_at timestamptz
);

create table if not exists public.model_runs (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  message_id uuid references public.messages(id) on delete set null,
  device_id uuid not null references public.devices(id) on delete cascade,
  model_id text not null,
  runtime_version text not null,
  device_platform text not null,
  device_model text not null,
  duration_ms integer not null check (duration_ms >= 0),
  success boolean not null,
  error_code text,
  created_at timestamptz not null default now()
);

create table if not exists public.pairing_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  source_device_id uuid not null references public.devices(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  target_device_id uuid references public.devices(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.device_pairings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  device_a_id uuid not null references public.devices(id) on delete cascade,
  device_b_id uuid not null references public.devices(id) on delete cascade,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  constraint pairing_distinct_devices check (device_a_id <> device_b_id),
  constraint pairing_unique unique (device_a_id, device_b_id)
);

create index if not exists devices_user_idx on public.devices(user_id);
create index if not exists conversations_user_updated_idx on public.conversations(user_id, updated_at desc);
create index if not exists messages_conversation_created_idx on public.messages(conversation_id, created_at);
create index if not exists messages_user_idx on public.messages(user_id);
create index if not exists attachments_conversation_idx on public.attachments(conversation_id);
create index if not exists handoffs_target_status_idx on public.handoffs(target_device_id, status);
create index if not exists model_runs_conversation_idx on public.model_runs(conversation_id);
create index if not exists pairing_sessions_user_created_idx on public.pairing_sessions(user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Helpers and triggers
-- ---------------------------------------------------------------------------

create or replace function public.owns_conversation(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversations c
    where c.id = p_conversation_id and c.user_id = auth.uid()
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  if new.updated_at < old.updated_at then
    new.updated_at := old.updated_at;
  end if;
  return new;
end;
$$;

drop trigger if exists conversations_set_updated_at on public.conversations;
create trigger conversations_set_updated_at
  before update of title, active_preset, updated_at, deleted_at on public.conversations
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.devices enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.attachments enable row level security;
alter table public.handoffs enable row level security;
alter table public.model_runs enable row level security;
alter table public.pairing_sessions enable row level security;
alter table public.device_pairings enable row level security;

-- profiles
create policy "profiles_select_own" on public.profiles for select using (id = auth.uid());
create policy "profiles_insert_own" on public.profiles for insert with check (id = auth.uid());
create policy "profiles_update_own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- devices
create policy "devices_select_own" on public.devices for select using (user_id = auth.uid());
create policy "devices_insert_own" on public.devices for insert with check (user_id = auth.uid());
create policy "devices_update_own" on public.devices for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "devices_delete_own" on public.devices for delete using (user_id = auth.uid());

-- conversations
create policy "conversations_select_own" on public.conversations for select using (user_id = auth.uid());
create policy "conversations_insert_own" on public.conversations for insert with check (
  user_id = auth.uid()
  and (source_device_id is null or exists (
    select 1 from public.devices d where d.id = source_device_id and d.user_id = auth.uid() and d.revoked_at is null
  ))
);
create policy "conversations_update_own" on public.conversations for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "conversations_delete_own" on public.conversations for delete using (user_id = auth.uid());

-- messages
create policy "messages_select_own" on public.messages for select using (
  user_id = auth.uid() and public.owns_conversation(conversation_id)
);
create policy "messages_insert_own" on public.messages for insert with check (
  user_id = auth.uid()
  and public.owns_conversation(conversation_id)
  and exists (
    select 1 from public.devices d
    where d.id = device_id and d.user_id = auth.uid() and d.revoked_at is null
  )
);
create policy "messages_update_own" on public.messages for update using (
  user_id = auth.uid() and public.owns_conversation(conversation_id)
) with check (
  user_id = auth.uid() and public.owns_conversation(conversation_id)
);
create policy "messages_delete_own" on public.messages for delete using (
  user_id = auth.uid() and public.owns_conversation(conversation_id)
);

-- attachments
create policy "attachments_select_own" on public.attachments for select using (
  user_id = auth.uid() and public.owns_conversation(conversation_id)
);
create policy "attachments_insert_own" on public.attachments for insert with check (
  user_id = auth.uid() and public.owns_conversation(conversation_id)
);
create policy "attachments_update_own" on public.attachments for update using (
  user_id = auth.uid() and public.owns_conversation(conversation_id)
) with check (
  user_id = auth.uid() and public.owns_conversation(conversation_id)
);
create policy "attachments_delete_own" on public.attachments for delete using (
  user_id = auth.uid() and public.owns_conversation(conversation_id)
);

-- handoffs
create policy "handoffs_select_own" on public.handoffs for select using (
  user_id = auth.uid() and public.owns_conversation(conversation_id)
);
create policy "handoffs_insert_own" on public.handoffs for insert with check (
  user_id = auth.uid()
  and public.owns_conversation(conversation_id)
  and exists (select 1 from public.devices d where d.id = source_device_id and d.user_id = auth.uid() and d.revoked_at is null)
  and (
    target_device_id is null
    or exists (select 1 from public.devices d where d.id = target_device_id and d.user_id = auth.uid() and d.revoked_at is null)
  )
);
create policy "handoffs_update_own" on public.handoffs for update using (
  user_id = auth.uid() and public.owns_conversation(conversation_id)
) with check (
  user_id = auth.uid() and public.owns_conversation(conversation_id)
);

-- model_runs
create policy "model_runs_select_own" on public.model_runs for select using (
  user_id = auth.uid() and public.owns_conversation(conversation_id)
);
create policy "model_runs_insert_own" on public.model_runs for insert with check (
  user_id = auth.uid() and public.owns_conversation(conversation_id)
);

-- pairing sessions: only readable by their owner. Creation/redemption only via RPCs below.
create policy "pairing_sessions_select_own" on public.pairing_sessions for select using (user_id = auth.uid());
create policy "pairing_sessions_delete_own" on public.pairing_sessions for delete using (user_id = auth.uid());

-- device_pairings: readable by owner; revoked via RPC or own update.
create policy "device_pairings_select_own" on public.device_pairings for select using (user_id = auth.uid());
create policy "device_pairings_update_own" on public.device_pairings for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "device_pairings_delete_own" on public.device_pairings for delete using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Pairing and device RPCs (security definer, all validate auth.uid())
-- ---------------------------------------------------------------------------

create or replace function public.create_pairing_session(p_source_device_id uuid)
returns table (
  session_id uuid,
  user_id uuid,
  source_device_id uuid,
  target_device_id uuid,
  expires_at timestamptz,
  used_at timestamptz,
  created_at timestamptz,
  token text
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user uuid := auth.uid();
  v_token text;
  v_now timestamptz := now();
  v_recent integer;
  v_session public.pairing_sessions;
begin
  if v_user is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  if not exists (
    select 1 from public.devices d
    where d.id = p_source_device_id and d.user_id = v_user and d.revoked_at is null
  ) then
    raise exception 'invalid source device';
  end if;

  -- Rate limit: at most 10 pairing sessions per user per 10 minutes.
  select count(*) into v_recent
  from public.pairing_sessions ps
  where ps.user_id = v_user and ps.created_at > v_now - interval '10 minutes';
  if v_recent >= 10 then
    raise exception 'pairing rate limit exceeded';
  end if;

  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.pairing_sessions (user_id, source_device_id, token_hash, expires_at, created_at)
  values (v_user, p_source_device_id, encode(digest(v_token, 'sha256'), 'hex'), v_now + interval '5 minutes', v_now)
  returning * into v_session;

  return query select
    v_session.id,
    v_session.user_id,
    v_session.source_device_id,
    v_session.target_device_id,
    v_session.expires_at,
    v_session.used_at,
    v_session.created_at,
    v_token;
end;
$$;

create or replace function public.redeem_pairing_session(
  p_token text,
  p_session_id uuid,
  p_target_device_id uuid
)
returns table (
  session_id uuid,
  source_device_id uuid,
  target_device_id uuid,
  paired_at timestamptz
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user uuid := auth.uid();
  v_now timestamptz := now();
  v_session public.pairing_sessions;
begin
  if v_user is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  if p_token is null or char_length(p_token) < 32 then
    raise exception 'invalid pairing token';
  end if;

  select * into v_session
  from public.pairing_sessions ps
  where ps.id = p_session_id
  for update;

  if not found or v_session.user_id <> v_user
     or v_session.token_hash <> encode(digest(p_token, 'sha256'), 'hex') then
    raise exception 'invalid pairing token';
  end if;
  if v_session.used_at is not null then
    raise exception 'pairing token already used';
  end if;
  if v_session.expires_at <= v_now then
    raise exception 'pairing token expired';
  end if;
  if not exists (
    select 1 from public.devices d
    where d.id = p_target_device_id and d.user_id = v_user and d.revoked_at is null
  ) then
    raise exception 'invalid target device';
  end if;
  if p_target_device_id = v_session.source_device_id then
    raise exception 'cannot pair a device with itself';
  end if;

  update public.pairing_sessions ps
    set used_at = v_now, target_device_id = p_target_device_id
    where ps.id = v_session.id;

  insert into public.device_pairings (user_id, device_a_id, device_b_id, created_at)
  values (v_user, v_session.source_device_id, p_target_device_id, v_now)
  on conflict (device_a_id, device_b_id) do update
    set revoked_at = null, created_at = excluded.created_at;

  return query select v_session.id, v_session.source_device_id, p_target_device_id, v_now;
end;
$$;

create or replace function public.revoke_device(p_device_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  update public.devices
    set revoked_at = coalesce(revoked_at, now())
    where id = p_device_id and user_id = v_user;
  if not found then
    raise exception 'device not found';
  end if;
  update public.device_pairings
    set revoked_at = coalesce(revoked_at, now())
    where user_id = v_user and (device_a_id = p_device_id or device_b_id = p_device_id) and revoked_at is null;
end;
$$;

-- Human edits are append-only with respect to original content and only apply
-- when the incoming edit is newer than any previous edit.
create or replace function public.update_message_content(
  p_message_id uuid,
  p_content text,
  p_edited_at timestamptz,
  p_edited_by_device_id uuid default null
)
returns public.messages
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_message public.messages;
begin
  if v_user is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  select * into v_message from public.messages m where m.id = p_message_id for update;
  if not found or v_message.user_id <> v_user then
    raise exception 'message not found';
  end if;
  if p_content is null or char_length(trim(p_content)) = 0 or char_length(p_content) > 32000 then
    raise exception 'invalid content';
  end if;
  if v_message.edited_at is not null and p_edited_at <= v_message.edited_at then
    raise exception 'stale edit';
  end if;
  update public.messages m
    set original_content = coalesce(m.original_content, m.content),
        content = p_content,
        edited_at = p_edited_at,
        edited_by_device_id = case when p_edited_by_device_id is null then null else p_edited_by_device_id end
    where m.id = p_message_id
    returning * into v_message;
  return v_message;
end;
$$;

-- Data deletion path for the signed-in user: removes their storage objects and
-- profile row (which cascades to all owned rows). Account removal itself uses
-- the server-side delete-account function / Supabase Admin API.
create or replace function public.delete_own_data()
returns void
language plpgsql
security definer
set search_path = public, storage
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  delete from storage.objects
    where bucket_id = 'aura-attachments'
      and (storage.foldername(name))[1] = v_user::text;
  delete from public.profiles where id = v_user;
end;
$$;

revoke all on function public.create_pairing_session(uuid) from public;
revoke all on function public.redeem_pairing_session(text, uuid, uuid) from public;
revoke all on function public.revoke_device(uuid) from public;
revoke all on function public.update_message_content(uuid, text, timestamptz, uuid) from public;
revoke all on function public.delete_own_data() from public;

grant execute on function public.create_pairing_session(uuid) to authenticated;
grant execute on function public.redeem_pairing_session(text, uuid, uuid) to authenticated;
grant execute on function public.revoke_device(uuid) to authenticated;
grant execute on function public.update_message_content(uuid, text, timestamptz, uuid) to authenticated;
grant execute on function public.delete_own_data() to authenticated;

-- ---------------------------------------------------------------------------
-- Private storage bucket + object policies
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('aura-attachments', 'aura-attachments', false, 26214400, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "aura_attachments_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'aura-attachments' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "aura_attachments_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'aura-attachments' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "aura_attachments_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'aura-attachments' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'aura-attachments' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "aura_attachments_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'aura-attachments' and (storage.foldername(name))[1] = auth.uid()::text);
