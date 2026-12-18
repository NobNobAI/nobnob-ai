-- NobNob: bootstrap lengkap untuk PROJECT SUPABASE BARU (1 kali jalan).
-- Versi skema: gabungan seluruh migrasi sampai 18 Desember 2026
-- (20261120000100 s/d 20261208000200: akses publik, AI Studio, TikTok Vault &
--  enveloped OAuth + recovery, AI Settings, dan Upload Reminders).
--
-- Jalankan SELURUH file satu kali di SQL Editor Supabase sebagai pemilik project (postgres).
-- Jangan jalankan pada project lama yang tabel/schema NobNob-nya sudah tersedia.
-- Tidak menghapus data; berhenti jika salah satu objek NobNob sudah ada.
-- Tidak membuat/memindahkan akun Auth atau mengatur Google/TikTok OAuth.
-- Tidak ada whitelist, role admin aplikasi, seed user/config, atau service_role.
-- Satu akun Auth = satu pengguna = satu profil usaha; koneksi TikTok maksimal satu.

begin;

-- =============================================================================
-- 1. Prasyarat, ekstensi Vault, dan perlindungan project yang sudah terisi
-- =============================================================================
create extension if not exists supabase_vault;

do $$
declare
    checked_role text;
begin
    if to_regclass('auth.users') is null
       or to_regprocedure('auth.uid()') is null
       or to_regprocedure('auth.jwt()') is null then
        raise exception 'Jalankan pada project Supabase dengan Auth yang sudah tersedia.';
    end if;

    if to_regclass('vault.secrets') is null or to_regclass('vault.decrypted_secrets') is null then
        raise exception 'Supabase Vault belum tersedia.';
    end if;

    if exists (
        select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public'
          and c.relname in ('users', 'config', 'accounts', 'posts', 'ai_conversations', 'ai_messages')
    ) or exists (
        select 1 from pg_namespace
        where nspname in ('nobnob_private', 'nobnob_tiktok', 'nobnob_ai_settings', 'nobnob_reminders')
    ) then
        raise exception 'Objek NobNob sudah ada. Bootstrap hanya untuk project baru; gunakan migrasi bertahap pada project lama.';
    end if;

    foreach checked_role in array array['anon', 'authenticated', 'nobnob_tiktok_backend'] loop
        if exists (select 1 from pg_roles where rolname = checked_role)
           and has_schema_privilege(checked_role, 'vault', 'USAGE') and (
               has_table_privilege(checked_role, 'vault.decrypted_secrets', 'SELECT')
               or has_table_privilege(checked_role, 'vault.secrets', 'SELECT')
           ) then
            raise exception 'Akses Vault langsung untuk role % harus diperiksa sebelum bootstrap.', checked_role;
        end if;
    end loop;
end;
$$;

-- =============================================================================
-- 2. Role backend (NOLOGIN) dan schema internal
-- =============================================================================
do $$
begin
    if not exists (select 1 from pg_roles where rolname = 'nobnob_tiktok_backend') then
        create role nobnob_tiktok_backend nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
    end if;
    if not exists (select 1 from pg_roles where rolname = 'nobnob_ai_backend') then
        create role nobnob_ai_backend nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
    end if;
    if not exists (select 1 from pg_roles where rolname = 'nobnob_reminder_backend') then
        create role nobnob_reminder_backend nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
    end if;

    execute format('grant connect on database %I to nobnob_tiktok_backend, nobnob_ai_backend, nobnob_reminder_backend', current_database());
end;
$$;

create schema nobnob_private;
revoke all on schema nobnob_private from public, anon, authenticated;

create schema nobnob_tiktok;
revoke all on schema nobnob_tiktok from public, anon, authenticated;
grant usage on schema nobnob_tiktok to nobnob_tiktok_backend;

create schema nobnob_ai_settings;
revoke all on schema nobnob_ai_settings from public, anon, authenticated;
grant usage on schema nobnob_ai_settings to nobnob_ai_backend;

create schema nobnob_reminders;
revoke all on schema nobnob_reminders from public, anon, authenticated;
grant usage on schema nobnob_reminders to nobnob_reminder_backend;

-- =============================================================================
-- 3. Enam tabel aplikasi pada schema public
-- =============================================================================
create table public.users (
    id uuid primary key default auth.uid(),
    email text not null unique,
    constraint users_normalized_email check (
        email = lower(btrim(email)) and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    ),
    constraint users_auth_user_fk foreign key (id) references auth.users(id) on delete restrict
);

create table public.config (
    user_id uuid primary key default auth.uid() references public.users(id) on delete restrict,
    name text not null check (name is null or btrim(name) <> ''),
    description text not null default '',
    preference text not null default '',
    ai_base_url text,
    ai_model text,
    ai_key_secret_id uuid
);

create table public.accounts (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null unique references public.users(id) on delete restrict,
    open_id text not null unique check (btrim(open_id) <> ''),
    display_name text,
    avatar_url text,
    status text not null default 'connected'
        check (status in ('connected', 'disconnected', 'reconnect_required')),
    token_secret_id uuid,
    expires_at timestamptz,
    last_sync_at timestamptz,
    sync_state jsonb not null default '{}'::jsonb check (jsonb_typeof(sync_state) = 'object')
);

create table public.posts (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null default auth.uid() references public.users(id) on delete restrict,
    title text not null check (btrim(title) <> ''),
    content text not null default '',
    duration_seconds integer check (duration_seconds > 0),
    caption text not null default '',
    hashtags text[] not null default '{}',
    scheduled_at timestamptz,
    status text not null default 'draft',
    video_url text check (
        video_url ~ '^https://www[.]tiktok[.]com/@[^/[:space:]?#]+/video/[0-9]+$'
    ),
    prediction jsonb check (prediction is null or jsonb_typeof(prediction) = 'object'),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint posts_title_length check (char_length(title) <= 160),
    constraint posts_status_requirements check (
        (status = 'draft' and scheduled_at is null and video_url is null)
        or (status = 'scheduled' and scheduled_at is not null and video_url is null)
        or (status = 'uploaded' and video_url is not null)
    )
);

create table public.ai_conversations (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null default auth.uid() references public.users(id) on delete restrict,
    title text not null check (title = btrim(title) and char_length(title) between 1 and 160),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (id, user_id)
);

create table public.ai_messages (
    id uuid primary key default gen_random_uuid(),
    conversation_id uuid not null,
    user_id uuid not null default auth.uid() references public.users(id) on delete restrict,
    role text not null default 'user' check (role in ('user', 'assistant')),
    content text not null default '',
    created_at timestamptz not null default now(),
    request_key uuid unique,
    response_state jsonb check (response_state is null or jsonb_typeof(response_state) = 'object'),
    post_proposal jsonb check (post_proposal is null or jsonb_typeof(post_proposal) = 'object'),
    constraint ai_messages_assistant_fields check (
        role = 'assistant' or (request_key is null and response_state is null and post_proposal is null)
    ),
    constraint ai_messages_conversation_owner_fk foreign key (conversation_id, user_id)
        references public.ai_conversations (id, user_id) on delete cascade
);

-- =============================================================================
-- 4. Indeks pencarian, urutan, dan keunikan pada public
-- =============================================================================
create index posts_user_status_schedule_idx on public.posts (user_id, status, scheduled_at);
create index posts_user_updated_order_idx on public.posts (user_id, updated_at desc, id desc);
create unique index posts_user_tiktok_video_unique_idx
    on public.posts (user_id, (substring(video_url from '[0-9]+$')))
    where video_url is not null;
create index ai_messages_user_idx on public.ai_messages (user_id);
create index ai_messages_owner_conversation_order_idx on public.ai_messages (user_id, conversation_id, created_at, id);
create index ai_conversations_owner_activity_idx on public.ai_conversations (user_id, updated_at desc, id desc);

-- =============================================================================
-- 5. Tabel privat untuk TikTok OAuth & Upload Reminders
-- =============================================================================
create table nobnob_tiktok.oauth_requests (
    user_id uuid primary key references public.users(id) on delete cascade,
    request_id uuid not null unique,
    state_hash text not null,
    binding_hash text not null,
    expires_at timestamptz not null,
    consumed_at timestamptz,
    recovery jsonb
);
revoke all on nobnob_tiktok.oauth_requests from public, anon, authenticated, nobnob_tiktok_backend;

create table nobnob_reminders.preferences (
    user_id uuid primary key references public.users(id) on delete cascade,
    enabled boolean not null default true
);

create table nobnob_reminders.devices (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    endpoint text not null unique,
    subscription jsonb not null
);
create index reminder_devices_user_idx on nobnob_reminders.devices(user_id);

create table nobnob_reminders.jobs (
    post_id uuid primary key references public.posts(id) on delete cascade,
    user_id uuid not null references public.users(id) on delete cascade,
    version uuid not null default gen_random_uuid(),
    scheduled_at timestamptz not null,
    run_id text,
    start_lease uuid,
    start_until timestamptz
);
create index reminder_jobs_user_idx on nobnob_reminders.jobs(user_id, scheduled_at) where run_id is null;

create table nobnob_reminders.deliveries (
    version uuid not null,
    post_id uuid not null references public.posts(id) on delete cascade,
    device_id uuid not null references nobnob_reminders.devices(id) on delete cascade,
    kind text not null check (kind in ('advance', 'due')),
    lease_id uuid not null,
    lease_until timestamptz not null,
    sent_at timestamptz,
    primary key (version, device_id, kind)
);

-- =============================================================================
-- 6. Trigger pembaruan waktu & sinkronisasi pengingat
-- =============================================================================
create function nobnob_private.touch_post()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at := now();
    return new;
end;
$$;

create trigger posts_touch_before_update
    before update on public.posts
    for each row execute function nobnob_private.touch_post();

create function nobnob_private.touch_ai_conversation()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
    new.updated_at := clock_timestamp();
    return new;
end;
$$;

create trigger ai_conversations_touch_before_update
    before update on public.ai_conversations
    for each row execute function nobnob_private.touch_ai_conversation();

create function nobnob_private.touch_ai_conversation_from_message()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
    update public.ai_conversations set updated_at = clock_timestamp()
    where id = new.conversation_id and user_id = new.user_id;
    return new;
end;
$$;

create trigger ai_messages_touch_conversation_after_insert
    after insert on public.ai_messages
    for each row execute function nobnob_private.touch_ai_conversation_from_message();

revoke execute on function nobnob_private.touch_post() from public, anon, authenticated;
revoke execute on function nobnob_private.touch_ai_conversation() from public, anon, authenticated;
revoke execute on function nobnob_private.touch_ai_conversation_from_message() from public, anon, authenticated;

create function nobnob_reminders.sync_post()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if tg_op = 'UPDATE' and new.scheduled_at is not distinct from old.scheduled_at
       and new.status is not distinct from old.status then
        return new;
    end if;
    if new.status = 'scheduled' and new.scheduled_at > now() then
        insert into nobnob_reminders.jobs(post_id, user_id, scheduled_at)
        values (new.id, new.user_id, new.scheduled_at)
        on conflict(post_id) do update set
            version = gen_random_uuid(),
            scheduled_at = excluded.scheduled_at,
            run_id = null,
            start_lease = null,
            start_until = null;
    else
        delete from nobnob_reminders.jobs where post_id = new.id;
    end if;
    return new;
end;
$$;

create trigger sync_upload_reminders
    after insert or update of status, scheduled_at on public.posts
    for each row execute function nobnob_reminders.sync_post();

-- =============================================================================
-- 7. Akses eksplisit (GRANT/REVOKE) & Row Level Security (RLS)
-- =============================================================================
revoke all privileges on table public.users, public.config, public.accounts, public.posts, public.ai_conversations, public.ai_messages
    from public, anon, authenticated, nobnob_tiktok_backend, nobnob_ai_backend, nobnob_reminder_backend;

grant usage on schema public to authenticated, nobnob_ai_backend;

-- Browser (authenticated)
grant select (id, email), insert (id, email), update (email)
    on public.users to authenticated;

grant select (user_id, name, description, preference, ai_base_url, ai_model),
    insert (user_id, name, description, preference),
    update (name, description, preference)
    on public.config to authenticated;

grant select (id, user_id, open_id, display_name, avatar_url, status, expires_at, last_sync_at)
    on public.accounts to authenticated;

grant select, delete on public.posts to authenticated;
grant insert (user_id, title, content, duration_seconds, caption, hashtags, scheduled_at, status, video_url, prediction)
    on public.posts to authenticated;
grant update (title, content, duration_seconds, caption, hashtags, scheduled_at, status, video_url, prediction)
    on public.posts to authenticated;

grant select, delete on public.ai_conversations to authenticated;
grant insert (id, title), update (title, updated_at) on public.ai_conversations to authenticated;

grant select (id, conversation_id, user_id, role, content, created_at)
    on public.ai_messages to authenticated;
grant insert (id, conversation_id, role, content)
    on public.ai_messages to authenticated;

-- Backend AI Studio (nobnob_ai_backend)
grant select (id, user_id), update (updated_at)
    on public.ai_conversations to nobnob_ai_backend;
grant select (id, user_id, conversation_id, role, content, request_key, response_state, post_proposal, created_at),
    insert (user_id, conversation_id, role, content, request_key, response_state),
    update (content, response_state, post_proposal)
    on public.ai_messages to nobnob_ai_backend;
grant select, delete on public.posts to nobnob_ai_backend;
grant insert (user_id, title, content, duration_seconds, caption, hashtags, scheduled_at, status, video_url, prediction),
    update (title, content, duration_seconds, caption, hashtags, scheduled_at, status, video_url, prediction)
    on public.posts to nobnob_ai_backend;

-- Aktifkan RLS pada seluruh tabel public
alter table public.users enable row level security;
alter table public.config enable row level security;
alter table public.accounts enable row level security;
alter table public.posts enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;

-- Policies: users
create policy users_owner_select on public.users for select to authenticated
    using (id = (select auth.uid()));
create policy users_owner_insert on public.users for insert to authenticated
    with check (
        id = (select auth.uid())
        and email = lower(btrim((select auth.jwt()) ->> 'email'))
    );
create policy users_owner_update on public.users for update to authenticated
    using (id = (select auth.uid()))
    with check (
        id = (select auth.uid())
        and email = lower(btrim((select auth.jwt()) ->> 'email'))
    );

-- Policies: config
create policy config_owner_select on public.config for select to authenticated
    using (user_id = (select auth.uid()));
create policy config_owner_insert on public.config for insert to authenticated
    with check (user_id = (select auth.uid()));
create policy config_owner_update on public.config for update to authenticated
    using (user_id = (select auth.uid()))
    with check (user_id = (select auth.uid()));

-- Policies: accounts
create policy accounts_owner_select on public.accounts for select to authenticated
    using (user_id = (select auth.uid()));

-- Policies: posts
create policy posts_owner_select on public.posts for select to authenticated
    using (user_id = (select auth.uid()));
create policy posts_owner_insert on public.posts for insert to authenticated
    with check (user_id = (select auth.uid()));
create policy posts_owner_update on public.posts for update to authenticated
    using (user_id = (select auth.uid()))
    with check (user_id = (select auth.uid()));
create policy posts_owner_delete on public.posts for delete to authenticated
    using (user_id = (select auth.uid()));
create policy ai_backend_posts on public.posts for all to nobnob_ai_backend
    using (user_id = nullif(current_setting('nobnob.ai_user_id', true), '')::uuid)
    with check (user_id = nullif(current_setting('nobnob.ai_user_id', true), '')::uuid);

-- Policies: ai_conversations
create policy conversations_owner_select on public.ai_conversations for select to authenticated
    using (user_id = (select auth.uid()));
create policy conversations_owner_insert on public.ai_conversations for insert to authenticated
    with check (user_id = (select auth.uid()));
create policy conversations_owner_update on public.ai_conversations for update to authenticated
    using (user_id = (select auth.uid()))
    with check (user_id = (select auth.uid()));
create policy conversations_owner_delete on public.ai_conversations for delete to authenticated
    using (user_id = (select auth.uid()));
create policy ai_backend_conversations on public.ai_conversations for all to nobnob_ai_backend
    using (user_id = nullif(current_setting('nobnob.ai_user_id', true), '')::uuid)
    with check (user_id = nullif(current_setting('nobnob.ai_user_id', true), '')::uuid);

-- Policies: ai_messages
create policy messages_owner_select on public.ai_messages for select to authenticated
    using (user_id = (select auth.uid()));
create policy messages_owner_insert on public.ai_messages for insert to authenticated
    with check (
        user_id = (select auth.uid()) and role = 'user'
        and request_key is null and response_state is null and post_proposal is null
    );
create policy ai_backend_messages_read on public.ai_messages for select to nobnob_ai_backend
    using (user_id = nullif(current_setting('nobnob.ai_user_id', true), '')::uuid);
create policy ai_backend_messages_insert on public.ai_messages for insert to nobnob_ai_backend
    with check (role = 'assistant' and user_id = nullif(current_setting('nobnob.ai_user_id', true), '')::uuid);
create policy ai_backend_messages_update on public.ai_messages for update to nobnob_ai_backend
    using (role = 'assistant' and user_id = nullif(current_setting('nobnob.ai_user_id', true), '')::uuid)
    with check (role = 'assistant' and user_id = nullif(current_setting('nobnob.ai_user_id', true), '')::uuid);

-- =============================================================================
-- 8. RPC publik: save_ai_user_message
-- =============================================================================
create function public.save_ai_user_message(
    p_conversation_id uuid,
    p_message_id uuid,
    p_content text,
    p_create boolean default false
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    owner_id uuid := auth.uid();
    clean_content text := btrim(p_content, E' \t\r\n');
    inserted_id uuid;
    conversation public.ai_conversations%rowtype;
    message record;
    is_new boolean := false;
begin
    if owner_id is null then
        raise sqlstate 'PT401' using message = 'Sesi diperlukan.';
    end if;
    if p_conversation_id is null or p_message_id is null or p_create is null
       or clean_content is null or char_length(clean_content) = 0
       or char_length(clean_content) > 10000 then
        raise sqlstate 'PT422' using message = 'Pesan wajib diisi, maksimal 10000 karakter.';
    end if;

    if p_create then
        insert into public.ai_conversations (id, title)
        values (p_conversation_id, btrim(left(regexp_replace(clean_content, '[[:space:]]+', ' ', 'g'), 160)))
        on conflict (id) do nothing returning id into inserted_id;
    end if;

    select * into conversation from public.ai_conversations
    where id = p_conversation_id and user_id = owner_id for update;
    if not found then
        raise sqlstate 'PT404' using message = 'Percakapan tidak ditemukan.';
    end if;

    select id, conversation_id, role, content, created_at into message from public.ai_messages
    where id = p_message_id and user_id = owner_id;
    if found then
        if p_create and inserted_id is null and message.id <> (
            select id from public.ai_messages where conversation_id = p_conversation_id
            and user_id = owner_id and role = 'user' order by created_at, id limit 1
        ) then
            raise sqlstate 'PT409' using message = 'Permintaan ini bukan pengulangan pesan pertama.';
        end if;
        if message.conversation_id <> p_conversation_id or message.role <> 'user'
           or message.content <> clean_content then
            raise sqlstate 'PT409' using message = 'ID pesan sudah digunakan untuk isi atau percakapan lain.';
        end if;
    else
        if p_create and inserted_id is null then
            raise sqlstate 'PT409' using message = 'Percakapan sudah dibuat dengan pesan pertama lain.';
        end if;
        begin
            insert into public.ai_messages (id, conversation_id, role, content)
            values (p_message_id, p_conversation_id, 'user', clean_content)
            returning id, conversation_id, role, content, created_at into message;
        exception when unique_violation then
            raise sqlstate 'PT409' using message = 'ID pesan sudah digunakan.';
        end;
        is_new := true;
        select * into conversation from public.ai_conversations
        where id = p_conversation_id and user_id = owner_id;
    end if;

    return jsonb_build_object(
        'conversation', to_jsonb(conversation),
        'message', jsonb_build_object('id', message.id, 'conversation_id', message.conversation_id,
            'role', message.role, 'content', message.content, 'created_at', message.created_at),
        'created', is_new
    );
end;
$$;

revoke execute on function public.save_ai_user_message(uuid, uuid, text, boolean) from public, anon;
grant execute on function public.save_ai_user_message(uuid, uuid, text, boolean) to authenticated;

-- =============================================================================
-- 9. Fungsi privat TikTok OAuth, Vault, & Recovery (nobnob_tiktok)
-- =============================================================================
create function nobnob_tiktok.validate_envelope(p_envelope jsonb)
returns void
language plpgsql
set search_path = ''
as $$
begin
    if p_envelope is null or jsonb_typeof(p_envelope) <> 'object'
       or p_envelope->>'v' is distinct from '1'
       or coalesce(p_envelope->>'kid', '') !~ '^[a-f0-9]{16}$'
       or coalesce(p_envelope->>'iv', '') !~ '^[A-Za-z0-9+/]{16}$'
       or coalesce(p_envelope->>'tag', '') !~ '^[A-Za-z0-9+/]{22}==$'
       or coalesce(p_envelope->>'ciphertext', '') !~ '^[A-Za-z0-9+/]+={0,2}$'
       or length(p_envelope::text) > 100000
       or exists (
           select 1 from jsonb_object_keys(p_envelope) k
           where k not in ('v', 'kid', 'iv', 'tag', 'ciphertext')
       ) then
        raise sqlstate 'PT422' using message = 'Envelope token tidak valid.';
    end if;
end;
$$;

create function nobnob_tiktok.begin_oauth(
    p_user_id uuid,
    p_request_id uuid,
    p_state_hash text,
    p_binding_hash text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    perform 1 from public.config where user_id = p_user_id for update;
    if not found then
        raise sqlstate 'PT409' using message = 'Profil usaha belum tersedia.';
    end if;
    if p_request_id is null or p_state_hash is null or p_binding_hash is null
       or p_state_hash !~ '^[a-f0-9]{64}$' or p_binding_hash !~ '^[a-f0-9]{64}$' then
        raise sqlstate 'PT422' using message = 'Permintaan koneksi tidak valid.';
    end if;
    insert into nobnob_tiktok.oauth_requests(user_id, request_id, state_hash, binding_hash, expires_at)
    values(p_user_id, p_request_id, p_state_hash, p_binding_hash, now() + interval '10 minutes')
    on conflict(user_id) do update set
        request_id = excluded.request_id,
        state_hash = excluded.state_hash,
        binding_hash = excluded.binding_hash,
        expires_at = excluded.expires_at,
        consumed_at = null,
        recovery = null;
end;
$$;

create function nobnob_tiktok.consume_oauth(
    p_user_id uuid,
    p_state_hash text,
    p_binding_hash text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    result uuid;
begin
    update nobnob_tiktok.oauth_requests set consumed_at = now()
    where user_id = p_user_id and state_hash = p_state_hash and binding_hash = p_binding_hash
      and consumed_at is null and expires_at > now()
    returning request_id into result;
    if result is null then
        raise sqlstate 'PT409' using message = 'Permintaan koneksi tidak berlaku.';
    end if;
    return result;
end;
$$;

create function nobnob_tiktok.read_connection(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    a public.accounts%rowtype;
    envelope jsonb;
begin
    select * into a from public.accounts where user_id = p_user_id for share;
    if not found then
        return null;
    end if;
    if a.token_secret_id is not null then
        select decrypted_secret::jsonb into envelope
        from vault.decrypted_secrets where id = a.token_secret_id;
        if envelope is null then
            raise sqlstate 'PT503' using message = 'Penyimpanan koneksi belum tersedia.';
        end if;
        perform nobnob_tiktok.validate_envelope(envelope);
    end if;
    return jsonb_build_object(
        'id', a.id,
        'open_id', a.open_id,
        'display_name', a.display_name,
        'avatar_url', a.avatar_url,
        'status', a.status,
        'expires_at', a.expires_at,
        'last_sync_at', a.last_sync_at,
        'envelope', envelope,
        'epoch', a.sync_state->>'epoch',
        'version', a.sync_state->>'version',
        'scopes', coalesce(a.sync_state->'scopes', '[]'::jsonb)
    );
end;
$$;

create function nobnob_tiktok.save_connection(
    p_user_id uuid,
    p_request_id uuid,
    p_open_id text,
    p_display_name text,
    p_avatar_url text,
    p_expires_at timestamptz,
    p_envelope jsonb,
    p_scopes text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    a public.accounts%rowtype;
    secret_id uuid;
begin
    perform nobnob_tiktok.validate_envelope(p_envelope);
    if p_open_id is null or btrim(p_open_id) = '' or length(p_open_id) > 1024
       or p_expires_at is null or p_expires_at <= now()
       or not coalesce(p_scopes @> array['user.info.basic', 'video.list'], false) then
        raise sqlstate 'PT422' using message = 'Data koneksi TikTok tidak valid.';
    end if;
    perform 1 from public.config where user_id = p_user_id for update;
    if not found then
        raise sqlstate 'PT409' using message = 'Profil usaha belum tersedia.';
    end if;
    perform 1 from nobnob_tiktok.oauth_requests
    where user_id = p_user_id and request_id = p_request_id
      and consumed_at is not null and expires_at > now()
    for update;
    if not found then
        raise sqlstate 'PT409' using message = 'Permintaan koneksi telah berubah.';
    end if;
    select * into a from public.accounts where user_id = p_user_id for update;
    if a.id is not null and a.open_id <> p_open_id then
        raise sqlstate 'PT409' using message = 'Hubungkan kembali akun TikTok yang sama.';
    end if;
    secret_id := a.token_secret_id;
    if secret_id is null then
        secret_id := vault.create_secret(p_envelope::text, null, 'NobNob encrypted TikTok connection');
    else
        perform 1 from vault.secrets where id = secret_id;
        if not found then
            raise sqlstate 'PT503' using message = 'Penyimpanan koneksi belum tersedia.';
        end if;
        perform vault.update_secret(secret_id, p_envelope::text);
    end if;
    insert into public.accounts(user_id, open_id, display_name, avatar_url, status, token_secret_id, expires_at, last_sync_at, sync_state)
    values(
        p_user_id, p_open_id, p_display_name, p_avatar_url, 'connected', secret_id, p_expires_at, now(),
        jsonb_build_object('epoch', gen_random_uuid(), 'version', gen_random_uuid(), 'scopes', p_scopes)
    )
    on conflict(user_id) do update set
        display_name = excluded.display_name,
        avatar_url = excluded.avatar_url,
        status = 'connected',
        token_secret_id = excluded.token_secret_id,
        expires_at = excluded.expires_at,
        last_sync_at = excluded.last_sync_at,
        sync_state = excluded.sync_state;
    delete from nobnob_tiktok.oauth_requests where user_id = p_user_id and request_id = p_request_id;
exception when unique_violation then
    raise sqlstate 'PT409' using message = 'Akun TikTok tidak dapat dihubungkan.';
end;
$$;

create function nobnob_tiktok.connection_identity(p_account public.accounts)
returns jsonb
language sql
stable
set search_path = ''
as $$
    select jsonb_build_array((p_account).id, (p_account).sync_state->>'epoch', (p_account).sync_state->>'version')
$$;

create function nobnob_tiktok.offer_connection(
    p_user_id uuid,
    p_request_id uuid,
    p_open_id text,
    p_display_name text,
    p_avatar_url text,
    p_expires_at timestamptz,
    p_envelope jsonb,
    p_scopes text[]
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    source public.accounts%rowtype;
    destination public.accounts%rowtype;
begin
    perform nobnob_tiktok.validate_envelope(p_envelope);
    if p_open_id is null or btrim(p_open_id) = '' or length(p_open_id) > 1024
       or p_expires_at is null or p_expires_at <= now()
       or not coalesce(p_scopes @> array['user.info.basic', 'video.list'], false) then
        raise sqlstate 'PT422' using message = 'Data koneksi TikTok tidak valid.';
    end if;

    perform pg_advisory_xact_lock(27411, 1);
    update nobnob_tiktok.oauth_requests set recovery = null
    where recovery is not null and expires_at <= now();
    perform 1 from public.config where user_id = p_user_id for update;
    if not found then
        raise sqlstate 'PT409' using message = 'Profil usaha belum tersedia.';
    end if;
    perform 1 from nobnob_tiktok.oauth_requests
    where user_id = p_user_id and request_id = p_request_id
      and consumed_at is not null and expires_at > now() and recovery is null
    for update;
    if not found then
        raise sqlstate 'PT409' using message = 'Permintaan koneksi telah berubah.';
    end if;

    select * into source from public.accounts where open_id = p_open_id for update;
    select * into destination from public.accounts where user_id = p_user_id for update;
    if (source.id is null or source.user_id = p_user_id)
       and (destination.id is null or destination.open_id = p_open_id) then
        perform nobnob_tiktok.save_connection(
            p_user_id, p_request_id, p_open_id, p_display_name,
            p_avatar_url, p_expires_at, p_envelope, p_scopes
        );
        return 'connected';
    end if;

    update nobnob_tiktok.oauth_requests set
        expires_at = least(now() + interval '5 minutes', p_expires_at),
        recovery = jsonb_build_object(
            'open_id', p_open_id,
            'display_name', p_display_name,
            'avatar_url', p_avatar_url,
            'token_expires_at', p_expires_at,
            'envelope', p_envelope,
            'scopes', p_scopes,
            'source', nobnob_tiktok.connection_identity(source),
            'destination', nobnob_tiktok.connection_identity(destination),
            'displaced_name', destination.display_name
        )
    where user_id = p_user_id;
    return 'recovery_pending';
end;
$$;

create function nobnob_tiktok.read_recovery(p_user_id uuid, p_binding_hash text)
returns jsonb
language sql
security definer
set search_path = ''
as $$
    select jsonb_build_object(
        'id', request_id,
        'display_name', recovery->>'display_name',
        'displaced_name', recovery->>'displaced_name',
        'replaces_connection', recovery->'destination'->>0 is not null
    )
    from nobnob_tiktok.oauth_requests
    where user_id = p_user_id and binding_hash = p_binding_hash
      and recovery is not null and expires_at > now()
$$;

create function nobnob_tiktok.resolve_recovery(
    p_user_id uuid,
    p_request_id uuid,
    p_binding_hash text,
    p_confirm boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    pending jsonb;
    source public.accounts%rowtype;
    destination public.accounts%rowtype;
begin
    perform pg_advisory_xact_lock(27411, 1);
    perform 1 from public.config where user_id = p_user_id for update;
    if not found then
        raise sqlstate 'PT409' using message = 'Profil usaha belum tersedia.';
    end if;
    select recovery into pending from nobnob_tiktok.oauth_requests
    where user_id = p_user_id and request_id = p_request_id
      and binding_hash = p_binding_hash and expires_at > now()
    for update;
    if pending is null then
        raise sqlstate 'PT409' using message = 'Permintaan pemulihan tidak berlaku.';
    end if;

    if p_confirm is true then
        select * into source from public.accounts where open_id = pending->>'open_id' for update;
        select * into destination from public.accounts where user_id = p_user_id for update;
        if nobnob_tiktok.connection_identity(source) is distinct from pending->'source'
           or nobnob_tiktok.connection_identity(destination) is distinct from pending->'destination' then
            raise sqlstate 'PT409' using message = 'Koneksi TikTok telah berubah.';
        end if;
        delete from public.accounts where id in (source.id, destination.id);
        delete from vault.secrets where id in (source.token_secret_id, destination.token_secret_id);
        delete from nobnob_tiktok.oauth_requests where user_id = source.user_id and user_id <> p_user_id;
        perform nobnob_tiktok.save_connection(
            p_user_id, p_request_id, pending->>'open_id', pending->>'display_name',
            pending->>'avatar_url', (pending->>'token_expires_at')::timestamptz, pending->'envelope',
            array(select jsonb_array_elements_text(pending->'scopes'))
        );
    else
        delete from nobnob_tiktok.oauth_requests where user_id = p_user_id and request_id = p_request_id;
    end if;
end;
$$;

create function nobnob_tiktok.claim_refresh(p_user_id uuid, p_version text, p_lease_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    affected integer;
begin
    update public.accounts set sync_state = sync_state || jsonb_build_object(
        'refresh_lease', p_lease_id,
        'refresh_until', now() + interval '45 seconds'
    )
    where user_id = p_user_id and status = 'connected' and sync_state->>'version' = p_version
      and (sync_state->>'refresh_until' is null or (sync_state->>'refresh_until')::timestamptz <= now());
    get diagnostics affected = row_count;
    return affected = 1;
end;
$$;

create function nobnob_tiktok.finish_refresh(
    p_user_id uuid,
    p_version text,
    p_lease_id uuid,
    p_expires_at timestamptz,
    p_envelope jsonb,
    p_scopes text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    a public.accounts%rowtype;
begin
    perform nobnob_tiktok.validate_envelope(p_envelope);
    if p_expires_at is null or p_expires_at <= now()
       or not coalesce(p_scopes @> array['user.info.basic', 'video.list'], false) then
        raise sqlstate 'PT422' using message = 'Data pembaruan koneksi tidak valid.';
    end if;
    select * into a from public.accounts
    where user_id = p_user_id and status = 'connected'
      and sync_state->>'version' = p_version
      and sync_state->>'refresh_lease' = p_lease_id::text
      and (sync_state->>'refresh_until')::timestamptz > now()
    for update;
    if not found then
        raise sqlstate 'PT409' using message = 'Koneksi telah berubah.';
    end if;
    perform 1 from vault.secrets where id = a.token_secret_id;
    if not found then
        raise sqlstate 'PT503' using message = 'Penyimpanan koneksi belum tersedia.';
    end if;
    perform vault.update_secret(a.token_secret_id, p_envelope::text);
    update public.accounts set
        expires_at = p_expires_at,
        sync_state = (sync_state - 'refresh_lease' - 'refresh_until')
            || jsonb_build_object('version', gen_random_uuid(), 'scopes', p_scopes)
    where id = a.id;
end;
$$;

create function nobnob_tiktok.fail_refresh(p_user_id uuid, p_lease_id uuid, p_permanent boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    update public.accounts set
        status = case when p_permanent then 'reconnect_required' else status end,
        sync_state = (sync_state - 'refresh_lease' - 'refresh_until')
            || case when p_permanent then jsonb_build_object('epoch', gen_random_uuid()) else '{}'::jsonb end
    where user_id = p_user_id and sync_state->>'refresh_lease' = p_lease_id::text;
end;
$$;

create function nobnob_tiktok.disconnect_encrypted(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    secret_id uuid;
begin
    perform pg_advisory_xact_lock(27411, 1);
    perform 1 from public.config where user_id = p_user_id for update;
    if not found then
        raise sqlstate 'PT409' using message = 'Profil usaha belum tersedia.';
    end if;
    delete from nobnob_tiktok.oauth_requests where user_id = p_user_id;
    delete from public.accounts where user_id = p_user_id returning token_secret_id into secret_id;
    delete from vault.secrets where id = secret_id;
end;
$$;

revoke all on all functions in schema nobnob_tiktok from public, anon, authenticated;
grant execute on function
    nobnob_tiktok.begin_oauth(uuid, uuid, text, text),
    nobnob_tiktok.consume_oauth(uuid, text, text),
    nobnob_tiktok.read_connection(uuid),
    nobnob_tiktok.offer_connection(uuid, uuid, text, text, text, timestamptz, jsonb, text[]),
    nobnob_tiktok.read_recovery(uuid, text),
    nobnob_tiktok.resolve_recovery(uuid, uuid, text, boolean),
    nobnob_tiktok.claim_refresh(uuid, text, uuid),
    nobnob_tiktok.finish_refresh(uuid, text, uuid, timestamptz, jsonb, text[]),
    nobnob_tiktok.fail_refresh(uuid, uuid, boolean),
    nobnob_tiktok.disconnect_encrypted(uuid)
    to nobnob_tiktok_backend;

-- =============================================================================
-- 10. Fungsi privat AI Settings (nobnob_ai_settings)
-- =============================================================================
create function nobnob_ai_settings.read_provider(p_user_id uuid, p_include_key boolean)
returns table (endpoint text, model text, has_api_key boolean, envelope jsonb)
language sql
stable
security definer
set search_path = ''
as $$
    select c.ai_base_url, c.ai_model, c.ai_key_secret_id is not null,
        case when p_include_key and c.ai_key_secret_id is not null
            then (select v.decrypted_secret::jsonb from vault.decrypted_secrets v where v.id = c.ai_key_secret_id)
        end
    from public.config c where c.user_id = p_user_id;
$$;

create function nobnob_ai_settings.save_provider(
    p_user_id uuid,
    p_endpoint text,
    p_model text,
    p_action text,
    p_envelope jsonb
)
returns table (endpoint text, model text, has_api_key boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
    existing public.config%rowtype;
    secret_id uuid;
begin
    if p_action is null or p_action not in ('keep', 'set', 'clear')
       or length(p_endpoint) > 500 or length(p_model) > 160 then
        raise sqlstate 'PT422' using message = 'Konfigurasi AI tidak valid.';
    end if;

    select * into existing from public.config where user_id = p_user_id for update;
    if not found then
        raise sqlstate 'PT409' using message = 'Profil usaha belum tersedia.';
    end if;
    secret_id := existing.ai_key_secret_id;

    if p_action = 'keep' and secret_id is not null
       and p_endpoint is distinct from existing.ai_base_url then
        raise sqlstate 'PT409' using message = 'Masukkan API key baru atau hapus key lama untuk mengganti endpoint.';
    end if;

    if p_action = 'set' then
        if p_endpoint is null or p_model is null
           or coalesce(jsonb_typeof(p_envelope), '') <> 'object'
           or not (p_envelope ?& array['v', 'iv', 'tag', 'ciphertext'])
           or p_envelope->>'v' is distinct from '1'
           or length(p_envelope::text) > 6000 then
            raise sqlstate 'PT422' using message = 'Konfigurasi AI tidak valid.';
        end if;
        if secret_id is null then
            secret_id := vault.create_secret(p_envelope::text, null, 'NobNob encrypted AI provider key');
        else
            perform 1 from vault.secrets where id = secret_id;
            if not found then
                raise sqlstate 'PT503' using message = 'Penyimpanan key belum tersedia.';
            end if;
            perform vault.update_secret(secret_id, p_envelope::text);
        end if;
    elsif p_action = 'clear' then
        delete from vault.secrets where id = secret_id;
        secret_id := null;
    end if;

    update public.config set ai_base_url = p_endpoint, ai_model = p_model, ai_key_secret_id = secret_id
    where user_id = p_user_id;
    return query select p_endpoint, p_model, secret_id is not null;
end;
$$;

revoke all on function
    nobnob_ai_settings.read_provider(uuid, boolean),
    nobnob_ai_settings.save_provider(uuid, text, text, text, jsonb)
    from public, anon, authenticated;
grant execute on function
    nobnob_ai_settings.read_provider(uuid, boolean),
    nobnob_ai_settings.save_provider(uuid, text, text, text, jsonb)
    to nobnob_ai_backend;

-- =============================================================================
-- 11. Fungsi privat Upload Reminders (nobnob_reminders)
-- =============================================================================
create function nobnob_reminders.settings(p_user uuid, p_device uuid)
returns jsonb
language sql
security definer
set search_path = ''
as $$
    select jsonb_build_object(
        'enabled', coalesce((select enabled from nobnob_reminders.preferences where user_id = p_user), false),
        'device_enabled', exists(select from nobnob_reminders.devices where id = p_device and user_id = p_user),
        'pending', exists(select from nobnob_reminders.jobs where user_id = p_user and scheduled_at > now() and run_id is null)
    )
$$;

create function nobnob_reminders.enable(p_user uuid, p_subscription jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    result uuid;
begin
    insert into nobnob_reminders.preferences(user_id, enabled) values(p_user, true)
    on conflict(user_id) do update set enabled = true;
    insert into nobnob_reminders.devices(user_id, endpoint, subscription)
    values(p_user, p_subscription->>'endpoint', p_subscription)
    on conflict(endpoint) do update set
        user_id = excluded.user_id,
        subscription = excluded.subscription,
        id = nobnob_reminders.devices.id
    returning id into result;
    return result;
end;
$$;

create function nobnob_reminders.disable(p_user uuid, p_device uuid, p_all boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if p_all then
        update nobnob_reminders.preferences set enabled = false where user_id = p_user;
        delete from nobnob_reminders.devices where user_id = p_user;
    else
        delete from nobnob_reminders.devices where user_id = p_user and id = p_device;
    end if;
end;
$$;

create function nobnob_reminders.claim_jobs(p_user uuid, p_lease uuid)
returns table(post_id uuid, version uuid)
language sql
security definer
set search_path = ''
as $$
    update nobnob_reminders.jobs j
    set start_lease = p_lease, start_until = now() + interval '2 minutes'
    where j.post_id in (
        select q.post_id from nobnob_reminders.jobs q
        join nobnob_reminders.preferences p on p.user_id = q.user_id and p.enabled
        where q.user_id = p_user and q.run_id is null and q.scheduled_at > now()
          and (q.start_until is null or q.start_until <= now())
          and exists(select from nobnob_reminders.devices d where d.user_id = q.user_id)
        order by q.scheduled_at limit 25 for update of q skip locked
    )
    returning j.post_id, j.version
$$;

create function nobnob_reminders.finish_start(p_post uuid, p_version uuid, p_lease uuid, p_run text)
returns void
language sql
security definer
set search_path = ''
as $$
    update nobnob_reminders.jobs set run_id = p_run, start_lease = null, start_until = null
    where post_id = p_post and version = p_version and start_lease = p_lease
$$;

create function nobnob_reminders.get_schedule(p_post uuid, p_version uuid)
returns timestamptz
language sql
security definer
set search_path = ''
as $$
    select j.scheduled_at from nobnob_reminders.jobs j
    join public.posts p on p.id = j.post_id and p.status = 'scheduled'
        and p.scheduled_at = j.scheduled_at and p.user_id = j.user_id
    where j.post_id = p_post and j.version = p_version
$$;

create function nobnob_reminders.claim_delivery(p_post uuid, p_version uuid, p_kind text, p_lease uuid)
returns table(device_id uuid, subscription jsonb)
language sql
security definer
set search_path = ''
as $$
    with claimed as (
        insert into nobnob_reminders.deliveries(version, post_id, device_id, kind, lease_id, lease_until)
        select j.version, j.post_id, d.id, p_kind, p_lease, now() + interval '90 seconds'
        from nobnob_reminders.jobs j
        join public.posts p on p.id = j.post_id and p.status = 'scheduled'
            and p.scheduled_at = j.scheduled_at and p.user_id = j.user_id
        join nobnob_reminders.preferences s on s.user_id = j.user_id and s.enabled
        join nobnob_reminders.devices d on d.user_id = j.user_id
        where j.post_id = p_post and j.version = p_version
          and ((p_kind = 'advance' and now() >= j.scheduled_at - interval '10 minutes' and now() < j.scheduled_at)
            or (p_kind = 'due' and now() >= j.scheduled_at and now() < j.scheduled_at + interval '2 minutes'))
        on conflict(version, device_id, kind) do update
        set lease_id = excluded.lease_id, lease_until = excluded.lease_until
        where nobnob_reminders.deliveries.sent_at is null
          and nobnob_reminders.deliveries.lease_until <= now()
        returning nobnob_reminders.deliveries.device_id
    )
    select d.id, d.subscription from claimed c join nobnob_reminders.devices d on d.id = c.device_id
$$;

create function nobnob_reminders.finish_delivery(
    p_version uuid,
    p_device uuid,
    p_kind text,
    p_lease uuid,
    p_outcome text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if p_outcome = 'expired' then
        delete from nobnob_reminders.devices d
        using nobnob_reminders.deliveries x, nobnob_reminders.jobs j
        where d.id = p_device and x.device_id = d.id and x.version = p_version and x.kind = p_kind
          and x.lease_id = p_lease and j.post_id = x.post_id and j.version = x.version and j.user_id = d.user_id;
    else
        update nobnob_reminders.deliveries set
            sent_at = case when p_outcome = 'retry' then null else now() end,
            lease_until = now()
        where version = p_version and device_id = p_device and kind = p_kind and lease_id = p_lease;
    end if;
end;
$$;

revoke all on all functions in schema nobnob_reminders from public, anon, authenticated;
grant execute on function
    nobnob_reminders.settings(uuid, uuid),
    nobnob_reminders.enable(uuid, jsonb),
    nobnob_reminders.disable(uuid, uuid, boolean),
    nobnob_reminders.claim_jobs(uuid, uuid),
    nobnob_reminders.finish_start(uuid, uuid, uuid, text),
    nobnob_reminders.get_schedule(uuid, uuid),
    nobnob_reminders.claim_delivery(uuid, uuid, text, uuid),
    nobnob_reminders.finish_delivery(uuid, uuid, text, uuid, text)
    to nobnob_reminder_backend;

-- =============================================================================
-- Pencarian histori konten AI Studio
-- =============================================================================
create schema if not exists extensions;
create extension if not exists vector with schema extensions;

-- Use the extension's actual schema if this project already installed pgvector.
do $$
declare
    vector_schema text;
begin
    select n.nspname into strict vector_schema
    from pg_catalog.pg_extension e join pg_catalog.pg_namespace n on n.oid = e.extnamespace
    where e.extname = 'vector';

    execute format('alter table public.posts add column content_embedding %I.vector(384)', vector_schema);
    alter table public.posts
        add column content_embedding_version text,
        add column content_embedding_revision uuid not null default gen_random_uuid(),
        add constraint posts_content_embedding_version_check
            check ((content_embedding is null) = (content_embedding_version is null));

    execute format($ddl$
        create function public.match_post_content(p_query text, p_version text)
        returns table (post jsonb, similarity double precision)
        language sql stable security definer set search_path = ''
        as $body$
            select jsonb_build_object(
                'id', p.id, 'title', p.title, 'content', p.content, 'caption', p.caption,
                'hashtags', p.hashtags, 'duration_seconds', p.duration_seconds,
                'status', p.status, 'scheduled_at', p.scheduled_at, 'video_url', p.video_url,
                'created_at', p.created_at, 'updated_at', p.updated_at
            ), 1 - (p.content_embedding operator(%1$I.<=>) p_query::%1$I.vector(384))
            from public.posts p
            where p.user_id = (select auth.uid()) and p.content_embedding_version = p_version
              and p.content_embedding is not null
              and (p.content_embedding operator(%1$I.<=>) p_query::%1$I.vector(384)) <= 0.65
            order by p.content_embedding operator(%1$I.<=>) p_query::%1$I.vector(384), p.id
            limit 3
        $body$
    $ddl$, vector_schema);

    execute format($ddl$
        create function public.store_post_content_embedding(
            p_post_id uuid, p_revision uuid, p_version text, p_embedding text
        ) returns boolean language sql security definer set search_path = ''
        as $body$
            with saved as (
                update public.posts
                set content_embedding = p_embedding::%1$I.vector(384), content_embedding_version = p_version
                where id = p_post_id and user_id = (select auth.uid())
                  and content_embedding_revision = p_revision
                  and content_embedding_version is distinct from p_version
                returning id
            )
            select exists (select from saved)
        $body$
    $ddl$, vector_schema);
end
$$;

create or replace function nobnob_private.touch_post()
returns trigger language plpgsql set search_path = '' as $$
begin
    if row(new.title, new.content, new.caption, new.hashtags)
       is distinct from row(old.title, old.content, old.caption, old.hashtags) then
        new.content_embedding = null;
        new.content_embedding_version = null;
        new.content_embedding_revision = gen_random_uuid();
    end if;
    new.updated_at = clock_timestamp();
    return new;
end;
$$;

-- Embedding-only writes must not invalidate the edit/approval version of a Post.
drop trigger posts_touch_before_update on public.posts;
create trigger posts_touch_before_update
    before update of title, content, duration_seconds, caption, hashtags,
                     scheduled_at, status, video_url, prediction, updated_at on public.posts
    for each row execute function nobnob_private.touch_post();

revoke all on function public.match_post_content(text, text),
    public.store_post_content_embedding(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.match_post_content(text, text),
    public.store_post_content_embedding(uuid, uuid, text, text) to authenticated;

-- =============================================================================
-- Parameter pencarian histori konten AI Studio
-- =============================================================================
-- Keep the original RPC signature available during deployment and rollback.
do $$
declare
    vector_schema text;
begin
    select n.nspname into strict vector_schema
    from pg_catalog.pg_extension e join pg_catalog.pg_namespace n on n.oid = e.extnamespace
    where e.extname = 'vector';

    execute format($ddl$
        create function public.match_post_content(
            p_query text, p_version text, p_limit integer, p_threshold double precision
        )
        returns table (post jsonb, similarity double precision)
        language plpgsql stable security definer set search_path = ''
        as $body$
        begin
            if p_limit is null or p_limit not between 1 and 20 or
               p_threshold is null or p_threshold not between 0 and 1 then
                raise sqlstate '22023' using message = 'Batas hasil atau ambang kemiripan tidak valid.';
            end if;

            return query
                select jsonb_build_object(
                    'id', p.id, 'title', p.title, 'content', p.content, 'caption', p.caption,
                    'hashtags', p.hashtags, 'duration_seconds', p.duration_seconds,
                    'status', p.status, 'scheduled_at', p.scheduled_at, 'video_url', p.video_url,
                    'created_at', p.created_at, 'updated_at', p.updated_at
                ), 1 - score.distance
                from public.posts p
                cross join lateral (
                    select p.content_embedding operator(%1$I.<=>) p_query::%1$I.vector(384) as distance
                ) score
                where p.user_id = (select auth.uid()) and p.content_embedding_version = p_version
                  and p.content_embedding is not null
                  and 1 - score.distance >= p_threshold
                order by score.distance, p.id
                limit p_limit;
        end;
        $body$
    $ddl$, vector_schema);
end
$$;

revoke all on function public.match_post_content(text, text, integer, double precision)
    from public, anon, authenticated;
grant execute on function public.match_post_content(text, text, integer, double precision)
    to authenticated;

create or replace function public.match_post_content(p_query text, p_version text)
returns table (post jsonb, similarity double precision)
language sql stable security invoker set search_path = ''
as $$
    select result.post, result.similarity
    from public.match_post_content(p_query, p_version, 3, 0.35::double precision) result;
$$;

-- =============================================================================
-- Catatan pasca-bootstrap (di luar SQL):
-- 1. Aktifkan Google provider & atur Site URL/redirect di Supabase Auth.
-- 2. Buat role login terpisah (atau beri password/membership) untuk menghubungkan
--    TIKTOK_DATABASE_URL -> nobnob_tiktok_backend,
--    AI_DATABASE_URL -> nobnob_ai_backend,
--    REMINDER_DATABASE_URL -> nobnob_reminder_backend (bukan service_role).
-- 3. Jangan expose schema nobnob_private, nobnob_tiktok, nobnob_ai_settings,
--    nobnob_reminders, atau vault di Supabase Data API.
-- =============================================================================
commit;