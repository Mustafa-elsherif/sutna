import type { PostKind, Room } from "@sutna/core/types";
import { useState } from "react";
import { useMe } from "../lib/me.tsx";
import { firstName } from "../lib/names.ts";
import { say } from "../lib/say.ts";
import { Avatar } from "../ui/avatar.tsx";
import { Icon } from "../ui/icon.tsx";
import { Composer } from "./later.tsx";

/** The way into writing, at the top of a page. */
export function WriteBar({ room }: { room?: Pick<Room, "id" | "name" | "part"> }) {
  const me = useMe();
  const [open, setOpen] = useState<PostKind | null>(null);
  return (
    <section className="write-bar" aria-label={say("اكتب", "Create")}>
      <Avatar of={me} size={42} />
      <button type="button" className="grow say" onClick={() => setOpen("post")}>
        {room
          ? say("اكتب شيئًا للمجموعة", "Write something to the group")
          : say(`شارك شيئًا مع زملائك يا ${firstName(me.name)}`, `Share something with your campus, ${firstName(me.name)}`)}
      </button>
      <button
        type="button"
        className="round"
        onClick={() => setOpen("question")}
        aria-label={say("اطرح سؤالًا", "Ask a question")}
      >
        <Icon name="question" />
      </button>
      {open && <Composer kind={open} room={room} onClose={() => setOpen(null)} />}
    </section>
  );
}
