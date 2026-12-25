-- Pictures. The file is made again from its pixels when it arrives, so nothing that came hidden in
-- it, such as where it was taken, is kept.

create table pictures (
  id          uuid primary key default uuidv7(),
  owner       uuid not null references people on delete cascade,
  width       int not null check (width between 1 and 8000),
  height      int not null check (height between 1 and 8000),
  tint        text not null check (tint ~ '^#[0-9a-f]{6}$'),  -- shown while the picture loads
  words       text not null default '' check (char_length(words) <= 300),  -- for who cannot see it
  bytes       int not null check (bytes > 0)
);
create index pictures_owner on pictures (owner);

alter table people add foreign key (photo) references pictures on delete set null;
alter table people add foreign key (cover) references pictures on delete set null;
alter table projects add foreign key (picture) references pictures on delete set null;

alter table pictures enable row level security;
-- Whose picture it is stays unsaid: it is known only beside what the person let others see.
grant select (id, width, height, tint, words, bytes), delete on pictures to sutna_app;
grant insert (id, owner, width, height, tint, words, bytes) on pictures to sutna_app;
grant update (words) on pictures to sutna_app;
create policy see on pictures for select to sutna_app using (true);
create policy own on pictures for all to sutna_app using (owner = app.me()) with check (owner = app.me());

create function app.my_picture(p uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select exists (select from pictures where id = p and owner = app.me()) $$;
