begin;

create schema nobnob_reminders;
do $$
begin
 if not exists (select 1 from pg_roles where rolname='nobnob_reminder_backend') then
   create role nobnob_reminder_backend nologin nosuperuser nocreatedb nocreaterole nobypassrls;
 end if;
end $$;
revoke all on schema nobnob_reminders from public;
grant usage on schema nobnob_reminders to nobnob_reminder_backend;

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
 kind text not null check (kind in ('advance','due')),
 lease_id uuid not null,
 lease_until timestamptz not null,
 sent_at timestamptz,
 primary key (version, device_id, kind)
);

create function nobnob_reminders.sync_post() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and new.scheduled_at is not distinct from old.scheduled_at
    and new.status is not distinct from old.status then
   return new;
 end if;
 if new.status='scheduled' and new.scheduled_at>now() then
   insert into nobnob_reminders.jobs(post_id,user_id,scheduled_at)
   values (new.id,new.user_id,new.scheduled_at)
   on conflict(post_id) do update set version=gen_random_uuid(),scheduled_at=excluded.scheduled_at,
     run_id=null,start_lease=null,start_until=null;
 else
   delete from nobnob_reminders.jobs where post_id=new.id;
 end if;
 return new;
end $$;
create trigger sync_upload_reminders after insert or update of status,scheduled_at on public.posts
 for each row execute function nobnob_reminders.sync_post();

insert into nobnob_reminders.jobs(post_id,user_id,scheduled_at)
 select id,user_id,scheduled_at from public.posts where status='scheduled' and scheduled_at>now();

create function nobnob_reminders.settings(p_user uuid,p_device uuid) returns jsonb
language sql security definer set search_path='' as $$
 select jsonb_build_object(
   'enabled',coalesce((select enabled from nobnob_reminders.preferences where user_id=p_user),false),
   'device_enabled',exists(select from nobnob_reminders.devices where id=p_device and user_id=p_user),
   'pending',exists(select from nobnob_reminders.jobs where user_id=p_user and scheduled_at>now() and run_id is null))
$$;

create function nobnob_reminders.enable(p_user uuid,p_subscription jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 insert into nobnob_reminders.preferences(user_id,enabled) values(p_user,true)
 on conflict(user_id) do update set enabled=true;
 insert into nobnob_reminders.devices(user_id,endpoint,subscription)
 values(p_user,p_subscription->>'endpoint',p_subscription)
 on conflict(endpoint) do update set user_id=excluded.user_id,subscription=excluded.subscription,
   id=nobnob_reminders.devices.id
 returning id into result;
 return result;
end $$;

create function nobnob_reminders.disable(p_user uuid,p_device uuid,p_all boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if p_all then
   update nobnob_reminders.preferences set enabled=false where user_id=p_user;
   delete from nobnob_reminders.devices where user_id=p_user;
 else
   delete from nobnob_reminders.devices where user_id=p_user and id=p_device;
 end if;
end $$;

create function nobnob_reminders.claim_jobs(p_user uuid,p_lease uuid)
returns table(post_id uuid,version uuid)
language sql security definer set search_path='' as $$
 update nobnob_reminders.jobs j
 set start_lease=p_lease,start_until=now()+interval '2 minutes'
 where j.post_id in (
   select q.post_id from nobnob_reminders.jobs q
   join nobnob_reminders.preferences p on p.user_id=q.user_id and p.enabled
   where q.user_id=p_user and q.run_id is null and q.scheduled_at>now()
     and (q.start_until is null or q.start_until<=now())
     and exists(select from nobnob_reminders.devices d where d.user_id=q.user_id)
   order by q.scheduled_at limit 25 for update of q skip locked
 ) returning j.post_id,j.version
$$;

create function nobnob_reminders.finish_start(p_post uuid,p_version uuid,p_lease uuid,p_run text)
returns void language sql security definer set search_path='' as $$
 update nobnob_reminders.jobs set run_id=p_run,start_lease=null,start_until=null
 where post_id=p_post and version=p_version and start_lease=p_lease
$$;

create function nobnob_reminders.get_schedule(p_post uuid,p_version uuid)
returns timestamptz language sql security definer set search_path='' as $$
 select j.scheduled_at from nobnob_reminders.jobs j
 join public.posts p on p.id=j.post_id and p.status='scheduled' and p.scheduled_at=j.scheduled_at and p.user_id=j.user_id
 where j.post_id=p_post and j.version=p_version
$$;

create function nobnob_reminders.claim_delivery(p_post uuid,p_version uuid,p_kind text,p_lease uuid)
returns table(device_id uuid, subscription jsonb)
language sql security definer set search_path='' as $$
 with claimed as (
   insert into nobnob_reminders.deliveries(version,post_id,device_id,kind,lease_id,lease_until)
   select j.version,j.post_id,d.id,p_kind,p_lease,now()+interval '90 seconds'
   from nobnob_reminders.jobs j
   join public.posts p on p.id=j.post_id and p.status='scheduled' and p.scheduled_at=j.scheduled_at and p.user_id=j.user_id
   join nobnob_reminders.preferences s on s.user_id=j.user_id and s.enabled
   join nobnob_reminders.devices d on d.user_id=j.user_id
   where j.post_id=p_post and j.version=p_version
     and ((p_kind='advance' and now()>=j.scheduled_at-interval '10 minutes' and now()<j.scheduled_at)
       or (p_kind='due' and now()>=j.scheduled_at and now()<j.scheduled_at+interval '2 minutes'))
   on conflict(version,device_id,kind) do update
   set lease_id=excluded.lease_id,lease_until=excluded.lease_until
   where nobnob_reminders.deliveries.sent_at is null and nobnob_reminders.deliveries.lease_until<=now()
   returning nobnob_reminders.deliveries.device_id
 )
 select d.id,d.subscription from claimed c join nobnob_reminders.devices d on d.id=c.device_id
$$;

create function nobnob_reminders.finish_delivery(p_version uuid,p_device uuid,p_kind text,p_lease uuid,p_outcome text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_outcome='expired' then
   delete from nobnob_reminders.devices d using nobnob_reminders.deliveries x,nobnob_reminders.jobs j
   where d.id=p_device and x.device_id=d.id and x.version=p_version and x.kind=p_kind
     and x.lease_id=p_lease and j.post_id=x.post_id and j.version=x.version and j.user_id=d.user_id;
 else
   update nobnob_reminders.deliveries set
     sent_at=case when p_outcome='retry' then null else now() end,
     lease_until=now()
   where version=p_version and device_id=p_device and kind=p_kind and lease_id=p_lease;
 end if;
end $$;

revoke all on all functions in schema nobnob_reminders from public, anon, authenticated;
grant execute on function
 nobnob_reminders.settings(uuid,uuid),nobnob_reminders.enable(uuid,jsonb),
 nobnob_reminders.disable(uuid,uuid,boolean),nobnob_reminders.claim_jobs(uuid,uuid),
 nobnob_reminders.finish_start(uuid,uuid,uuid,text),nobnob_reminders.get_schedule(uuid,uuid),
 nobnob_reminders.claim_delivery(uuid,uuid,text,uuid),
 nobnob_reminders.finish_delivery(uuid,uuid,text,uuid,text)
 to nobnob_reminder_backend;

commit;
