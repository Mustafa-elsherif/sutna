-- People, how they sign in, and who may see whom.
--
-- Every request runs as the role sutna_app, which owns nothing, and carries the person's id in
-- app.me. The policies below are the last word on what that person may read or change: a mistake in
-- the code above them cannot show more than they allow.

do $$ begin
  if not exists (select from pg_roles where rolname = 'sutna_app') then
    create role sutna_app nologin;
  end if;
exception when duplicate_object or unique_violation then null;  -- another database's start was quicker
end $$;

create schema app;
grant usage on schema app, public to sutna_app;

create function app.me() returns uuid language sql stable as
  $$ select nullif(current_setting('app.me', true), '')::uuid $$;

-- The school, program and class of the person asking, set beside app.me.
create function app.my(what text) returns text language sql stable as
  $$ select nullif(current_setting('app.my_' || what, true), '') $$;

-- Arabic is typed in many ways. Search compares this form of both sides.
create function app.plain(words text) returns text language sql immutable strict parallel safe as $$
  select lower(translate(
    regexp_replace(words, '[\u064B-\u065F\u0670\u0640]', '', 'g'),
    'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩', 'اااايهوي0123456789'))
$$;

-- The same without the article, so that المحاضرة and محاضرة are one word.
create function app.light(words text) returns text language sql immutable strict parallel safe as $$
  select regexp_replace(regexp_replace(app.plain(words), '\m[وفبك]?ال(?=[ء-ي]{3})', '', 'g'), '\mلل(?=[ء-ي]{3})', '', 'g')
$$;

-- The consonants of a name, the same whether it is written مصطفى or Mustafa. Vowels, doubled
-- letters and the ways one sound is spelled (ق and ك, ط and ت, j and g) fall away.
create function app.sound(name text) returns text language plpgsql immutable strict parallel safe as $$
declare
  s text := app.plain(name);
begin
  s := regexp_replace(s, '\m(عبد|ال|abd|abdel|abdal|abdul|el|al)[\s-]+', '\1', 'g');
  s := translate(s, 'ابپتطثجچحهخدضذزظرسصشغفڤقكگلمنوي', 'abbttθgghhχddzzzrssξγffkkklmnwy');
  s := replace(replace(replace(replace(s, 'θ', 'th'), 'χ', 'kh'), 'ξ', 'sh'), 'γ', 'gh');
  s := replace(replace(replace(replace(s, 'chr', 'kr'), 'ph', 'f'), 'ch', 'sh'), 'x', 'ks');
  s := translate(s, 'jvpqc', 'gfbkk');
  s := regexp_replace(s, '[^a-z\s]', '', 'g');
  s := regexp_replace(s, '(\S)[aeiouwy]+', '\1', 'g');
  s := regexp_replace(s, '\m[aeiou]+[wy]*', '', 'g');
  s := regexp_replace(s, '(\S)[wy]+', '\1', 'g');
  s := regexp_replace(s, '([a-z])\1+', '\1', 'g');
  s := regexp_replace(s, '(\S{2})h\M', '\1', 'g');
  return coalesce((select string_agg('|' || w, '' order by n) from regexp_split_to_table(s, '\s+') with ordinality t(w, n) where w <> ''), '');
end $$;

create type app.role as enum ('student', 'assistant', 'professor', 'staff', 'graduate');

create table people (
  id          uuid primary key default uuidv7(),
  subject     text unique,  -- the directory's own id for the account; names and addresses change
  email       text not null unique check (email = lower(email)),
  name        text not null check (char_length(name) between 2 and 80),
  listed_as   text not null default '' check (char_length(listed_as) <= 120),  -- the directory's name for them
  plain       text not null generated always as (' ' || app.plain(name || ' ' || listed_as)) stored,
  sound       text not null generated always as (app.sound(name || ' ' || listed_as)) stored,
  role        app.role not null,
  school      text check (char_length(school) <= 60),
  program     text check (char_length(program) <= 80),
  class_of    smallint check (class_of between 2024 and 2100),
  headline    text not null default '' check (char_length(headline) <= 120),
  about       text not null default '' check (char_length(about) <= 1200),
  skills      text[] not null default '{}' check (cardinality(skills) <= 24),
  links       text[] not null default '{}' check (cardinality(links) <= 6),
  photo       uuid,
  cover       uuid,
  language    text not null default 'ar' check (language in ('ar', 'en')),
  quiet       text[] not null default '{}',  -- kinds of notice the person has turned off
  moderator   boolean not null default false,
  admin       boolean not null default false,
  state       text not null default 'new' check (state in ('new', 'active', 'suspended', 'left')),
  placed_at   timestamptz,  -- when school, program or class was last changed after the first time
  joined_at   timestamptz not null default now(),
  seen_at     timestamptz
);
create index people_class on people (class_of, program) where state = 'active';

-- A session is known by the hash of its token. Reading this table gives nobody a way in.
create table sessions (
  id          uuid primary key default uuidv7(),
  person      uuid not null references people on delete cascade,
  token_hash  bytea not null unique,
  device      text not null default '' check (char_length(device) <= 80),
  made_at     timestamptz not null default now(),
  used_at     timestamptz not null default now(),
  ends_at     timestamptz not null
);
create index sessions_person on sessions (person);

-- A sign-in on its way to Microsoft and back.
create table arrivals (
  state_hash  bytea primary key,
  verifier    text not null,
  nonce       text not null,
  challenge   text,  -- of the phone app that asked; it proves itself again when it collects the session
  back_to     text not null default '/',
  person      uuid references people on delete cascade,  -- filled when the app may collect
  ends_at     timestamptz not null
);

create table follows (
  follower    uuid not null references people on delete cascade,
  followed    uuid not null references people on delete cascade,
  at          timestamptz not null default now(),
  primary key (follower, followed),
  check (follower <> followed)
);
create index follows_followed on follows (followed);

create table blocks (
  blocker     uuid not null references people on delete cascade,
  blocked     uuid not null references people on delete cascade,
  at          timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index blocks_blocked on blocks (blocked);

-- Whether a block stands between two people, whoever made it. Neither can ask who did.
create function app.apart(other uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select from blocks where (blocker, blocked) in ((app.me(), other), (other, app.me()))
  )
$$;

-- Whether a person is there for the one asking: active, and no block between them.
create function app.seen(who uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as $$
  select who = app.me() or (
    exists (select from people where id = who and state = 'active') and not app.apart(who)
  )
$$;

create function app.active() returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select exists (select from people where id = app.me() and state = 'active') $$;

create function app.is_moderator() returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select coalesce((select moderator or admin from people where id = app.me() and state = 'active'), false) $$;

create table projects (
  id          uuid primary key default uuidv7(),
  owner       uuid not null references people on delete cascade,
  title       text not null check (char_length(title) between 2 and 100),
  about       text not null default '' check (char_length(about) <= 1200),
  link        text check (link ~ '^https://' and char_length(link) <= 300),
  picture     uuid,
  year        smallint not null check (year between 2000 and 2100),
  mates       uuid[] not null default '{}' check (cardinality(mates) <= 12)
);
create index projects_owner on projects (owner);

-- A professor or an assistant thanks a student for something, by name.
create table thanks (
  id          uuid primary key default uuidv7(),
  giver       uuid not null references people on delete cascade,
  taker       uuid not null references people on delete cascade,
  words       text not null check (char_length(words) between 3 and 240),
  skill       text check (char_length(skill) <= 40),
  check (giver <> taker)
);
create index thanks_taker on thanks (taker, id desc);

alter table people enable row level security;
alter table sessions enable row level security;
alter table arrivals enable row level security;
alter table follows enable row level security;
alter table blocks enable row level security;
alter table projects enable row level security;
alter table thanks enable row level security;

-- An address, a directory id and the reasons behind a state are nobody else's business: the role
-- cannot read those columns at all, nor change what a person is.
grant select (id, name, listed_as, role, school, program, class_of, headline, about, skills, links, photo, cover,
              language, quiet, moderator, admin, state, joined_at, seen_at) on people to sutna_app;
grant update (name, school, program, class_of, headline, about, skills, links, photo, cover, language, quiet)
  on people to sutna_app;
create policy see on people for select to sutna_app
  using (id = app.me() or (state = 'active' and not app.apart(id)));
create policy change_own on people for update to sutna_app using (id = app.me()) with check (id = app.me());

grant select (id, person, device, made_at, used_at, ends_at), delete on sessions to sutna_app;
create policy own on sessions for all to sutna_app using (person = app.me());

grant select, insert, delete on follows to sutna_app;
create policy see on follows for select to sutna_app using (true);
create policy follow on follows for insert to sutna_app
  with check (follower = app.me() and app.active() and app.seen(followed));
create policy unfollow on follows for delete to sutna_app using (follower = app.me());

grant select, insert, delete on blocks to sutna_app;
create policy own on blocks for all to sutna_app using (blocker = app.me()) with check (blocker = app.me());

grant select, insert, update, delete on projects to sutna_app;
create policy see on projects for select to sutna_app using (app.seen(owner));
create policy own on projects for all to sutna_app using (owner = app.me()) with check (owner = app.me());

grant select, insert, delete on thanks to sutna_app;
create policy see on thanks for select to sutna_app using (app.seen(giver) and app.seen(taker));
create policy give on thanks for insert to sutna_app with check (
  giver = app.me() and app.active() and app.seen(taker) and app.my('role') in ('professor', 'assistant', 'staff')
);
create policy take_back on thanks for delete to sutna_app using (app.me() in (giver, taker));

-- Blocking ends following, both ways.
create function app.part() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from follows where (follower, followed) in ((new.blocker, new.blocked), (new.blocked, new.blocker));
  return new;
end $$;
create trigger part after insert on blocks for each row execute function app.part();

-- A first visit: the person says how they want to be called and where they study, and is in.
create function app.settle_in(called text, my_school text, my_program text, my_class int) returns void
  language sql security definer set search_path = public, pg_temp as $$
  update people set name = called, school = my_school, program = my_program, class_of = my_class, state = 'active'
  where id = app.me() and state = 'new'
$$;

-- A student becomes a graduate on the first of October after the year of the class, and one may
-- not walk from class to class to read what each writes to itself.
create function app.place_person() returns trigger language plpgsql as $$
begin
  if new.role in ('student', 'graduate') then
    new.role := case when new.class_of is not null and make_date(new.class_of, 10, 1) <= current_date
                then 'graduate' else 'student' end::app.role;
  end if;
  if tg_op = 'UPDATE' and current_user = 'sutna_app'
     and (new.school, new.program, new.class_of) is distinct from (old.school, old.program, old.class_of) then
    if old.placed_at > now() - interval '120 days' then
      raise exception 'too soon' using errcode = '55000';
    end if;
    new.placed_at := now();
  end if;
  return new;
end $$;
create trigger place_person before insert or update of role, school, program, class_of on people
  for each row execute function app.place_person();
