-- Stories: a picture or a few words that go by themselves after a day.

create table stories (
  id          uuid primary key default uuidv7(),
  author      uuid not null references people on delete cascade default app.me(),
  picture     uuid references pictures on delete cascade,
  words       text not null default '' check (char_length(words) <= 280),
  tint        text not null default 'purple' check (tint in ('purple', 'coral', 'teal', 'night', 'sand')),
  audience    text not null default 'followers' check (audience in ('everyone', 'followers', 'close')),
  ends_at     timestamptz not null default now() + interval '24 hours',
  views       int not null default 0,
  loves       int not null default 0,
  held_at     timestamptz,
  cleared     boolean not null default false,
  removed_at  timestamptz,
  check (words <> '' or picture is not null)
);
create index stories_author on stories (author, id desc) where removed_at is null;
create index stories_open on stories (ends_at) where removed_at is null;

create table story_views (
  story       uuid not null references stories on delete cascade,
  person      uuid not null references people on delete cascade,
  loved       boolean not null default false,
  at          timestamptz not null default now(),
  primary key (story, person)
);

-- What a person keeps of their stories, under a name, on their profile.
create table highlights (
  id          uuid primary key default uuidv7(),
  owner       uuid not null references people on delete cascade default app.me(),
  title       text not null check (char_length(title) between 1 and 24)
);
create index highlights_owner on highlights (owner, id);
create table highlighted (
  highlight   uuid not null references highlights on delete cascade,
  story       uuid not null references stories on delete cascade,
  primary key (highlight, story)
);
create index highlighted_story on highlighted (story);

create function app.is_kept(s uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select exists (select from highlighted where story = s) $$;

alter table stories enable row level security;
alter table story_views enable row level security;
alter table highlights enable row level security;
alter table highlighted enable row level security;

grant select, insert (id, picture, words, tint, audience), delete on stories to sutna_app;
create policy see on stories for select to sutna_app using (
  removed_at is null
  and app.seen(author)
  and (author = app.me() or ((ends_at > now() or app.is_kept(id)) and case audience
    when 'everyone' then app.open_to_me(author)
    when 'followers' then app.follows_them(author)
    else app.is_close(author) end))
);
create policy tell on stories for insert to sutna_app with check (
  author = app.me() and app.active() and (picture is null or app.my_picture(picture)));
create policy take_back on stories for delete to sutna_app using (author = app.me());

-- Who has seen a story is told to the one who told it, and to nobody else.
grant select on story_views to sutna_app;
create policy see on story_views for select to sutna_app using (
  person = app.me() or exists (select from stories s where s.id = story and s.author = app.me()));

create function app.saw_story(s uuid, love boolean default null) returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
declare found stories;
begin
  select * into found from stories where id = s and removed_at is null;
  if found is null or not app.seen(found.author) then raise exception 'no such story' using errcode = 'P0002'; end if;
  if found.author = app.me() then return; end if;
  if not ((found.ends_at > now() or app.is_kept(s)) and case found.audience
      when 'everyone' then app.open_to_me(found.author)
      when 'followers' then app.follows_them(found.author)
      else app.is_close(found.author) end) then
    raise exception 'no such story' using errcode = 'P0002';
  end if;
  insert into story_views (story, person, loved) values (s, app.me(), coalesce(love, false))
    on conflict (story, person) do update set loved = coalesce(love, story_views.loved);
  update stories set (views, loves) = (select count(*), count(*) filter (where loved) from story_views where story = s) where id = s;
end $$;

grant select, insert (id, title), update (title), delete on highlights to sutna_app;
create policy see on highlights for select to sutna_app using (app.seen(owner) and app.open_to_me(owner));
create policy own on highlights for all to sutna_app
  using (owner = app.me()) with check (owner = app.me() and app.active());

grant select, insert, delete on highlighted to sutna_app;
create policy see on highlighted for select to sutna_app
  using (exists (select from highlights h where h.id = highlight) and exists (select from stories s where s.id = story));
create policy own on highlighted for insert to sutna_app with check (
  exists (select from highlights h where h.id = highlight and h.owner = app.me())
  and exists (select from stories s where s.id = story and s.author = app.me()));
create policy unkeep on highlighted for delete to sutna_app
  using (exists (select from highlights h where h.id = highlight and h.owner = app.me()));

create function app.mind_story() returns trigger language plpgsql as $$
begin
  if current_user <> 'sutna_app' then return new; end if;
  if (select count(*) from stories where author = app.me() and id > app.since(now() - interval '24 hours')) >= 30 then
    raise exception 'enough stories' using errcode = '55000';
  end if;
  return new;
end $$;
create trigger mind_story before insert on stories for each row execute function app.mind_story();
