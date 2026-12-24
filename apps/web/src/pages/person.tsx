import type { Card, Person, Project } from "@sutna/core/types";
import { useState } from "react";
import { Link, useLocation } from "wouter";
import { ask, stale, useAsk, useDo } from "../lib/api.ts";
import { teaches, useMe } from "../lib/me.tsx";
import { about, className, programName } from "../lib/places.ts";
import { number, say } from "../lib/say.ts";
import { share } from "../lib/share.ts";
import { monthYear } from "../lib/time.ts";
import { HoursOf } from "../parts/hours.tsx";
import { Follow, PersonRow } from "../parts/person.tsx";
import { ReportSheet } from "../parts/report.tsx";
import { RoomRow } from "../parts/room.tsx";
import { Viewer } from "../parts/viewer.tsx";
import { Avatar, Faces, roleName } from "../ui/avatar.tsx";
import { Bones, Empty, Shape, Spin, Trouble } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
import { Photo, usePicture } from "../ui/picture.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { toast } from "../ui/toast.tsx";
import { back, Top } from "../ui/top.tsx";
import { ProjectSheet } from "./edit.tsx";
import { Posts } from "./home.tsx";

export function PersonPage({ id }: { id: string }) {
  const me = useMe();
  const { data: p, error, refetch } = useAsk<Person>(`/people/${id}`);
  const [tab, setTab] = useState<"posts" | "about" | "projects">("posts");
  const [open, setOpen] = useState<"menu" | "report" | "thanks" | "photo" | "followers" | "following" | null>(null);
  const [, go] = useLocation();
  const cover = usePicture(p?.cover?.id ?? null, "large");
  const talk = useDo(() => ask<{ id: string }>("POST", "/chats", { people: [id] }), { done: (c) => go(`/messages/${c.id}`) });
  if (error) {
    return (
      <>
        <Top title={say("صفحة شخص", "A page")} />
        <Trouble of={error} again={() => void refetch()} />
      </>
    );
  }
  if (!p) return <Bones />;
  const mine = p.id === me.id;
  const photo = p.photo ? { id: p.photo, width: 1, height: 1, tint: "#24172c", words: p.name } : null;
  const shape = p.role === "staff" ? "t" : p.role === "professor" || p.role === "assistant" ? "u" : "s";
  return (
    <>
      <header className={`cover person ${shape === "t" ? "teal" : shape === "u" ? "purple" : "coral"}`}>
        {cover ? <img src={cover} alt={p.cover?.words} /> : <Shape of={shape} tint="rgb(255 255 255 / 0.16)" />}
        <button type="button" className="round glass" onClick={back} aria-label={say("ارجع", "Back")}>
          <Icon name="arrow-left" />
        </button>
        <span className="grow" />
        {mine ? (
          <Link href="/settings" className="round glass" aria-label={say("الإعدادات", "Settings")}>
            <Icon name="gear-six" />
          </Link>
        ) : (
          <button type="button" className="round glass" onClick={() => setOpen("menu")} aria-label={say("خيارات", "Options")}>
            <Icon name="dots-three" />
          </button>
        )}
      </header>
      <section className="person-head">
        <div className="row">
          <button
            type="button"
            className="person-photo"
            onClick={() => setOpen("photo")}
            disabled={!photo}
            aria-label={say("الصورة", "Photo")}
          >
            <Avatar of={p} size={104} />
          </button>
          <span className="grow" />
          {mine ? (
            <>
              <Link href="/card" className="round soft-round" aria-label={say("كارتي", "My card")}>
                <Icon name="qr-code" />
              </Link>
              <Link href="/me/edit" className="btn little">
                <Icon name="pencil-simple" />
                {say("عدّل صفحتي", "Edit my page")}
              </Link>
            </>
          ) : (
            <>
              <button
                type="button"
                className="round soft-round"
                onClick={() => talk.mutate()}
                aria-label={say("ابعت رسالة", "Message")}
              >
                <Icon name="chat-circle-dots" />
              </button>
              <Follow who={p} on={p.i_follow} key={String(p.i_follow)} />
            </>
          )}
        </div>
        <h1>
          <bdi>{p.name}</bdi>
        </h1>
        {p.listed_as && (
          <p className="dim small">
            {say("في سجل الجامعة: ", "On the university's list: ")}
            <bdi>{p.listed_as}</bdi>
          </p>
        )}
        {p.headline && <p dir="auto">{p.headline}</p>}
        <p className="chips">
          <span className="chip purple">
            <Icon
              name={
                p.role === "student"
                  ? "student"
                  : p.role === "graduate"
                    ? "graduation-cap"
                    : p.role === "staff"
                      ? "briefcase"
                      : "chalkboard-teacher"
              }
              full
            />
            {roleName(p.role)}
          </span>
          {p.program && <span className="chip">{programName(p.program)}</span>}
          {p.class_of && <span className="chip">{className(p.class_of)}</span>}
          {!mine && p.follows_me && <span className="chip teal">{say("بيتابعك", "Follows you")}</span>}
        </p>
        <p className="row counts">
          <button type="button" onClick={() => setOpen("followers")}>
            <strong>{number(p.followers)}</strong> <span className="dim">{say("متابعين", "followers")}</span>
          </button>
          <button type="button" onClick={() => setOpen("following")}>
            <strong>{number(p.following)}</strong> <span className="dim">{say("بيتابع", "following")}</span>
          </button>
          <span className="grow" />
          {!mine && teaches(me) && (p.role === "student" || p.role === "graduate") && (
            <button type="button" className="btn soft little" onClick={() => setOpen("thanks")}>
              <Icon name="star" full />
              {say("اشكره", "Thank them")}
            </button>
          )}
        </p>
      </section>
      {teaches(p) && <HoursOf person={p.id} mine={mine} />}
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "posts"} onClick={() => setTab("posts")}>
          {say("البوستات", "Posts")}
        </button>
        <button type="button" role="tab" aria-selected={tab === "projects"} onClick={() => setTab("projects")}>
          {say("المشاريع", "Projects")}
          {p.projects.length > 0 && <span className="dim"> {number(p.projects.length)}</span>}
        </button>
        <button type="button" role="tab" aria-selected={tab === "about"} onClick={() => setTab("about")}>
          {say("نبذة", "About")}
        </button>
      </div>
      {tab === "posts" && (
        <Posts path={`/people/${id}/posts`} empty={<Empty shape="s" title={say("مكتبش حاجة لسه", "Nothing written yet")} />} />
      )}
      {tab === "projects" && <Projects of={p} mine={mine} />}
      {tab === "about" && <About of={p} mine={mine} />}

      {open === "menu" && (
        <Sheet title={p.name} onClose={() => setOpen(null)} narrow>
          <PersonActs of={p} report={() => setOpen("report")} />
        </Sheet>
      )}
      {open === "report" && <ReportSheet kind="person" target={p.id} onClose={() => setOpen(null)} />}
      {open === "photo" && photo && <Viewer of={[photo]} from={0} onClose={() => setOpen(null)} caption={p.name} />}
      {open === "thanks" && <ThanksSheet of={p} onClose={() => setOpen(null)} />}
      {(open === "followers" || open === "following") && <Circle of={p} side={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function PersonActs({ of: p, report }: { of: Person; report: () => void }) {
  const close = useClose();
  const block = useDo(() => ask("PUT", `/people/${p.id}/block`), {
    done: () => {
      stale("/");
      toast(say("مش هتشوفوا بعض تاني", "You will not see each other again"));
      back();
    },
  });
  return (
    <div className="acts">
      <button type="button" onClick={() => (close(), void share(`/people/${p.id}`, p.name))}>
        <Icon name="link-simple" />
        {say("انسخ لينك الصفحة", "Copy the link")}
      </button>
      <button type="button" onClick={report}>
        <Icon name="flag" />
        {say("بلّغ عنه", "Report")}
      </button>
      <button type="button" className="bad" onClick={() => confirm(say(`تحظر ${p.name}؟`, `Block ${p.name}?`)) && block.mutate()}>
        <Icon name="prohibit" />
        <span>
          {say("احظره", "Block")}
          <small>
            {say(
              "مش هتشوفوا بعض في أي مكان هنا، ومش هيتقاله",
              "You will not see each other anywhere here, and they are not told",
            )}
          </small>
        </span>
      </button>
    </div>
  );
}

function Circle({ of: p, side, onClose }: { of: Person; side: "followers" | "following"; onClose: () => void }) {
  const { data } = useAsk<Card[]>(`/people/${p.id}/${side}`);
  return (
    <Sheet title={side === "followers" ? say("متابعين", "Followers") : say("بيتابع", "Following")} onClose={onClose}>
      {!data && <Spin />}
      {data?.map((c) => (
        <PersonRow of={c} key={c.id} />
      ))}
      {data?.length === 0 && <p className="dim quiet">{say("محدش لسه", "Nobody yet")}</p>}
    </Sheet>
  );
}

function ThanksSheet({ of: p, onClose }: { of: Person; onClose: () => void }) {
  return (
    <Sheet title={say(`شكر لـ${p.name}`, `Thank ${p.name}`)} onClose={onClose} narrow>
      <ThanksForm of={p} />
    </Sheet>
  );
}
function ThanksForm({ of: p }: { of: Person }) {
  const close = useClose();
  const [words, setWords] = useState("");
  const [skill, setSkill] = useState("");
  const send = useDo(() => ask("POST", `/people/${p.id}/thanks`, { words, skill: skill.trim() || null }), {
    done: () => {
      stale(`/people/${p.id}`);
      close();
    },
  });
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        send.mutate();
      }}
    >
      <p className="dim small">
        {say(
          "بيفضل على صفحته باسمك، وأي حد بيشوفها يعرف إنه شاطر في إيه.",
          "It stays on their page with your name, and tells whoever reads it what they are good at.",
        )}
      </p>
      <textarea
        data-first
        className="input"
        required
        minLength={3}
        maxLength={240}
        value={words}
        onChange={(e) => setWords(e.target.value)}
        placeholder={say("على إيه؟", "For what?")}
        aria-label={say("على إيه؟", "For what?")}
        dir="auto"
      />
      <input
        className="input"
        maxLength={40}
        value={skill}
        onChange={(e) => setSkill(e.target.value)}
        placeholder={say("مهارة (اختياري)", "A skill (optional)")}
        aria-label={say("مهارة", "Skill")}
        dir="auto"
      />
      <button type="submit" className="btn main wide" disabled={words.trim().length < 3 || send.isPending}>
        {say("اشكره", "Thank them")}
      </button>
    </form>
  );
}

function Projects({ of: p, mine }: { of: Person; mine: boolean }) {
  const [edit, setEdit] = useState<Project | "new" | null>(null);
  return (
    <section className="block">
      {mine && (
        <button type="button" className="btn soft wide" onClick={() => setEdit("new")}>
          <Icon name="plus" />
          {say("ضيف مشروع", "Add a project")}
        </button>
      )}
      {p.projects.map((j) => (
        <article className="project" key={j.id}>
          {j.picture && <Photo of={j.picture} ratio="1.9" sizes="(min-width: 720px) 580px, 92vw" />}
          <div className="row">
            <h2 className="grow" dir="auto">
              {j.title}
            </h2>
            <span className="dim">{j.year}</span>
            {mine && (
              <button type="button" className="round little" onClick={() => setEdit(j)} aria-label={say("عدّل", "Edit")}>
                <Icon name="pencil-simple" />
              </button>
            )}
          </div>
          {j.about && (
            <p dir="auto" className="lines">
              {j.about}
            </p>
          )}
          <div className="row">
            {j.mates.length > 0 && (
              <>
                <Faces of={j.mates.slice(0, 5)} size={28} />
                <span className="dim small grow">{j.mates.map((m) => m.name).join("، ")}</span>
              </>
            )}
            {j.link && (
              <a className="btn little" href={j.link} target="_blank" rel="noopener noreferrer nofollow ugc">
                <Icon name="link-simple" />
                {say("شوفه", "See it")}
              </a>
            )}
          </div>
        </article>
      ))}
      {p.projects.length === 0 && !mine && <Empty shape="t" title={say("مفيش مشاريع لسه", "No projects yet")} />}
      {edit && <ProjectSheet of={edit === "new" ? undefined : edit} onClose={() => setEdit(null)} />}
    </section>
  );
}

function About({ of: p, mine }: { of: Person; mine: boolean }) {
  const drop = useDo((id: string) => ask("DELETE", `/thanks/${id}`), { done: () => stale(`/people/${p.id}`) });
  return (
    <>
      {(p.about || p.skills.length > 0 || p.links.length > 0) && (
        <section className="block">
          {p.about && (
            <p dir="auto" className="lines">
              {p.about}
            </p>
          )}
          {p.skills.length > 0 && (
            <div className="chips">
              {p.skills.map((s) => (
                <span className="chip teal" key={s} dir="auto">
                  {s}
                </span>
              ))}
            </div>
          )}
          {p.links.map((l) => (
            <a key={l} href={l} className="at ltr row tight" target="_blank" rel="me noopener noreferrer nofollow ugc">
              <Icon name="link-simple" />
              {l.replace(/^https:\/\/(www\.)?/, "")}
            </a>
          ))}
        </section>
      )}
      {p.thanks.length > 0 && (
        <section className="block">
          <h2>{say("شكر من أساتذته", "Thanks from those who taught them")}</h2>
          {p.thanks.map((t) => (
            <figure className="thanks" key={t.id}>
              <Avatar of={t.giver} size={44} />
              <div className="grow">
                <blockquote dir="auto">{t.words}</blockquote>
                <figcaption className="dim small">
                  <Link href={`/people/${t.giver.id}`} className="strong">
                    <bdi>{t.giver.name}</bdi>
                  </Link>
                  {" · "}
                  {about(t.giver)}
                </figcaption>
              </div>
              {t.skill && <span className="chip coral">{t.skill}</span>}
              {mine && (
                <button
                  type="button"
                  className="round little"
                  onClick={() => confirm(say("تشيله من صفحتك؟", "Take it off your page?")) && drop.mutate(t.id)}
                  aria-label={say("شيله", "Remove")}
                >
                  <Icon name="x" />
                </button>
              )}
            </figure>
          ))}
        </section>
      )}
      {p.rooms.length > 0 && (
        <section className="block">
          <h2>{say("في المجموعات", "In the rooms")}</h2>
          {p.rooms.map((r) => (
            <RoomRow of={r} key={r.id} />
          ))}
        </section>
      )}
      <p className="dim small quiet">
        {say(`على صوتنا من ${monthYear(p.joined_at)}`, `On Sutna since ${monthYear(p.joined_at)}`)}
      </p>
    </>
  );
}
