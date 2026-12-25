import { asOwner } from "./db.ts";
import type { Host, PushAddress } from "./host.ts";
import type { Act } from "./kit.ts";
import type { NoticeKind } from "./types.ts";
import { readable } from "./writing.ts";

export interface About {
  post?: string | null;
  remark?: string | null;
  room?: string | null;
  event?: string | null;
  ride?: string | null;
  words?: string;
  nameless?: boolean;
  /** An item whose writer has been told already. */
  already?: string | undefined;
}

/** Put a notice before some people, and call them once everything is written. The database leaves
 * out the one who did it, those who turned this kind off, and anyone with a block between. */
export async function tell(a: Act<unknown>, whom: string[], kind: NoticeKind, about: About = {}): Promise<void> {
  if (whom.length === 0) return;
  const rows = await a.sql<{ id: string | null }>`
    select app.tell(whom, ${kind}, ${about.post}::uuid, ${about.remark}::uuid, ${about.room}::uuid, ${about.event}::uuid,
                    ${about.ride}::uuid, ${readable(about.words ?? "")}, ${about.nameless ?? false}) as id
    from unnest(${whom}::uuid[]) whom`;
  deliverLater(a, rows);
}

/** The same for whoever wrote a post or a remark, without learning who that is. */
export async function tellWriter(a: Act<unknown>, kind: NoticeKind, item: string, about: About): Promise<void> {
  const rows = await a.sql<{ id: string | null }>`
    select app.tell_writer(${kind}, ${about.post}::uuid, ${about.remark}::uuid, ${item}::uuid,
                           ${readable(about.words ?? "")}, ${about.nameless ?? false}, ${about.already}::uuid) as id`;
  deliverLater(a, rows);
}

/** Tell the people a text mentions, those of them who can open where it stands. */
export async function tellMentioned(a: Act<unknown>, whom: string[], post: string, about: About): Promise<void> {
  if (whom.length === 0) return;
  const able = await a.sql<{ id: string }>`select id from app.who_can_open(${post}, ${whom}::uuid[]) id`;
  await tell(
    a,
    able.map((p) => p.id),
    "mention",
    { ...about, post },
  );
}

function deliverLater(a: Act<unknown>, rows: { id: string | null }[]): void {
  const ids = rows.flatMap((r) => (r.id ? [r.id] : []));
  if (ids.length > 0) a.after(() => deliver(a.host, ids));
}

interface Outgoing {
  person: string;
  kind: NoticeKind;
  actor: string | null;
  words: string;
  language: "ar" | "en";
  post: string | null;
  room: string | null;
  event: string | null;
  ride: string | null;
  pushes: PushAddress[];
}

export async function deliver(host: Host, ids: string[]): Promise<void> {
  const notes = await asOwner(
    host.db,
    (sql) => sql<Outgoing>`
      select n.person, n.kind, a.name as actor, n.words, p.language, n.post, n.room, n.event, n.ride,
             coalesce((select jsonb_agg(jsonb_build_object('endpoint', u.endpoint, 'keys', u.keys))
                       from pushes u where u.person = n.person), '[]') as pushes
      from notices n join people p on p.id = n.person left join people a on a.id = n.actor
      where n.id = any(${ids}::uuid[])`,
  );
  host.live.tell(
    notes.map((n) => n.person),
    { kind: "notice" },
  );
  for (const n of notes) {
    // Someone with the page open has been told already.
    if (host.live.isHere(n.person)) continue;
    await push(host, n.pushes, {
      title: "Sutna · صوتنا",
      body: sentence(n),
      path: pathOf(n),
      tag: `${n.kind} ${n.post ?? n.room ?? n.event ?? n.ride ?? ""}`,
    });
  }
}

export async function push(
  host: Host,
  to: PushAddress[],
  note: { title: string; body: string; path: string; tag: string },
): Promise<void> {
  if (!host.push || to.length === 0) return;
  const answers = await Promise.allSettled(to.map((address) => (host.push as NonNullable<Host["push"]>)(address, note)));
  const gone = to.filter((_, i) => answers[i]?.status === "fulfilled" && answers[i].value === "gone").map((t) => t.endpoint);
  if (gone.length > 0) await asOwner(host.db, (sql) => sql`delete from pushes where endpoint = any(${gone})`);
}

export const pathOf = (n: Pick<Outgoing, "post" | "room" | "event" | "ride" | "kind">): string => {
  if (n.post) return `/post/${n.post}`;
  if (n.event) return `/events/${n.event}`;
  if (n.ride) return "/campus/rides";
  if (n.kind.startsWith("hours")) return "/campus/hours";
  if (n.room) return `/rooms/${n.room}`;
  return "/notices";
};

const SENTENCES: Record<NoticeKind, { ar: string; en: string }> = {
  cheer: { ar: "تفاعل {who} مع منشورك", en: "{who} reacted to your post" },
  remark: { ar: "{who} علّق: {words}", en: "{who} commented: {words}" },
  reply: { ar: "رد عليك {who}: {words}", en: "{who} replied: {words}" },
  "remark-cheer": { ar: "أعجب {who} بتعليقك", en: "{who} liked your comment" },
  mention: { ar: "{who} ذكرك: {words}", en: "{who} mentioned you: {words}" },
  answer: { ar: "اختير تعليقك إجابةً للسؤال", en: "Your comment was marked as the answer" },
  follow: { ar: "بدأ {who} متابعتك", en: "{who} started following you" },
  thanks: { ar: "{who} شكرك: {words}", en: "{who} recommended you: {words}" },
  "room-asked": { ar: "يطلب {who} الانضمام إلى {words}", en: "{who} asks to join {words}" },
  "room-in": { ar: "أصبحت عضوًا في {words}", en: "You joined {words}" },
  "room-invited": { ar: "دعاك {who} إلى {words}", en: "{who} invited you to {words}" },
  "room-post": { ar: "إعلان: {words}", en: "Announcement: {words}" },
  "event-new": { ar: "فعالية جديدة: {words}", en: "New event: {words}" },
  "event-in": { ar: "توفر لك مقعد في {words}", en: "You got a seat at {words}" },
  "event-off": { ar: "أُلغيت: {words}", en: "Event cancelled: {words}" },
  "ride-asked": { ar: "يطلب {who} مقعدًا في مشوارك: {words}", en: "{who} requested a seat in your ride: {words}" },
  "ride-in": { ar: "حجز لك {who} مقعدًا: {words}", en: "{who} confirmed your seat: {words}" },
  "ride-no": { ar: "المشوار اكتمل: {words}", en: "The ride is full: {words}" },
  "ride-off": { ar: "أُلغي المشوار: {words}", en: "Ride cancelled: {words}" },
  "hours-taken": { ar: "حجز {who} موعدًا معك: {words}", en: "{who} booked a slot in your office hours: {words}" },
  "hours-off": { ar: "ألغى {who} موعدًا كان معك: {words}", en: "{who} cancelled your booking: {words}" },
  "moment-love": { ar: "أعجبت {who} ذكرى أضفتها", en: "{who} loved your photo" },
  "letter-open": { ar: "فُتحت رسالة من الماضي: {words}", en: "A letter from the past has opened: {words}" },
  removed: { ar: "المشرفين شالوا حاجة كتبتها: {words}", en: "The moderators removed something you wrote: {words}" },
};

export function sentence(n: { kind: NoticeKind; actor: string | null; words: string; language: "ar" | "en" }): string {
  const who = n.actor ?? (n.language === "ar" ? "حد" : "Someone");
  return SENTENCES[n.kind][n.language].replace("{who}", who).replace("{words}", n.words);
}
