import type { CampusEvent, Card, Post, RoomCard } from "@sutna/core/types";
import { useEffect, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { useAskOn } from "../lib/api.ts";
import { memory, say } from "../lib/say.ts";
import { EventCard } from "../parts/event.tsx";
import { MayKnow, PersonRow } from "../parts/person.tsx";
import { PostCard } from "../parts/post.tsx";
import { RoomRow } from "../parts/room.tsx";
import { LivelyTags } from "../parts/tags.tsx";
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
    ["people", "أشخاص", "People"],
    ["posts", "منشورات", "Posts"],
    ["rooms", "مجموعات", "Groups"],
    ["events", "فعاليات", "Events"],
  ];
  return (
    <>
      <h1 className="sr">{say("ابحث", "Search")}</h1>
      <form
        className="top search-top"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          keep();
          (document.activeElement as HTMLElement | null)?.blur();
        }}
      >
        <button type="button" className="round" onClick={back} aria-label={say("رجوع", "Back")}>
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
            placeholder={say("أشخاص، منشورات، مجموعات", "Search people, posts and groups")}
            aria-label={say("ابحث", "Search")}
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
              <h2>{say("أشخاص", "People")}</h2>
              {data.people.map((c) => (
                <PersonRow of={c} key={c.id} />
              ))}
            </section>
          )}
          {data && data.rooms.length > 0 && (
            <section className="block">
              <h2>{say("مجموعات", "Groups")}</h2>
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
              <h2 className="part">{say("منشورات", "Posts")}</h2>
              {data.posts.map((p) => (
                <PostCard post={p} key={p.id} />
              ))}
            </section>
          )}
          {none && (
            <Empty shape="s" title={say("لم نجد شيئًا", "No results")}>
              {say(
                "جرّب كلمة أخرى. تُكتب الأسماء بالعربية أو الإنجليزية.",
                "Try another keyword. Names work in Arabic or English.",
              )}
            </Empty>
          )}
        </>
      ) : (
        <>
          {past.length > 0 && (
            <section className="block">
              <header className="row">
                <h2 className="grow">{say("بحثت عن", "Recent searches")}</h2>
                <button type="button" className="at" onClick={() => (memory.write(KEY, null), setPast([]))}>
                  {say("حذف", "Clear")}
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
