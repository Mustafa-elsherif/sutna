import type { Teller } from "@sutna/core/types";
import { useState } from "react";
import { stale, useAsk } from "../lib/api.ts";
import { useMe } from "../lib/me.tsx";
import { firstName } from "../lib/names.ts";
import { say } from "../lib/say.ts";
import { Avatar } from "../ui/avatar.tsx";
import { Icon } from "../ui/icon.tsx";
import { StorySheet, StoryViewer } from "./later.tsx";

/** Those whose stories are open, at the top of the home page. */
export function StoryRow() {
  const me = useMe();
  const { data } = useAsk<Teller[]>("/stories");
  const [open, setOpen] = useState<number | null>(null);
  const [making, setMaking] = useState(false);
  const mine = data?.findIndex((t) => t.mine) ?? -1;
  return (
    <section className="strip" aria-label={say("القصص", "Stories")}>
      <div className="ring">
        <button
          type="button"
          className={mine >= 0 ? "ring-line" : "ring-line none"}
          onClick={() => (mine >= 0 ? setOpen(mine) : setMaking(true))}
          aria-label={mine >= 0 ? say("قصتك", "Your story") : say("أضف قصة", "Add a story")}
        >
          <span className="ring-in">
            <Avatar of={me} size={62} />
          </span>
        </button>
        <button type="button" className="ring-add" onClick={() => setMaking(true)} aria-label={say("قصة جديدة", "New story")}>
          <Icon name="plus" />
        </button>
        <span className="ring-name">{say("قصتك", "Your story")}</span>
      </div>
      {data?.map(
        (t, i) =>
          !t.mine && (
            <button type="button" className="ring" key={t.who.id} onClick={() => setOpen(i)}>
              <span className={`ring-line${t.fresh ? "" : " seen"}${t.close ? " close" : ""}`}>
                <span className="ring-in">
                  <Avatar of={t.who} size={62} />
                </span>
              </span>
              <bdi className="ring-name">{firstName(t.who.name)}</bdi>
              <span className="sr">
                {t.fresh ? say("قصة لم ترها", "has a new story") : say("شاهدتها", "seen")}
                {t.close && say("، للأصدقاء المقربين", ", for close friends")}
              </span>
            </button>
          ),
      )}
      {!data && Array.from({ length: 5 }, (_, i) => <span className="ring bone-ring" key={i} aria-hidden />)}
      {open !== null && data && <StoryViewer of={data} from={open} onClose={() => (setOpen(null), stale("/stories"))} />}
      {making && <StorySheet onClose={() => setMaking(false)} />}
    </section>
  );
}
