-- Events: what is on, where, and who among those one knows is going.

create table events (
  id          uuid primary key default uuidv7(),
  room        uuid references rooms on delete cascade,
  host        uuid not null references people on delete cascade default app.me(),
  title       text not null check (char_length(title) between 3 and 120),
  about       text not null default '' check (char_length(about) <= 3000),
  place       text not null check (char_length(place) between 2 and 120),
  starts_at   timestamptz not null,
  ends_at     timestamptz not null check (ends_at > starts_at),
  cover       uuid references pictures on delete set null,
  tint        text not null default 'coral' check (tint in ('purple', 'coral', 'teal')),
  going       int not null default 0,
  off_at      timestamptz,  -- called off
  removed_at  timestamptz
);
create index events_time on events (starts_at) where removed_at is null;
create index events_room on events (room, starts_at);

-- Saying that one is going is news for one's friends. It holds no seat and is no ticket.
create table guests (
  event       uuid not null references events on delete cascade,
  person      uuid not null references people on delete cascade default app.me(),
  state       text not null check (state in ('going', 'interested')),
  at          timestamptz not null default clock_timestamp(),
  primary key (event, person)
);
create index guests_person on guests (person);

alter table events enable row level security;
alter table guests enable row level security;

grant select, delete on events to sutna_app;
grant insert (id, room, title, about, place, starts_at, ends_at, cover, tint) on events to sutna_app;
grant update (title, about, place, starts_at, ends_at, cover, tint, off_at) on events to sutna_app;
create policy see on events for select to sutna_app
  using (removed_at is null and app.seen(host) and (room is null or app.can_read(room)));
create policy host on events for insert to sutna_app with check (
  host = app.me() and app.active() and (room is null or app.leads(room) or app.may_write(room)));
create policy run on events for update to sutna_app
  using (host = app.me() or app.leads(room)) with check (host = app.me() or app.leads(room));
create policy drop on events for delete to sutna_app using (host = app.me());

grant select, insert (event, state), update (state), delete on guests to sutna_app;
create policy see on guests for select to sutna_app using (exists (select from events e where e.id = event));
create policy join_in on guests for insert to sutna_app with check (
  person = app.me() and app.active() and exists (select from events e where e.id = event and e.off_at is null and e.ends_at > now()));
create policy change on guests for update to sutna_app using (person = app.me()) with check (person = app.me());
create policy leave on guests for delete to sutna_app using (person = app.me());

create function app.count_guests() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update events e set going = (select count(*) from guests g where g.event = e.id and g.state = 'going')
  where e.id = coalesce(new.event, old.event);
  return null;
end $$;
create trigger count_guests after insert or delete or update of state on guests
  for each row execute function app.count_guests();
