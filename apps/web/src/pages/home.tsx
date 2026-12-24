import type { Post } from "@sutna/core/types";
import { Fragment, useState } from "react";
import { usePages } from "../lib/api.ts";
import { say } from "../lib/say.ts";
import { WriteBar } from "../parts/composer.tsx";
import { DayStrip } from "../parts/day.tsx";
import { MayKnow } from "../parts/person.tsx";
import { PostCard } from "../parts/post.tsx";
import { Bones, Empty, More, Shape, Trouble } from "../ui/bits.tsx";

/** Posts in the order they were written, a page at a time, to an end that says it is the end. */
export function Posts({ path, empty, between }: { path: string; empty: React.ReactNode; between?: React.ReactNode }) {
  const { items, error, isPending, hasNextPage, fetchNextPage, isFetchingNextPage, refetch } = usePages<Post>(path);
  if (isPending) return <Bones />;
  if (error && items.length === 0) return <Trouble of={error} again={() => void refetch()} />;
  if (items.length === 0) return empty;
  return (
    <>
      {items.map((p, i) => (
        <Fragment key={p.id}>
          <PostCard post={p} />
          {i === 2 && between}
        </Fragment>
      ))}
      <More when={hasNextPage} load={() => void fetchNextPage()} busy={isFetchingNextPage} />
      {!hasNextPage && items.length > 4 && (
        <p className="the-end dim">
          <span className="shapes" aria-hidden>
            <Shape of="s" />
            <Shape of="u" />
            <Shape of="t" />
          </span>
          {say("شفت كل الجديد. قوم شوف يومك.", "That is everything. Go on with your day.")}
        </p>
      )}
    </>
  );
}

export function Home() {
  const [view, setView] = useState<"mine" | "all">("mine");
  return (
    <>
      <h1 className="sr">{say("الرئيسية", "Home")}</h1>
      <DayStrip />
      <WriteBar />
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={view === "mine"} onClick={() => setView("mine")}>
          {say("ليك", "For you")}
        </button>
        <button type="button" role="tab" aria-selected={view === "all"} onClick={() => setView("all")}>
          {say("كل الجامعة", "The whole university")}
        </button>
      </div>
      <Posts
        key={view}
        path={`/feed?view=${view}`}
        between={<MayKnow as="row" />}
        empty={
          <Empty shape="u" title={say("لسه فاضية", "Nothing here yet")}>
            {say(
              "تابع ناس وادخل مجموعات، واللي يكتبوه هيظهر هنا بالترتيب.",
              "Follow people and join rooms. What they write will show here, in order.",
            )}
          </Empty>
        }
      />
    </>
  );
}
