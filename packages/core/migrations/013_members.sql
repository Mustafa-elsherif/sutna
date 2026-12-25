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

-- The members, by name, with what a moderator needs and nothing more: no address and no sign-in id.
create function app.members_list(q text, kept text) returns table (card jsonb, moderator boolean, admin boolean, state text,
                                                                 restricted_until timestamptz, removed bigint)
  language sql stable security definer set search_path = public, pg_temp as $$
  select app.card(p.id), p.moderator, p.admin, p.state::text,
         case when p.restricted_until > now() then p.restricted_until end,
         (select count(*) from reports r join posts x on x.id = r.target where r.state = 'removed' and x.author = p.id)
  from people p
  where app.is_moderator() and p.state in ('active', 'suspended')
    and (q = '' or app.light(p.name || ' ' || p.listed_as) like '%' || app.light(q) || '%')
    and case kept
          when 'restricted' then p.state = 'suspended' or p.restricted_until > now()
          when 'moderators' then p.moderator or p.admin
          when 'student' then p.role = 'student'
          when 'faculty' then p.role in ('professor', 'assistant')
          when 'staff' then p.role = 'staff'
          else true
        end
  order by p.name limit 200
$$;

-- Nobody needs the address of a suspended account any more: the list above names who it is.
drop function app.suspended();
