import type { CampusEvent, Card, Post, RoomCard } from "@sutna/core/types";
import { useEffect, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { useAsk, useAskOn } from "../lib/api.ts";
import { memory, number, say } from "../lib/say.ts";
import { EventCard } from "../parts/event.tsx";
import { MayKnow, PersonRow } from "../parts/person.tsx";
import { PostCard } from "../parts/post.tsx";
import { RoomRow } from "../parts/room.tsx";
import { LivelyTags } from "../parts/tags.tsx";
import { Empty, Spin, Trouble } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
import { Photo } from "../ui/picture.tsx";

interface Found {
  people: Card[];
  rooms: RoomCard[];
  events: CampusEvent[];
  posts: Post[];
}
type Only = "people" | "rooms" | "events" | "posts";
const KEY = "sutna.searched";
const searched = (): string[] => JSON.parse(memory.read(KEY) ?? "[]") as string[];

/** Looking for something, and looking around. */
export function Explore() {
  const first = new URLSearchParams(useSearch()).get("q") ?? "";
  const [, go] = useLocation();
  const [typed, setTyped] = useState(first);
  const [q, setQ] = useState(first);
  const [only, setOnly] = useState<Only | null>(null);
  const [near, setNear] = useState(false);
  const [past, setPast] = useState(searched);
  useEffect(() => {
    const next = typed.trim();
    // What is asked already stands in the address. Writing it there again could undo a tap on a result.
    if (next === q) return;
    const later = setTimeout(() => {
      setQ(next);
      go(next ? `/explore?q=${encodeURIComponent(next)}` : "/explore", { replace: true });
    }, 220);
    return () => clearTimeout(later);
  }, [typed, q, go]);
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
      <h1 className="sr">{say("استكشف", "Explore")}</h1>
      <form
        className="top search-top"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          keep();
          (document.activeElement as HTMLElement | null)?.blur();
        }}
      >
        <label className="search-box grow">
          <Icon name="magnifying-glass" />
          <input
            type="search"
            value={typed}
            dir="auto"
            onChange={(e) => setTyped(e.target.value)}
            onFocus={() => setNear(true)}
            onBlur={() => {
              keep();
              setTimeout(() => setNear(false), 180);
            }}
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
          {near && past.length > 0 && (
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
          <Around />
          <MayKnow as="row" />
        </>
      )}
    </>
  );
}

/** Pictures that people across the university put before everyone. */
function Around() {
  const { data, error, refetch } = useAsk<Post[]>("/explore");
  if (error) return <Trouble of={error} again={() => void refetch()} />;
  if (!data) return <Tiles waiting />;
  if (data.length === 0) {
    return (
      <Empty shape="u" title={say("لا توجد صور بعد", "No photos yet")}>
        {say("تظهر هنا الصور التي تُنشر للجامعة كلها.", "Photos shared with the whole university appear here.")}
      </Empty>
    );
  }
  return <Tiles of={data} tall />;
}

/** Posts as their pictures, three across. */
/** Which tiles are two rows high: the first and the sixth of every nine, and as many of them as leave no
 * hole at the end of the wall. */
function highOnes(many: number): Set<number> {
  const high = Array.from({ length: many }, (_, i) => i).filter((i) => (i % 9 === 0 || i % 9 === 5) && i < many - 4);
  while (high.length > 0 && (many + high.length) % 3 !== 0) high.pop();
  return new Set(high);
}

export function Tiles({ of, tall = false, waiting = false }: { of?: Post[]; tall?: boolean; waiting?: boolean }) {
  const high = highOnes(tall ? (of?.length ?? 0) : 0);
  return (
    <div className={tall ? "tiles tall" : "tiles"}>
      {waiting && Array.from({ length: 9 }, (_, i) => <span className="bone" key={i} />)}
      {of?.map((p, i) => {
        const [first] = p.pictures;
        if (!first) return null;
        return (
          <Link
            href={`/post/${p.id}`}
            key={p.id}
            className={high.has(i) ? (i % 9 === 0 ? "high start" : "high end") : undefined}
            aria-label={`${p.author.name}: ${first.words || p.words.slice(0, 80)}`}
          >
            <Photo of={first} ratio="auto" sizes="(min-width: 720px) 320px, 50vw" />
            {p.pictures.length > 1 && <Icon name="images-square" full />}
            {p.pinned && !tall && <Icon name="push-pin" full />}
            <span className="tile-over" aria-hidden>
              <span>
                <Icon name="heart" full />
                {number(p.cheers)}
              </span>
              <span>
                <Icon name="chat-circle" full />
                {number(p.remarks)}
              </span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}
