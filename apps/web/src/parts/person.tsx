import type { Card } from "@sutna/core/types";
import type { ReactNode } from "react";
import { useState } from "react";
import { Link } from "wouter";
import { ask, stale, useAsk, useDo } from "../lib/api.ts";
import { about } from "../lib/places.ts";
import { say } from "../lib/say.ts";
import { Avatar } from "../ui/avatar.tsx";
import { Icon } from "../ui/icon.tsx";

export function PersonRow({ of: c, end, note }: { of: Card; end?: ReactNode; note?: ReactNode }) {
  return (
    <div className="person-row">
      <Link href={`/people/${c.id}`} className="row grow">
        <Avatar of={c} size={46} />
        <span className="grow">
          <bdi className="strong">{c.name}</bdi>
          <span className="dim small">{note ?? about(c)}</span>
        </span>
      </Link>
      {end}
    </div>
  );
}

export function Follow({
  who,
  on,
  little = true,
  onChange,
}: {
  who: Card;
  on: boolean;
  little?: boolean;
  onChange?: (on: boolean) => void;
}) {
  const [now, setNow] = useState(on);
  const change = useDo((to: boolean) => ask(to ? "PUT" : "DELETE", `/people/${who.id}/follow`), {
    done: () => stale(`/people/${who.id}`, "/feed"),
    undo: (to) => (setNow(!to), onChange?.(!to)),
  });
  return (
    <button
      type="button"
      className={`btn ${little ? "little" : ""} ${now ? "" : "main"}`}
      aria-pressed={now}
      onClick={() => {
        setNow(!now);
        onChange?.(!now);
        change.mutate(!now);
      }}
    >
      <Icon name={now ? "user-check" : "user-plus"} />
      {now ? say("متابع", "Following") : say("تابع", "Follow")}
    </button>
  );
}

/** People one may know, as a row of cards between posts, or a list beside the page. */
export function MayKnow({ as }: { as: "row" | "list" }) {
  const { data } = useAsk<Card[]>("/people/suggested");
  if (!data || data.length < 3) return null;
  if (as === "list") {
    return (
      <section className="card">
        <h2 className="card-title">{say("ممكن تعرفهم", "People you may know")}</h2>
        {data.slice(0, 4).map((c) => (
          <PersonRow of={c} key={c.id} end={<Follow who={c} on={false} />} />
        ))}
      </section>
    );
  }
  return (
    <section className="may-know" aria-label={say("ممكن تعرفهم", "People you may know")}>
      <h2>{say("ممكن تعرفهم", "People you may know")}</h2>
      <div className="strip">
        {data.map((c) => (
          <div className="person-card" key={c.id}>
            <Link href={`/people/${c.id}`}>
              <Avatar of={c} size={72} />
              <bdi className="strong">{c.name}</bdi>
              <span className="dim small">{about(c)}</span>
            </Link>
            <Follow who={c} on={false} />
          </div>
        ))}
      </div>
    </section>
  );
}

/** Choose people by typing their names. */
export function PeoplePicker({ chosen, set, most = 49 }: { chosen: Card[]; set: (to: Card[]) => void; most?: number }) {
  const [q, setQ] = useState("");
  const { data: found } = useAsk<{ people: Card[] }>(
    q.trim().length > 1 ? `/search?only=people&q=${encodeURIComponent(q.trim())}` : null,
  );
  const { data: near } = useAsk<Card[]>("/people/suggested");
  const list = q.trim().length > 1 ? (found?.people ?? []) : (near ?? []);
  const has = (c: Card) => chosen.some((x) => x.id === c.id);
  return (
    <div className="stack">
      {chosen.length > 0 && (
        <div className="chips">
          {chosen.map((c) => (
            <button type="button" className="chip" key={c.id} onClick={() => set(chosen.filter((x) => x.id !== c.id))}>
              <bdi>{c.name}</bdi>
              <Icon name="x" label={say("شيله", "Remove")} />
            </button>
          ))}
        </div>
      )}
      <input
        className="input"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={say("اكتب اسم، عربي أو إنجليزي", "Type a name, in Arabic or English")}
        aria-label={say("دوّر على حد", "Find someone")}
        dir="auto"
      />
      <ul className="picks open">
        {list.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              aria-pressed={has(c)}
              onClick={() => set(has(c) ? chosen.filter((x) => x.id !== c.id) : [...chosen, c].slice(-most))}
            >
              <Avatar of={c} size={40} />
              <span className="grow">
                <bdi className="strong">{c.name}</bdi>
                <small className="dim">{about(c)}</small>
              </span>
              {has(c) && <Icon name="check" />}
            </button>
          </li>
        ))}
        {q.trim().length > 1 && found && list.length === 0 && (
          <li className="dim quiet">{say("ملقيناش حد بالاسم ده", "Nobody by that name")}</li>
        )}
      </ul>
    </div>
  );
}
