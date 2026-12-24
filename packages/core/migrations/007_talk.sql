-- Private conversations, and the notices that call a person back.

create table chats (
  id          uuid primary key default uuidv7(),
  pair        text unique,  -- the two people of a direct chat, in order; empty for a circle
  title       text check (char_length(title) between 1 and 60),
  last_at     timestamptz not null default now(),
  check ((pair is null) <> (title is null))
);
create table talkers (
  chat        uuid not null references chats on delete cascade,
  person      uuid not null references people on delete cascade,
  known       boolean not null default true,  -- false: a first message from someone one does not follow
  hushed      boolean not null default false,
  read_at     timestamptz not null default '-infinity',
  since       timestamptz not null default now(),
  primary key (chat, person)
);
create index talkers_person on talkers (person, chat);

create table messages (
  id          uuid primary key default uuidv7(),
  chat        uuid not null references chats on delete cascade,
  author      uuid references people on delete set null default app.me(),
  words       text not null default '' check (char_length(words) <= 4000),
  picture     uuid references pictures on delete set null,
  at          timestamptz not null default clock_timestamp(),
  check (words <> '' or picture is not null)
);
create index messages_chat on messages (chat, id desc);

create function app.talks(c uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select exists (select from talkers where chat = c and person = app.me()) $$;

-- In a chat of two, a block closes it for both. A circle goes on.
create function app.chat_open(c uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as $$
  select not exists (
    select from chats join talkers t on t.chat = chats.id
    where chats.id = c and pair is not null and t.person <> app.me() and app.apart(t.person)
  )
$$;

alter table chats enable row level security;
alter table talkers enable row level security;
alter table messages enable row level security;

grant select, update (title) on chats to sutna_app;
create policy see on chats for select to sutna_app using (app.talks(id));
create policy name on chats for update to sutna_app using (app.talks(id) and pair is null) with check (pair is null);

grant select, update (known, hushed, read_at), delete on talkers to sutna_app;
create policy see on talkers for select to sutna_app using (app.talks(chat));
create policy own on talkers for update to sutna_app using (person = app.me()) with check (person = app.me());
create policy leave on talkers for delete to sutna_app
  using (person = app.me() and exists (select from chats c where c.id = chat and c.pair is null));

grant select, insert (id, chat, words, picture), delete on messages to sutna_app;
create policy see on messages for select to sutna_app
  using (app.talks(chat) and (author is null or app.seen(author)));
create policy say on messages for insert to sutna_app with check (
  author = app.me() and app.active() and app.talks(chat) and app.chat_open(chat)
  and (picture is null or app.my_picture(picture)));
create policy unsay on messages for delete to sutna_app using (author = app.me());

create function app.open_chat(other uuid) returns uuid
  language plpgsql security definer set search_path = public, pg_temp as $$
declare
  two text := least(app.me()::text, other::text) || ' ' || greatest(app.me()::text, other::text);
  c uuid;
begin
  if other = app.me() or not app.active() or not app.seen(other) then
    raise exception 'no' using errcode = '42501';
  end if;
  insert into chats (pair) values (two) on conflict (pair) do nothing returning id into c;
  if c is null then return (select id from chats where pair = two); end if;
  insert into talkers (chat, person, known) values
    (c, app.me(), true),
    (c, other, exists (select from follows where follower = other and followed = app.me()));
  return c;
end $$;

create function app.open_circle(named text, others uuid[]) returns uuid
  language plpgsql security definer set search_path = public, pg_temp as $$
declare c uuid;
begin
  if not app.active() or cardinality(others) not between 1 and 49 then raise exception 'no' using errcode = '42501'; end if;
  insert into chats (title) values (named) returning id into c;
  insert into talkers (chat, person, known)
    select c, p.id, p.id = app.me() or exists (select from follows where follower = p.id and followed = app.me())
    from people p where p.id = any (others || app.me()) and app.seen(p.id);
  return c;
end $$;

create function app.widen_circle(c uuid, others uuid[]) returns int
  language plpgsql security definer set search_path = public, pg_temp as $$
declare n int;
begin
  if not app.active() or not app.talks(c) or (select pair is not null from chats where id = c)
     or cardinality(others) + (select count(*) from talkers where chat = c) > 50 then
    raise exception 'no' using errcode = '42501';
  end if;
  insert into talkers (chat, person, known)
    select c, p.id, exists (select from follows where follower = p.id and followed = app.me())
    from people p where p.id = any (others) and app.seen(p.id)
    on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

create function app.said() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update chats set last_at = new.at where id = new.chat;
  update talkers set read_at = new.at, known = true where chat = new.chat and person = new.author;
  return null;
end $$;
create trigger said after insert on messages for each row execute function app.said();

create table notices (
  id          uuid primary key default uuidv7(),
  person      uuid not null references people on delete cascade,
  kind        text not null,
  actor       uuid references people on delete cascade,
  post        uuid references posts on delete cascade,
  remark      uuid references remarks on delete cascade,
  room        uuid references rooms on delete cascade,
  event       uuid references events on delete cascade,
  ride        uuid references rides on delete cascade,
  words       text not null default '',
  seen_at     timestamptz
);
create index notices_person on notices (person, id desc);
create index notices_new on notices (person) where seen_at is null;

create table pushes (
  endpoint    text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  person      uuid not null references people on delete cascade default app.me(),
  keys        jsonb not null check (pg_column_size(keys) < 1000),
  at          timestamptz not null default now()
);
create index pushes_person on pushes (person);

alter table notices enable row level security;
alter table pushes enable row level security;
grant select, update (seen_at), delete on notices to sutna_app;
create policy own on notices for all to sutna_app using (person = app.me()) with check (person = app.me());
grant select, insert (endpoint, keys), delete on pushes to sutna_app;
create policy own on pushes for all to sutna_app using (person = app.me()) with check (person = app.me());

-- The only way to put a notice before someone. It always says who really sent it, or that nobody is
-- to be named, and gives nothing to people who blocked each other or asked not to be told.
create function app.tell(
  whom uuid, what text, p uuid default null, r uuid default null, ro uuid default null,
  e uuid default null, ri uuid default null, w text default '', nameless boolean default false
) returns uuid
  language plpgsql security definer set search_path = public, pg_temp as $$
declare n uuid;
begin
  if whom is null or whom = app.me() or app.apart(whom) then return null; end if;
  if exists (select from people where id = whom and (what = any (quiet) or state <> 'active')) then return null; end if;
  -- Taking a cheer back and giving it again is not news.
  if exists (
    select from notices
    where person = whom and kind = what and actor is not distinct from (case when nameless then null else app.me() end)
      and post is not distinct from p and remark is not distinct from r and room is not distinct from ro
      and event is not distinct from e and ride is not distinct from ri
      and what in ('cheer', 'follow', 'join', 'remark-cheer', 'moment-love') and uuid_extract_timestamp(id) > now() - interval '1 day'
  ) then return null; end if;
  insert into notices (person, kind, actor, post, remark, room, event, ride, words)
    values (whom, what, case when nameless then null else app.me() end, p, r, ro, e, ri, left(w, 140))
    returning id into n;
  return n;
end $$;

-- Tells whoever wrote a post or a remark, without telling the caller who that is. `already` names an
-- item whose writer has been told: one remark is not two pieces of news.
create function app.writer_of(item uuid) returns uuid
  language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(
    (select author from posts where id = item), (select author from remarks where id = item),
    (select person from hidden_authors h where h.item = writer_of.item))
$$;
revoke execute on function app.writer_of(uuid) from public;

create function app.tell_writer(what text, p uuid, r uuid, about uuid, w text default '', nameless boolean default false, already uuid default null)
  returns uuid language sql security definer set search_path = public, pg_temp as $$
  select case when already is null or app.writer_of(already) is distinct from app.writer_of(about)
    then app.tell(app.writer_of(about), what, p, r, null, null, null, w, nameless) end
$$;
