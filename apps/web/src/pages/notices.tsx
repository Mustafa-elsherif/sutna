import type { Card, Notice, NoticeKind } from "@sutna/core/types";
import { useEffect } from "react";
import { Link } from "wouter";
import { ask, stale, usePages } from "../lib/api.ts";
import { say } from "../lib/say.ts";
import { ago, daysAway } from "../lib/time.ts";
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
  thanks: { icon: "star", tint: "coral" },
  "room-asked": { icon: "door", tint: "purple" },
  "room-in": { icon: "door", tint: "teal" },
  "room-invited": { icon: "users-three", tint: "purple" },
  "room-post": { icon: "megaphone-simple", tint: "coral" },
  "event-new": { icon: "calendar-dots", tint: "coral" },
  "event-in": { icon: "ticket", tint: "teal" },
  "event-off": { icon: "calendar-dots", tint: "coral" },
  "ride-asked": { icon: "car-profile", tint: "purple" },
  "ride-in": { icon: "car-profile", tint: "teal" },
  "ride-no": { icon: "car-profile", tint: "coral" },
  "ride-off": { icon: "car-profile", tint: "coral" },
  "hours-taken": { icon: "clock", tint: "purple" },
  "hours-off": { icon: "clock", tint: "coral" },
  "moment-love": { icon: "heart", tint: "coral" },
  "letter-open": { icon: "envelope-simple-open", tint: "teal" },
  removed: { icon: "shield-check", tint: "coral" },
};

const who = (actor: Card | null, others: number): string => {
  const name = actor?.name ?? say("حد", "Someone");
  if (others === 0) return name;
  if (others === 1) return say(`${name} وواحد كمان`, `${name} and one other`);
  return say(`${name} و${others} غيره`, `${name} and ${others} others`);
};

/** What happened, in one sentence. The name stands apart so that it can be set in bold. */
function sentence(n: Notice): [string, string] {
  const some = n.others > 0;
  const quote = n.words ? `: ${n.words}` : "";
  switch (n.kind) {
    case "cheer":
      return [
        who(n.actor, n.others),
        say(`${some ? "تفاعلوا" : "تفاعل"} مع اللي كتبته${quote}`, `reacted to what you wrote${quote}`),
      ];
    case "remark":
      return [who(n.actor, 0), say(`علّق${quote}`, `commented${quote}`)];
    case "reply":
      return [who(n.actor, 0), say(`رد عليك${quote}`, `replied to you${quote}`)];
    case "remark-cheer":
      return [who(n.actor, n.others), say(`${some ? "عجبهم" : "عجبه"} تعليقك${quote}`, `liked your comment${quote}`)];
    case "mention":
      return [who(n.actor, 0), say(`ذكرك${quote}`, `mentioned you${quote}`)];
    case "answer":
      return ["", say(`تعليقك اتختار حل للسؤال${quote}`, `Your comment was chosen as the answer${quote}`)];
    case "follow":
      return [who(n.actor, n.others), say(some ? "بيتابعوك" : "بيتابعك", some ? "follow you" : "follows you")];
    case "thanks":
      return [who(n.actor, 0), say(`شكرك${quote}`, `thanked you${quote}`)];
    case "room-asked":
      return [
        who(n.actor, n.others),
        say(`${some ? "عايزين يدخلوا" : "عايز يدخل"} ${n.words}`, `${some ? "ask" : "asks"} to join ${n.words}`),
      ];
    case "room-in":
      return ["", say(`بقيت عضو في ${n.words}`, `You are now in ${n.words}`)];
    case "room-invited":
      return [who(n.actor, 0), say(`عزمك على ${n.words}`, `invited you to ${n.words}`)];
    case "room-post":
      return [who(n.actor, 0), say(`كتب تنبيه${quote}`, `announced${quote}`)];
    case "event-new":
      return ["", say(`فعالية جديدة${quote}`, `New event${quote}`)];
    case "event-in":
      return ["", say(`فضي مكان، وبقى ليك في ${n.words}`, `A seat opened and it is yours: ${n.words}`)];
    case "event-off":
      return ["", say(`الفعالية اتلغت${quote}`, `Called off${quote}`)];
    case "ride-asked":
      return [who(n.actor, 0), say(`عايز يركب معاك (${n.words})`, `asks to ride with you (${n.words})`)];
    case "ride-in":
      return [who(n.actor, 0), say(`حجزلك مكان في مشوار ${n.words}`, `saved you a seat (${n.words})`)];
    case "ride-no":
      return ["", say(`مفيش مكان في مشوار ${n.words}`, `No seat this time (${n.words})`)];
    case "ride-off":
      return ["", say(`مشوار ${n.words} اتلغى`, `The ride was called off (${n.words})`)];
    case "hours-taken":
      return [who(n.actor, 0), say(`حجز معاد في ساعاتك${quote}`, `took a turn in your office hours${quote}`)];
    case "hours-off":
      return [who(n.actor, 0), say(`لغى معاد كان معاك${quote}`, `called off a turn you had${quote}`)];
    case "moment-love":
      return [who(n.actor, n.others), say(`${some ? "حبوا" : "حب"} ذكرى ضفتها`, "loved a memory you added")];
    case "letter-open":
      return ["", say(`رسالة اتفتحت النهارده${quote}`, `A letter opened today${quote}`)];
    case "removed":
      return ["", say(`المشرفين شالوا حاجة كتبتها${quote}`, `The moderators removed something of yours${quote}`)];
  }
}

const pathOf = (n: Notice): string => {
  if (n.post) return `/post/${n.post}`;
  if (n.event) return `/events/${n.event}`;
  if (n.ride) return "/campus/rides";
  if (n.kind.startsWith("hours")) return "/campus/hours";
  if (n.room) return `/rooms/${n.room}`;
  if (n.kind === "letter-open" || n.kind === "moment-love") return "/memories";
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
      {isPending && <Bones />}
      {error && <Trouble of={error} again={() => void refetch()} />}
      {today.length > 0 && <h2 className="part">{say("النهارده", "Today")}</h2>}
      {today.map((n) => (
        <Row of={n} key={n.id} />
      ))}
      {before.length > 0 && <h2 className="part">{say("قبل كده", "Earlier")}</h2>}
      {before.map((n) => (
        <Row of={n} key={n.id} />
      ))}
      {!isPending && !error && items.length === 0 && (
        <Empty shape="t" title={say("مفيش جديد", "Nothing new")}>
          {say("لما حد يرد عليك أو يعزمك، هتلاقيه هنا.", "When someone answers or invites you, it will be here.")}
        </Empty>
      )}
      <More when={hasNextPage} load={() => void fetchNextPage()} busy={isFetchingNextPage} />
    </>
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
