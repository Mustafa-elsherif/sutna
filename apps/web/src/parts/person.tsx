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

/** Follow, ask to follow a private account, or stop. */
export function Follow({ who, on, asked = false, little = true }: { who: Card; on: boolean; asked?: boolean; little?: boolean }) {
  const [now, setNow] = useState<"no" | "asked" | "yes">(on ? "yes" : asked ? "asked" : "no");
  const was = now;
  const change = useDo(
    (to: boolean) => ask<{ following?: boolean; asked?: boolean }>(to ? "PUT" : "DELETE", `/people/${who.id}/follow`),
    {
      done: (r) => {
        if (r.asked) setNow("asked");
        stale(`/people/${who.id}`, "/feed", "/stories");
      },
      undo: () => setNow(was),
    },
  );
  return (
    <button
      type="button"
      className={`btn ${little ? "little" : ""} ${now === "no" ? "main" : ""}`}
      aria-pressed={now !== "no"}
      onClick={() => {
        setNow(now === "no" ? "yes" : "no");
        change.mutate(now === "no");
      }}
    >
      {little && <Icon name={now === "yes" ? "user-check" : now === "asked" ? "hourglass-medium" : "user-plus"} />}
      {now === "yes" ? say("متابع", "Following") : now === "asked" ? say("أُرسل الطلب", "Requested") : say("متابعة", "Follow")}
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
        <h2 className="card-title">{say("قد تعرفهم", "People you may know")}</h2>
        {data.slice(0, 4).map((c) => (
          <PersonRow of={c} key={c.id} end={<Follow who={c} on={false} />} />
        ))}
      </section>
    );
  }
  return (
    <section className="may-know" aria-label={say("قد تعرفهم", "People you may know")}>
      <h2>{say("قد تعرفهم", "People you may know")}</h2>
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
              <Icon name="x" label={say("إزالة", "Remove")} />
            </button>
          ))}
        </div>
      )}
      <input
        className="input"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={say("اكتب اسمًا بالعربية أو الإنجليزية", "Search by name, in Arabic or English")}
        aria-label={say("ابحث عن شخص", "Find people")}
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
          <li className="dim quiet">{say("لم نجد أحدًا بهذا الاسم", "No results")}</li>
        )}
      </ul>
    </div>
  );
}
