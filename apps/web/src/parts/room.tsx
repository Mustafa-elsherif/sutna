import type { Room, RoomCard, RoomKind, Tint } from "@sutna/core/types";
import type { ReactNode } from "react";
import { Link } from "wouter";
import { many, MEMBERS, number, say } from "../lib/say.ts";
import { Shape } from "../ui/bits.tsx";
import { Icon, type IconName } from "../ui/icon.tsx";
import { usePicture } from "../ui/picture.tsx";

export const ROOM_KINDS: Record<RoomKind, { icon: IconName; ar: string; en: string; many: [string, string] }> = {
  club: { icon: "star", ar: "نادي", en: "Club", many: ["أندية", "Clubs"] },
  course: { icon: "book-open", ar: "مقرر", en: "Course", many: ["مقررات", "Courses"] },
  class: { icon: "graduation-cap", ar: "دفعة", en: "Class", many: ["دفعات", "Classes"] },
  project: { icon: "wrench", ar: "مشروع", en: "Project", many: ["مشاريع", "Projects"] },
  interest: { icon: "soccer-ball", ar: "هواية", en: "Interest", many: ["هوايات", "Interests"] },
  office: { icon: "buildings", ar: "مكتب", en: "Office", many: ["مكاتب", "Offices"] },
};
const SHAPE_OF: Record<Tint, "s" | "u" | "t"> = { coral: "s", purple: "u", teal: "t" };

/** The face of a room: its own picture, or the shape of its colour. */
export function RoomFace({ of: r, size = 54 }: { of: Pick<RoomCard, "tint" | "cover" | "kind">; size?: number }) {
  const url = usePicture(r.cover, size > 100 ? "large" : "small");
  return (
    <span className={`room-face ${r.tint}`} style={{ width: size, height: size }} aria-hidden>
      {url ? (
        <img src={url} alt="" loading="lazy" decoding="async" />
      ) : (
        <Shape of={SHAPE_OF[r.tint]} tint="rgb(255 255 255 / 0.92)" />
      )}
    </span>
  );
}

export function RoomRow({ of: r, end }: { of: RoomCard & Partial<Room>; end?: ReactNode }) {
  return (
    <Link href={`/rooms/${r.id}`} className="room-row">
      <RoomFace of={r} />
      <span className="grow">
        <span className="strong">
          <bdi>{r.name}</bdi>
          {r.official && <Icon name="seal-check" full label={say("رسمية", "Official")} />}
        </span>
        <span className="dim small">
          {say(ROOM_KINDS[r.kind].ar, ROOM_KINDS[r.kind].en)} · {many(r.members, MEMBERS)}
          {r.door === "hidden" && ` · ${say("مخفية", "Hidden")}`}
        </span>
      </span>
      {end ?? (r.new_posts ? <span className="new-count">{r.new_posts > 20 ? "+20" : number(r.new_posts)}</span> : null)}
    </Link>
  );
}

export function RoomTile({ of: r }: { of: Room }) {
  const url = usePicture(r.cover, "small");
  return (
    <Link href={`/rooms/${r.id}`} className={`room-tile ${r.tint}`}>
      <span className="room-tile-top">
        {url ? (
          <img src={url} alt="" loading="lazy" decoding="async" />
        ) : (
          <Shape of={SHAPE_OF[r.tint]} tint="rgb(255 255 255 / 0.22)" />
        )}
      </span>
      <span className="strong">
        <bdi>{r.name}</bdi>
        {r.official && <Icon name="seal-check" full label={say("رسمية", "Official")} />}
      </span>
      <span className="dim small">
        {r.door === "ask" && <Icon name="lock-simple" />}
        {many(r.members, MEMBERS)}
      </span>
    </Link>
  );
}
