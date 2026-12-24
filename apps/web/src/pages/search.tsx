import type { CampusEvent, Card, Post, RoomCard } from "@sutna/core/types";
import { useEffect, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { useAsk, useAskOn } from "../lib/api.ts";
import { memory, say } from "../lib/say.ts";
import { EventCard } from "../parts/event.tsx";
import { MayKnow, PersonRow } from "../parts/person.tsx";
import { PostCard } from "../parts/post.tsx";
import { RoomRow } from "../parts/room.tsx";
import { Empty, Spin, Trouble } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
import { back } from "../ui/top.tsx";

interface Found {
  people: Card[];
  rooms: RoomCard[];
  events: CampusEvent[];
  posts: Post[];
}
type Only = "people" | "rooms" | "events" | "posts";
const KEY = "sutna.searched";
const searched = (): string[] => JSON.parse(memory.read(KEY) ?? "[]") as string[];

export function Search() {
  const first = new URLSearchParams(useSearch()).get("q") ?? "";
  const [, go] = useLocation();
  const [typed, setTyped] = useState(first);
  const [q, setQ] = useState(first);
  const [only, setOnly] = useState<Only | null>(null);
  const [past, setPast] = useState(searched);
  useEffect(() => {
    const later = setTimeout(() => {
      const next = typed.trim();
      setQ(next);
      go(next ? `/search?q=${encodeURIComponent(next)}` : "/search", { replace: true });
    }, 220);
    return () => clearTimeout(later);
  }, [typed, go]);
  const keep = () => {
    if (q.length < 2) return;
    const next = [q, ...past.filter((p) => p !== q)].slice(0, 8);
    setPast(next);
    memory.write(KEY, JSON.stringify(next));
  };
  const { data, error, isFetching } = useAskOn<Found>(
    q ? `/search?q=${encodeURIComponent(q)}${only ? `&only=${only}` : ""}` : null,
  );
  const none = data && data.people.length + data.rooms.length + data.events.length + data.posts.length === 0;
  const TABS: [Only | null, string, string][] = [
    [null, "الكل", "All"],
    ["people", "ناس", "People"],
    ["posts", "بوستات", "Posts"],
    ["rooms", "مجموعات", "Rooms"],
    ["events", "فعاليات", "Events"],
  ];
  return (
    <>
      <form
        className="top search-top"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          keep();
          (document.activeElement as HTMLElement | null)?.blur();
        }}
      >
        <button type="button" className="round" onClick={back} aria-label={say("ارجع", "Back")}>
          <Icon name="arrow-left" />
        </button>
        <label className="search-box grow">
          <Icon name="magnifying-glass" />
          <input
            type="search"
            // One came here to type.
            // oxlint-disable-next-line jsx-a11y/no-autofocus
            autoFocus={!first}
            value={typed}
            dir="auto"
            onChange={(e) => setTyped(e.target.value)}
            onBlur={keep}
            placeholder={say("ناس، بوستات، مجموعات", "People, posts, rooms")}
            aria-label={say("دوّر", "Search")}
          />
        </label>
      </form>
      {q ? (
        <>
          <div className="tabs" role="tablist">
            {TABS.map(([o, ar, en]) => (
              <button type="button" role="tab" key={ar} aria-selected={only === o} onClick={() => setOnly(o)}>
                {say(ar, en)}
              </button>
            ))}
          </div>
          {error && <Trouble of={error} />}
          {!data && isFetching && <Spin />}
          {data && data.people.length > 0 && (
            <section className="block">
              <h2>{say("ناس", "People")}</h2>
              {data.people.map((c) => (
                <PersonRow of={c} key={c.id} />
              ))}
            </section>
          )}
          {data && data.rooms.length > 0 && (
            <section className="block">
              <h2>{say("مجموعات", "Rooms")}</h2>
              {data.rooms.map((r) => (
                <RoomRow of={r} key={r.id} />
              ))}
            </section>
          )}
          {data && data.events.length > 0 && (
            <section className="block">
              <h2>{say("فعاليات", "Events")}</h2>
              {data.events.map((e) => (
                <EventCard of={e} key={e.id} />
              ))}
            </section>
          )}
          {data && data.posts.length > 0 && (
            <section>
              <h2 className="part">{say("بوستات", "Posts")}</h2>
              {data.posts.map((p) => (
                <PostCard post={p} key={p.id} />
              ))}
            </section>
          )}
          {none && (
            <Empty shape="s" title={say("ملقيناش حاجة", "Nothing found")}>
              {say("جرب كلمة تانية. الأسماء بتتكتب عربي أو إنجليزي.", "Try another word. Names work in Arabic or English.")}
            </Empty>
          )}
        </>
      ) : (
        <>
          {past.length > 0 && (
            <section className="block">
              <header className="row">
                <h2 className="grow">{say("دورت على", "You looked for")}</h2>
                <button type="button" className="at" onClick={() => (memory.write(KEY, null), setPast([]))}>
                  {say("امسح", "Clear")}
                </button>
              </header>
              <div className="chips">
                {past.map((p) => (
                  <button type="button" className="chip" key={p} onClick={() => setTyped(p)}>
                    <bdi>{p}</bdi>
                  </button>
                ))}
              </div>
            </section>
          )}
          <LivelyTags />
          <MayKnow as="row" />
        </>
      )}
    </>
  );
}

export function LivelyTags({ card = false }: { card?: boolean }) {
  const { data } = useAsk<{ tag: string; people: number }[]>("/tags");
  if (!data || data.length === 0) return null;
  return (
    <section className={card ? "card" : "block"}>
      <h2 className={card ? "card-title" : ""}>{say("الناس بتتكلم عن", "People talk about")}</h2>
      <div className="chips">
        {data.map((t) => (
          <Link className="chip purple" key={t.tag} href={`/tag/${encodeURIComponent(t.tag)}`}>
            <bdi>#{t.tag}</bdi>
          </Link>
        ))}
      </div>
    </section>
  );
}
