begin;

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

commit;
