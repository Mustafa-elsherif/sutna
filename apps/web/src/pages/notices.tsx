import type { Card, Notice, NoticeKind } from "@sutna/core/types";
import { useEffect } from "react";
import { Link } from "wouter";
import { ask, stale, useAsk, useDo, usePages } from "../lib/api.ts";
import { say } from "../lib/say.ts";
import { ago, daysAway } from "../lib/time.ts";
import { PersonRow } from "../parts/person.tsx";
import { Avatar } from "../ui/avatar.tsx";
import { Bones, Empty, More, Trouble } from "../ui/bits.tsx";
import { Icon, type IconName } from "../ui/icon.tsx";
import { Top } from "../ui/top.tsx";

const MARKS: Record<NoticeKind, { icon: IconName; tint: string }> = {
  cheer: { icon: "thumbs-up", tint: "purple" },
  remark: { icon: "chat-circle", tint: "purple" },
  reply: { icon: "arrow-bend-up-left", tint: "purple" },
  "remark-cheer": { icon: "heart", tint: "coral" },
  mention: { icon: "hash", tint: "purple" },
  answer: { icon: "check", tint: "teal" },
  follow: { icon: "user-plus", tint: "teal" },
  "follow-ask": { icon: "user-plus", tint: "purple" },
  "follow-yes": { icon: "user-check", tint: "teal" },
  "story-love": { icon: "heart", tint: "coral" },
  thanks: { icon: "star", tint: "coral" },
  "room-asked": { icon: "door", tint: "purple" },
  "room-in": { icon: "door", tint: "teal" },
  "room-invited": { icon: "users-three", tint: "purple" },
  "room-post": { icon: "megaphone-simple", tint: "coral" },
  "event-new": { icon: "calendar-dots", tint: "coral" },
  "event-off": { icon: "calendar-dots", tint: "coral" },
  "moment-love": { icon: "heart", tint: "coral" },
  removed: { icon: "shield-check", tint: "coral" },
};

const who = (actor: Card | null, others: number): string => {
  const name = actor?.name ?? say("شخص", "Someone");
  if (others === 0) return name;
  if (others === 1) return say(`${name} وشخص آخر`, `${name} and one other`);
  return say(`${name} و${others} آخرون`, `${name} and ${others} others`);
};

/** What happened, in one sentence. The name stands apart so that it can be set in bold. */
function sentence(n: Notice): [string, string] {
  const some = n.others > 0;
  const quote = n.words ? `: ${n.words}` : "";
  switch (n.kind) {
    case "cheer":
      return [who(n.actor, n.others), say(`${some ? "تفاعلوا" : "تفاعل"} مع منشورك${quote}`, `reacted to your post${quote}`)];
    case "remark":
      return [who(n.actor, 0), say(`علّق${quote}`, `commented${quote}`)];
    case "reply":
      return [who(n.actor, 0), say(`رد عليك${quote}`, `replied to you${quote}`)];
    case "remark-cheer":
      return [who(n.actor, n.others), say(`${some ? "أعجبهم" : "أعجبه"} تعليقك${quote}`, `liked your comment${quote}`)];
    case "mention":
      return [who(n.actor, 0), say(`ذكرك${quote}`, `mentioned you${quote}`)];
    case "answer":
      return [who(n.actor, 0), say(`اختار تعليقك إجابةً لسؤاله${quote}`, `marked your comment as the answer${quote}`)];
    case "follow":
      return [who(n.actor, n.others), say(some ? "يتابعونك" : "يتابعك", some ? "follow you" : "follows you")];
    case "follow-ask":
      return [who(n.actor, 0), say("يطلب متابعتك", "asked to follow you")];
    case "follow-yes":
      return [who(n.actor, 0), say("قبل طلب متابعتك", "accepted your follow request")];
    case "story-love":
      return [who(n.actor, n.others), say(`${some ? "أعجبتهم" : "أعجبته"} قصتك`, "liked your story")];
    case "thanks":
      return [who(n.actor, 0), say(`شكرك${quote}`, `recommended you${quote}`)];
    case "room-asked":
      return [
        who(n.actor, n.others),
        say(`${some ? "يطلبون الانضمام" : "يطلب الانضمام"} إلى ${n.words}`, `${some ? "ask" : "asks"} to join ${n.words}`),
      ];
    case "room-in":
      return ["", say(`أصبحت عضوًا في ${n.words}`, `You joined ${n.words}`)];
    case "room-invited":
      return [who(n.actor, 0), say(`دعاك إلى ${n.words}`, `invited you to ${n.words}`)];
    case "room-post":
      return [who(n.actor, 0), say(`نشر إعلانًا${quote}`, `announced${quote}`)];
    case "event-new":
      return ["", say(`فعالية جديدة${quote}`, `New event${quote}`)];
    case "event-off":
      return ["", say(`أُلغيت الفعالية${quote}`, `Event cancelled${quote}`)];
    case "moment-love":
      return [who(n.actor, n.others), say(`${some ? "أعجبتهم" : "أعجبته"} ذكرى أضفتها`, "loved your photo")];
    case "removed":
      return ["", say(`أزال المشرفون محتوى كتبته${quote}`, `Moderators removed your content${quote}`)];
  }
}

const pathOf = (n: Notice): string => {
  if (n.post) return `/post/${n.post}`;
  if (n.event) return `/events/${n.event}`;
  if (n.room) return `/rooms/${n.room}`;
  if (n.kind === "moment-love") return "/memories";
  if (n.kind === "removed") return "/about";
  return n.actor ? `/people/${n.actor.id}` : "/";
};

export function Notices() {
  const { items, error, isPending, hasNextPage, fetchNextPage, isFetchingNextPage, refetch } = usePages<Notice>("/notices");
  const fresh = items.some((n) => !n.seen);
  useEffect(() => {
    // They were seen by being shown. The marks stay until one leaves, so that the new can be told.
    if (fresh)
      void ask("PUT", "/notices/seen").then(
        () => stale("/counts"),
        () => {},
      );
  }, [fresh]);
  const today = items.filter((n) => daysAway(n.at) === 0);
  const before = items.filter((n) => daysAway(n.at) !== 0);
  return (
    <>
      <Top
        title={say("الإشعارات", "Notifications")}
        end={
          <Link href="/settings/notices" className="round" aria-label={say("إعدادات الإشعارات", "Notification settings")}>
            <Icon name="gear-six" />
          </Link>
        }
      />
      <FollowAsks />
      {isPending && <Bones />}
      {error && <Trouble of={error} again={() => void refetch()} />}
      {today.length > 0 && <h2 className="part">{say("اليوم", "Today")}</h2>}
      {today.map((n) => (
        <Row of={n} key={n.id} />
      ))}
      {before.length > 0 && <h2 className="part">{say("سابقًا", "Earlier")}</h2>}
      {before.map((n) => (
        <Row of={n} key={n.id} />
      ))}
      {!isPending && !error && items.length === 0 && (
        <Empty shape="t" title={say("لا يوجد جديد", "No notifications")}>
          {say("حين يرد عليك أحد أو يدعوك، ستجد الخبر هنا.", "Replies, invitations and updates will appear here.")}
        </Empty>
      )}
      <More when={hasNextPage} load={() => void fetchNextPage()} busy={isFetchingNextPage} />
    </>
  );
}

/** Those who ask to follow a private account. */
function FollowAsks() {
  const { data } = useAsk<Card[]>("/me/follow-asks");
  const answer = useDo(({ id, yes }: { id: string; yes: boolean }) => ask("PUT", `/me/follow-asks/${id}`, { yes }), {
    done: () => stale("/me/follow-asks", "/counts", "/people"),
  });
  if (!data || data.length === 0) return null;
  return (
    <section className="block">
      <h2>{say("طلبات المتابعة", "Follow requests")}</h2>
      {data.map((c) => (
        <PersonRow
          of={c}
          key={c.id}
          end={
            <>
              <button type="button" className="btn main little" onClick={() => answer.mutate({ id: c.id, yes: true })}>
                {say("قبول", "Confirm")}
              </button>
              <button type="button" className="btn little" onClick={() => answer.mutate({ id: c.id, yes: false })}>
                {say("رفض", "Delete")}
              </button>
            </>
          }
        />
      ))}
    </section>
  );
}

function Row({ of: n }: { of: Notice }) {
  const [name, words] = sentence(n);
  const { icon, tint } = MARKS[n.kind];
  return (
    <Link href={pathOf(n)} className={n.seen ? "notice" : "notice new"}>
      <span className="notice-face">
        {n.actor ? (
          <Avatar of={n.actor} size={48} />
        ) : (
          <span className={`notice-icon ${tint}`}>
            <Icon name={icon} full />
          </span>
        )}
        {n.actor && (
          <span className={`notice-mark ${tint}`}>
            <Icon name={icon} full />
          </span>
        )}
      </span>
      <span className="grow">
        <span dir="auto" className="notice-words">
          {name && <strong>{name} </strong>}
          {words}
        </span>
        <span className="dim small">{ago(n.at)}</span>
      </span>
    </Link>
  );
}
