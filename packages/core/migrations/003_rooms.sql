-- Rooms: courses, clubs, classes, projects and interests.

create table rooms (
  id          uuid primary key default uuidv7(),
  name        text not null check (char_length(name) between 2 and 80),
  about       text not null default '' check (char_length(about) <= 1200),
  kind        text not null check (kind in ('course', 'club', 'class', 'project', 'interest', 'office')),
  door        text not null default 'open' check (door in ('open', 'ask', 'hidden')),
  -- open: anyone reads and joins. ask: anyone sees that it exists, members read. hidden: members only.
  tint        text not null default 'purple' check (tint in ('purple', 'coral', 'teal')),
  cover       uuid references pictures on delete set null,
  founder     uuid references people on delete set null default app.me(),
  only_leads  boolean not null default false,  -- only its leads write posts, as in an office's room
  official    boolean not null default false,  -- set by an administrator
  members     int not null default 0,
  last_at     timestamptz not null default now(),
  closed_at   timestamptz
);
create index rooms_words on rooms using gin (to_tsvector('simple', app.plain(name || ' ' || about)));

create table members (
  room        uuid not null references rooms on delete cascade,
  person      uuid not null references people on delete cascade,
  part        text not null default 'member' check (part in ('member', 'lead', 'owner')),
  state       text not null default 'in' check (state in ('in', 'asked', 'invited')),
  at          timestamptz not null default now(),
  seen_at     timestamptz not null default now(),
  primary key (room, person)
);
create index members_person on members (person) where state = 'in';

create function app.inside(r uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select exists (select from members where room = r and person = app.me() and state = 'in') $$;

create function app.leads(r uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select exists (select from members where room = r and person = app.me() and state = 'in' and part <> 'member') $$;

create function app.knows(r uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select exists (select from members where room = r and person = app.me()) $$;

create function app.can_read(r uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select exists (select from rooms where id = r and door = 'open') or app.inside(r) $$;

alter table rooms enable row level security;
alter table members enable row level security;

grant select, delete on rooms to sutna_app;
grant insert (id, name, about, kind, door, tint, cover, only_leads) on rooms to sutna_app;
grant update (name, about, door, tint, cover, only_leads, closed_at) on rooms to sutna_app;
create policy see on rooms for select to sutna_app
  using (door <> 'hidden' or app.knows(id) or founder = app.me());
create policy found on rooms for insert to sutna_app with check (founder = app.me() and not official);
create policy run on rooms for update to sutna_app using (app.leads(id)) with check (app.leads(id));
create policy close on rooms for delete to sutna_app using (founder = app.me());

grant select, insert, delete on members to sutna_app;
grant update (part, state, seen_at) on members to sutna_app;
-- Who leads a room is known to anyone who knows of the room: they are the ones to ask.
create policy see on members for select to sutna_app using (
  person = app.me() or app.leads(room)
  or (state = 'in' and (app.can_read(room) or (part <> 'member' and exists (select from rooms r where r.id = room))))
);
-- One lets oneself in only through an open door; behind the others one asks.
create policy enter on members for insert to sutna_app with check (
  (person = app.me() and part = 'member' and exists (
    select from rooms r where r.id = room and ((r.door = 'open' and state = 'in') or (r.door = 'ask' and state = 'asked'))
  ))
  or (person = app.me() and part = 'owner' and state = 'in' and exists (
    select from rooms r where r.id = room and r.founder = app.me() and r.members = 0
  ))
  or (app.leads(room) and part = 'member' and state = 'invited' and not app.apart(person))
);
create policy answer on members for update to sutna_app
  using (person = app.me() or app.leads(room))
  with check (person = app.me() or app.leads(room));
create policy leave on members for delete to sutna_app using (person = app.me() or app.leads(room));

-- What an update may turn into cannot be said in a policy, which sees only the new row.
create function app.guard_member() returns trigger language plpgsql as $$
begin
  if new.state = 'in' and old.state <> 'in' then new.at := now(); end if;
  if current_user <> 'sutna_app' then return new; end if;
  if new.person = app.me() and not app.leads(new.room) then
    if new.part <> old.part or (new.state <> old.state and not (old.state = 'invited' and new.state = 'in')) then
      raise exception 'not yours to change' using errcode = '42501';
    end if;
  elsif old.part = 'owner' and new.part <> 'owner' then
    raise exception 'the owner stays' using errcode = '42501';
  elsif new.part = 'owner' and old.part <> 'owner' then
    raise exception 'there is one owner' using errcode = '42501';
  elsif old.state = 'invited' and new.state = 'in' and new.person <> app.me() then
    raise exception 'only the guest accepts' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_member before update on members for each row execute function app.guard_member();

create function app.count_members() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update rooms set members = (select count(*) from members m where m.room = rooms.id and m.state = 'in')
  where id = coalesce(new.room, old.room);
  return null;
end $$;
create trigger count_members after insert or update or delete on members
  for each row execute function app.count_members();

-- A room always has one owner. The keys pass from hand to hand.
create function app.hand_over(r uuid, who uuid) returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select from members where room = r and person = app.me() and part = 'owner')
     or not exists (select from members where room = r and person = who and state = 'in' and person <> app.me()) then
    raise exception 'no' using errcode = '42501';
  end if;
  update members set part = case when person = who then 'owner' else 'lead' end where room = r and person in (who, app.me());
  update rooms set founder = who where id = r;
end $$;
