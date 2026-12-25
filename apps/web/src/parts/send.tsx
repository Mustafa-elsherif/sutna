import type { Card, ChatCard, Post } from "@sutna/core/types";
import { useState } from "react";
import { ask, stale, useAsk, useDo } from "../lib/api.ts";
import { say } from "../lib/say.ts";
import { share } from "../lib/share.ts";
import { Avatar } from "../ui/avatar.tsx";
import { Held, useHeld } from "../ui/held.tsx";
import { Icon } from "../ui/icon.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { toast } from "../ui/toast.tsx";
import { firstName } from "../lib/names.ts";

/** Pass a post on, in a message. Whoever may not open the post is shown only that something was sent. */
export function SendSheet({ post, onClose }: { post: Post; onClose: () => void }) {
  return (
    <Sheet title={say("إرسال إلى", "Send to")} onClose={onClose} narrow>
      <SendForm post={post} />
    </Sheet>
  );
}

type To = { chat: string; name: string; face: Card | null } | { person: string; name: string; face: Card | null };
const keyOf = (t: To) => ("chat" in t ? t.chat : t.person);

function SendForm({ post }: { post: Post }) {
  const close = useClose();
  const [q, setQ] = useState("");
  const [words, setWords] = useState("");
  const [chosen, setChosen] = useState<To[]>([]);
  const held = useHeld(words, { long: true, contact: true });
  const { data: chats } = useAsk<ChatCard[]>("/chats");
  const { data: found } = useAsk<{ people: Card[] }>(
    q.trim().length > 1 ? `/search?only=people&q=${encodeURIComponent(q.trim())}` : null,
  );
  const near: To[] = (chats ?? [])
    .filter((c) => c.known && c.open && !c.waits)
    .slice(0, 12)
    .map((c) => ({ chat: c.id, name: c.title ?? c.people[0]?.name ?? "", face: c.people[0] ?? null }));
  const list: To[] = q.trim().length > 1 ? (found?.people ?? []).map((c) => ({ person: c.id, name: c.name, face: c })) : near;
  const send = useDo(
    async () => {
      for (const to of chosen) {
        const chat = "chat" in to ? to.chat : (await ask<{ id: string }>("POST", "/chats", { people: [to.person] })).id;
        await ask("POST", `/chats/${chat}/messages`, { post: post.id, words: words.trim() });
      }
    },
    { done: () => (stale("/chats"), toast(say("أُرسل", "Sent")), close()) },
  );
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (chosen.length > 0 && held.ok) send.mutate();
      }}
    >
      <input
        className="input"
        type="search"
        value={q}
        dir="auto"
        onChange={(e) => setQ(e.target.value)}
        placeholder={say("ابحث عن شخص", "Search people")}
        aria-label={say("ابحث عن شخص", "Search people")}
      />
      <div className="send-to">
        {list.map((t) => {
          const on = chosen.some((c) => keyOf(c) === keyOf(t));
          return (
            <button
              type="button"
              key={keyOf(t)}
              aria-pressed={on}
              onClick={() => setChosen(on ? chosen.filter((c) => keyOf(c) !== keyOf(t)) : [...chosen, t])}
            >
              <Avatar of={t.face} size={58} />
              <bdi>{"chat" in t ? t.name : firstName(t.name)}</bdi>
              {on && <Icon name="check" />}
            </button>
          );
        })}
        {q.trim().length > 1 && found && list.length === 0 && (
          <p className="dim quiet">{say("لم نجد أحدًا بهذا الاسم", "No results")}</p>
        )}
      </div>
      {chosen.length > 0 && (
        <>
          <input
            className="input"
            value={words}
            maxLength={1000}
            dir="auto"
            onChange={(e) => setWords(e.target.value)}
            placeholder={say("أضف رسالة (اختياري)", "Add a message (optional)")}
            aria-label={say("رسالة", "Message")}
          />
          <Held of={held} />
          <button type="submit" className="btn main wide" disabled={!held.ok || send.isPending}>
            {say("إرسال", "Send")}
          </button>
        </>
      )}
      <button
        type="button"
        className="btn wide"
        onClick={() => (close(), void share(`/post/${post.id}`, post.words.slice(0, 80)))}
      >
        <Icon name="link-simple" />
        {say("نسخ الرابط أو مشاركته", "Copy or share link")}
      </button>
    </form>
  );
}
