-- What stays after a class has left: its book, and letters that open on a day.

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

-- A letter to a class, now or years ahead. The cover is seen by all; what is inside is in another
-- table, and that table opens on its day and not before, for anyone, its writer included.
create table letters (
  id          uuid primary key default uuidv7(),
  author      uuid references people on delete set null default app.me(),
  class_of    smallint not null check (class_of between 2024 and 2100),
  title       text not null check (char_length(title) between 2 and 80),
  opens_on    date not null,
  tint        text not null default 'teal' check (tint in ('purple', 'coral', 'teal')),
  removed_at  timestamptz
);
create index letters_class on letters (class_of, opens_on);
create table letter_words (
  letter      uuid primary key references letters on delete cascade,
  words       text not null check (char_length(words) between 1 and 4000),
  picture     uuid references pictures on delete set null
);

alter table moments enable row level security;
alter table moment_loves enable row level security;
alter table letters enable row level security;
alter table letter_words enable row level security;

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

grant select, insert (id, class_of, title, opens_on, tint), delete on letters to sutna_app;
create policy see on letters for select to sutna_app using (removed_at is null);
create policy send on letters for insert to sutna_app with check (
  author = app.me() and app.active() and opens_on between current_date + 7 and current_date + 366 * 30);
create policy take_back on letters for delete to sutna_app using (author = app.me() and opens_on > current_date);

grant select, insert on letter_words to sutna_app;
create policy open on letter_words for select to sutna_app
  using (exists (select from letters l where l.id = letter and l.opens_on <= current_date));
create policy seal on letter_words for insert to sutna_app
  with check (exists (select from letters l where l.id = letter and l.author = app.me())
    and (picture is null or app.my_picture(picture)));
