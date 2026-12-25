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
  declined    boolean not null default false,  -- it was not wanted, and nothing more can be sent into it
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
  post        uuid references posts on delete set null,  -- one that was passed on
  story       uuid references stories on delete set null,  -- the one this answers
  answers     uuid references messages on delete set null,  -- the message this answers
  at          timestamptz not null default clock_timestamp()
);
create index messages_chat on messages (chat, id desc);
create index messages_author on messages (author, id desc);

create table message_hearts (
  message     uuid not null references messages on delete cascade,
  person      uuid not null references people on delete cascade default app.me(),
  primary key (message, person)
);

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

-- Whether the other one of two has not answered a first message yet.
create function app.not_yet(c uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select app.talks(c) and exists (select from talkers where chat = c and person <> app.me() and not known) $$;
create function app.declined(c uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select exists (select from talkers where chat = c and person = app.me() and declined) $$;
create function app.shows_reading(who uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select coalesce((select receipts from people where id = who), false) $$;

alter table chats enable row level security;
alter table talkers enable row level security;
alter table messages enable row level security;
alter table message_hearts enable row level security;

grant select, update (title) on chats to sutna_app;
create policy see on chats for select to sutna_app using (app.talks(id));
create policy name on chats for update to sutna_app using (app.talks(id) and pair is null) with check (pair is null);

grant select (chat, person, known, hushed, read_at, since), update (known, hushed, read_at), delete on talkers to sutna_app;
create policy see on talkers for select to sutna_app using (app.talks(chat));
create policy own on talkers for update to sutna_app using (person = app.me()) with check (person = app.me());
create policy leave on talkers for delete to sutna_app
  using (person = app.me() and exists (select from chats c where c.id = chat and c.pair is null));

grant select, insert (id, chat, words, picture, post, story, answers), delete on messages to sutna_app;
create policy see on messages for select to sutna_app
  using (app.talks(chat) and (author is null or app.seen(author)));
create policy say on messages for insert to sutna_app with check (
  author = app.me() and app.active() and app.talks(chat) and app.chat_open(chat)
  and (words <> '' or picture is not null or post is not null)
  and (picture is null or app.my_picture(picture))
  and (post is null or exists (select from posts p where p.id = post))
  and (story is null or exists (select from stories s where s.id = story))
  and (answers is null or exists (select from messages m where m.id = messages.answers and m.chat = messages.chat)));
create policy unsay on messages for delete to sutna_app using (author = app.me());

grant select, insert (message), delete on message_hearts to sutna_app;
create policy see on message_hearts for select to sutna_app using (exists (select from messages m where m.id = message));
create policy heart on message_hearts for insert to sutna_app
  with check (person = app.me() and app.active() and exists (select from messages m where m.id = message));
create policy unheart on message_hearts for delete to sutna_app using (person = app.me());

-- Someone who has not accepted a conversation hears one message, in words: no picture, no link and no
-- second message until they answer or accept. This is what keeps a stranger from insisting.
create function app.mind_message() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare them talkers;
begin
  if new.author is distinct from app.me() then return new; end if;
  perform app.once_is_enough(new.words);
  select t.* into them from talkers t join chats c on c.id = t.chat
    where t.chat = new.chat and c.pair is not null and t.person <> app.me() and not t.known;
  if them is null then return new; end if;
  if not app.lets_me(them.person, 'message') then raise exception 'not taking messages' using errcode = '55000'; end if;
  if exists (select from messages where chat = new.chat and author = app.me()) then
    raise exception 'wait for them' using errcode = '55000';
  end if;
  if new.picture is not null or new.words ~* '(https?://|www\.|[a-z0-9-]+\.(com|net|org|me|ly|gg|io)(/|\s|$))' then
    raise exception 'words first' using errcode = '55000';
  end if;
  return new;
end $$;
create trigger mind_message before insert on messages for each row execute function app.mind_message();

-- "No, thank you": the conversation closes and the sender is not told.
create function app.decline_chat(c uuid) returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update talkers set declined = true, read_at = now() where chat = c and person = app.me() and not known;
  if not found then raise exception 'nothing to decline' using errcode = 'P0002'; end if;
end $$;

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
  if c is null then
    c := (select id from chats where pair = two);
    -- Whoever once said no and now writes first has changed their mind.
    update talkers set declined = false, known = true where chat = c and person = app.me() and declined;
    return c;
  end if;
  if not app.lets_me(other, 'message') then raise exception 'not taking messages' using errcode = '55000'; end if;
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
    from people p where p.id = any (others || app.me()) and app.seen(p.id) and app.lets_me(p.id, 'message');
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
    from people p where p.id = any (others) and app.seen(p.id) and app.lets_me(p.id, 'message')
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

-- The only way to put a notice before someone. It always says who really sent it, and gives nothing to people who blocked each other or asked not to be told.
create function app.tell(
  whom uuid, what text, p uuid default null, r uuid default null, ro uuid default null,
  e uuid default null, w text default ''
) returns uuid
  language plpgsql security definer set search_path = public, pg_temp as $$
declare n uuid;
begin
  if whom is null or whom = app.me() or app.apart(whom) then return null; end if;
  if exists (select from mutes where person = whom and muted = app.me()) and what <> 'removed' then return null; end if;
  if exists (select from people where id = whom and (what = any (quiet) or state <> 'active')) then return null; end if;
  -- Taking a cheer back and giving it again is not news.
  if exists (
    select from notices
    where person = whom and kind = what and actor = app.me()
      and post is not distinct from p and remark is not distinct from r and room is not distinct from ro
      and event is not distinct from e
      and what in ('cheer', 'follow', 'follow-ask', 'join', 'remark-cheer', 'moment-love') and uuid_extract_timestamp(id) > now() - interval '1 day'
  ) then return null; end if;
  insert into notices (person, kind, actor, post, remark, room, event, words)
    values (whom, what, app.me(), p, r, ro, e, left(w, 140))
    returning id into n;
  return n;
end $$;
