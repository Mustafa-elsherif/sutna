-- What three different people have reported is out of sight until a moderator has looked at it. Its
-- writer still sees it, and so do those who judge it. Once it was judged and kept, it stays up: more
-- reports of the same thing reach the moderators and hide nothing.

alter table posts add column held_at timestamptz, add column cleared boolean not null default false;
alter table remarks add column held_at timestamptz, add column cleared boolean not null default false;

create policy held on posts as restrictive for select to sutna_app
  using (held_at is null or author = app.me() or app.is_moderator());
create policy held on remarks as restrictive for select to sutna_app
  using (held_at is null or author = app.me() or app.is_moderator());
create policy held on stories as restrictive for select to sutna_app
  using (held_at is null or author = app.me() or app.is_moderator());

create function app.hold_reported() returns trigger
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.kind not in ('post', 'remark', 'story') then return null; end if;
  if (select count(distinct reporter) from reports where target = new.target and state = 'open') < 3 then return null; end if;
  update posts set held_at = now() where id = new.target and held_at is null and not cleared;
  update remarks set held_at = now() where id = new.target and held_at is null and not cleared;
  update stories set held_at = now() where id = new.target and held_at is null and not cleared;
  return null;
end $$;
create trigger hold_reported after insert on reports for each row execute function app.hold_reported();

create function app.clear_kept() returns trigger
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update posts set held_at = null, cleared = true where id = new.target;
  update remarks set held_at = null, cleared = true where id = new.target;
  update stories set held_at = null, cleared = true where id = new.target;
  return null;
end $$;
create trigger clear_kept after update of state on reports for each row
  when (old.state = 'open' and new.state = 'kept') execute function app.clear_kept();

create or replace function app.lively_tags(many int) returns table (tag text, people bigint)
  language sql stable security definer set search_path = public, pg_temp as $$
  select t.tag, count(distinct p.author)
  from tags t join posts p on p.id = t.post
  where p.id > app.since(now() - interval '14 days') and p.audience = 'everyone' and p.removed_at is null and p.held_at is null
    and not exists (select from people a where a.id = p.author and a.private)
  group by t.tag having count(distinct p.author) >= 2
  order by 2 desc, 1 limit least(many, 20)
$$;

-- What to look at when one is looking for nothing: pictures that were put before everyone in the last
-- thirty days. A post counts for the people it moved, less with each hour that passes, and nothing
-- that is known about the one who looks changes the order.
create function app.explore(many int) returns table (id uuid)
  language sql stable security definer set search_path = public, pg_temp as $$
  select p.id
  from posts p join people a on a.id = p.author
  where p.audience = 'everyone' and p.room is null and p.removed_at is null and p.held_at is null
    and p.id > app.since(now() - interval '30 days')
    and a.state = 'active' and not a.private and a.id <> app.me() and not app.apart(a.id)
    and not exists (select from mutes m where m.person = app.me() and m.muted = a.id)
    and exists (select from post_pictures i where i.post = p.id)
  order by (1 + p.cheers + 2 * p.remarks) / power(extract(epoch from now() - uuid_extract_timestamp(p.id)) / 3600 + 12, 1.2) desc
  limit least(many, 60)
$$;
