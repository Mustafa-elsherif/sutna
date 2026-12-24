-- What people write, and who it is for.

create table posts (
  id          uuid primary key default uuidv7(),
  author      uuid references people on delete cascade,  -- nobody, when asked without a name
  hidden      boolean not null default false,
  room        uuid references rooms on delete cascade,
  kind        text not null default 'post'
              check (kind in ('post', 'question', 'team', 'lost', 'found', 'notice')),
  words       text not null default '' check (char_length(words) <= 5000),
  audience    text not null default 'everyone'
              check (audience in ('everyone', 'school', 'program', 'class', 'followers', 'room')),
  audience_is text,  -- which school, program or class
  details     jsonb not null default '{}' check (pg_column_size(details) < 4000),
  poll_ends   timestamptz,
  settled     boolean not null default false,  -- answered, complete, or given back
  answer      uuid,
  cheers      int not null default 0,
  cheer_kinds jsonb not null default '{}',  -- how many of each
  remarks     int not null default 0,
  changed_at  timestamptz,
  removed_at  timestamptz,  -- by a moderator; an author's own delete is a real one
  check (hidden = (author is null)),
  check (not hidden or (kind = 'question' and audience <> 'followers')),
  check ((room is not null) = (audience = 'room')),
  check ((audience in ('school', 'program', 'class')) = (audience_is is not null))
);
create index posts_author on posts (author, id desc);
create index posts_room on posts (room, id desc) where room is not null;
create index posts_open on posts (id desc) where room is null and removed_at is null;
create index posts_kind on posts (kind, id desc) where kind <> 'post' and removed_at is null;
create index posts_words on posts using gin (to_tsvector('simple', app.light(words)));

-- Who asked without a name. The role that serves requests cannot read this table; two moderators
-- together can have one line of it opened, and that is written down (see 007).
create table hidden_authors (
  item        uuid primary key,
  person      uuid not null references people on delete cascade
);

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
  author      uuid references people on delete cascade,
  hidden      boolean not null default false,
  words       text not null check (char_length(words) between 1 and 2000),
  cheers      int not null default 0,
  changed_at  timestamptz,
  removed_at  timestamptz,
  check (hidden = (author is null))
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

create function app.wrote(what uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as
  $$ select exists (select from hidden_authors where item = what and person = app.me()) $$;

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
  where p.id = any (whom) and p.state = 'active' and case o.audience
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
alter table hidden_authors enable row level security;
alter table post_pictures enable row level security;
alter table poll_choices enable row level security;
alter table poll_votes enable row level security;
alter table cheers enable row level security;
alter table remarks enable row level security;
alter table remark_cheers enable row level security;
alter table saved enable row level security;
alter table tags enable row level security;

grant select, delete on posts to sutna_app;
grant insert (id, author, hidden, room, kind, words, audience, audience_is, details, poll_ends) on posts to sutna_app;
grant update (words, details, settled, answer, changed_at) on posts to sutna_app;

create policy see on posts for select to sutna_app using (
  removed_at is null
  and (author is null or app.seen(author))
  and case audience
    when 'everyone' then true
    when 'room' then app.can_read(room)
    when 'followers' then author = app.me()
      or exists (select from follows f where f.follower = app.me() and f.followed = author)
    when 'school' then author = app.me() or audience_is = app.my('school')
    when 'program' then author = app.me() or audience_is = app.my('program')
    when 'class' then author = app.me() or audience_is = app.my('class')
    else false
  end
);
create policy write on posts for insert to sutna_app with check (
  app.active()
  and (author = app.me() or hidden)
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
  using (author = app.me() or app.wrote(id)) with check (author = app.me() or app.wrote(id));
create policy unwrite on posts for delete to sutna_app using (author = app.me() or app.wrote(id));

grant select, insert, delete on post_pictures to sutna_app;
create policy see on post_pictures for select to sutna_app using (exists (select from posts p where p.id = post));
create policy own on post_pictures for insert to sutna_app with check (
  exists (select from posts p where p.id = post and (p.author = app.me() or app.wrote(p.id)))
  and app.my_picture(picture)
);

grant select, insert (post, place, words) on poll_choices to sutna_app;
create policy see on poll_choices for select to sutna_app using (exists (select from posts p where p.id = post));
create policy own on poll_choices for insert to sutna_app with check (
  exists (select from posts p where p.id = post and p.poll_ends is not null and (p.author = app.me() or app.wrote(p.id)))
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

grant select, insert (id, post, parent, author, hidden, words), delete on remarks to sutna_app;
grant update (words, changed_at) on remarks to sutna_app;
create policy see on remarks for select to sutna_app using (
  removed_at is null
  and (author is null or app.seen(author))
  and exists (select from posts p where p.id = post)
);
-- Only who asked a question without a name may answer in it without one.
create policy write on remarks for insert to sutna_app with check (
  app.active()
  and (author = app.me() or (hidden and app.wrote(post)))
  and exists (select from posts p where p.id = post and (p.room is null or app.inside(p.room)))
  and (parent is null or app.is_first(parent, post))
);
create policy change on remarks for update to sutna_app
  using (author = app.me() or app.wrote(id)) with check (author = app.me() or app.wrote(id));
create policy unwrite on remarks for delete to sutna_app using (author = app.me() or app.wrote(id));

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
  exists (select from posts p where p.id = post and (p.author = app.me() or app.wrote(p.id))));
create policy untag on tags for delete to sutna_app using (
  exists (select from posts p where p.id = post and (p.author = app.me() or app.wrote(p.id))));

-- Keep who asked, before the row itself is there without a name.
create function app.keep_hidden() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.hidden then
    insert into hidden_authors (item, person) values (new.id, app.me());
  end if;
  return new;
end $$;
create trigger keep_hidden before insert on posts for each row execute function app.keep_hidden();
create trigger keep_hidden before insert on remarks for each row execute function app.keep_hidden();

create function app.forget_hidden() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from hidden_authors where item = old.id;
  return null;
end $$;
create trigger forget_hidden after delete on posts for each row when (old.hidden) execute function app.forget_hidden();
create trigger forget_hidden after delete on remarks for each row when (old.hidden) execute function app.forget_hidden();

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
