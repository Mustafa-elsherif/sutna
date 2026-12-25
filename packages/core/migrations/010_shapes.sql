-- How each thing is told to the page: one function for each kind, built in the database, so that
-- twenty posts are one question and not a hundred. They run as the one asking, and what that person
-- may not see is simply not there.

create function app.since(at timestamptz) returns uuid language sql immutable strict parallel safe as
  $$ select (lpad(to_hex(greatest(extract(epoch from at) * 1000, 0)::bigint), 12, '0') || '70008000000000000000')::uuid $$;

create function app.card(who uuid) returns jsonb language sql stable as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'role', p.role, 'program', p.program,
                            'class_of', p.class_of, 'photo', p.photo)
  from people p where p.id = who
$$;

create function app.picture(which uuid) returns jsonb language sql stable as $$
  select jsonb_build_object('id', i.id, 'width', i.width, 'height', i.height, 'tint', i.tint, 'words', i.words)
  from pictures i where i.id = which
$$;

create function app.room_tag(which uuid) returns jsonb language sql stable as $$
  select jsonb_build_object('id', r.id, 'name', r.name, 'tint', r.tint, 'official', r.official)
  from rooms r where r.id = which
$$;

create function app.poll(p posts) returns jsonb language sql stable as $$
  with mine as (select v.place from poll_votes v where v.post = p.id and v.person = app.me()),
       told as (select exists (select from mine) or p.poll_ends <= now() as yes)
  select jsonb_build_object(
    'ends_at', p.poll_ends,
    'mine', (select place from mine),
    'told', (select yes from told),
    'choices', (select jsonb_agg(jsonb_build_object('place', c.place, 'words', c.words,
                  'votes', case when (select yes from told) then c.votes else 0 end) order by c.place)
                from poll_choices c where c.post = p.id))
$$;

create function app.post(p posts) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', p.id,
    'at', uuid_extract_timestamp(p.id),
    'author', app.card(p.author),
    'mine', p.author = app.me(),
    'room', app.room_tag(p.room),
    'kind', p.kind,
    'words', p.words,
    'audience', p.audience,
    'audience_is', p.audience_is,
    'pictures', coalesce((select jsonb_agg(app.picture(i.picture) order by i.place)
                          from post_pictures i where i.post = p.id), '[]'),
    'poll', case when p.poll_ends is not null then app.poll(p) end,
    'answer', p.answer,
    'closed', p.closed or (p.room is null and not app.lets_me(p.author, 'remark')),
    'pinned', p.pinned_at is not null,
    'cheers', p.cheers,
    'kinds', coalesce((select jsonb_agg(k.key order by k.value::int desc, k.key)
                       from jsonb_each_text(p.cheer_kinds) k), '[]'),
    'my_cheer', (select c.kind from cheers c where c.post = p.id and c.person = app.me()),
    'remarks', p.remarks,
    'saved', exists (select from saved s where s.post = p.id and s.person = app.me()),
    'changed', p.changed_at is not null)
$$;

create function app.remark(r remarks) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', r.id,
    'at', uuid_extract_timestamp(r.id),
    'parent', r.parent,
    'author', app.card(r.author),
    'mine', r.author = app.me(),
    'words', r.words,
    'cheers', r.cheers,
    'cheered', exists (select from remark_cheers c where c.remark = r.id and c.person = app.me()),
    'changed', r.changed_at is not null)
$$;

create function app.room_card(r rooms) returns jsonb language sql stable as $$
  select jsonb_build_object('id', r.id, 'name', r.name, 'kind', r.kind, 'tint', r.tint,
                            'official', r.official, 'members', r.members, 'cover', r.cover)
$$;

create function app.room(r rooms) returns jsonb language sql stable as $$
  select app.room_card(r) || jsonb_build_object(
    'about', r.about,
    'door', r.door,
    'only_leads', r.only_leads,
    'closed', r.closed_at is not null,
    'part', case when m.state = 'in' then m.part end,
    'state', m.state,
    'can_write', app.may_write(r.id),
    'leads', coalesce((select jsonb_agg(app.card(l.person) order by l.part desc, l.at)
                       from members l where l.room = r.id and l.part <> 'member' and app.seen(l.person)), '[]'),
    'asking', case when app.leads(r.id) then (select count(*) from members a where a.room = r.id and a.state = 'asked') else 0 end,
    'new_posts', case when m.state = 'in' then (
      select count(*) from (
        select from posts p where p.room = r.id and p.id > app.since(m.seen_at) and p.author is distinct from app.me() limit 21
      ) n) else 0 end)
  from (select) one left join members m on m.room = r.id and m.person = app.me()
$$;

create function app.event(e events) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', e.id, 'title', e.title, 'about', e.about, 'place', e.place,
    'starts_at', e.starts_at, 'ends_at', e.ends_at,
    'going', e.going, 'off', e.off_at is not null,
    'tint', e.tint, 'cover', app.picture(e.cover),
    'host', app.card(e.host),
    'room', app.room_tag(e.room),
    'mine', e.host = app.me() or coalesce(app.leads(e.room), false),
    'my_state', g.state,
    'faces', coalesce((
      select jsonb_agg(app.card(f.person)) from (
        select o.person from guests o
        where o.event = e.id and o.state = 'going' and app.seen(o.person)
        order by exists (select from follows w where w.follower = app.me() and w.followed = o.person) desc, o.at
        limit 5
      ) f), '[]'))
  from (select) one left join guests g on g.event = e.id and g.person = app.me()
$$;

create function app.moment(m moments) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', m.id, 'class_of', m.class_of, 'taken_on', m.taken_on, 'words', m.words,
    'picture', app.picture(m.picture), 'adder', app.card(m.adder), 'mine', coalesce(m.adder = app.me(), false),
    'event', (select jsonb_build_object('id', e.id, 'title', e.title) from events e where e.id = m.event),
    'loves', m.loves,
    'loved', exists (select from moment_loves l where l.moment = m.id and l.person = app.me()))
$$;

-- A post inside a message: enough to know it by, and nothing when the reader may not open it.
create function app.post_tag(which uuid) returns jsonb language sql stable as $$
  select jsonb_build_object('id', p.id, 'author', app.card(p.author), 'words', left(p.words, 160),
    'picture', (select app.picture(i.picture) from post_pictures i where i.post = p.id order by i.place limit 1))
  from posts p where p.id = which
$$;

create function app.story(s stories) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', s.id, 'at', uuid_extract_timestamp(s.id), 'author', app.card(s.author), 'mine', s.author = app.me(),
    'picture', app.picture(s.picture), 'words', s.words, 'tint', s.tint, 'audience', s.audience, 'ends_at', s.ends_at,
    'seen', s.author = app.me() or exists (select from story_views v where v.story = s.id and v.person = app.me()),
    'loved', exists (select from story_views v where v.story = s.id and v.person = app.me() and v.loved),
    'views', case when s.author = app.me() then s.views end,
    'loves', case when s.author = app.me() then s.loves end)
$$;

create function app.message(m messages) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', m.id, 'chat', m.chat, 'author', app.card(m.author), 'mine', coalesce(m.author = app.me(), false),
    'words', m.words, 'picture', app.picture(m.picture), 'at', m.at,
    'post', app.post_tag(m.post),
    'story', (select jsonb_build_object('id', s.id, 'words', left(s.words, 80), 'tint', s.tint, 'picture', app.picture(s.picture))
              from stories s where s.id = m.story),
    'answers', (select jsonb_build_object('id', a.id, 'mine', a.author = app.me(), 'words', left(a.words, 120), 'picture', a.picture is not null)
                from messages a where a.id = m.answers),
    'hearts', (select count(*) from message_hearts h where h.message = m.id),
    'hearted', exists (select from message_hearts h where h.message = m.id and h.person = app.me()))
$$;

create function app.person(who uuid) returns jsonb language sql stable as $$
  select app.card(p.id) || jsonb_build_object(
    'school', p.school, 'headline', p.headline, 'about', p.about, 'skills', p.skills, 'links', p.links,
    'cover', app.picture(p.cover), 'joined_at', p.joined_at,
    'listed_as', case when p.listed_as <> p.name then p.listed_as else '' end,
    'followers', (select count(*) from follows f where f.followed = p.id),
    'following', (select count(*) from follows f where f.follower = p.id),
    'posts', (select count(*) from posts o where o.author = p.id and o.room is null),
    'i_follow', exists (select from follows f where f.follower = app.me() and f.followed = p.id),
    'follows_me', exists (select from follows f where f.follower = p.id and f.followed = app.me()),
    'private', p.private,
    'open', app.open_to_me(p.id),
    'asked', exists (select from follow_asks a where a.asker = app.me() and a.asked = p.id),
    'asks_me', exists (select from follow_asks a where a.asker = p.id and a.asked = app.me()),
    'muted', exists (select from mutes m where m.person = app.me() and m.muted = p.id),
    'close', exists (select from close_friends c where c.person = app.me() and c.friend = p.id),
    'takes_messages', app.lets_me(p.id, 'message'),
    'story', (select case when bool_and(exists (select from story_views v where v.story = s.id and v.person = app.me())) then 'seen' else 'new' end
              from stories s where s.author = p.id and s.ends_at > now() having count(*) > 0),
    'highlights', coalesce((
      select jsonb_agg(jsonb_build_object('id', h.id, 'title', h.title,
               'cover', (select case when s.picture is null then jsonb_build_object('tint', s.tint) else app.picture(s.picture) end
                         from highlighted k join stories s on s.id = k.story where k.highlight = h.id order by s.id limit 1)) order by h.id)
      from highlights h where h.owner = p.id and exists (select from highlighted k where k.highlight = h.id)), '[]'),
    'projects', coalesce((
      select jsonb_agg(jsonb_build_object('id', j.id, 'title', j.title, 'about', j.about, 'link', j.link,
               'picture', app.picture(j.picture), 'year', j.year,
               'mates', coalesce((select jsonb_agg(app.card(mate)) from unnest(j.mates) mate where app.seen(mate)), '[]'))
             order by j.year desc, j.id desc)
      from projects j where j.owner = p.id), '[]'),
    'thanks', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'giver', app.card(t.giver), 'words', t.words, 'skill', t.skill,
               'at', uuid_extract_timestamp(t.id)) order by t.id desc)
      from thanks t where t.taker = p.id), '[]'),
    'rooms', coalesce((
      select jsonb_agg(app.room_card(r) order by r.official desc, r.members desc)
      from members m join rooms r on r.id = m.room
      where m.person = p.id and m.state = 'in' and r.closed_at is null), '[]'))
  from people p where p.id = who
$$;
