import type { Door, Room, RoomKind, Tint } from "@sutna/core/types";
import { useState } from "react";
import { useLocation } from "wouter";
import { ask, stale, useAsk, useDo } from "../lib/api.ts";
import { say } from "../lib/say.ts";
import { Sections } from "../parts/sections.tsx";
import { ROOM_KINDS, RoomRow, RoomTile } from "../parts/room.tsx";
import { Bones, Empty, Switch, Trouble } from "../ui/bits.tsx";
import { Held, useHeld } from "../ui/held.tsx";
import { Icon } from "../ui/icon.tsx";
import { Photo } from "../ui/picture.tsx";
import { usePictures } from "../ui/picker.tsx";
import { Radios } from "../ui/radios.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { Top } from "../ui/top.tsx";

export const DOORS: Record<Door, { icon: "globe-simple" | "lock-simple"; ar: string; en: string; help: [string, string] }> = {
  open: {
    icon: "globe-simple",
    ar: "مفتوحة",
    en: "Open",
    help: ["يمكن لأي فرد في الجامعة القراءة والانضمام", "Anyone at the university can read and join"],
  },
  ask: {
    icon: "lock-simple",
    ar: "بطلب",
    en: "By request",
    help: ["يراها الجميع، ولا يقرأ محتواها إلا الأعضاء", "Anyone can find it, only members can read"],
  },
};

export function Rooms() {
  const { data, error, refetch } = useAsk<{ mine: Room[]; others: Room[] }>("/rooms");
  const [kind, setKind] = useState<RoomKind | null>(null);
  const [making, setMaking] = useState(false);
  const invited = data?.mine.filter((r) => r.state === "invited") ?? [];
  const mine = data?.mine.filter((r) => r.state === "in") ?? [];
  const others = data?.others.filter((r) => !kind || r.kind === kind) ?? [];
  const kinds = [...new Set(data?.others.map((r) => r.kind))];
  return (
    <>
      <Top
        home
        title={say("المجموعات", "Groups")}
        end={
          <button type="button" className="btn soft little" onClick={() => setMaking(true)}>
            <Icon name="plus" />
            {say("مجموعة جديدة", "New group")}
          </button>
        }
      />
      <Sections />
      {error && <Trouble of={error} again={() => void refetch()} />}
      {!data && !error && <Bones />}
      {invited.length > 0 && (
        <section className="block">
          <h2>{say("دُعيت إلى", "You're invited to")}</h2>
          {invited.map((r) => (
            <RoomRow of={r} key={r.id} end={<span className="chip coral">{say("عرض الدعوة", "View")}</span>} />
          ))}
        </section>
      )}
      {data && (
        <section className="block">
          <h2>{say("مجموعاتي", "My groups")}</h2>
          {mine.map((r) => (
            <RoomRow of={r} key={r.id} />
          ))}
          {mine.length === 0 && (
            <Empty shape="s" title={say("لست في أي مجموعة بعد", "You haven't joined any groups yet")}>
              {say("انضم إلى دفعتك أو إلى ناد يعجبك من القائمة أدناه.", "Join your class or a club below.")}
            </Empty>
          )}
        </section>
      )}
      {data && data.others.length > 0 && (
        <section className="block">
          <h2>{say("اكتشف", "Discover")}</h2>
          <div className="chips scroll" role="group" aria-label={say("النوع", "Type")}>
            <button type="button" className="chip" aria-pressed={kind === null} onClick={() => setKind(null)}>
              {say("الكل", "All")}
            </button>
            {kinds.map((k) => (
              <button type="button" className="chip" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
                <Icon name={ROOM_KINDS[k].icon} />
                {say(...ROOM_KINDS[k].many)}
              </button>
            ))}
          </div>
          <div className="room-tiles">
            {others.map((r) => (
              <RoomTile of={r} key={r.id} />
            ))}
          </div>
        </section>
      )}
      {making && <RoomSheet onClose={() => setMaking(false)} />}
    </>
  );
}

export function RoomSheet({ of, onClose }: { of?: Room; onClose: () => void }) {
  return (
    <Sheet title={of ? say("إعدادات المجموعة", "Group settings") : say("مجموعة جديدة", "New group")} onClose={onClose}>
      <RoomForm of={of} />
    </Sheet>
  );
}

function RoomForm({ of }: { of?: Room }) {
  const close = useClose();
  const [, go] = useLocation();
  const [name, setName] = useState(of?.name ?? "");
  const [about, setAbout] = useState(of?.about ?? "");
  const [kind, setKind] = useState<RoomKind>(of?.kind ?? "interest");
  const [door, setDoor] = useState<Door>(of?.door ?? "open");
  const [tint, setTint] = useState<Tint>(of?.tint ?? "purple");
  const [leads, setLeads] = useState(of?.only_leads ?? false);
  const [closed, setClosed] = useState(of?.closed ?? false);
  const held = useHeld([name, about], { long: true });
  const cover = usePictures([], 1);
  const picked = cover.pictures[0];
  const save = useDo(
    () => {
      const form = { name, about, door, tint, cover: picked?.id ?? of?.cover ?? null, only_leads: leads };
      return of ? ask<Room>("PATCH", `/rooms/${of.id}`, { ...form, closed }) : ask<Room>("POST", "/rooms", { ...form, kind });
    },
    {
      done: (room) => {
        stale("/rooms");
        close();
        if (!of) go(`/rooms/${room.id}`);
      },
    },
  );
  return (
    <form
      className="stack roomy"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <label className="field">
        <span>{say("اسمها", "Name")}</span>
        <input
          className="input"
          required
          minLength={2}
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          dir="auto"
        />
      </label>
      {!of && (
        <div className="field">
          <span>{say("نوعها", "Type")}</span>
          <Radios
            label={say("نوعها", "Type")}
            value={kind}
            set={setKind}
            of={(Object.keys(ROOM_KINDS) as RoomKind[]).map((value) => ({
              value,
              label: say(ROOM_KINDS[value].ar, ROOM_KINDS[value].en),
              icon: ROOM_KINDS[value].icon,
            }))}
          />
        </div>
      )}
      <label className="field">
        <span>{say("عن ماذا؟", "Description")}</span>
        <textarea className="input" maxLength={1200} value={about} onChange={(e) => setAbout(e.target.value)} dir="auto" />
      </label>
      <div className="field">
        <span>{say("من ينضم إليها؟", "Privacy")}</span>
        <Radios
          look="list"
          label={say("من ينضم إليها؟", "Privacy")}
          value={door}
          set={setDoor}
          of={(Object.keys(DOORS) as Door[]).map((value) => ({
            value,
            label: say(DOORS[value].ar, DOORS[value].en),
            icon: DOORS[value].icon,
            help: say(...DOORS[value].help),
          }))}
        />
      </div>
      <div className="field">
        <span>{say("مظهرها", "Colour")}</span>
        <div className="row">
          {(["purple", "coral", "teal"] as const).map((t) => (
            <button
              type="button"
              key={t}
              className={`swatch ${t}`}
              aria-pressed={tint === t}
              aria-label={t}
              onClick={() => setTint(t)}
            />
          ))}
          <span className="grow" />
          {picked && <Photo of={picked} ratio="1.6" sizes="90px" className="mini" />}
          <button type="button" className="btn little" onClick={cover.choose} disabled={cover.busy}>
            <Icon name="image" />
            {say("صورة غلاف", "Cover photo")}
          </button>
          {cover.field}
        </div>
      </div>
      <Switch
        label={say("المسؤولون وحدهم ينشرون", "Only admins can post")}
        help={say("مناسب للمكاتب والإعلانات. للجميع حق التعليق.", "Best for offices and announcements. Everyone can comment.")}
        on={leads}
        set={setLeads}
      />
      {of && (
        <Switch
          label={say("إغلاق المجموعة", "Close group")}
          help={say("تبقى متاحة للقراءة، ولا يكتب فيها أحد", "Members can still read it, but no one can post")}
          on={closed}
          set={setClosed}
        />
      )}
      <Held of={held} />
      <button
        type="submit"
        className="btn main wide"
        disabled={!held.ok || name.trim().length < 2 || cover.busy || save.isPending}
      >
        {of ? say("حفظ", "Save") : say("إنشاء", "Create")}
      </button>
    </form>
  );
}
