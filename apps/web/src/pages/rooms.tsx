import type { Door, Room, RoomKind, Tint } from "@sutna/core/types";
import { useState } from "react";
import { useLocation } from "wouter";
import { ask, stale, useAsk, useDo } from "../lib/api.ts";
import { say } from "../lib/say.ts";
import { ROOM_KINDS, RoomRow, RoomTile } from "../parts/room.tsx";
import { Bones, Empty, Switch, Trouble } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
import { Photo } from "../ui/picture.tsx";
import { usePictures } from "../ui/picker.tsx";
import { Radios } from "../ui/radios.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { Top } from "../ui/top.tsx";

export const DOORS: Record<
  Door,
  { icon: "globe-simple" | "lock-simple" | "eye-slash"; ar: string; en: string; help: [string, string] }
> = {
  open: {
    icon: "globe-simple",
    ar: "مفتوحة",
    en: "Open",
    help: ["أي حد في الجامعة يقرا ويدخل", "Anyone at the university reads and joins"],
  },
  ask: {
    icon: "lock-simple",
    ar: "بطلب",
    en: "By request",
    help: ["الكل شايف إنها موجودة، والأعضاء بس بيقروا", "Everyone sees that it exists, only members read"],
  },
  hidden: {
    icon: "eye-slash",
    ar: "مخفية",
    en: "Hidden",
    help: ["محدش يعرف عنها غير اللي اتعزم", "Only those invited know of it"],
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
        title={say("المجموعات", "Rooms")}
        end={
          <button type="button" className="btn soft little" onClick={() => setMaking(true)}>
            <Icon name="plus" />
            {say("مجموعة جديدة", "New room")}
          </button>
        }
      />
      {error && <Trouble of={error} again={() => void refetch()} />}
      {!data && !error && <Bones />}
      {invited.length > 0 && (
        <section className="block">
          <h2>{say("اتعزمت على", "You are invited to")}</h2>
          {invited.map((r) => (
            <RoomRow of={r} key={r.id} end={<span className="chip coral">{say("شوف الدعوة", "See")}</span>} />
          ))}
        </section>
      )}
      {data && (
        <section className="block">
          <h2>{say("مجموعاتي", "My rooms")}</h2>
          {mine.map((r) => (
            <RoomRow of={r} key={r.id} />
          ))}
          {mine.length === 0 && (
            <Empty shape="s" title={say("مش في أي مجموعة لسه", "You are in no room yet")}>
              {say("ادخل دفعتك أو نادي بيعجبك من تحت.", "Join your class or a club you like from below.")}
            </Empty>
          )}
        </section>
      )}
      {data && data.others.length > 0 && (
        <section className="block">
          <h2>{say("اكتشف", "Discover")}</h2>
          <div className="chips scroll" role="group" aria-label={say("النوع", "Kind")}>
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
    <Sheet title={of ? say("إعدادات المجموعة", "Room settings") : say("مجموعة جديدة", "New room")} onClose={onClose}>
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
          <span>{say("نوعها", "Kind")}</span>
          <Radios
            label={say("نوعها", "Kind")}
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
        <span>{say("عن إيه؟", "What is it about?")}</span>
        <textarea className="input" maxLength={1200} value={about} onChange={(e) => setAbout(e.target.value)} dir="auto" />
      </label>
      <div className="field">
        <span>{say("مين يدخل؟", "Who comes in?")}</span>
        <Radios
          look="list"
          label={say("مين يدخل؟", "Who comes in?")}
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
        <span>{say("شكلها", "Its look")}</span>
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
            {say("صورة غلاف", "Cover")}
          </button>
          {cover.field}
        </div>
      </div>
      <Switch
        label={say("المسؤولين بس اللي ينشروا", "Only its leads post")}
        help={say("مناسب للمكاتب والتنبيهات. الكل يقدر يعلق.", "Right for offices and announcements. Everyone may comment.")}
        on={leads}
        set={setLeads}
      />
      {of && (
        <Switch
          label={say("اقفل المجموعة", "Close the room")}
          help={say("تفضل مقروءة، ومحدش يكتب فيها", "It stays to be read, and nobody writes in it")}
          on={closed}
          set={setClosed}
        />
      )}
      <button type="submit" className="btn main wide" disabled={name.trim().length < 2 || cover.busy || save.isPending}>
        {of ? say("احفظ", "Save") : say("اعملها", "Make it")}
      </button>
    </form>
  );
}
