-- A person's own data: take it, or leave with it; and what the administration may know, which is
-- numbers and never names.

create function app.my_blocks() returns table (id uuid, name text)
  language sql stable security definer set search_path = public, pg_temp as
  $$ select p.id, p.name from blocks b join people p on p.id = b.blocked where b.blocker = app.me() order by p.name $$;

create function app.my_account() returns jsonb
  language sql stable security definer set search_path = public, pg_temp as
  $$ select jsonb_build_object('email', email, 'listed_as', listed_as) from people where id = app.me() $$;

-- Everything kept about the person asking, in one document.
create function app.take_out() returns jsonb
  language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'taken_at', now(),
    'person', (select to_jsonb(p) - 'sound' - 'plain' from people p where id = app.me()),
    'projects', (select jsonb_agg(to_jsonb(x)) from projects x where owner = app.me()),
    'thanks_given', (select jsonb_agg(to_jsonb(x)) from thanks x where giver = app.me()),
    'thanks_received', (select jsonb_agg(to_jsonb(x)) from thanks x where taker = app.me()),
    'follows', (select jsonb_agg(to_jsonb(x)) from follows x where app.me() in (follower, followed)),
    'blocks', (select jsonb_agg(to_jsonb(x)) from blocks x where blocker = app.me()),
    'posts', (select jsonb_agg(to_jsonb(x) order by id) from posts x where author = app.me() or app.wrote(id)),
    'remarks', (select jsonb_agg(to_jsonb(x) order by id) from remarks x where author = app.me() or app.wrote(id)),
    'cheers', (select jsonb_agg(to_jsonb(x)) from cheers x where person = app.me()),
    'votes', (select jsonb_agg(to_jsonb(x)) from poll_votes x where person = app.me()),
    'saved', (select jsonb_agg(to_jsonb(x)) from saved x where person = app.me()),
    'rooms', (select jsonb_agg(to_jsonb(x) || jsonb_build_object('name', r.name)) from members x join rooms r on r.id = x.room where person = app.me()),
    'events', (select jsonb_agg(to_jsonb(x) || jsonb_build_object('title', e.title)) from guests x join events e on e.id = x.event where person = app.me()),
    'rides_offered', (select jsonb_agg(to_jsonb(x)) from rides x where driver = app.me()),
    'rides_asked', (select jsonb_agg(to_jsonb(x)) from riders x where person = app.me()),
    'hours', (select jsonb_agg(to_jsonb(x)) from hours x where owner = app.me()),
    'turns', (select jsonb_agg(to_jsonb(x)) from turns x where person = app.me()),
    'moments', (select jsonb_agg(to_jsonb(x)) from moments x where adder = app.me()),
    'letters', (select jsonb_agg(to_jsonb(x) || jsonb_build_object('words', case when opens_on <= current_date then w.words else 'sealed' end))
                from letters x join letter_words w on w.letter = x.id where author = app.me()),
    'messages', (select jsonb_agg(to_jsonb(x) order by id) from messages x where author = app.me()),
    'pictures', (select jsonb_agg(to_jsonb(x)) from pictures x where owner = app.me()),
    'reports', (select jsonb_agg(to_jsonb(x) - 'judge') from reports x where reporter = app.me()),
    'sessions', (select jsonb_agg(to_jsonb(x) - 'token_hash') from sessions x where person = app.me()))
$$;

-- Leaving is leaving: posts, remarks, pictures and the profile are deleted, the hidden ones too.
-- Messages stay with those who received them, without a name. Gives back the pictures whose files
-- are to be deleted.
create function app.leave_sutna() returns setof uuid
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  return query select id from pictures where owner = app.me();
  delete from posts where id in (select item from hidden_authors where person = app.me());
  delete from remarks where id in (select item from hidden_authors where person = app.me());
  -- A room whose owner leaves goes to its longest-serving lead, or else its longest-serving member.
  update members m set part = 'owner' from (
    select distinct on (o.room) o.room, o.person from members o
    where o.state = 'in' and o.person <> app.me()
      and exists (select from members mine where mine.room = o.room and mine.person = app.me() and mine.part = 'owner')
    order by o.room, (o.part = 'lead') desc, o.at
  ) next where m.room = next.room and m.person = next.person;
  delete from people where id = app.me();
end $$;

create function app.numbers() returns jsonb
  language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not app.is_moderator() then raise exception 'no' using errcode = '42501'; end if;
  return jsonb_build_object(
    'people', (select count(*) from people where state = 'active'),
    'roles', (select jsonb_object_agg(role, n) from (select role, count(*) n from people where state = 'active' group by role) r),
    'week', (select count(*) from people where seen_at > now() - interval '7 days'),
    'day', (select count(*) from people where seen_at > now() - interval '1 day'),
    'rooms', (select count(*) from rooms where closed_at is null),
    'moments', (select count(*) from moments where removed_at is null),
    'guests', (select count(*) from guests where came_at is not null),
    'rides', (select coalesce(sum(taken), 0) from rides where off_at is null),
    'turns', (select count(*) from turns),
    'weeks', (
      select jsonb_agg(jsonb_build_object('week', w::date,
        'posts', (select count(*) from posts where id >= app.since(w) and id < app.since(w + interval '7 days')),
        'remarks', (select count(*) from remarks where id >= app.since(w) and id < app.since(w + interval '7 days'))) order by w)
      from generate_series(date_trunc('day', now()) - interval '55 days', now(), interval '7 days') w));
end $$;

create function app.suspended() returns table (id uuid, name text, email text)
  language sql stable security definer set search_path = public, pg_temp as
  $$ select id, name, email from people where state = 'suspended' and app.is_moderator() order by name $$;

create function app.set_role(who uuid, what app.role) returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not coalesce((select admin from people where id = app.me() and state = 'active'), false) then raise exception 'no' using errcode = '42501'; end if;
  update people set role = what where id = who;
  perform app.write_down('set role to ' || what, who, '');
end $$;

-- Pictures that nothing shows: sent and never used, or left behind by what was deleted.
create function app.loose_pictures() returns setof uuid
  language sql security definer set search_path = public, pg_temp as $$
  delete from pictures i
  where uuid_extract_timestamp(i.id) < now() - interval '1 day'
    and not exists (select from people where photo = i.id or cover = i.id)
    and not exists (select from projects where picture = i.id)
    and not exists (select from post_pictures where picture = i.id)
    and not exists (select from rooms where cover = i.id)
    and not exists (select from events where cover = i.id)
    and not exists (select from moments where picture = i.id)
    and not exists (select from letter_words where picture = i.id)
    and not exists (select from messages where picture = i.id)
  returning i.id
$$;
revoke execute on function app.loose_pictures() from public;
