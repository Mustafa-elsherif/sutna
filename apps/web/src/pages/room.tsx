import type { CampusEvent, Card, Member, Room } from "@sutna/core/types";
import { useState } from "react";
import { useLocation } from "wouter";
import { ask, stale, useAsk, useDo } from "../lib/api.ts";
import { useMe } from "../lib/me.tsx";
import { many, MEMBERS, say } from "../lib/say.ts";
import { share } from "../lib/share.ts";
import { WriteBar } from "../parts/composer.tsx";
import { EventCard } from "../parts/event.tsx";
import { PeoplePicker, PersonRow } from "../parts/person.tsx";
import { ReportSheet } from "../parts/report.tsx";
import { ROOM_KINDS, RoomFace } from "../parts/room.tsx";
import { Faces } from "../ui/avatar.tsx";
import { Bones, Empty, Spin, Trouble } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
import { usePicture } from "../ui/picture.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { toast } from "../ui/toast.tsx";
import { back, Top } from "../ui/top.tsx";
import { EventSheet } from "./event.tsx";
import { Posts } from "./home.tsx";
import { DOORS, RoomSheet } from "./rooms.tsx";

export function RoomPage({ id }: { id: string }) {
  const { data: room, error, refetch } = useAsk<Room>(`/rooms/${id}`);
  const [tab, setTab] = useState<"posts" | "events" | "people">("posts");
  const [open, setOpen] = useState<"menu" | "edit" | "invite" | "report" | null>(null);
  const cover = usePicture(room?.cover ?? null, "large");
  const come = useDo(() => ask<Room>("PUT", `/rooms/${id}/me`), {
    done: (r) => {
      stale("/rooms", "/feed", "/counts");
      if (r.state === "asked") toast(say("طلبك وصل لمسؤولين المجموعة", "Its leads have your request"));
    },
  });
  if (error) {
    return (
      <>
        <Top title={say("مجموعة", "Room")} />
        <Trouble of={error} again={() => void refetch()} />
      </>
    );
  }
  if (!room) return <Bones />;
  const reads = room.door === "open" || room.part !== null;
  const leads = room.part === "lead" || room.part === "owner";

  return (
    <>
      <header className={`cover ${room.tint}`}>
        {cover && <img src={cover} alt="" />}
        <button type="button" className="round glass" onClick={back} aria-label={say("ارجع", "Back")}>
          <Icon name="arrow-left" />
        </button>
        <span className="grow" />
        <button type="button" className="round glass" onClick={() => setOpen("menu")} aria-label={say("خيارات", "Options")}>
          <Icon name="dots-three" />
        </button>
      </header>
      <section className="room-head">
        <RoomFace of={{ ...room, cover: null }} size={64} />
        <h1>
          <bdi>{room.name}</bdi>
          {room.official && <Icon name="seal-check" full label={say("مجموعة رسمية", "An official room")} />}
        </h1>
        <p className="dim row wrap">
          <span className="row tight">
            <Icon name={ROOM_KINDS[room.kind].icon} />
            {say(ROOM_KINDS[room.kind].ar, ROOM_KINDS[room.kind].en)}
          </span>
          <span className="row tight">
            <Icon name={DOORS[room.door].icon} />
            {say(DOORS[room.door].ar, DOORS[room.door].en)}
          </span>
          <span>{many(room.members, MEMBERS)}</span>
        </p>
        {room.about && (
          <p dir="auto" className="lines">
            {room.about}
          </p>
        )}
        <div className="row">
          <Faces of={room.leads.slice(0, 5)} size={32} />
          <span className="dim small grow">{say("المسؤولين", "Leads")}</span>
          {room.state === null && !room.closed && (
            <button type="button" className="btn main" onClick={() => come.mutate()} disabled={come.isPending}>
              {room.door === "open" ? say("ادخل", "Join") : say("اطلب تدخل", "Ask to join")}
            </button>
          )}
          {room.state === "asked" && <span className="chip">{say("طلبك عند المسؤولين", "Waiting for its leads")}</span>}
          {room.state === "invited" && (
            <button type="button" className="btn main" onClick={() => come.mutate()} disabled={come.isPending}>
              {say("اقبل الدعوة", "Accept")}
            </button>
          )}
          {room.part && (
            <button type="button" className="btn little" onClick={() => setOpen("invite")} hidden={!leads}>
              <Icon name="user-plus" />
              {say("اعزم", "Invite")}
            </button>
          )}
        </div>
      </section>
      {reads ? (
        <>
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "posts"} onClick={() => setTab("posts")}>
              {say("البوستات", "Posts")}
            </button>
            <button type="button" role="tab" aria-selected={tab === "events"} onClick={() => setTab("events")}>
              {say("الفعاليات", "Events")}
            </button>
            <button type="button" role="tab" aria-selected={tab === "people"} onClick={() => setTab("people")}>
              {say("الأعضاء", "Members")}
              {room.asking > 0 && <span className="new-count">{room.asking}</span>}
            </button>
          </div>
          {tab === "posts" && (
            <>
              {room.can_write && <WriteBar room={room} />}
              {room.closed && (
                <p className="tip">
                  <Icon name="lock-simple" />
                  {say("المجموعة مقفولة. تقدر تقرا بس.", "This room is closed. It can only be read.")}
                </p>
              )}
              <Posts path={`/rooms/${id}/posts`} empty={<Empty shape="s" title={say("مفيش بوستات لسه", "No posts yet")} />} />
            </>
          )}
          {tab === "events" && <RoomEvents room={room} />}
          {tab === "people" && <Members room={room} />}
        </>
      ) : (
        <Empty shape="u" title={say("اللي جوه للأعضاء بس", "What is inside is for its members")}>
          {room.state === "invited"
            ? say("اقبل الدعوة، وهتشوف كل حاجة.", "Accept the invitation, and you will see everything.")
            : say("اطلب تدخل، والمسؤولين هيردوا عليك.", "Ask to join, and its leads will answer you.")}
        </Empty>
      )}
      {open === "menu" && (
        <Sheet title={room.name} onClose={() => setOpen(null)} narrow>
          <RoomActs room={room} then={setOpen} />
        </Sheet>
      )}
      {open === "edit" && <RoomSheet of={room} onClose={() => setOpen(null)} />}
      {open === "invite" && <InviteSheet room={room} onClose={() => setOpen(null)} />}
      {open === "report" && <ReportSheet kind="room" target={room.id} onClose={() => setOpen(null)} />}
    </>
  );
}

function RoomEvents({ room }: { room: Room }) {
  const { data } = useAsk<CampusEvent[]>(`/events?room=${room.id}`);
  const [making, setMaking] = useState(false);
  return (
    <section className="block">
      {room.can_write && (
        <button type="button" className="btn soft wide" onClick={() => setMaking(true)}>
          <Icon name="calendar-plus" />
          {say("فعالية جديدة", "New event")}
        </button>
      )}
      {!data && <Spin />}
      {data?.map((e) => (
        <EventCard of={e} key={e.id} />
      ))}
      {data?.length === 0 && <Empty shape="t" title={say("مفيش فعاليات جاية", "No events coming")} />}
      {making && <EventSheet room={room} onClose={() => setMaking(false)} />}
    </section>
  );
}

function Members({ room }: { room: Room }) {
  const me = useMe();
  const { data } = useAsk<Member[]>(`/rooms/${room.id}/members`);
  const [picked, setPicked] = useState<Member | null>(null);
  const leads = room.part === "lead" || room.part === "owner";
  const letIn = useDo((m: Member) => ask("PATCH", `/rooms/${room.id}/members/${m.id}`, { let_in: true }), {
    done: () => stale("/rooms"),
  });
  const out = useDo((m: Member) => ask("DELETE", `/rooms/${room.id}/members/${m.id}`), { done: () => stale("/rooms") });
  if (!data) return <Spin />;
  return (
    <section className="block">
      {data.map((m) => (
        <PersonRow
          key={m.id}
          of={m}
          end={
            m.state === "asked" ? (
              <span className="row tight">
                <button type="button" className="btn main little" onClick={() => letIn.mutate(m)}>
                  {say("دخّله", "Let in")}
                </button>
                <button type="button" className="round little" onClick={() => out.mutate(m)} aria-label={say("ارفض", "Decline")}>
                  <Icon name="x" />
                </button>
              </span>
            ) : (
              <span className="row tight">
                {m.state === "invited" && <span className="chip">{say("معزوم", "Invited")}</span>}
                {m.part !== "member" && (
                  <span className={`chip ${m.part === "owner" ? "purple" : ""}`}>
                    {m.part === "owner" && <Icon name="key" />}
                    {m.part === "owner" ? say("صاحبها", "Owner") : say("مسؤول", "Lead")}
                  </span>
                )}
                {leads && m.id !== me.id && m.part !== "owner" && (
                  <button
                    type="button"
                    className="round little"
                    onClick={() => setPicked(m)}
                    aria-label={say("خيارات", "Options")}
                  >
                    <Icon name="dots-three" />
                  </button>
                )}
              </span>
            )
          }
        />
      ))}
      {picked && (
        <Sheet title={picked.name} onClose={() => setPicked(null)} narrow>
          <MemberActs room={room} of={picked} />
        </Sheet>
      )}
    </section>
  );
}

function MemberActs({ room, of }: { room: Room; of: Member }) {
  const close = useClose();
  const path = `/rooms/${room.id}/members/${of.id}`;
  const done = () => {
    stale("/rooms");
    close();
  };
  const part = useDo((p: "lead" | "member") => ask("PATCH", path, { part: p }), { done });
  const out = useDo(() => ask("DELETE", path), { done });
  const hand = useDo(() => ask("PUT", `/rooms/${room.id}/owner`, { person: of.id }), { done });
  return (
    <div className="acts">
      {of.state === "in" && (
        <button type="button" onClick={() => part.mutate(of.part === "lead" ? "member" : "lead")}>
          <Icon name="shield-check" />
          {of.part === "lead" ? say("رجّعه عضو", "Make a member") : say("خليه مسؤول", "Make a lead")}
        </button>
      )}
      {room.part === "owner" && of.state === "in" && (
        <button
          type="button"
          onClick={() => confirm(say(`تسلم المجموعة لـ${of.name}؟`, `Hand the room to ${of.name}?`)) && hand.mutate()}
        >
          <Icon name="key" />
          {say("سلّمه المجموعة", "Hand over the room")}
        </button>
      )}
      <button type="button" className="bad" onClick={() => out.mutate()}>
        <Icon name="door" />
        {say("خرّجه", "Remove")}
      </button>
    </div>
  );
}

function RoomActs({ room, then }: { room: Room; then: (what: "edit" | "invite" | "report") => void }) {
  const close = useClose();
  const [, go] = useLocation();
  const leave = useDo(() => ask("DELETE", `/rooms/${room.id}/me`), {
    done: () => {
      stale("/rooms", "/feed");
      go("/rooms");
    },
  });
  const drop = useDo(() => ask("DELETE", `/rooms/${room.id}`), {
    done: () => {
      stale("/rooms", "/feed");
      go("/rooms", { replace: true });
    },
  });
  const leads = room.part === "lead" || room.part === "owner";
  return (
    <div className="acts">
      <button type="button" onClick={() => (close(), void share(`/rooms/${room.id}`, room.name))}>
        <Icon name="link-simple" />
        {say("انسخ اللينك", "Copy the link")}
      </button>
      {leads && (
        <>
          <button type="button" onClick={() => then("invite")}>
            <Icon name="user-plus" />
            {say("اعزم ناس", "Invite people")}
          </button>
          <button type="button" onClick={() => then("edit")}>
            <Icon name="sliders-horizontal" />
            {say("الإعدادات", "Settings")}
          </button>
        </>
      )}
      {room.part !== "owner" && (
        <button type="button" onClick={() => then("report")}>
          <Icon name="flag" />
          {say("بلّغ عنها", "Report")}
        </button>
      )}
      {room.state && room.part !== "owner" && (
        <button type="button" className="bad" onClick={() => leave.mutate()}>
          <Icon name="door" />
          {room.state === "in" ? say("اخرج منها", "Leave") : say("سيبها", "Never mind")}
        </button>
      )}
      {room.part === "owner" && (
        <button
          type="button"
          className="bad"
          onClick={() => confirm(say("تمسح المجموعة وكل اللي فيها؟", "Delete the room and everything in it?")) && drop.mutate()}
        >
          <Icon name="trash" />
          {say("امسح المجموعة", "Delete the room")}
        </button>
      )}
    </div>
  );
}

function InviteSheet({ room, onClose }: { room: Room; onClose: () => void }) {
  return (
    <Sheet title={say("اعزم ناس", "Invite people")} onClose={onClose}>
      <InviteForm room={room} />
    </Sheet>
  );
}
function InviteForm({ room }: { room: Room }) {
  const close = useClose();
  const [chosen, setChosen] = useState<Card[]>([]);
  const send = useDo(() => ask("POST", `/rooms/${room.id}/invite`, { people: chosen.map((c) => c.id) }), {
    done: () => {
      stale(`/rooms/${room.id}`);
      toast(say("الدعوات اتبعتت", "Invitations sent"));
      close();
    },
  });
  return (
    <div className="stack">
      <PeoplePicker chosen={chosen} set={setChosen} />
      <button
        type="button"
        className="btn main wide"
        disabled={chosen.length === 0 || send.isPending}
        onClick={() => send.mutate()}
      >
        {say("ابعت الدعوات", "Send")}
      </button>
    </div>
  );
}
