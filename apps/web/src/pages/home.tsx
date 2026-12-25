import type { Post } from "@sutna/core/types";
import { Fragment, type ReactNode, useState } from "react";
import { usePages } from "../lib/api.ts";
import { say } from "../lib/say.ts";
import { WriteBar } from "../parts/write-bar.tsx";
import { MayKnow } from "../parts/person.tsx";
import { PostCard } from "../parts/post.tsx";
import { StoryRow } from "../parts/story-row.tsx";
import { Bones, Empty, More, Shape, Trouble } from "../ui/bits.tsx";
import { DayCard } from "../parts/day.tsx";

/** Posts in the order they were written, a page at a time, to an end that says it is the end. */
export function Posts({
  path,
  empty,
  between,
  pinned = false,
}: {
  path: string;
  empty: ReactNode;
  /** What stands after the second post, and after the fifth. */
  between?: ReactNode[];
  pinned?: boolean;
}) {
  const { items, error, isPending, hasNextPage, fetchNextPage, isFetchingNextPage, refetch } = usePages<Post>(path);
  if (isPending) return <Bones />;
  if (error && items.length === 0) return <Trouble of={error} again={() => void refetch()} />;
  if (items.length === 0) return empty;
  return (
    <>
      {items.map((p, i) => (
        <Fragment key={p.id}>
          <PostCard post={p} pinned={pinned} />
          {i === 1 && between?.[0]}
          {i === 4 && between?.[1]}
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
          {say("اطّلعت على كل جديد.", "You're all caught up")}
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
      <StoryRow />
      <WriteBar />
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={view === "mine"} onClick={() => setView("mine")}>
          {say("مخصص لك", "For you")}
        </button>
        <button type="button" role="tab" aria-selected={view === "all"} onClick={() => setView("all")}>
          {say("الجامعة كلها", "The whole university")}
        </button>
      </div>
      <Posts
        key={view}
        path={`/feed?view=${view}`}
        between={[<DayCard key="day" />, <MayKnow as="row" key="know" />]}
        empty={
          <Empty shape="u" title={say("لا يوجد شيء هنا بعد", "Your feed is empty")}>
            {say(
              "تابع زملاءك وانضم إلى المجموعات، وستظهر منشوراتهم هنا بالترتيب.",
              "Follow people and join groups to see their posts here, newest first.",
            )}
          </Empty>
        }
      />
    </>
  );
}
