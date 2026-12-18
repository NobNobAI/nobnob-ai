begin;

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

commit;
