-- Reports, what moderators may do about them, and a book of what they did that cannot be quietly
-- rewritten.

create table reports (
  id          uuid primary key default uuidv7(),
  reporter    uuid references people on delete set null default app.me(),
  kind        text not null check (kind in ('post', 'remark', 'person', 'message', 'event', 'ride', 'room', 'moment', 'letter')),
  target      uuid not null,
  reason      text not null check (reason in ('harassment', 'hate', 'sexual', 'violence', 'self-harm', 'privacy', 'spam', 'false', 'other')),
  words       text not null default '' check (char_length(words) <= 1000),
  copy        text not null default '',  -- what was said, kept in case it is deleted
  state       text not null default 'open' check (state in ('open', 'kept', 'removed')),
  judge       uuid references people on delete set null,
  judged_at   timestamptz,
  note        text not null default ''
);
create unique index reports_once on reports (reporter, target) where state = 'open';
create index reports_open on reports (state, id);

create table book (
  n           bigint generated always as identity primary key,
  at          timestamptz not null default clock_timestamp(),
  actor       uuid,
  action      text not null,
  target      uuid,
  words       text not null default '',
  before      bytea not null,
  hash        bytea not null
);

create table openings (
  item        uuid primary key,
  asked_by    uuid not null references people,
  reason      text not null check (char_length(reason) between 10 and 1000),
  agreed_by   uuid references people,
  check (agreed_by <> asked_by)
);

alter table reports enable row level security;
alter table book enable row level security;
alter table openings enable row level security;

grant select, insert (kind, target, reason, words) on reports to sutna_app;
create policy see on reports for select to sutna_app using (reporter = app.me() or app.is_moderator());
create policy report on reports for insert to sutna_app with check (reporter = app.me());
grant select on book to sutna_app;
create policy read on book for select to sutna_app using (app.is_moderator());
grant select on openings to sutna_app;
create policy read on openings for select to sutna_app using (app.is_moderator());

create function app.line_hash(before bytea, at timestamptz, actor uuid, action text, target uuid, words text) returns bytea
  language sql immutable as $$
  select sha256(before || convert_to(
    concat_ws('|', extract(epoch from at)::text, coalesce(actor::text, ''), action, coalesce(target::text, ''), words), 'UTF8'))
$$;

create function app.write_down(what text, whom uuid, w text) returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
declare
  last bytea;
  now_ timestamptz := clock_timestamp();
begin
  perform pg_advisory_xact_lock(7001);
  select hash into last from book order by n desc limit 1;
  last := coalesce(last, '\x00'::bytea);
  insert into book (at, actor, action, target, words, before, hash)
    values (now_, app.me(), what, whom, w, last, app.line_hash(last, now_, app.me(), what, whom, w));
end $$;
revoke execute on function app.write_down(text, uuid, text) from public;

-- The first line that was changed or whose neighbour was taken out, or null when the book is whole.
create function app.broken_line() returns bigint
  language sql stable security definer set search_path = public, pg_temp as $$
  select min(n) from (
    select n, hash = app.line_hash(before, at, actor, action, target, words) as whole,
           before = coalesce(lag(hash) over (order by n), '\x00'::bytea) as joined
    from book
  ) b where not whole or not joined
$$;

-- A copy of what is reported is taken at that moment, and only from what the reporter can see.
create function app.copy_reported() returns trigger language plpgsql as $$
begin
  new.copy := coalesce(case new.kind
    when 'post' then (select words from posts where id = new.target)
    when 'remark' then (select words from remarks where id = new.target)
    when 'message' then (select words from messages where id = new.target)
    when 'person' then (select name || E'\n' || headline || E'\n' || about from people where id = new.target)
    when 'event' then (select title || E'\n' || about from events where id = new.target)
    when 'ride' then (select area || E'\n' || words from rides where id = new.target)
    when 'room' then (select name || E'\n' || about from rooms where id = new.target)
    when 'moment' then (select 'picture ' || picture || E'\n' || words from moments where id = new.target)
    when 'letter' then (select title from letters where id = new.target)
  end, '');
  if new.copy = '' and new.kind not in ('post', 'message') then
    raise exception 'nothing there' using errcode = 'P0002';
  end if;
  return new;
end $$;
create trigger copy_reported before insert on reports for each row execute function app.copy_reported();

create function app.judge(report uuid, remove boolean, why text) returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r reports;
  writer uuid;
begin
  if not app.is_moderator() then raise exception 'no' using errcode = '42501'; end if;
  select * into r from reports where id = report and state = 'open' for update;
  if r is null then raise exception 'no such report' using errcode = 'P0002'; end if;
  if remove then
    writer := case r.kind
      when 'post' then app.writer_of(r.target)
      when 'remark' then app.writer_of(r.target)
      when 'event' then (select host from events where id = r.target)
      when 'ride' then (select driver from rides where id = r.target)
      when 'room' then (select founder from rooms where id = r.target)
      when 'moment' then (select adder from moments where id = r.target)
      when 'letter' then (select author from letters where id = r.target)
    end;
    if writer is not null then
      insert into notices (person, kind, words) values (writer, 'removed', left(r.copy, 100));
    end if;
    case r.kind
      when 'post' then update posts set removed_at = now() where id = r.target;
      when 'remark' then update remarks set removed_at = now() where id = r.target;
      when 'message' then delete from messages where id = r.target;
      when 'event' then update events set removed_at = now() where id = r.target;
      when 'ride' then update rides set off_at = now() where id = r.target;
      when 'room' then update rooms set closed_at = now() where id = r.target;
      when 'moment' then update moments set removed_at = now() where id = r.target;
      when 'letter' then update letters set removed_at = now() where id = r.target;
      when 'person' then
        if (select moderator or admin from people where id = r.target) then raise exception 'ask an administrator' using errcode = '42501'; end if;
        update people set state = 'suspended' where id = r.target;
        delete from sessions where person = r.target;
    end case;
  end if;
  update reports set state = case when remove then 'removed' else 'kept' end, judge = app.me(), judged_at = now(), note = why
    where target = r.target and state = 'open';
  perform app.write_down(case when remove then 'removed ' else 'kept ' end || r.kind, r.target, why);
end $$;

create function app.let_back(who uuid, why text) returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not app.is_moderator() then raise exception 'no' using errcode = '42501'; end if;
  update people set state = 'active' where id = who and state = 'suspended';
  perform app.write_down('let back', who, why);
end $$;

-- The name behind a hidden question is opened only by two moderators, one asking and another
-- agreeing, and both are written down.
create function app.ask_opening(what uuid, why text) returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not app.is_moderator() then raise exception 'no' using errcode = '42501'; end if;
  if not exists (select from hidden_authors where item = what) then raise exception 'nothing hidden' using errcode = 'P0002'; end if;
  insert into openings (item, asked_by, reason) values (what, app.me(), why);
  perform app.write_down('asked to open', what, why);
end $$;

create function app.open_hidden(what uuid) returns uuid
  language plpgsql security definer set search_path = public, pg_temp as $$
declare o openings;
begin
  if not app.is_moderator() then raise exception 'no' using errcode = '42501'; end if;
  select * into o from openings where item = what for update;
  if o is null then raise exception 'nobody asked' using errcode = 'P0002'; end if;
  if o.agreed_by is null then
    if o.asked_by = app.me() then raise exception 'another moderator has to agree' using errcode = '42501'; end if;
    update openings set agreed_by = app.me() where item = what;
    perform app.write_down('agreed to open', what, '');
  else
    perform app.write_down('read a hidden name', what, '');
  end if;
  return (select person from hidden_authors where item = what);
end $$;

create function app.make_moderator(who uuid, yes boolean) returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not coalesce((select admin from people where id = app.me() and state = 'active'), false) then raise exception 'no' using errcode = '42501'; end if;
  update people set moderator = yes where id = who;
  perform app.write_down(case when yes then 'made moderator' else 'no longer moderator' end, who, '');
end $$;

create function app.make_official(r uuid, yes boolean) returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not coalesce((select admin from people where id = app.me() and state = 'active'), false) then raise exception 'no' using errcode = '42501'; end if;
  update rooms set official = yes where id = r;
  perform app.write_down(case when yes then 'made official' else 'no longer official' end, r, '');
end $$;

-- What is no longer needed is not kept. Run once a day by the server.
create function app.sweep() returns void language sql security definer set search_path = public, pg_temp as $$
  delete from sessions where ends_at < now();
  delete from arrivals where ends_at < now();
  delete from posts where removed_at < now() - interval '90 days';
  delete from remarks where removed_at < now() - interval '90 days';
  delete from rides where leaves_at < now() - interval '30 days';
  delete from hours where ends_at < now() - interval '30 days';
  delete from notices where uuid_extract_timestamp(id) < now() - interval '120 days';
  delete from reports where state <> 'open' and judged_at < now() - interval '1 year';
$$;
revoke execute on function app.sweep() from public;
