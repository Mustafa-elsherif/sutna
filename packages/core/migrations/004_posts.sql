-- What people write, and who it is for. Everything here has a name on it.

create table posts (
  id          uuid primary key default uuidv7(),
  author      uuid not null references people on delete cascade,
  room        uuid references rooms on delete cascade,
  kind        text not null default 'post' check (kind in ('post', 'question', 'notice')),
  words       text not null default '' check (char_length(words) <= 5000),
  audience    text not null default 'everyone'
              check (audience in ('everyone', 'school', 'program', 'class', 'followers', 'room')),
  audience_is text,  -- which school, program or class
  poll_ends   timestamptz,
  answer      uuid,
  closed      boolean not null default false,  -- to comments
  pinned_at   timestamptz,  -- to the top of the author's profile
  cheers      int not null default 0,
  cheer_kinds jsonb not null default '{}',  -- how many of each
  remarks     int not null default 0,
  changed_at  timestamptz,
  removed_at  timestamptz,  -- by a moderator; an author's own delete is a real one
  check ((room is not null) = (audience = 'room')),
  check ((audience in ('school', 'program', 'class')) = (audience_is is not null))
);
create index posts_author on posts (author, id desc);
create index posts_room on posts (room, id desc) where room is not null;
create index posts_open on posts (id desc) where room is null and removed_at is null;
create index posts_words on posts using gin (to_tsvector('simple', app.light(words)));

create table post_pictures (
  post        uuid not null references posts on delete cascade,
  place       smallint not null check (place between 0 and 9),
  picture     uuid not null references pictures on delete cascade,
  primary key (post, place)
);

create table poll_choices (
  post        uuid not null references posts on delete cascade,
  place       smallint not null check (place between 0 and 5),
  words       text not null check (char_length(words) between 1 and 80),
  votes       int not null default 0,
  primary key (post, place)
);
create table poll_votes (
  post        uuid not null,
  person      uuid not null references people on delete cascade default app.me(),
  place       smallint not null,
  primary key (post, person),
  foreign key (post, place) references poll_choices on delete cascade
);

create table cheers (
  post        uuid not null references posts on delete cascade,
  person      uuid not null references people on delete cascade default app.me(),
  kind        text not null default 'like' check (kind in ('like', 'love', 'bravo', 'laugh', 'sad', 'idea')),
  primary key (post, person)
);

create table remarks (
  id          uuid primary key default uuidv7(),
  post        uuid not null references posts on delete cascade,
  parent      uuid references remarks on delete cascade,
  author      uuid not null references people on delete cascade,
  words       text not null check (char_length(words) between 1 and 2000),
  cheers      int not null default 0,
  changed_at  timestamptz,
  removed_at  timestamptz
);
create index remarks_post on remarks (post, id);
create index remarks_author on remarks (author, id desc);
alter table posts add foreign key (answer) references remarks on delete set null;

create table remark_cheers (
  remark      uuid not null references remarks on delete cascade,
  person      uuid not null references people on delete cascade default app.me(),
  primary key (remark, person)
);

create table saved (
  post        uuid not null references posts on delete cascade,
  person      uuid not null references people on delete cascade default app.me(),
  at          timestamptz not null default now(),
  primary key (person, post)
);

create table tags (
  tag         text not null check (char_length(tag) between 2 and 50),
  post        uuid not null references posts on delete cascade,
  primary key (tag, post)
);

-- Replies go one step deep: under a remark on the same post that is not itself a reply.
create function app.is_first(remark uuid, on_post uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select exists (select from remarks where id = remark and post = on_post and parent is null and removed_at is null) $$;

create function app.may_write(r uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select from rooms
    where id = r and closed_at is null and app.inside(r) and (not only_leads or app.leads(r))
  )
$$;

-- Of these people, those who can open a post. The others are not told that it speaks of them.
create function app.who_can_open(what uuid, whom uuid[]) returns setof uuid
  language sql stable security definer set search_path = public, pg_temp as $$
  select p.id from people p join posts o on o.id = what
  where p.id = any (whom) and p.state = 'active' and app.lets_me(p.id, 'mention') and case o.audience
    when 'everyone' then true
    when 'room' then exists (select from members m where m.room = o.room and m.person = p.id and m.state = 'in')
      or exists (select from rooms r where r.id = o.room and r.door = 'open')
    when 'school' then p.school = o.audience_is
    when 'program' then p.program = o.audience_is
    when 'class' then p.class_of::text = o.audience_is
    when 'followers' then p.id = o.author or exists (select from follows f where f.follower = p.id and f.followed = o.author)
    else false
  end
$$;

alter table posts enable row level security;
alter table post_pictures enable row level security;
alter table poll_choices enable row level security;
alter table poll_votes enable row level security;
alter table cheers enable row level security;
alter table remarks enable row level security;
alter table remark_cheers enable row level security;
alter table saved enable row level security;
alter table tags enable row level security;

grant select, delete on posts to sutna_app;
grant insert (id, author, room, kind, words, audience, audience_is, poll_ends, closed) on posts to sutna_app;
grant update (words, answer, closed, pinned_at, changed_at) on posts to sutna_app;

create policy see on posts for select to sutna_app using (
  removed_at is null
  and app.seen(author)
  and case audience
    when 'everyone' then app.open_to_me(author)
    when 'room' then app.can_read(room)
    when 'followers' then author = app.me() or app.follows_them(author)
    when 'school' then author = app.me() or audience_is = app.my('school')
    when 'program' then author = app.me() or audience_is = app.my('program')
    when 'class' then author = app.me() or audience_is = app.my('class')
    else false
  end
);
create policy write on posts for insert to sutna_app with check (
  app.active()
  and author = app.me()
  and (room is null or app.may_write(room))
  and case audience
    when 'school' then audience_is = app.my('school')
    when 'program' then audience_is = app.my('program')
    when 'class' then audience_is = app.my('class')
    else true
  end
  and (kind <> 'notice' or app.leads(room) or app.my('role') in ('professor', 'assistant', 'staff'))
);
create policy change on posts for update to sutna_app
  using (author = app.me()) with check (author = app.me());
create policy unwrite on posts for delete to sutna_app using (author = app.me());

grant select, insert, delete on post_pictures to sutna_app;
create policy see on post_pictures for select to sutna_app using (exists (select from posts p where p.id = post));
create policy own on post_pictures for insert to sutna_app with check (
  exists (select from posts p where p.id = post and p.author = app.me())
  and app.my_picture(picture)
);

grant select, insert (post, place, words) on poll_choices to sutna_app;
create policy see on poll_choices for select to sutna_app using (exists (select from posts p where p.id = post));
create policy own on poll_choices for insert to sutna_app with check (
  exists (select from posts p where p.id = post and p.poll_ends is not null and p.author = app.me())
);
grant select, insert (post, place) on poll_votes to sutna_app;
create policy own on poll_votes for select to sutna_app using (person = app.me());
create policy vote on poll_votes for insert to sutna_app with check (
  person = app.me() and app.active()
  and exists (select from posts p where p.id = post and p.poll_ends > now())
);

grant select, insert (post, kind), update (kind), delete on cheers to sutna_app;
create policy see on cheers for select to sutna_app using (exists (select from posts p where p.id = post));
create policy cheer on cheers for insert to sutna_app
  with check (person = app.me() and app.active() and exists (select from posts p where p.id = post));
create policy own on cheers for update to sutna_app using (person = app.me()) with check (person = app.me());
create policy uncheer on cheers for delete to sutna_app using (person = app.me());

grant select, insert (id, post, parent, author, words), delete on remarks to sutna_app;
grant update (words, changed_at) on remarks to sutna_app;
create policy see on remarks for select to sutna_app using (
  removed_at is null
  and app.seen(author)
  and exists (select from posts p where p.id = post)
);
-- Whoever wrote the post decides who may comment on it. In a room, its members may.
create policy write on remarks for insert to sutna_app with check (
  app.active()
  and author = app.me()
  and exists (select from posts p where p.id = post and (
    p.author = app.me()
    or (not p.closed and case when p.room is null then app.lets_me(p.author, 'remark') else app.inside(p.room) end)))
  and (parent is null or app.is_first(parent, post))
);
create policy change on remarks for update to sutna_app
  using (author = app.me()) with check (author = app.me());
-- One's own comment, or anybody's under one's own post.
create policy unwrite on remarks for delete to sutna_app using (
  author = app.me() or exists (select from posts p where p.id = post and p.author = app.me()));

grant select, insert (remark), delete on remark_cheers to sutna_app;
create policy see on remark_cheers for select to sutna_app using (exists (select from remarks r where r.id = remark));
create policy cheer on remark_cheers for insert to sutna_app
  with check (person = app.me() and app.active() and exists (select from remarks r where r.id = remark));
create policy uncheer on remark_cheers for delete to sutna_app using (person = app.me());

grant select, insert (post), delete on saved to sutna_app;
create policy own on saved for all to sutna_app
  using (person = app.me()) with check (person = app.me() and exists (select from posts p where p.id = post));

grant select, insert, delete on tags to sutna_app;
create policy see on tags for select to sutna_app using (exists (select from posts p where p.id = post));
create policy own on tags for insert to sutna_app with check (
  exists (select from posts p where p.id = post and p.author = app.me()));
create policy untag on tags for delete to sutna_app using (
  exists (select from posts p where p.id = post and p.author = app.me()));

-- Three at most stand at the top of a profile.
create function app.few_pins() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from posts where author = new.author and pinned_at is not null and id <> new.id) >= 3 then
    raise exception 'three pins' using errcode = '55000';
  end if;
  return new;
end $$;
create trigger few_pins before update of pinned_at on posts for each row
  when (new.pinned_at is not null and old.pinned_at is null) execute function app.few_pins();

-- What keeps one person from being worn down by another. It holds for everybody, on every way in.

-- The same words, again and again: a third time within an hour is refused.
create function app.once_is_enough(said text) returns void
  language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if char_length(said) >= 16 and (
    select count(*) from (
      select words from posts where author = app.me() and id > app.since(now() - interval '1 hour')
      union all select words from remarks where author = app.me() and id > app.since(now() - interval '1 hour')
      union all select words from messages where author = app.me() and id > app.since(now() - interval '1 hour')
    ) mine where app.plain(mine.words) = app.plain(said)) >= 2 then
    raise exception 'said already' using errcode = '55000';
  end if;
end $$;

-- Comment after comment on one person who has not answered: six in ten minutes, and then a rest.
create function app.let_be(whom uuid) returns void
  language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if whom <> app.me() and (
    select count(*) from remarks r join posts p on p.id = r.post
    where r.author = app.me() and p.author = whom and r.id > app.since(now() - interval '10 minutes')
      and not exists (select from remarks back where back.post = p.id and back.author = whom and back.id > r.id)) >= 6 then
    raise exception 'let them be' using errcode = '55000';
  end if;
end $$;

create function app.mind_post() returns trigger language plpgsql as $$
begin
  if current_user = 'sutna_app' then perform app.once_is_enough(new.words); end if;
  return new;
end $$;
create trigger mind_post before insert on posts for each row execute function app.mind_post();

-- The words a person does not want under their posts are refused there, in any spelling.
create function app.unwelcome_in(said text, on_post uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select from posts p join people w on w.id = p.author, unnest(w.unwelcome) u
    where p.id = on_post and p.author <> app.me() and (' ' || app.light(said) || ' ') like '%' || app.light(replace(replace(u, '%', ''), '_', '')) || '%')
$$;

create function app.mind_remark() returns trigger language plpgsql as $$
begin
  if current_user <> 'sutna_app' then return new; end if;
  if app.unwelcome_in(new.words, new.post) then raise exception 'not welcome there' using errcode = '55000'; end if;
  if tg_op = 'INSERT' then
    perform app.once_is_enough(new.words);
    perform app.let_be((select author from posts where id = new.post));
  end if;
  return new;
end $$;
create trigger mind_remark before insert or update of words on remarks for each row execute function app.mind_remark();

-- Counts are kept by the database, and nobody can write them.
create function app.tally() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_table_name = 'cheers' then
    if tg_op <> 'INSERT' then
      update posts set cheers = cheers - 1,
        cheer_kinds = case when (cheer_kinds->>old.kind)::int <= 1 then cheer_kinds - old.kind
                      else jsonb_set(cheer_kinds, array[old.kind], to_jsonb((cheer_kinds->>old.kind)::int - 1)) end
      where id = old.post;
    end if;
    if tg_op <> 'DELETE' then
      update posts set cheers = cheers + 1,
        cheer_kinds = cheer_kinds || jsonb_build_object(new.kind, coalesce((cheer_kinds->>new.kind)::int, 0) + 1)
      where id = new.post;
    end if;
  elsif tg_table_name = 'remarks' then
    update posts set remarks = remarks + (case tg_op when 'INSERT' then 1 else -1 end) where id = coalesce(new.post, old.post);
  elsif tg_table_name = 'remark_cheers' then
    update remarks set cheers = cheers + (case tg_op when 'INSERT' then 1 else -1 end) where id = coalesce(new.remark, old.remark);
  elsif tg_table_name = 'poll_votes' then
    update poll_choices set votes = votes + 1 where post = new.post and place = new.place;
  elsif tg_table_name = 'posts' then
    update rooms set last_at = now() where id = new.room;
  end if;
  return null;
end $$;
create trigger tally after insert or delete or update of kind on cheers for each row execute function app.tally();
create trigger tally after insert or delete on remarks for each row execute function app.tally();
create trigger tally after insert or delete on remark_cheers for each row execute function app.tally();
create trigger tally after insert on poll_votes for each row execute function app.tally();
create trigger tally after insert on posts for each row when (new.room is not null) execute function app.tally();
