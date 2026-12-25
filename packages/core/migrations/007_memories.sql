-- What stays after a class has left: its book.

create table moments (
  id          uuid primary key default uuidv7(),
  adder       uuid references people on delete set null default app.me(),
  class_of    smallint not null check (class_of between 2024 and 2100),
  event       uuid references events on delete set null,
  picture     uuid not null references pictures on delete cascade,
  words       text not null default '' check (char_length(words) <= 300),
  taken_on    date not null check (taken_on >= '2023-01-01'),
  loves       int not null default 0,
  removed_at  timestamptz
);
create index moments_class on moments (class_of, taken_on desc, id) where removed_at is null;

create table moment_loves (
  moment      uuid not null references moments on delete cascade,
  person      uuid not null references people on delete cascade default app.me(),
  primary key (moment, person)
);

alter table moments enable row level security;
alter table moment_loves enable row level security;

grant select, insert (id, class_of, event, picture, words, taken_on), delete on moments to sutna_app;
create policy see on moments for select to sutna_app
  using (removed_at is null and (adder is null or app.seen(adder)));
-- A class writes its own book. Those who teach and work here may add to any.
create policy add on moments for insert to sutna_app with check (
  adder = app.me() and app.active()
  and (class_of::text = app.my('class') or app.my('role') in ('professor', 'assistant', 'staff'))
  and app.my_picture(picture));
create policy drop on moments for delete to sutna_app using (adder = app.me());

grant select, insert (moment), delete on moment_loves to sutna_app;
create policy see on moment_loves for select to sutna_app using (true);
create policy love on moment_loves for insert to sutna_app
  with check (person = app.me() and app.active() and exists (select from moments m where m.id = moment));
create policy unlove on moment_loves for delete to sutna_app using (person = app.me());

create function app.count_loves() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update moments set loves = loves + (case tg_op when 'INSERT' then 1 else -1 end) where id = coalesce(new.moment, old.moment);
  return null;
end $$;
create trigger count_loves after insert or delete on moment_loves for each row execute function app.count_loves();
