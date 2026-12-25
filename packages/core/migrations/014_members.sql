-- What moderators see of the members and may do about one who does not keep to the rules: stop their
-- writing for some days, or suspend the account. Each asks for a reason and is written in the book.

alter table people add column restricted_until timestamptz;

-- Whoever is restricted may read and answer to reports, and writes nothing until the day comes.
create or replace function app.active() returns boolean
  language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select from people where id = app.me() and state = 'active' and (restricted_until is null or restricted_until < now()))
$$;

create function app.above(who uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select coalesce((select moderator or admin from people where id = who), false) $$;

create function app.restrict(who uuid, days int, why text) returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not app.is_moderator() or who = app.me() or app.above(who) then raise exception 'no' using errcode = '42501'; end if;
  if days not between 0 and 30 then raise exception 'no' using errcode = '22023'; end if;
  update people set restricted_until = case when days = 0 then null else now() + make_interval(days => days) end
    where id = who and state = 'active';
  if not found then raise exception 'nobody' using errcode = 'P0002'; end if;
  perform app.write_down(case when days = 0 then 'lifted restriction' else 'restricted person' end, who, why);
end $$;

create function app.suspend(who uuid, why text) returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not app.is_moderator() or who = app.me() or app.above(who) then raise exception 'no' using errcode = '42501'; end if;
  update people set state = 'suspended' where id = who and state = 'active';
  if not found then raise exception 'nobody' using errcode = 'P0002'; end if;
  delete from sessions where person = who;
  perform app.write_down('removed person', who, why);
end $$;

-- Something that a person tried to send was refused. Counted, and not kept.
create function app.count_refusal(who uuid) returns void
  language sql security definer set search_path = public, pg_temp as
  $$ insert into refusals (person) values (who) on conflict (person, day) do update set many = refusals.many + 1 $$;
revoke execute on function app.count_refusal(uuid) from public;

-- Who somebody really is: the name and the address in the university's directory. Only moderators are
-- told, so that a report can lead to a person, and the first look of each day is written in the book.
create function app.identity(who uuid) returns jsonb
  language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('email', p.email, 'listed_as', case when p.listed_as = '' then p.name else p.listed_as end,
    'removed', (select count(distinct r.target) from reports r where r.state = 'removed' and r.target in (
       select id from posts where author = p.id union all select id from remarks where author = p.id union all select id from stories where author = p.id)),
    'refused', (select coalesce(sum(many), 0) from refusals f where f.person = p.id and f.day > current_date - 30))
  from people p where p.id = who and app.is_moderator()
$$;

-- Who is behind what was reported, for those who have to judge it.
create function app.accused(what text, target uuid) returns jsonb
  language sql stable security definer set search_path = public, pg_temp as $$
  select app.card(who) || app.identity(who) from (select case what
    when 'person' then target
    when 'post' then (select author from posts where id = target)
    when 'remark' then (select author from remarks where id = target)
    when 'story' then (select author from stories where id = target)
    when 'message' then (select author from messages where id = target)
    when 'event' then (select host from events where id = target)
    when 'room' then (select founder from rooms where id = target)
    when 'moment' then (select adder from moments where id = target)
  end) t(who) where app.is_moderator()
$$;

create function app.looked_up() returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not app.is_moderator() then raise exception 'no' using errcode = '42501'; end if;
  if exists (select from book where actor = app.me() and action = 'looked up members' and at > date_trunc('day', now())) then return; end if;
  perform app.write_down('looked up members', null, '');
end $$;

create function app.members_list(q text, kept text) returns table (card jsonb, moderator boolean, admin boolean, state text,
                                                                 restricted_until timestamptz, identity jsonb, joined_at timestamptz, seen_at timestamptz)
  language sql stable security definer set search_path = public, pg_temp as $$
  select app.card(p.id), p.moderator, p.admin, p.state::text,
         case when p.restricted_until > now() then p.restricted_until end,
         app.identity(p.id), p.joined_at, p.seen_at
  from people p
  where app.is_moderator() and p.state in ('active', 'suspended')
    and (q = '' or app.light(p.name || ' ' || p.listed_as) like '%' || app.light(q) || '%'
         or p.email like '%' || replace(replace(lower(q), '%', ''), '_', '\_') || '%')
    and case kept
          when 'restricted' then p.state = 'suspended' or p.restricted_until > now()
          when 'moderators' then p.moderator or p.admin
          when 'refused' then exists (select from refusals f where f.person = p.id and f.day > current_date - 30)
          when 'student' then p.role = 'student'
          when 'faculty' then p.role in ('professor', 'assistant')
          when 'staff' then p.role = 'staff'
          else true
        end
  order by p.name limit 200
$$;
