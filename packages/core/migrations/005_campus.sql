-- The day on campus: events, rides and office hours.

create table events (
  id          uuid primary key default uuidv7(),
  room        uuid references rooms on delete cascade,
  host        uuid not null references people on delete cascade default app.me(),
  title       text not null check (char_length(title) between 3 and 120),
  about       text not null default '' check (char_length(about) <= 3000),
  place       text not null check (char_length(place) between 2 and 120),
  starts_at   timestamptz not null,
  ends_at     timestamptz not null check (ends_at > starts_at),
  seats       int check (seats between 1 and 5000),
  cover       uuid references pictures on delete set null,
  tint        text not null default 'coral' check (tint in ('purple', 'coral', 'teal')),
  going       int not null default 0,
  off_at      timestamptz,  -- called off
  removed_at  timestamptz
);
create index events_time on events (starts_at) where removed_at is null;
create index events_room on events (room, starts_at);

create table guests (
  event       uuid not null references events on delete cascade,
  person      uuid not null references people on delete cascade default app.me(),
  state       text not null check (state in ('going', 'waiting', 'maybe')),
  at          timestamptz not null default clock_timestamp(),
  pass        uuid not null default gen_random_uuid(),  -- what the code on the guest's phone says
  came_at     timestamptz,
  primary key (event, person)
);
create index guests_person on guests (person);
create unique index guests_pass on guests (pass);

create table rides (
  id          uuid primary key default uuidv7(),
  driver      uuid not null references people on delete cascade default app.me(),
  way         text not null check (way in ('to', 'from')),  -- to campus, or from it
  area        text not null check (char_length(area) between 2 and 60),
  spot        text not null default '' check (char_length(spot) <= 120),
  leaves_at   timestamptz not null,
  seats       smallint not null check (seats between 1 and 14),
  taken       smallint not null default 0,
  for_women   boolean not null default false,
  words       text not null default '' check (char_length(words) <= 300),
  off_at      timestamptz,
  check (taken <= seats)
);
create index rides_time on rides (way, leaves_at) where off_at is null;

create table riders (
  ride        uuid not null references rides on delete cascade,
  person      uuid not null references people on delete cascade default app.me(),
  state       text not null default 'asked' check (state in ('asked', 'in', 'no')),
  words       text not null default '' check (char_length(words) <= 200),
  primary key (ride, person)
);
create index riders_person on riders (person);

create function app.hosts(e uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select exists (select from events where id = e and (host = app.me() or app.leads(room))) $$;
create function app.drives(r uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select exists (select from rides where id = r and driver = app.me()) $$;

alter table events enable row level security;
alter table guests enable row level security;
alter table rides enable row level security;
alter table riders enable row level security;

grant select, delete on events to sutna_app;
grant insert (id, room, title, about, place, starts_at, ends_at, seats, cover, tint) on events to sutna_app;
grant update (title, about, place, starts_at, ends_at, seats, cover, tint, off_at) on events to sutna_app;
create policy see on events for select to sutna_app
  using (removed_at is null and app.seen(host) and (room is null or app.can_read(room)));
create policy host on events for insert to sutna_app with check (
  host = app.me() and app.active() and (room is null or app.leads(room) or app.may_write(room)));
create policy run on events for update to sutna_app
  using (host = app.me() or app.leads(room)) with check (host = app.me() or app.leads(room));
create policy drop on events for delete to sutna_app using (host = app.me());

-- A guest's pass is read only by the guest. The host learns it by seeing it.
grant select (event, person, state, at, came_at), delete on guests to sutna_app;
create policy see on guests for select to sutna_app using (exists (select from events e where e.id = event));
create policy leave on guests for delete to sutna_app using (person = app.me() and came_at is null);

create function app.my_pass(e uuid) returns uuid
  language sql stable security definer set search_path = public, pg_temp as
  $$ select pass from guests where event = e and person = app.me() and state = 'going' $$;

-- Seats are given in the order people asked. The row of the event is locked while one is given, so
-- two people cannot take the last one.
create function app.join_event(e uuid, wish text) returns text
  language plpgsql security definer set search_path = public, pg_temp as $$
declare
  found events;
  got text := wish;
begin
  if not app.active() or wish not in ('going', 'maybe') then raise exception 'no' using errcode = '42501'; end if;
  select * into found from events where id = e for update;
  if found is null or found.removed_at is not null
     or not app.seen(found.host) or not (found.room is null or app.can_read(found.room)) then
    raise exception 'no such event' using errcode = 'P0002';
  end if;
  if found.off_at is not null or found.ends_at < now() then raise exception 'over' using errcode = '55000'; end if;
  if exists (select from guests where event = e and person = app.me() and state = wish) then return wish; end if;
  if wish = 'going' and found.seats is not null
     and (select count(*) from guests where event = e and state = 'going' and person <> app.me()) >= found.seats then
    got := 'waiting';
  end if;
  insert into guests (event, person, state) values (e, app.me(), got)
    on conflict (event, person) do update set state = excluded.state, at = clock_timestamp();
  return got;
end $$;

-- The host reads the code on a guest's phone. It says who came, once.
create function app.check_in(e uuid, code uuid) returns uuid
  language plpgsql security definer set search_path = public, pg_temp as $$
declare who uuid;
begin
  if not app.hosts(e) then raise exception 'no' using errcode = '42501'; end if;
  update guests set came_at = now() where event = e and pass = code and state = 'going' and came_at is null
    returning person into who;
  return who;
end $$;

create function app.move_queue() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  e uuid := coalesce(new.event, old.event);
  room_for int;
begin
  if pg_trigger_depth() > 1 then return null; end if;
  perform from events where id = e for update;
  select seats - (select count(*) from guests where event = e and state = 'going') into room_for from events where id = e;
  if room_for > 0 then
    update guests set state = 'going' where (event, person) in (
      select event, person from guests where event = e and state = 'waiting' order by at limit room_for);
  end if;
  update events set going = (select count(*) from guests where event = e and state = 'going') where id = e;
  return null;
end $$;
create trigger move_queue after insert or delete or update of state on guests
  for each row execute function app.move_queue();

-- Where exactly they meet is told to those who ride, and to nobody else.
grant select (id, driver, way, area, leaves_at, seats, taken, for_women, words, off_at), delete on rides to sutna_app;
grant insert (id, way, area, spot, leaves_at, seats, for_women, words) on rides to sutna_app;
grant update (area, spot, leaves_at, words, off_at) on rides to sutna_app;
create policy see on rides for select to sutna_app using (app.seen(driver));
create function app.ride_spot(r uuid) returns text
  language sql stable security definer set search_path = public, pg_temp as $$
  select spot from rides where id = r and (
    driver = app.me() or exists (select from riders where ride = r and person = app.me() and state = 'in'))
$$;
create policy offer on rides for insert to sutna_app with check (driver = app.me() and app.active());
create policy run on rides for update to sutna_app using (driver = app.me()) with check (driver = app.me());
create policy drop on rides for delete to sutna_app using (driver = app.me());

-- Who rides with whom is between the driver and each rider.
grant select, insert (ride, words), delete on riders to sutna_app;
create policy see on riders for select to sutna_app using (person = app.me() or app.drives(ride));
create policy ask on riders for insert to sutna_app with check (
  person = app.me() and app.active() and not app.drives(ride)
  and exists (select from rides r where r.id = ride and r.off_at is null and r.leaves_at > now()));
create policy leave on riders for delete to sutna_app using (person = app.me());

create function app.answer_rider(r uuid, who uuid, yes boolean) returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
declare found rides;
begin
  select * into found from rides where id = r and driver = app.me() for update;
  if found is null then raise exception 'no' using errcode = '42501'; end if;
  if yes and found.taken >= found.seats then raise exception 'full' using errcode = '55000'; end if;
  update riders set state = case when yes then 'in' else 'no' end where ride = r and person = who;
end $$;

create function app.count_riders() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update rides set taken = (select count(*) from riders where ride = coalesce(new.ride, old.ride) and state = 'in')
  where id = coalesce(new.ride, old.ride);
  return null;
end $$;
create trigger count_riders after insert or delete or update on riders for each row execute function app.count_riders();

-- Office hours. Whoever teaches or works here says when and where they are free, cut into equal
-- turns, and someone takes one. That a turn is taken is seen by all; by whom, and to talk about
-- what, is between the two.
create table hours (
  id          uuid primary key default uuidv7(),
  owner       uuid not null references people on delete cascade default app.me(),
  place       text not null check (char_length(place) between 2 and 120),
  words       text not null default '' check (char_length(words) <= 300),
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  minutes     smallint not null check (minutes in (10, 15, 20, 30, 45, 60)),
  off_at      timestamptz,
  check (ends_at > starts_at and ends_at <= starts_at + interval '8 hours'),
  check (extract(epoch from ends_at - starts_at)::int % (minutes * 60) = 0)
);
create index hours_owner on hours (owner, starts_at) where off_at is null;

create table turns (
  hour        uuid not null references hours on delete cascade,
  n           smallint not null check (n >= 0),
  person      uuid not null references people on delete cascade default app.me(),
  words       text not null default '' check (char_length(words) <= 300),
  primary key (hour, n),
  unique (hour, person)
);
create index turns_person on turns (person);

create function app.teaches() returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select exists (select from people where id = app.me() and state = 'active' and role in ('professor', 'assistant', 'staff')) $$;
create function app.keeps(h uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select exists (select from hours where id = h and owner = app.me()) $$;
create function app.turns_in(h hours) returns int
  language sql immutable as $$ select extract(epoch from h.ends_at - h.starts_at)::int / (h.minutes * 60) $$;
create function app.turn_at(h hours, n int) returns timestamptz
  language sql immutable as $$ select h.starts_at + n * h.minutes * interval '1 minute' $$;
create function app.taken(h uuid) returns int[]
  language sql stable security definer set search_path = public, pg_temp as
  $$ select coalesce(array_agg(t.n::int), '{}') from turns t join hours o on o.id = t.hour where t.hour = h and app.seen(o.owner) $$;

alter table hours enable row level security;
alter table turns enable row level security;

grant select, insert (id, place, words, starts_at, ends_at, minutes), update (off_at) on hours to sutna_app;
create policy see on hours for select to sutna_app using (app.seen(owner));
create policy offer on hours for insert to sutna_app with check (owner = app.me() and app.teaches());
create policy run on hours for update to sutna_app using (owner = app.me()) with check (owner = app.me());

grant select, insert (hour, n, words), delete on turns to sutna_app;
create policy see on turns for select to sutna_app using (person = app.me() or app.keeps(hour));
create policy take on turns for insert to sutna_app with check (
  person = app.me() and app.active() and not app.keeps(hour)
  and exists (select from hours h where h.id = hour and h.off_at is null and n < app.turns_in(h) and app.turn_at(h, n) > now()));
create policy leave on turns for delete to sutna_app using (person = app.me() or app.keeps(hour));
