import type { Card, Person, Story, StoryTint, Teller } from "@sutna/core/types";
import { type CSSProperties, useEffect, useEffectEvent, useRef, useState } from "react";
import { Link } from "wouter";
import { ask, stale, useAsk, useDo } from "../lib/api.ts";
import { useMe } from "../lib/me.tsx";
import { number, say } from "../lib/say.ts";
import { ago } from "../lib/time.ts";
import { Avatar } from "../ui/avatar.tsx";
import { Empty, Shape, Spin } from "../ui/bits.tsx";
import { Held, useHeld } from "../ui/held.tsx";
import { Icon } from "../ui/icon.tsx";
import { usePicture } from "../ui/picture.tsx";
import { usePictures } from "../ui/picker.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { toast } from "../ui/toast.tsx";
import { firstName } from "./composer.tsx";
import { PersonRow } from "./person.tsx";
import { ReportSheet } from "./report.tsx";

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

type Shown = Pick<Teller, "who" | "items"> & { title?: string };
const LASTS = 6000;

/** One story after another, each for a few seconds, until there are no more. */
export function StoryViewer({ of, from = 0, onClose }: { of: Shown[]; from?: number; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState<[number, number]>(() => [
    from,
    Math.max(
      0,
      (of[from]?.items ?? []).findIndex((s) => !s.seen),
    ),
  ]);
  const [held, setHeld] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [over, setOver] = useState<"seen" | "menu" | "keep" | "report" | null>(null);
  const [gone, setGone] = useState<string[]>([]);
  const teller = of[at[0]];
  const items = teller?.items.filter((s) => !gone.includes(s.id)) ?? [];
  const story = items[at[1]];
  const waits = held || stopped || over !== null;

  useEffect(() => {
    const dialog = box.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  const move = (step: 1 | -1) => {
    const [t, i] = at;
    if (step === 1 && i + 1 < items.length) return setAt([t, i + 1]);
    if (step === -1 && i > 0) return setAt([t, i - 1]);
    const next = of[t + step];
    if (!next || next.items.length === 0) return step === 1 ? onClose() : undefined;
    setAt([t + step, step === 1 ? 0 : next.items.length - 1]);
  };
  const onward = useEffectEvent(() => move(1));
  const id = story?.id;
  const mine = story?.mine ?? false;
  useEffect(() => {
    if (id && !mine) void ask("PUT", `/stories/${id}/seen`).catch(() => {});
  }, [id, mine]);
  useEffect(() => {
    if (!id || waits) return;
    const timer = setTimeout(() => onward(), LASTS);
    return () => clearTimeout(timer);
  }, [id, waits]);
  if (!teller || !story) return null;

  return (
    <dialog
      ref={box}
      className="story-view"
      aria-label={say(`قصة ${teller.who.name}`, `${teller.who.name}'s story`)}
      onCancel={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).matches("input, textarea") || over) return;
        const along = document.documentElement.dir === "rtl" ? -1 : 1;
        if (e.key === "ArrowRight") move(along as 1 | -1);
        if (e.key === "ArrowLeft") move(-along as 1 | -1);
      }}
    >
      <div className="story-card">
        <StoryFace of={story} key={story.id} />
        <button
          type="button"
          className="story-to before"
          onClick={() => move(-1)}
          aria-label={say("السابقة", "Previous story")}
          onPointerDown={() => setHeld(true)}
          onPointerUp={() => setHeld(false)}
          onPointerLeave={() => setHeld(false)}
        />
        <button
          type="button"
          className="story-to after"
          onClick={() => move(1)}
          aria-label={say("التالية", "Next story")}
          onPointerDown={() => setHeld(true)}
          onPointerUp={() => setHeld(false)}
          onPointerLeave={() => setHeld(false)}
        />
        <header className="story-head">
          <div className="story-bars" aria-hidden>
            {items.map((s, i) => (
              <span key={s.id}>
                {i <= at[1] && (
                  <i
                    key={i === at[1] ? story.id : "done"}
                    className={i === at[1] ? "now" : "full"}
                    style={{ animationDuration: `${LASTS}ms`, animationPlayState: waits ? "paused" : "running" } as CSSProperties}
                  />
                )}
              </span>
            ))}
          </div>
          <div className="row">
            <Link href={`/people/${teller.who.id}`} className="row grow" onClick={onClose}>
              <Avatar of={teller.who} size={36} />
              <span className="grow">
                <bdi className="strong">{teller.title ?? teller.who.name}</bdi>
                <small>
                  {ago(story.at)}
                  {story.audience === "close" && (
                    <span className="close-mark">
                      <Icon name="star" full />
                      {say("المقربون", "Close friends")}
                    </span>
                  )}
                </small>
              </span>
            </Link>
            <button
              type="button"
              className="round"
              onClick={() => setStopped(!stopped)}
              aria-label={stopped ? say("متابعة", "Play") : say("إيقاف", "Pause")}
            >
              <Icon name={stopped ? "play" : "pause"} full />
            </button>
            <button type="button" className="round" onClick={() => setOver("menu")} aria-label={say("خيارات", "Options")}>
              <Icon name="dots-three" />
            </button>
            <button type="button" className="round" onClick={onClose} aria-label={say("إغلاق", "Close")}>
              <Icon name="x" />
            </button>
          </div>
        </header>
        <footer className="story-foot">
          {story.mine ? (
            <button type="button" className="story-seen" onClick={() => setOver("seen")}>
              <Icon name="eye" />
              {story.views
                ? say(`شاهدها ${number(story.views)}`, `Seen by ${number(story.views)}`)
                : say("لم يشاهدها أحد بعد", "No views yet")}
              {!!story.loves && (
                <>
                  <Icon name="heart" full />
                  {number(story.loves)}
                </>
              )}
            </button>
          ) : (
            <Answer to={story} hold={setHeld} key={story.id} />
          )}
        </footer>
      </div>
      {over === "seen" && <SeenSheet of={story} onClose={() => setOver(null)} />}
      {over === "keep" && <HighlightSheet first={story.id} onClose={() => setOver(null)} />}
      {over === "report" && <ReportSheet kind="story" target={story.id} who={story.author} onClose={() => setOver(null)} />}
      {over === "menu" && (
        <Sheet title={say("خيارات", "Options")} onClose={() => setOver((o) => (o === "menu" ? null : o))} narrow>
          <StoryActs
            of={story}
            then={setOver}
            dropped={() => {
              setGone((g) => [...g, story.id]);
              if (items.length === 1) onClose();
              else setAt([at[0], Math.min(at[1], items.length - 2)]);
            }}
          />
        </Sheet>
      )}
    </dialog>
  );
}

const TINT_SHAPE = { purple: "u", coral: "s", teal: "t", night: "s", sand: "t" } as const;

/** The story itself: a photo with a line over it, or words on one of the colours of the mark. */
function StoryFace({ of: s }: { of: Pick<Story, "picture" | "words" | "tint"> }) {
  const url = usePicture(s.picture?.id ?? null, "large");
  if (!s.picture) {
    return (
      <div className={`story-face words-only ${s.tint}`}>
        <Shape of={TINT_SHAPE[s.tint]} tint="currentColor" />
        <p dir="auto" className={s.words.length > 90 ? "less" : ""}>
          {s.words}
        </p>
      </div>
    );
  }
  const tall = s.picture.height >= s.picture.width;
  return (
    <div className="story-face" style={{ "--tint": s.picture.tint } as CSSProperties}>
      {url && <img src={url} alt="" className="behind" aria-hidden />}
      {url && <img src={url} alt={s.picture.words} className={tall ? "fills" : "whole"} />}
      {s.words && (
        <p dir="auto" className="over">
          {s.words}
        </p>
      )}
    </div>
  );
}

function Answer({ to: s, hold }: { to: Story; hold: (yes: boolean) => void }) {
  const [words, setWords] = useState("");
  const [loved, setLoved] = useState(s.loved);
  const held = useHeld(words, { long: true, contact: true });
  const love = useDo((on: boolean) => ask("PUT", `/stories/${s.id}/love`, { on }), { undo: (on) => setLoved(!on) });
  const send = useDo(
    async () => {
      const { id } = await ask<{ id: string }>("POST", "/chats", { people: [s.author.id] });
      return ask("POST", `/chats/${id}/messages`, { words: words.trim(), story: s.id });
    },
    {
      done: () => {
        setWords("");
        hold(false);
        (document.activeElement as HTMLElement | null)?.blur();
        stale("/chats");
        toast(say("أُرسل", "Sent"));
      },
    },
  );
  return (
    <>
      <Held of={held} />
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          if (words.trim() && held.ok) send.mutate();
        }}
      >
        <input
          className="grow"
          value={words}
          maxLength={1000}
          dir="auto"
          placeholder={say(`رد على ${firstName(s.author.name)}`, `Reply to ${firstName(s.author.name)}`)}
          aria-label={say("رد", "Reply")}
          onChange={(e) => setWords(e.target.value)}
          onFocus={() => hold(true)}
          onBlur={() => hold(false)}
        />
        {words.trim() ? (
          <button type="submit" className="round" disabled={!held.ok || send.isPending} aria-label={say("إرسال", "Send")}>
            <Icon name="paper-plane-tilt" full />
          </button>
        ) : (
          <button
            type="button"
            className={loved ? "round loved" : "round"}
            aria-pressed={loved}
            aria-label={say("إعجاب", "Like")}
            onClick={() => (setLoved(!loved), love.mutate(!loved))}
          >
            <Icon name="heart" full={loved} />
          </button>
        )}
      </form>
    </>
  );
}

function StoryActs({ of: s, then, dropped }: { of: Story; then: (what: "keep" | "report") => void; dropped: () => void }) {
  const close = useClose();
  const drop = useDo(() => ask("DELETE", `/stories/${s.id}`), {
    done: () => (stale("/stories", "/me/stories"), close(), dropped()),
  });
  if (!s.mine) {
    return (
      <div className="acts">
        <button type="button" onClick={() => then("report")}>
          <Icon name="flag" />
          <span>
            {say("إبلاغ", "Report")}
            <small>{say("المشرفون وحدهم يرون البلاغ", "Only moderators will see your report")}</small>
          </span>
        </button>
      </div>
    );
  }
  return (
    <div className="acts">
      <button type="button" onClick={() => then("keep")}>
        <Icon name="star" />
        <span>
          {say("إضافة إلى المختارات", "Add to highlights")}
          <small>{say("تبقى في صفحتك بعد انتهاء اليوم", "It stays on your profile after the day is over")}</small>
        </span>
      </button>
      <button type="button" className="bad" onClick={() => drop.mutate()}>
        <Icon name="trash" />
        {say("حذف", "Delete")}
      </button>
    </div>
  );
}

function SeenSheet({ of: s, onClose }: { of: Story; onClose: () => void }) {
  const { data } = useAsk<(Card & { loved: boolean })[]>(`/stories/${s.id}/views`);
  return (
    <Sheet title={say("من شاهدها", "Seen by")} onClose={onClose} narrow>
      <p className="dim small">{say("هذه القائمة لك وحدك.", "Only you can see this list.")}</p>
      {!data && <Spin />}
      {data?.map((c) => (
        <PersonRow
          of={c}
          key={c.id}
          end={
            c.loved && (
              <span className="loved-by">
                <Icon name="heart" full label={say("أعجبته", "Liked it")} />
              </span>
            )
          }
        />
      ))}
      {data?.length === 0 && <p className="dim quiet">{say("لم يشاهدها أحد بعد", "No views yet")}</p>}
    </Sheet>
  );
}

const TINTS: StoryTint[] = ["purple", "coral", "teal", "night", "sand"];
const WHO = {
  followers: ["المتابعون", "Followers", "user-check"],
  close: ["الأصدقاء المقربون", "Close friends", "star"],
  everyone: ["الجامعة كلها", "The whole university", "globe-simple"],
} as const;

export function StorySheet({ onClose }: { onClose: () => void }) {
  const written = useRef(false);
  return (
    <Sheet title={say("قصة جديدة", "New story")} onClose={onClose} keeps={() => written.current} narrow bare>
      <StoryForm onWritten={(yes) => (written.current = yes)} />
    </Sheet>
  );
}

function StoryForm({ onWritten }: { onWritten: (yes: boolean) => void }) {
  const me = useMe();
  const close = useClose();
  const [words, setWords] = useState("");
  const [tint, setTint] = useState<StoryTint>("purple");
  const [to, setTo] = useState<keyof typeof WHO>(me.private ? "followers" : "everyone");
  const pictures = usePictures([], 1);
  const picture = pictures.pictures[0] ?? null;
  const url = usePicture(picture?.id ?? null, "large");
  const held = useHeld(words, { long: true });
  const send = useDo(
    () => ask<Story>("POST", "/stories", { words: words.trim(), tint, audience: to, picture: picture?.id ?? null }),
    {
      done: () => {
        onWritten(false);
        stale("/stories", "/me/stories", `/people/${me.id}`);
        toast(say("نُشرت قصتك، وتنتهي بعد ٢٤ ساعة", "Your story is up for 24 hours"));
        close();
      },
    },
  );
  const ready = (words.trim() || picture) && held.ok && !pictures.busy;
  return (
    <form
      className="composer story-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) send.mutate();
      }}
    >
      <header className="sheet-head">
        <button type="button" className="round" onClick={close} aria-label={say("إغلاق", "Close")}>
          <Icon name="x" />
        </button>
        <h2 className="grow">{say("قصة جديدة", "New story")}</h2>
        <button type="submit" className="btn main little" disabled={!ready || send.isPending}>
          {say("نشر", "Share")}
        </button>
      </header>
      <div className="sheet-body">
        <div className={`story-make ${picture ? "" : tint}`} style={{ "--tint": picture?.tint } as CSSProperties}>
          {url && <img src={url} alt={picture?.words} />}
          {!picture && <Shape of={TINT_SHAPE[tint]} tint="currentColor" />}
          <textarea
            data-first
            value={words}
            maxLength={280}
            rows={1}
            dir="auto"
            placeholder={
              picture ? say("اكتب سطرًا فوق الصورة", "Add a line over the photo") : say("ماذا يحدث الآن؟", "What's happening?")
            }
            aria-label={say("نص القصة", "Story text")}
            onChange={(e) => {
              setWords(e.target.value);
              onWritten(e.target.value.trim() !== "");
            }}
          />
        </div>
        <Held of={held} />
        <div className="row">
          <button
            type="button"
            className="btn little"
            onClick={picture ? () => pictures.setPictures([]) : pictures.choose}
            disabled={pictures.busy}
          >
            <Icon name={picture ? "x" : "image"} />
            {picture ? say("إزالة الصورة", "Remove photo") : say("صورة", "Photo")}
          </button>
          {pictures.field}
          <span className="grow" />
          {!picture &&
            TINTS.map((t) => (
              <button
                type="button"
                key={t}
                className={`swatch ${t}`}
                aria-pressed={tint === t}
                aria-label={
                  {
                    purple: say("بنفسجي", "Purple"),
                    coral: say("مرجاني", "Coral"),
                    teal: say("فيروزي", "Teal"),
                    night: say("ليلي", "Night"),
                    sand: say("رملي", "Sand"),
                  }[t]
                }
                onClick={() => setTint(t)}
              />
            ))}
        </div>
      </div>
      <footer className="sheet-foot">
        <span className="grow dim small">{say("تنتهي بعد ٢٤ ساعة", "Disappears after 24 hours")}</span>
        <label className="to">
          <Icon name={WHO[to][2]} />
          <span className="sr">{say("من يراها؟", "Audience")}</span>
          <select value={to} onChange={(e) => setTo(e.target.value as keyof typeof WHO)}>
            {(Object.keys(WHO) as (keyof typeof WHO)[]).map((k) => (
              <option value={k} key={k}>
                {say(WHO[k][0], WHO[k][1])}
              </option>
            ))}
          </select>
        </label>
      </footer>
    </form>
  );
}

/** The stories somebody keeps, on their profile. */
export function Highlights({ of: p, mine }: { of: Person; mine: boolean }) {
  const [open, setOpen] = useState<{ id: string; title: string; items: Story[] } | null>(null);
  const [making, setMaking] = useState(false);
  const show = useDo((id: string) => ask<{ id: string; title: string; items: Story[] }>("GET", `/highlights/${id}`), {
    done: setOpen,
  });
  if (p.highlights.length === 0 && !mine) return null;
  return (
    <section className="strip highlights" aria-label={say("المختارات", "Highlights")}>
      {p.highlights.map((h) => (
        <button type="button" className="ring" key={h.id} onClick={() => show.mutate(h.id)}>
          <Cover of={h.cover} />
          <bdi className="ring-name">{h.title}</bdi>
        </button>
      ))}
      {mine && (
        <button type="button" className="ring" onClick={() => setMaking(true)}>
          <span className="ring-line none">
            <span className="ring-in plain">
              <Icon name="plus" />
            </span>
          </span>
          <span className="ring-name">{say("جديدة", "New")}</span>
        </button>
      )}
      {open && (
        <StoryViewer
          of={[{ who: p, items: open.items.map((s) => ({ ...s, seen: false })), title: open.title }]}
          onClose={() => setOpen(null)}
        />
      )}
      {making && <HighlightSheet onClose={() => setMaking(false)} />}
    </section>
  );
}

function Cover({ of: c }: { of: Person["highlights"][number]["cover"] }) {
  const url = usePicture(c.id ?? null, "small");
  return (
    <span className="ring-line kept">
      <span className={`ring-in ${c.id ? "" : c.tint}`}>{url ? <img src={url} alt="" /> : <Icon name="star" full />}</span>
    </span>
  );
}

function HighlightSheet({ first, onClose }: { first?: string; onClose: () => void }) {
  return (
    <Sheet title={say("مختارات جديدة", "New highlight")} onClose={onClose} narrow>
      <HighlightForm first={first} />
    </Sheet>
  );
}
function HighlightForm({ first }: { first?: string }) {
  const me = useMe();
  const close = useClose();
  const { data } = useAsk<Story[]>("/me/stories");
  const [title, setTitle] = useState("");
  const [chosen, setChosen] = useState<string[]>(first ? [first] : []);
  const held = useHeld(title);
  const save = useDo(() => ask("POST", "/highlights", { title, stories: chosen }), {
    done: () => {
      stale(`/people/${me.id}`);
      toast(say("أُضيفت إلى صفحتك", "Added to your profile"));
      close();
    },
  });
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <input
        className="input"
        required
        maxLength={24}
        value={title}
        dir="auto"
        placeholder={say("اسمها، مثل: رحلة سيوة", "Name, e.g. Siwa trip")}
        aria-label={say("الاسم", "Name")}
        onChange={(e) => setTitle(e.target.value)}
      />
      <Held of={held} />
      {!data && <Spin />}
      {data?.length === 0 && (
        <Empty shape="s" title={say("لا توجد قصص بعد", "No stories yet")}>
          {say(
            "ما تنشره من قصص يبقى هنا لك وحدك ٣٠ يومًا لتختار منه.",
            "Your past stories stay here for 30 days, visible only to you.",
          )}
        </Empty>
      )}
      <div className="story-pick">
        {data?.map((s) => (
          <button
            type="button"
            key={s.id}
            aria-pressed={chosen.includes(s.id)}
            onClick={() => setChosen((c) => (c.includes(s.id) ? c.filter((x) => x !== s.id) : [...c, s.id]))}
            aria-label={s.words || s.picture?.words || ago(s.at)}
          >
            <StoryFace of={s} />
            {chosen.includes(s.id) && <Icon name="check" />}
          </button>
        ))}
      </div>
      <button
        type="submit"
        className="btn main wide"
        disabled={!title.trim() || chosen.length === 0 || !held.ok || save.isPending}
      >
        {say("حفظ", "Save")}
      </button>
    </form>
  );
}
