-- What three different people have reported is out of sight until a moderator has looked at it. Its
-- writer still sees it, and so do those who judge it. Once it was judged and kept, it stays up: more
-- reports of the same thing reach the moderators and hide nothing.

alter table posts add column held_at timestamptz, add column cleared boolean not null default false;
alter table remarks add column held_at timestamptz, add column cleared boolean not null default false;

create policy held on posts as restrictive for select to sutna_app
  using (held_at is null or author = app.me() or app.wrote(id) or app.is_moderator());
create policy held on remarks as restrictive for select to sutna_app
  using (held_at is null or author = app.me() or app.wrote(id) or app.is_moderator());

create function app.hold_reported() returns trigger
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.kind not in ('post', 'remark') then return null; end if;
  if (select count(distinct reporter) from reports where target = new.target and state = 'open') < 3 then return null; end if;
  update posts set held_at = now() where id = new.target and held_at is null and not cleared;
  update remarks set held_at = now() where id = new.target and held_at is null and not cleared;
  return null;
end $$;
create trigger hold_reported after insert on reports for each row execute function app.hold_reported();

create function app.clear_kept() returns trigger
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update posts set held_at = null, cleared = true where id = new.target;
  update remarks set held_at = null, cleared = true where id = new.target;
  return null;
end $$;
create trigger clear_kept after update of state on reports for each row
  when (old.state = 'open' and new.state = 'kept') execute function app.clear_kept();

create or replace function app.lively_tags(many int) returns table (tag text, people bigint)
  language sql stable security definer set search_path = public, pg_temp as $$
  select t.tag, count(distinct p.author)
  from tags t join posts p on p.id = t.post
  where p.id > app.since(now() - interval '14 days') and p.audience = 'everyone' and p.removed_at is null and p.held_at is null
    and not p.hidden
  group by t.tag having count(distinct p.author) >= 2
  order by 2 desc, 1 limit least(many, 20)
$$;
