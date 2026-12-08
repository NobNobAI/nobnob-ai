-- TikTok recovery. Apply after 20261124000200_nobnob_tiktok_accounts.sql.
begin;
alter table nobnob_tiktok.oauth_requests add column recovery jsonb;

-- These legacy rows have no credential and must stop reserving the TikTok ID.
delete from public.accounts where status = 'disconnected' and token_secret_id is null;

create or replace function nobnob_tiktok.begin_oauth(
 p_user_id uuid, p_request_id uuid, p_state_hash text, p_binding_hash text
) returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.config where user_id=p_user_id for update;
 if not found then raise sqlstate 'PT409' using message='Profil usaha belum tersedia.'; end if;
 if p_request_id is null or p_state_hash is null or p_binding_hash is null
   or p_state_hash !~ '^[a-f0-9]{64}$' or p_binding_hash !~ '^[a-f0-9]{64}$' then
   raise sqlstate 'PT422' using message='Permintaan koneksi tidak valid.';
 end if;
 insert into nobnob_tiktok.oauth_requests(user_id,request_id,state_hash,binding_hash,expires_at)
 values(p_user_id,p_request_id,p_state_hash,p_binding_hash,now()+interval '10 minutes')
 on conflict(user_id) do update set request_id=excluded.request_id,state_hash=excluded.state_hash,
 binding_hash=excluded.binding_hash,expires_at=excluded.expires_at,consumed_at=null,recovery=null;
end; $$;

create function nobnob_tiktok.connection_identity(p_account public.accounts)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_array((p_account).id,(p_account).sync_state->>'epoch',(p_account).sync_state->>'version')
$$;

create function nobnob_tiktok.offer_connection(
 p_user_id uuid,p_request_id uuid,p_open_id text,p_display_name text,p_avatar_url text,
 p_expires_at timestamptz,p_envelope jsonb,p_scopes text[]
) returns text language plpgsql security definer set search_path='' as $$
declare source public.accounts%rowtype; destination public.accounts%rowtype;
begin
 perform nobnob_tiktok.validate_envelope(p_envelope);
 if p_open_id is null or btrim(p_open_id)='' or length(p_open_id)>1024
    or p_expires_at is null or p_expires_at<=now()
    or not coalesce(p_scopes @> array['user.info.basic','video.list'],false) then
   raise sqlstate 'PT422' using message='Data koneksi TikTok tidak valid.';
 end if;

 -- Serialize changes in ownership, with no provider work inside the lock.
 perform pg_advisory_xact_lock(27411,1);
 update nobnob_tiktok.oauth_requests set recovery=null
 where recovery is not null and expires_at<=now();
 perform 1 from public.config where user_id=p_user_id for update;
 if not found then raise sqlstate 'PT409' using message='Profil usaha belum tersedia.'; end if;
 perform 1 from nobnob_tiktok.oauth_requests where user_id=p_user_id and request_id=p_request_id
   and consumed_at is not null and expires_at>now() and recovery is null for update;
 if not found then raise sqlstate 'PT409' using message='Permintaan koneksi telah berubah.'; end if;

 select * into source from public.accounts where open_id=p_open_id for update;
 select * into destination from public.accounts where user_id=p_user_id for update;
 if (source.id is null or source.user_id=p_user_id)
    and (destination.id is null or destination.open_id=p_open_id) then
   perform nobnob_tiktok.save_connection(p_user_id,p_request_id,p_open_id,p_display_name,
     p_avatar_url,p_expires_at,p_envelope,p_scopes);
   return 'connected';
 end if;

 update nobnob_tiktok.oauth_requests set
   expires_at=least(now()+interval '5 minutes',p_expires_at),
   recovery=jsonb_build_object('open_id',p_open_id,'display_name',p_display_name,'avatar_url',p_avatar_url,
     'token_expires_at',p_expires_at,'envelope',p_envelope,'scopes',p_scopes,
     'source',nobnob_tiktok.connection_identity(source),'destination',nobnob_tiktok.connection_identity(destination),
     'displaced_name',destination.display_name)
 where user_id=p_user_id;
 return 'recovery_pending';
end; $$;

create function nobnob_tiktok.read_recovery(p_user_id uuid,p_binding_hash text)
returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('id',request_id,'display_name',recovery->>'display_name',
   'displaced_name',recovery->>'displaced_name','replaces_connection',recovery->'destination'->>0 is not null)
 from nobnob_tiktok.oauth_requests
 where user_id=p_user_id and binding_hash=p_binding_hash and recovery is not null and expires_at>now()
$$;

create function nobnob_tiktok.resolve_recovery(
 p_user_id uuid,p_request_id uuid,p_binding_hash text,p_confirm boolean
) returns void language plpgsql security definer set search_path='' as $$
declare pending jsonb; source public.accounts%rowtype; destination public.accounts%rowtype;
begin
 perform pg_advisory_xact_lock(27411,1);
 perform 1 from public.config where user_id=p_user_id for update;
 if not found then raise sqlstate 'PT409' using message='Profil usaha belum tersedia.'; end if;
 select recovery into pending from nobnob_tiktok.oauth_requests
 where user_id=p_user_id and request_id=p_request_id and binding_hash=p_binding_hash
   and expires_at>now() for update;
 if pending is null then raise sqlstate 'PT409' using message='Permintaan pemulihan tidak berlaku.'; end if;

 if p_confirm is true then
   select * into source from public.accounts where open_id=pending->>'open_id' for update;
   select * into destination from public.accounts where user_id=p_user_id for update;
   if nobnob_tiktok.connection_identity(source) is distinct from pending->'source'
      or nobnob_tiktok.connection_identity(destination) is distinct from pending->'destination' then
     raise sqlstate 'PT409' using message='Koneksi TikTok telah berubah.';
   end if;
   delete from public.accounts where id in (source.id,destination.id);
   delete from vault.secrets where id in (source.token_secret_id,destination.token_secret_id);
   delete from nobnob_tiktok.oauth_requests where user_id=source.user_id and user_id<>p_user_id;
   perform nobnob_tiktok.save_connection(p_user_id,p_request_id,pending->>'open_id',pending->>'display_name',
     pending->>'avatar_url',(pending->>'token_expires_at')::timestamptz,pending->'envelope',
     array(select jsonb_array_elements_text(pending->'scopes')));
 else
   delete from nobnob_tiktok.oauth_requests where user_id=p_user_id and request_id=p_request_id;
 end if;
end; $$;

create or replace function nobnob_tiktok.disconnect_encrypted(p_user_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare secret_id uuid;
begin
 perform pg_advisory_xact_lock(27411,1);
 perform 1 from public.config where user_id=p_user_id for update;
 if not found then raise sqlstate 'PT409' using message='Profil usaha belum tersedia.'; end if;
 delete from nobnob_tiktok.oauth_requests where user_id=p_user_id;
 delete from public.accounts where user_id=p_user_id returning token_secret_id into secret_id;
 delete from vault.secrets where id=secret_id;
end; $$;

revoke execute on function nobnob_tiktok.save_connection(uuid,uuid,text,text,text,timestamptz,jsonb,text[])
 from nobnob_tiktok_backend;
revoke all on function nobnob_tiktok.connection_identity(public.accounts),
 nobnob_tiktok.offer_connection(uuid,uuid,text,text,text,timestamptz,jsonb,text[]),
 nobnob_tiktok.read_recovery(uuid,text),nobnob_tiktok.resolve_recovery(uuid,uuid,text,boolean)
 from public,anon,authenticated;
grant execute on function nobnob_tiktok.offer_connection(uuid,uuid,text,text,text,timestamptz,jsonb,text[]),
 nobnob_tiktok.read_recovery(uuid,text),nobnob_tiktok.resolve_recovery(uuid,uuid,text,boolean)
 to nobnob_tiktok_backend;
commit;
