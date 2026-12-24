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
    'mine', case when p.hidden then app.wrote(p.id) else p.author = app.me() end,
    'room', app.room_tag(p.room),
    'kind', p.kind,
    'words', p.words,
    'audience', p.audience,
    'audience_is', p.audience_is,
    'details', p.details,
    'pictures', coalesce((select jsonb_agg(app.picture(i.picture) order by i.place)
                          from post_pictures i where i.post = p.id), '[]'),
    'poll', case when p.poll_ends is not null then app.poll(p) end,
    'settled', p.settled,
    'answer', p.answer,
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
    'mine', case when r.hidden then app.wrote(r.id) else r.author = app.me() end,
    'asker', r.hidden,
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
    'seats', e.seats, 'going', e.going, 'off', e.off_at is not null,
    'tint', e.tint, 'cover', app.picture(e.cover),
    'host', app.card(e.host),
    'room', app.room_tag(e.room),
    'mine', e.host = app.me() or coalesce(app.leads(e.room), false),
    'my_state', g.state,
    'came', g.came_at is not null,
    'faces', coalesce((
      select jsonb_agg(app.card(f.person)) from (
        select o.person from guests o
        where o.event = e.id and o.state = 'going' and app.seen(o.person)
        order by exists (select from follows w where w.follower = app.me() and w.followed = o.person) desc, o.at
        limit 5
      ) f), '[]'))
  from (select) one left join guests g on g.event = e.id and g.person = app.me()
$$;

create function app.ride(which uuid) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', r.id, 'driver', app.card(r.driver), 'mine', r.driver = app.me(),
    'way', r.way, 'area', r.area, 'spot', app.ride_spot(r.id), 'leaves_at', r.leaves_at,
    'seats', r.seats, 'taken', r.taken, 'for_women', r.for_women, 'words', r.words,
    'off', r.off_at is not null,
    'my_state', (select m.state from riders m where m.ride = r.id and m.person = app.me()),
    'riders', case when r.driver = app.me() then coalesce((
      select jsonb_agg(app.card(o.person) || jsonb_build_object('state', o.state, 'words', o.words) order by o.state desc)
      from riders o where o.ride = r.id and app.seen(o.person)), '[]') else '[]' end)
  from rides r where r.id = which
$$;

-- Who took a turn, and about what, is given only to the one who keeps the hours.
create function app.hours(h hours) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', h.id, 'owner', app.card(h.owner), 'mine', h.owner = app.me(),
    'place', h.place, 'words', h.words, 'starts_at', h.starts_at, 'ends_at', h.ends_at, 'minutes', h.minutes,
    'off', h.off_at is not null,
    'my_turn', (select t.n from turns t where t.hour = h.id and t.person = app.me()),
    'turns', (
      select jsonb_agg(jsonb_build_object(
        'at', app.turn_at(h, n), 'taken', n = any (x.taken),
        'by', (select app.card(t.person) || jsonb_build_object('words', t.words)
               from turns t where t.hour = h.id and t.n = s.n and h.owner = app.me())) order by n)
      from generate_series(0, app.turns_in(h) - 1) s(n), (select app.taken(h.id) as taken) x))
$$;

create function app.moment(m moments) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', m.id, 'class_of', m.class_of, 'taken_on', m.taken_on, 'words', m.words,
    'picture', app.picture(m.picture), 'adder', app.card(m.adder), 'mine', coalesce(m.adder = app.me(), false),
    'event', (select jsonb_build_object('id', e.id, 'title', e.title) from events e where e.id = m.event),
    'loves', m.loves,
    'loved', exists (select from moment_loves l where l.moment = m.id and l.person = app.me()))
$$;

create function app.letter(l letters) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', l.id, 'class_of', l.class_of, 'title', l.title, 'opens_on', l.opens_on, 'tint', l.tint,
    'author', app.card(l.author), 'mine', coalesce(l.author = app.me(), false), 'open', l.opens_on <= current_date,
    'words', w.words, 'picture', app.picture(w.picture))
  from (select) one left join letter_words w on w.letter = l.id
$$;

create function app.message(m messages) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', m.id, 'chat', m.chat, 'author', app.card(m.author), 'mine', coalesce(m.author = app.me(), false),
    'words', m.words, 'picture', app.picture(m.picture), 'at', m.at)
$$;

create function app.person(who uuid) returns jsonb language sql stable as $$
  select app.card(p.id) || jsonb_build_object(
    'school', p.school, 'headline', p.headline, 'about', p.about, 'skills', p.skills, 'links', p.links,
    'cover', app.picture(p.cover), 'joined_at', p.joined_at,
    'listed_as', case when p.listed_as <> p.name then p.listed_as else '' end,
    'followers', (select count(*) from follows f where f.followed = p.id),
    'following', (select count(*) from follows f where f.follower = p.id),
    'posts', (select count(*) from posts o where o.author = p.id),
    'i_follow', exists (select from follows f where f.follower = app.me() and f.followed = p.id),
    'follows_me', exists (select from follows f where f.follower = p.id and f.followed = app.me()),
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
      where m.person = p.id and m.state = 'in' and r.door <> 'hidden' and r.closed_at is null), '[]'))
  from people p where p.id = who
$$;
