-- Finding. The words are matched as the owner of the tables, so that the indexes are used and the
-- policies are not run on every row; each match then passes the same rules as everything else.

-- Letters and digits only, each word a beginning: what to_tsquery can take from anybody's hands.
create function app.query(words text) returns tsquery language sql immutable strict parallel safe as $$
  select to_tsquery('simple', coalesce(string_agg(w || ':*', ' & '), ''))
  from regexp_split_to_table(regexp_replace(app.light(words), '[^[:alnum:]]+', ' ', 'g'), ' ') w
  where w <> ''
$$;

create function app.find_people(words text, many int) returns table (id uuid)
  language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  typed text[] := array(select w from regexp_split_to_table(regexp_replace(app.plain(words), '[%_\\]', '', 'g'), '\s+') w where w <> '');
  heard text[] := array(select w from regexp_split_to_table(app.sound(words), '\|') w where length(w) >= 2);
  whole text := replace(app.sound(words), '|', '');
begin
  if cardinality(typed) = 0 then return; end if;
  return query
    select p.id
    from people p,
      lateral (select
        not exists (select from unnest(typed) w where p.plain not like '% ' || w || '%') as begins,
        not exists (select from unnest(typed) w where p.plain not like '%' || w || '%') as holds,
        cardinality(heard) >= cardinality(typed)
          and not exists (
            -- Two consonants begin too many names, so they have to be the whole of one.
            select from unnest(heard) w where p.sound || '|' not like '%|' || w || case when length(w) = 2 then '|' else '' end || '%'
          ) as sounds,
        length(whole) >= 4 and replace(p.sound, '|', '') like '%' || whole || '%' as runs
      ) m
    where p.state = 'active' and (m.begins or m.holds or m.sounds or m.runs) and app.seen(p.id)
    order by m.begins desc, m.holds desc,
      exists (select from follows f where f.follower = app.me() and f.followed = p.id) desc,
      p.program is not distinct from app.my('program') desc,
      p.name
    limit least(many, 50);
end $$;

create function app.find_posts(words text, before uuid) returns table (id uuid)
  language sql stable security definer set search_path = public, pg_temp as $$
  select p.id from posts p
  where to_tsvector('simple', app.light(p.words)) @@ app.query(find_posts.words)
    and (find_posts.before is null or p.id < find_posts.before) and p.removed_at is null
  order by p.id desc limit 300
$$;

-- What the university has been talking about: the words behind # that the most people used in two
-- weeks, counting only what was written to everyone.
create function app.lively_tags(many int) returns table (tag text, people bigint)
  language sql stable security definer set search_path = public, pg_temp as $$
  select t.tag, count(distinct p.author)
  from tags t join posts p on p.id = t.post
  where p.id > app.since(now() - interval '14 days') and p.audience = 'everyone' and p.removed_at is null
    and not exists (select from people a where a.id = p.author and a.private)
  group by t.tag having count(distinct p.author) >= 2
  order by 2 desc, 1 limit least(many, 20)
$$;

-- People one may know: the same program and class first, then who shares the most rooms.
create function app.suggest_people(many int) returns table (id uuid)
  language sql stable security definer set search_path = public, pg_temp as $$
  select p.id
  from people p
  left join lateral (
    select count(*) as n from members a join members b on b.room = a.room and b.person = p.id and b.state = 'in'
    where a.person = app.me() and a.state = 'in'
  ) shared on true
  where p.state = 'active' and p.id <> app.me() and not app.apart(p.id)
    and not exists (select from follows f where f.follower = app.me() and f.followed = p.id)
    and (shared.n > 0 or p.program = app.my('program') or p.school = app.my('school'))
  order by (p.program = app.my('program') and p.class_of::text = app.my('class')) desc nulls last, shared.n desc, p.id desc
  limit least(many, 30)
$$;
