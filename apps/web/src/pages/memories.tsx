import type { Letter, Moment, Tint } from "@sutna/core/types";
import { useState } from "react";
import { Link, useLocation } from "wouter";
import { answers, ask, stale, useAsk, useDo, usePages } from "../lib/api.ts";
import { group } from "../lib/group.ts";
import { teaches, useMe } from "../lib/me.tsx";
import { className } from "../lib/places.ts";
import { many, number, PICTURES, say } from "../lib/say.ts";
import { dayMonth, fullDate, monthYear, until } from "../lib/time.ts";
import { ReportSheet } from "../parts/report.tsx";
import { Bones, Empty, More, Spin, Trouble } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
import { Photo, usePicture } from "../ui/picture.tsx";
import { Chosen, usePictures } from "../ui/picker.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { toast } from "../ui/toast.tsx";
import { Top } from "../ui/top.tsx";
import { Words } from "../ui/words.tsx";

interface Book {
  class_of: number;
  moments: number;
  pictures: string[];
}

export function Memories({ year }: { year?: string }) {
  const me = useMe();
  const { data: books } = useAsk<Book[]>("/classes");
  const [adding, setAdding] = useState<"moment" | "letter" | null>(null);
  const [, go] = useLocation();
  const chosen = Number(year) || me.class_of || books?.at(-1)?.class_of || new Date().getFullYear() + 1;
  const years = [...new Set([...(books?.map((b) => b.class_of) ?? []), ...(me.class_of ? [me.class_of] : []), chosen])].sort(
    (a, b) => a - b,
  );
  const adds = teaches(me) || me.class_of === chosen;
  return (
    <>
      <Top
        home
        title={say("الذكريات", "Memories")}
        end={
          adds && (
            <button type="button" className="btn soft little" onClick={() => setAdding("moment")}>
              <Icon name="plus" />
              {say("ذكرى", "Memory")}
            </button>
          )
        }
      />
      <nav className="shelf" aria-label={say("كتب الدفعات", "Class books")}>
        {years.map((y) => (
          <BookCover
            key={y}
            book={books?.find((b) => b.class_of === y) ?? { class_of: y, moments: 0, pictures: [] }}
            open={y === chosen}
            go={() => go(`/memories/${y}`, { replace: true })}
          />
        ))}
      </nav>
      <Letters year={chosen} write={() => setAdding("letter")} />
      <TheBook year={chosen} adds={adds} add={() => setAdding("moment")} />
      {adding === "moment" && <MomentSheet year={chosen} onClose={() => setAdding(null)} />}
      {adding === "letter" && <LetterSheet year={chosen} onClose={() => setAdding(null)} />}
    </>
  );
}

function BookCover({ book, open, go }: { book: Book; open: boolean; go: () => void }) {
  const url = usePicture(book.pictures[0] ?? null, "small");
  return (
    <button type="button" className={open ? "book open" : "book"} aria-pressed={open} onClick={go}>
      <span className="book-cover">{url && <img src={url} alt="" loading="lazy" />}</span>
      <span className="strong">{className(book.class_of)}</span>
      <span className="dim small">{book.moments > 0 ? many(book.moments, PICTURES) : say("فارغ حتى الآن", "No photos yet")}</span>
    </button>
  );
}

/** The class book: its pictures under the months they were taken in. */
function TheBook({ year, adds, add }: { year: number; adds: boolean; add: () => void }) {
  const { items, error, isPending, hasNextPage, fetchNextPage, isFetchingNextPage } = usePages<Moment>(
    `/moments?class_of=${year}`,
  );
  const [open, setOpen] = useState<Moment | null>(null);
  if (error) return <Trouble of={error} />;
  if (isPending) return <Bones many={2} />;
  if (items.length === 0) {
    return (
      <Empty
        shape="s"
        title={say(`كتاب دفعة ${year} فارغ حتى الآن`, `The book of ${year} is empty`)}
        act={
          adds && (
            <button type="button" className="btn main" onClick={add}>
              {say("أضف أول صورة", "Add the first photo")}
            </button>
          )
        }
      >
        {say("كل صورة هنا تبقى للدفعة، حتى بعد التخرج.", "Every photo here stays with the class, even after graduation.")}
      </Empty>
    );
  }
  const months = group(items, (m) => m.taken_on.slice(0, 7));
  return (
    <section className="class-book">
      {[...months].map(([month, moments]) => (
        <section key={month}>
          <h2>{monthYear(`${month}-15`)}</h2>
          <div className="contact">
            {moments.map((m) => (
              <button
                type="button"
                key={m.id}
                onClick={() => setOpen(m)}
                aria-label={m.words || m.picture.words ? undefined : dayMonth(m.taken_on)}
              >
                <Photo of={m.picture} sizes="(min-width: 720px) 210px, 50vw" />
                {(m.words || m.loves > 0) && (
                  <span className="under-photo">
                    <span className="grow" dir="auto">
                      {m.words}
                    </span>
                    {m.loves > 0 && (
                      <span className="loves">
                        <Icon name="heart" full />
                        {number(m.loves)}
                      </span>
                    )}
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>
      ))}
      <More when={hasNextPage} load={() => void fetchNextPage()} busy={isFetchingNextPage} />
      {open && <MomentView of={items.find((m) => m.id === open.id) ?? open} year={year} onClose={() => setOpen(null)} />}
    </section>
  );
}

function MomentView({ of: m, year, onClose }: { of: Moment; year: number; onClose: () => void }) {
  const [report, setReport] = useState(false);
  if (report) return <ReportSheet kind="moment" target={m.id} onClose={onClose} />;
  return (
    <Sheet title={dayMonth(m.taken_on)} onClose={onClose}>
      <MomentBody of={m} year={year} report={() => setReport(true)} />
    </Sheet>
  );
}

function MomentBody({ of: m, year, report }: { of: Moment; year: number; report: () => void }) {
  const close = useClose();
  const path = `/moments?class_of=${year}`;
  const mend = (change: Partial<Moment>) =>
    answers.setQueryData<{ pages: { items: Moment[] }[] }>(
      [path, "pages"],
      (held) =>
        held && {
          ...held,
          pages: held.pages.map((p) => ({ ...p, items: p.items.map((x) => (x.id === m.id ? { ...x, ...change } : x)) })),
        },
    );
  const love = useDo((on: boolean) => ask(on ? "PUT" : "DELETE", `/moments/${m.id}/love`), {
    undo: () => mend({ loved: m.loved, loves: m.loves }),
  });
  const drop = useDo(() => ask("DELETE", `/moments/${m.id}`), {
    done: () => {
      stale("/moments", "/classes");
      close();
    },
  });
  return (
    <div className="stack">
      <Photo of={m.picture} sizes="560px" eager className="framed" />
      {m.words && <Words of={m.words} />}
      <p className="dim small">
        {fullDate(m.taken_on)}
        {m.adder && (
          <>
            {" · "}
            <Link href={`/people/${m.adder.id}`}>
              <bdi>{m.adder.name}</bdi>
            </Link>
          </>
        )}
        {m.event && (
          <>
            {" · "}
            <Link href={`/events/${m.event.id}`} className="at">
              <bdi>{m.event.title}</bdi>
            </Link>
          </>
        )}
      </p>
      <div className="row">
        <button
          type="button"
          className={m.loved ? "btn bad" : "btn"}
          aria-pressed={m.loved}
          onClick={() => {
            mend({ loved: !m.loved, loves: m.loves + (m.loved ? -1 : 1) });
            love.mutate(!m.loved);
          }}
        >
          <Icon name="heart" full={m.loved} />
          {m.loves > 0 ? number(m.loves) : say("أعجبتني", "Love")}
        </button>
        <span className="grow" />
        {m.mine ? (
          <button
            type="button"
            className="round"
            onClick={() => confirm(say("هل تزيلها من الكتاب؟", "Remove from the class book?")) && drop.mutate()}
            aria-label={say("حذف", "Delete")}
          >
            <Icon name="trash" />
          </button>
        ) : (
          <button type="button" className="round" onClick={report} aria-label={say("إبلاغ", "Report")}>
            <Icon name="flag" />
          </button>
        )}
      </div>
    </div>
  );
}

function MomentSheet({ year, onClose }: { year: number; onClose: () => void }) {
  return (
    <Sheet title={say(`ذكرى في كتاب ${year}`, `A memory for ${year}`)} onClose={onClose}>
      <MomentForm year={year} />
    </Sheet>
  );
}
function MomentForm({ year }: { year: number }) {
  const close = useClose();
  const pictures = usePictures([], 10);
  const [words, setWords] = useState("");
  const [on, setOn] = useState(() => new Date().toISOString().slice(0, 10));
  const send = useDo(
    async () => {
      for (const p of pictures.pictures) await ask("POST", "/moments", { class_of: year, picture: p.id, words, taken_on: on });
    },
    {
      done: () => {
        stale("/moments", "/classes", "/day");
        toast(say("أصبحت في الكتاب", "Added to the class book"));
        close();
      },
    },
  );
  return (
    <form
      className="stack roomy"
      onSubmit={(e) => {
        e.preventDefault();
        send.mutate();
      }}
    >
      <Chosen of={pictures} />
      {pictures.pictures.length < 10 && (
        <button type="button" className="drop" onClick={pictures.choose}>
          <Icon name="camera" />
          {pictures.pictures.length === 0 ? say("اختر صورًا", "Choose photos") : say("المزيد", "More")}
        </button>
      )}
      {pictures.field}
      <label className="field">
        <span>{say("ما المناسبة؟", "Caption")}</span>
        <input className="input" maxLength={300} value={words} onChange={(e) => setWords(e.target.value)} dir="auto" />
      </label>
      <label className="field">
        <span>{say("متى كانت؟", "Date")}</span>
        <input
          className="input"
          type="date"
          required
          min="2023-01-01"
          max={new Date().toISOString().slice(0, 10)}
          value={on}
          onChange={(e) => setOn(e.target.value)}
        />
      </label>
      <p className="tip">
        {say("لمن في الصورة رأي. استأذنه قبل إضافتها.", "Please ask everyone in the photo before you share it.")}
      </p>
      <button
        type="submit"
        className="btn main wide"
        disabled={pictures.pictures.length === 0 || pictures.busy || send.isPending}
      >
        {say("أضفها إلى الكتاب", "Add to class book")}
      </button>
    </form>
  );
}

/** Envelopes: open ones can be read, and the others say only how long they have to wait. */
function Letters({ year, write }: { year: number; write: () => void }) {
  const { data } = useAsk<Letter[]>(`/letters?class_of=${year}`);
  return (
    <section className="letters" aria-label={say("رسائل إلى الدفعة", "Letters to future classes")}>
      <header className="row">
        <h2 className="grow">{say("رسائل إلى الدفعة", "Letters to future classes")}</h2>
        <button type="button" className="btn little" onClick={write}>
          <Icon name="envelope-simple" />
          {say("اكتب رسالة", "Write a letter")}
        </button>
      </header>
      {data && data.length === 0 && (
        <p className="dim small">
          {say(
            "اكتب إلى دفعة لم تأتِ بعد. تُختم الرسالة حتى موعدها، ولا يمكن لأحد فتحها قبله.",
            "Write to a future class. Your letter stays sealed until its opening date, and no one can read it before then.",
          )}
        </p>
      )}
      <div className="strip">
        {data?.map((l) => (
          <Link href={`/letters/${l.id}`} className={`envelope ${l.tint}${l.open ? " open" : ""}`} key={l.id}>
            <svg viewBox="0 0 200 130" aria-hidden>
              <rect width="200" height="130" rx="10" className="paper" />
              <path d={l.open ? "M0 14 100 0 200 14 100 76Z" : "M0 8Q4 0 12 0H188Q196 0 200 8L100 78Z"} className="flap" />
            </svg>
            <span className="seal">
              <Icon name={l.open ? "envelope-simple-open" : "lock-simple"} full />
            </span>
            <strong dir="auto">{l.title}</strong>
            <span className="dim small">{l.open ? say("مفتوحة", "Open") : until(l.opens_on)}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function LetterPage({ id }: { id: string }) {
  const { data: l, error } = useAsk<Letter>(`/letters/${id}`);
  const [report, setReport] = useState(false);
  const [, go] = useLocation();
  const drop = useDo(() => ask("DELETE", `/letters/${id}`), {
    done: () => {
      stale("/letters");
      go(`/memories/${l?.class_of}`, { replace: true });
    },
  });
  return (
    <>
      <Top title={say("رسالة", "A letter")} />
      {error && <Trouble of={error} />}
      {!l && !error && <Spin />}
      {l && (
        <article className={`letter ${l.tint}`}>
          <p className="dim">
            {say("إلى ", "To the ")}
            {className(l.class_of)}
          </p>
          <h2 dir="auto">{l.title}</h2>
          {l.open ? (
            <>
              {l.picture && <Photo of={l.picture} sizes="560px" className="framed" />}
              <Words of={l.words ?? ""} />
              {l.author && (
                <p>
                  <Link href={`/people/${l.author.id}`} className="strong">
                    <bdi>{l.author.name}</bdi>
                  </Link>
                </p>
              )}
              <p className="dim small">{say(`فُتحت في ${fullDate(l.opens_on)}`, `Opened on ${fullDate(l.opens_on)}`)}</p>
              {!l.mine && (
                <button type="button" className="btn little" onClick={() => setReport(true)}>
                  <Icon name="flag" />
                  {say("إبلاغ", "Report")}
                </button>
              )}
            </>
          ) : (
            <>
              <span className="big-seal" aria-hidden>
                <Icon name="lock-simple" full />
              </span>
              <p className="strong wait">{until(l.opens_on)}</p>
              <p className="dim">
                {say(
                  `تُفتح في ${fullDate(l.opens_on)}. حتى ذلك الحين لا يمكن لأحد قراءتها، ولا كاتبها.`,
                  `It opens on ${fullDate(l.opens_on)}. Until then nobody can read it, not even its writer.`,
                )}
              </p>
              {l.mine && (
                <button
                  type="button"
                  className="btn bad little"
                  onClick={() => confirm(say("هل تتلف الرسالة دون فتحها؟", "Delete this letter unopened?")) && drop.mutate()}
                >
                  {say("سحبها", "Withdraw")}
                </button>
              )}
            </>
          )}
        </article>
      )}
      {report && <ReportSheet kind="letter" target={id} onClose={() => setReport(false)} />}
    </>
  );
}

function LetterSheet({ year, onClose }: { year: number; onClose: () => void }) {
  return (
    <Sheet title={say("رسالة إلى دفعة", "Letter to a class")} onClose={onClose}>
      <LetterForm year={year} />
    </Sheet>
  );
}
function LetterForm({ year }: { year: number }) {
  const close = useClose();
  const [to, setTo] = useState(year);
  const [title, setTitle] = useState("");
  const [words, setWords] = useState("");
  const [on, setOn] = useState(`${Math.max(year, new Date().getFullYear() + 1)}-06-30`);
  const [tint, setTint] = useState<Tint>("teal");
  const picture = usePictures([], 1);
  const soonest = new Date(Date.now() + 8 * 86_400_000).toISOString().slice(0, 10);
  const send = useDo(
    () =>
      ask<Letter>("POST", "/letters", {
        class_of: to,
        title,
        words,
        opens_on: on,
        tint,
        picture: picture.pictures[0]?.id ?? null,
      }),
    {
      done: () => {
        stale("/letters");
        toast(say("خُتمت. وتُفتح في موعدها لا قبله.", "Your letter is sealed until its opening date"));
        close();
      },
    },
  );
  return (
    <form
      className="stack roomy"
      onSubmit={(e) => {
        e.preventDefault();
        send.mutate();
      }}
    >
      <div className="two">
        <label className="field">
          <span>{say("لدفعة", "Class of")}</span>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={2024}
            max={2060}
            required
            value={to}
            onChange={(e) => setTo(Number(e.target.value))}
          />
        </label>
        <label className="field">
          <span>{say("تُفتح في", "Opens on")}</span>
          <input className="input" type="date" required min={soonest} value={on} onChange={(e) => setOn(e.target.value)} />
        </label>
      </div>
      <label className="field">
        <span>{say("على الظرف", "Title on the envelope")}</span>
        <input
          className="input"
          required
          minLength={2}
          maxLength={80}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          dir="auto"
        />
        <small>{say("هذا كل ما يظهر قبل موعدها", "Only this is visible before the opening date")}</small>
      </label>
      <label className="field">
        <span>{say("نص الرسالة", "Letter")}</span>
        <textarea
          className="input"
          rows={6}
          required
          maxLength={4000}
          value={words}
          onChange={(e) => setWords(e.target.value)}
          dir="auto"
        />
      </label>
      <Chosen of={picture} />
      <div className="row">
        {(["teal", "coral", "purple"] as const).map((t) => (
          <button
            type="button"
            key={t}
            className={`swatch ${t}`}
            aria-pressed={tint === t}
            aria-label={t}
            onClick={() => setTint(t)}
          />
        ))}
        <span className="grow" />
        <button type="button" className="btn little" onClick={picture.choose} disabled={picture.busy}>
          <Icon name="image" />
          {say("صورة", "Photo")}
        </button>
        {picture.field}
      </div>
      <button
        type="submit"
        className="btn main wide"
        disabled={send.isPending || picture.busy || title.trim().length < 2 || !words.trim()}
      >
        <Icon name="lock-simple" full />
        {say("اختمها", "Seal letter")}
      </button>
    </form>
  );
}
