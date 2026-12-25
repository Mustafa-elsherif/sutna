import { asOwner, type Db, type Sql } from "../db.ts";
import { schoolOf } from "../university.ts";
import { tagsIn } from "../writing.ts";
import { type Actor, CAST as PEOPLE } from "./cast.ts";
import * as content from "./content.ts";
import type { PostSeed, RemarkSeed } from "./content.ts";
import { inEnglish } from "./english.ts";
import MADE from "./pictures.json" with { type: "json" };

/** Who they are and what they say, in the language of the visitor. seed() sets it before anything
 * is written, and there is one seeding in the life of a demo. */
let told = { ...content, CAST: PEOPLE };
let tell = <T>(of: T): T => of;

/** The photos of the demo, by name. `n` is the number in the file's name. */
const PICTURES: Record<string, { n: number; width: number; height: number; tint: string; words: string; bytes: number }> = MADE;

/** The ids of the demo's own people and pictures never change, so that a picture's address can be
 * known from its id alone. A photo that has not been chosen yet is simply not there. */
export const pictureId = (key: string | undefined): string | null => {
  const picture = key === undefined ? undefined : PICTURES[key];
  return picture ? `00000000-0000-7000-8000-0000000002${picture.n.toString(16).padStart(2, "0")}` : null;
};
const personId = (key: string): string => {
  const at = told.CAST.findIndex((a) => a.key === key);
  if (at < 0) throw new Error(`there is nobody called ${key}`);
  return `00000000-0000-7000-8000-0000000001${at.toString(16).padStart(2, "0")}`;
};

/** Always the same luck, so that every visit finds the same university. */
function luck(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) | 0;
    return ((s ^ (s >>> 14)) >>> 0) / 4_294_967_296;
  };
}
const some = <T>(from: readonly T[], many: number, draw: () => number): T[] =>
  from
    .map((x) => [draw(), x] as const)
    .sort(([a], [b]) => a - b)
    .slice(0, many)
    .map(([, x]) => x);

const DAY = 1440;
/** An hour of a day counted from today. "soon" is today while there is time, and else tomorrow. */
export function dayAt(on: number | "soon", hour: number, now = new Date()): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (on === "soon" ? 0 : on), 0, Math.round(hour * 60));
  if (on === "soon" && d.getTime() - now.getTime() < 40 * 60_000) d.setDate(d.getDate() + 1);
  return d;
}
const dateOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayFrom = (on: number) => dateOf(dayAt(on, 12));

/** Fill an empty Sutna with a university of invented people in the middle of an ordinary week. */
export async function seed(db: Db, language: "ar" | "en" = "ar"): Promise<void> {
  if (language === "en") {
    tell = inEnglish;
    told = inEnglish({ ...content, CAST: PEOPLE });
  }
  const [full] = await asOwner(db, (sql) => sql`select id from people limit 1`);
  if (full) return;
  await asOwner(db, async (sql) => {
    await people(sql);
    const rooms = await makeRooms(sql);
    const events = await makeEvents(sql, rooms);
    const posts = await makePosts(sql, rooms);
    await makeRides(sql);
    await officeHours(sql);
    await memories(sql, events);
    await talk(sql);
    await trouble(sql);
    await news(sql, posts, rooms, events);
  });
}

const as = (sql: Sql, key: string) => sql`select set_config('app.me', ${personId(key)}, true)`;

async function people(sql: Sql): Promise<void> {
  const draw = luck(7);
  const [first] = told.CAST;
  const row = async (id: string, a: Actor, state = "active") => {
    const joined = (a.class_of ? Math.max(2, 30 - (a.class_of - 2026) * 6) : 34) * 30 - Math.floor(draw() * 40);
    await sql`
      insert into people (id, email, name, listed_as, role, school, program, class_of, headline, about, skills, links, moderator, admin, state,
                          joined_at, seen_at)
      values (${id}, ${`${a.listed.split(" ")[0]?.toLowerCase()}.${a.key}@example.edu`}, ${a.name}, ${a.listed}, ${a.role}::app.role,
              ${a.school ?? schoolOf(a.program ?? null)}, ${a.program}, ${a.class_of}, ${a.headline}, ${a.about ?? ""}, ${a.skills ?? []}::text[],
              ${a.links ?? []}::text[], ${a.moderator ?? false}, ${a.admin ?? false}, ${state},
              now() - make_interval(days => ${joined}), now() - make_interval(mins => ${Math.floor(draw() ** 3 * 9 * DAY)}))`;
  };
  for (const a of told.CAST) await row(personId(a.key), a);
  const base = { role: "student" as const, class_of: 2029, headline: "" };
  await row("00000000-0000-7000-8000-0000000003a0", {
    ...base,
    key: "seller",
    name: told.TROUBLE.seller.name,
    listed: told.TROUBLE.seller.listed,
  });
  await row(
    "00000000-0000-7000-8000-0000000003a1",
    { ...base, key: "old", name: tell("إعلانات الكورسات"), listed: "Course Ads" },
    "suspended",
  );

  for (const [key, p] of Object.entries(PICTURES)) {
    await sql`insert into pictures (id, owner, width, height, tint, words, bytes)
              values (${pictureId(key)}, ${personId((first as Actor).key)}, ${p.width}, ${p.height}, ${p.tint}, ${tell(p.words)}, ${p.bytes})`;
  }
  for (const a of told.CAST) {
    if (a.photo || a.cover) {
      await sql`update people set photo = ${pictureId(a.photo)}, cover = ${pictureId(a.cover)}
                where id = ${personId(a.key)}`;
    }
  }

  // Who follows whom: classmates mostly, and the few whom everyone follows.
  const known = new Set(["hala", "omar", "yasmine", "ahmed", "nour", "menna"]);
  const pairs = told.CAST.flatMap((a) =>
    told.CAST.filter((b) => {
      if (a === b) return false;
      const near = a.program !== undefined && a.program === b.program;
      return draw() < (near ? 0.75 : known.has(b.key) ? 0.62 : 0.22);
    }).map((b) => [personId(a.key), personId(b.key)] as const),
  )
    // Nour does not know the newcomer who writes to her, nor all of those she may come to know.
    .filter(([a, b]) => !(a === personId("nour") && ["lina", "salma", "farida", "hana", "jana"].some((k) => b === personId(k))));
  await sql`insert into follows (follower, followed) select a, b from unnest(${pairs.map(([a]) => a)}::uuid[], ${pairs.map(([, b]) => b)}::uuid[]) t(a, b)`;

  for (const t of told.THANKS) {
    await sql`insert into thanks (id, giver, taker, words, skill)
              values (uuidv7(make_interval(days => ${-t.ago})), ${personId(t.by)}, ${personId(t.to)}, ${t.words}, ${t.skill})`;
  }
  for (const p of told.PROJECTS) {
    await sql`insert into projects (owner, title, about, link, picture, year, mates)
              values (${personId(p.by)}, ${p.title}, ${p.about}, ${p.link}, ${pictureId(p.picture)}, ${p.year}, ${p.mates.map(personId)}::uuid[])`;
  }
}

async function makeRooms(sql: Sql): Promise<Map<string, string>> {
  const draw = luck(11);
  const rooms = new Map<string, string>();
  for (const [i, r] of told.ROOMS.entries()) {
    const [made] = await sql<{ id: string }>`
      insert into rooms (id, name, about, kind, door, tint, cover, only_leads, official, founder)
      values (uuidv7(make_interval(days => ${-400 + i * 9})), ${r.name}, ${r.about}, ${r.kind}, ${r.door ?? "open"}, ${r.tint},
              ${pictureId(r.cover)}, ${r.only_leads ?? false}, ${r.official ?? false}, ${personId(r.owner)}) returning id`;
    const id = (made as { id: string }).id;
    rooms.set(r.key, id);
    const line = (keys: string[], part: string, state = "in") =>
      keys.map((k) => ({ person: personId(k), part, state, days: Math.floor(draw() * 300), seen: Math.floor(draw() * 700) }));
    const members = [
      ...line([r.owner], "owner"),
      ...line(r.leads ?? [], "lead"),
      ...line(r.members, "member"),
      ...line(r.asked ?? [], "member", "asked"),
      ...line(r.invited ?? [], "member", "invited"),
    ];
    await sql`
      insert into members (room, person, part, state, at, seen_at)
      select ${id}::uuid, m.person, m.part, m.state, now() - make_interval(days => m.days), now() - make_interval(mins => m.seen)
      from jsonb_to_recordset(${JSON.stringify(members)}::jsonb) m(person uuid, part text, state text, days int, seen int)`;
  }
  return rooms;
}

async function makeEvents(sql: Sql, rooms: Map<string, string>): Promise<Map<string, string>> {
  const events = new Map<string, string>();
  for (const e of told.EVENTS) {
    const from = dayAt(e.on, e.from);
    const to = new Date(from.getTime() + e.hours * 3_600_000);
    const [made] = await sql<{ id: string }>`
      insert into events (id, room, host, title, about, place, starts_at, ends_at, seats, cover, tint)
      values (uuidv7('-9 days'::interval), ${e.room ? rooms.get(e.room) : null}, ${personId(e.by)}, ${e.title}, ${e.about}, ${e.place},
              ${from.toISOString()}::timestamptz, ${to.toISOString()}::timestamptz, ${e.seats}, ${pictureId(e.cover)}, ${e.tint})
      returning id`;
    const id = (made as { id: string }).id;
    events.set(e.key, id);
    for (const [i, key] of e.going.entries()) {
      await sql`insert into guests (event, person, state, at, came_at)
                values (${id}, ${personId(key)}, 'going', now() - make_interval(hours => ${90 - i * 5}), ${e.came?.includes(key) ? from.toISOString() : null}::timestamptz)`;
    }
    for (const key of e.maybe ?? [])
      await sql`insert into guests (event, person, state) values (${id}, ${personId(key)}, 'maybe')`;
  }
  return events;
}

/** @nour in the text of the demo becomes a mention of her. */
const settle = (words: string): string =>
  words.replaceAll(/@([a-z]+)/g, (typed, key: string) => {
    const a = told.CAST.find((c) => c.key === key);
    return a ? `@[${a.name}](${personId(key)})` : typed;
  });

async function makePosts(sql: Sql, rooms: Map<string, string>): Promise<Map<string, string>> {
  const draw = luck(23);
  const posts = new Map<string, string>();
  const everyone = told.CAST.map((c) => c.key);
  // The oldest is written first, as it was.
  for (const p of told.POSTS.toSorted((a, b) => b.ago - a.ago)) {
    const id = await makePost(sql, p, rooms);
    if (p.key) posts.set(p.key, id);
    const able = (
      p.room
        ? membersOf(p.room)
        : p.audience === "program"
          ? everyone.filter((k) => told.CAST.find((c) => c.key === k)?.program === "ai-data")
          : everyone
    ).filter((k) => k !== p.by);
    const kinds = Object.entries(p.cheers ?? {}).flatMap(([kind, many]) => Array.from({ length: many }, () => kind));
    const by = some(able, kinds.length, draw);
    await sql`insert into cheers (post, person, kind)
              select ${id}::uuid, p, k from unnest(${by.map(personId)}::uuid[], ${kinds.slice(0, by.length)}::text[]) t(p, k)`;
    if (p.poll) {
      await sql`insert into poll_choices (post, place, words)
                select ${id}::uuid, n - 1, w from unnest(${p.poll.choices.map(([w]) => w)}::text[]) with ordinality t(w, n)`;
      const votes = p.poll.choices.flatMap(([, many], place) => Array.from({ length: many }, () => place));
      // Those one may come in as have not voted yet, so that they can.
      const voters = some(
        able.filter((k) => !["nour", "hala", "menna", "ahmed"].includes(k)),
        votes.length,
        draw,
      );
      await sql`insert into poll_votes (post, person, place)
                select ${id}::uuid, p, v from unnest(${voters.map(personId)}::uuid[], ${votes.slice(0, voters.length)}::int[]) t(p, v)`;
    }
    for (const r of p.remarks ?? []) await makeRemark(sql, p, id, r, null, able, draw);
  }
  return posts;
}

const membersOf = (room: string): string[] => {
  const r = told.ROOMS.find((x) => x.key === room);
  return r ? [r.owner, ...(r.leads ?? []), ...r.members] : [];
};

async function makePost(sql: Sql, p: PostSeed, rooms: Map<string, string>): Promise<string> {
  const actor = told.CAST.find((a) => a.key === p.by) as Actor;
  const words = settle(p.words);
  const audience = p.room ? "room" : (p.audience ?? "everyone");
  const is = {
    school: schoolOf(actor.program ?? null),
    program: actor.program,
    class: String(actor.class_of),
    everyone: null,
    room: null,
  }[audience];
  const { until, ...details } = p.details ?? {};
  if (typeof until === "number") Object.assign(details, { until: dayFrom(until) });
  await as(sql, p.by);
  const [made] = await sql<{ id: string }>`
    insert into posts (id, author, hidden, room, kind, words, audience, audience_is, details, poll_ends, settled)
    values (uuidv7(make_interval(secs => ${-Math.round(p.ago * 60)})), ${p.hidden ? null : personId(p.by)}, ${p.hidden ?? false}, ${p.room ? rooms.get(p.room) : null},
            ${p.kind ?? "post"}, ${words}, ${audience}, ${is}, ${JSON.stringify(details)}::jsonb,
            ${p.poll ? new Date(Date.now() + p.poll.days * 86_400_000 - p.ago * 60_000).toISOString() : null}::timestamptz, ${p.settled ?? false})
    returning id`;
  const { id } = made as { id: string };
  const pictures = (p.pictures ?? []).flatMap((key) => pictureId(key) ?? []);
  for (const [i, picture] of pictures.entries()) {
    await sql`insert into post_pictures (post, place, picture) values (${id}, ${i}, ${picture})`;
  }
  const tags = tagsIn(p.words);
  if (tags.length > 0) await sql`insert into tags (tag, post) select app.plain(t), ${id}::uuid from unnest(${tags}::text[]) t`;
  return id;
}

async function makeRemark(
  sql: Sql,
  p: PostSeed,
  post: string,
  r: RemarkSeed,
  parent: string | null,
  able: string[],
  draw: () => number,
): Promise<void> {
  await as(sql, r.by);
  const ago = Math.max(0.5, p.ago - r.after);
  const [made] = await sql<{ id: string }>`
    insert into remarks (id, post, parent, author, hidden, words)
    values (uuidv7(make_interval(secs => ${-Math.round(ago * 60)})), ${post}, ${parent}, ${r.asker ? null : personId(r.by)}, ${r.asker ?? false}, ${settle(r.words)})
    returning id`;
  const { id } = made as { id: string };
  if (r.cheers) {
    const by = some(
      able.filter((k) => k !== r.by),
      r.cheers,
      draw,
    ).map(personId);
    await sql`insert into remark_cheers (remark, person) select ${id}::uuid, p from unnest(${by}::uuid[]) p`;
  }
  if (r.answer && p.settled) await sql`update posts set answer = ${id} where id = ${post}`;
  for (const reply of r.replies ?? []) await makeRemark(sql, p, post, reply, id, able, draw);
}

async function officeHours(sql: Sql): Promise<void> {
  for (const h of told.HOURS) {
    const starts = dayAt(h.on, h.at);
    const [made] = await sql<{ id: string }>`
      insert into hours (owner, place, words, starts_at, ends_at, minutes)
      values (${personId(h.by)}, ${h.place}, ${h.words ?? ""}, ${starts.toISOString()}::timestamptz,
              ${new Date(starts.getTime() + h.many * h.minutes * 60_000).toISOString()}::timestamptz, ${h.minutes})
      returning id`;
    for (const [n, key, words = ""] of h.taken) {
      await sql`insert into turns (hour, n, person, words) values (${(made as { id: string }).id}, ${n}, ${personId(key)}, ${words})`;
    }
  }
}

async function makeRides(sql: Sql): Promise<void> {
  for (const r of told.RIDES) {
    const [made] = await sql<{ id: string }>`
      insert into rides (driver, way, area, spot, leaves_at, seats, for_women, words)
      values (${personId(r.by)}, ${r.way}, ${r.area}, ${r.spot}, ${dayAt(r.on, r.at).toISOString()}::timestamptz, ${r.seats}, ${r.for_women ?? false}, ${r.words ?? ""})
      returning id`;
    for (const [key, state, words = ""] of r.riders ?? []) {
      await sql`insert into riders (ride, person, state, words) values (${(made as { id: string }).id}, ${personId(key)}, ${state}, ${words})`;
    }
  }
}

async function memories(sql: Sql, events: Map<string, string>): Promise<void> {
  const draw = luck(31);
  for (const m of told.MOMENTS) {
    const picture = pictureId(m.picture);
    if (!picture) continue;
    // A year ago today, whatever today is.
    const on =
      m.on === 365
        ? dateOf(new Date(new Date().setFullYear(new Date().getFullYear() - 1)))
        : typeof m.on === "number"
          ? dayFrom(-m.on)
          : m.on;
    const [made] = await sql<{ id: string }>`
      insert into moments (id, adder, class_of, event, picture, words, taken_on)
      values (uuidv7(${on}::date + interval '20 hours' - now()), ${personId(m.by)}, ${m.class_of}, ${m.event ? events.get(m.event) : null}, ${picture}, ${m.words}, ${on})
      returning id`;
    const lovers = some(
      told.CAST.map((c) => c.key).filter((k) => k !== m.by),
      Math.min(m.loves, told.CAST.length - 1),
      draw,
    ).map(personId);
    await sql`insert into moment_loves (moment, person) select ${(made as { id: string }).id}::uuid, p from unnest(${lovers}::uuid[]) p`;
  }
  for (const l of told.LETTERS) {
    const opens = typeof l.opens === "number" ? dayFrom(l.opens) : l.opens;
    const [made] = await sql<{ id: string }>`
      insert into letters (id, author, class_of, title, opens_on, tint)
      values (uuidv7(make_interval(days => ${-l.written})), ${personId(l.by)}, ${l.class_of}, ${l.title}, ${opens}, ${l.tint}) returning id`;
    await sql`insert into letter_words (letter, words, picture) values (${(made as { id: string }).id}, ${l.words}, ${pictureId(l.picture)})`;
  }
}

async function talk(sql: Sql): Promise<void> {
  for (const c of told.CHATS) {
    const ids = c.people.map(personId);
    const pair = c.title ? null : ids.toSorted().join(" ");
    const [made] = await sql<{ id: string }>`insert into chats (pair, title) values (${pair}, ${c.title}) returning id`;
    const { id } = made as { id: string };
    await sql`insert into talkers (chat, person, known) select ${id}::uuid, p, not p = any(${(c.strangers ?? []).map(personId)}::uuid[]) from unnest(${ids}::uuid[]) p`;
    for (const [by, ago, words] of c.lines) {
      await sql`insert into messages (id, chat, author, words, at)
                values (uuidv7(make_interval(mins => ${-ago})), ${id}, ${personId(by)}, ${words}, now() - make_interval(mins => ${ago}))`;
    }
    for (const key of c.people) {
      await sql`update talkers set read_at = now() - make_interval(mins => ${c.read?.[key] ?? 0}), known = not ${c.strangers?.includes(key) ?? false}
                where chat = ${id} and person = ${personId(key)}`;
    }
  }
}

async function trouble(sql: Sql): Promise<void> {
  const report = async (target: string, reason: string, by: [string, string][]) => {
    for (const [key, words] of by) {
      await as(sql, key);
      await sql`insert into reports (reporter, kind, target, reason, words) values (${personId(key)}, 'post', ${target}, ${reason}, ${words})`;
    }
  };
  const [sold] = await sql<{ id: string }>`
    insert into posts (id, author, words) values (uuidv7('-50 minutes'::interval), '00000000-0000-7000-8000-0000000003a0', ${told.TROUBLE.seller.words}) returning id`;
  await report((sold as { id: string }).id, "spam", [
    ["farida", tell("يرسل النص نفسه إلى كل طلاب السنة الأولى")],
    ["mariam", ""],
    ["ziad", ""],
  ]);
  await as(sql, "seif");
  const [unkind] = await sql<{ id: string }>`
    insert into posts (id, hidden, kind, words) values (uuidv7('-140 minutes'::interval), true, 'question', ${told.TROUBLE.unkind}) returning id`;
  await report((unkind as { id: string }).id, "harassment", [
    ["salma", tell("الحديث عن شخص معروف")],
    ["samy", ""],
  ]);

  // What the moderators did before today, each line tied to the one before it.
  const past: [string, number, string, string][] = [
    ["noha", 31, "removed post", tell("إعلان كورسات خارجي متكرر")],
    ["menna", 31, "removed person", tell("حساب إعلانات، ثلاثة بلاغات")],
    ["omar", 18, "kept remark", tell("خلاف في الرأي، لا إهانة فيه")],
    ["noha", 6, "removed remark", tell("رقم هاتف زميلة دون إذنها")],
  ];
  for (const [key, days, action, words] of past) {
    await sql`
      with last as (select coalesce((select hash from book order by n desc limit 1), '\\x00'::bytea) as h),
           line as (select now() - make_interval(days => ${days}) as at, ${personId(key)}::uuid as actor, ${action}::text as action, ${words}::text as words)
      insert into book (at, actor, action, words, before, hash)
      select at, actor, action, words, h, app.line_hash(h, at, actor, action, null, words) from last, line`;
  }
}

/** What each of those one may come in as finds waiting. */
async function news(
  sql: Sql,
  posts: Map<string, string>,
  rooms: Map<string, string>,
  events: Map<string, string>,
): Promise<void> {
  const send = (
    to: string,
    ago: number,
    kind: string,
    by: string | null,
    more: { post?: string; room?: string; event?: string; words?: string },
  ) =>
    sql`insert into notices (id, person, kind, actor, post, room, event, words, seen_at)
        values (uuidv7(make_interval(mins => ${-ago})), ${personId(to)}, ${kind}, ${by ? personId(by) : null}, ${more.post ? posts.get(more.post) : null},
                ${more.room ? rooms.get(more.room) : null}, ${more.event ? events.get(more.event) : null}, ${more.words ?? ""},
                ${ago > 600 ? new Date(Date.now() - (ago - 60) * 60_000).toISOString() : null}::timestamptz)`;
  const arm = tell("أمسك الذراع الكوب لأول مرة دون أن يكسره");
  await send("nour", 5, "cheer", "ahmed", { post: "arm", words: arm });
  await send("nour", 7, "cheer", "yasmine", { post: "arm", words: arm });
  await send("nour", 16, "remark", "seif", {
    post: "arm",
    words: tell("النسخة القادمة من القابض أخف بثلاثين جرامًا، وتمسك بيضة. نظريًا."),
  });
  await send("nour", 27, "remark", "hala", { post: "arm", words: tell("أريد أن أراه في المحاضرة القادمة يا نور.") });
  await send("nour", 32, "cheer", "omar", { post: "arm", words: arm });
  await send("nour", 130, "room-invited", "mariam", { room: "surprise", words: tell("مفاجأة للدكتورة هالة") });
  await send("nour", 2900, "follow", "nada", {});
  await send("nour", 12 * DAY, "thanks", "hala", { words: tell("شرحت الـ gradient descent لزملائها أفضل مما شرحته أنا.") });
  await send("hala", 24, "reply", "nour", { post: "arm", words: tell("سأحضره يا دكتورة، ومعه أكواب بلاستيكية") });
  await send("hala", 300, "cheer", "rawan", { words: tell("أطرح السؤال نفسه كل عام في أول محاضرة") });
  await send("menna", 40, "remark", "lina", { room: "affairs", words: tell("هل الصورة بخلفية بيضاء أم بأي خلفية؟") });
  await send("ahmed", 2.1 * DAY - 95, "remark", "noha", {
    post: "firstjob",
    words: tell("هل يمكننا استضافتك في يوم التوظيف لتقولها بنفسك؟"),
  });
  await send("ahmed", 90, "cheer", "habiba", { post: "firstjob", words: tell("ستة أشهر في أول وظيفة بعد التخرج") });
  await send("omar", 200, "room-asked", "youssef", { room: "class28", words: tell("ذكاء اصطناعي ٢٠٢٨") });
}
