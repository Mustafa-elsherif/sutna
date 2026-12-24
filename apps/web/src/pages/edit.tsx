import type { Card, Me, Project } from "@sutna/core/types";
import { SCHOOLS } from "@sutna/core/university";
import { useState } from "react";
import { useLocation } from "wouter";
import { ask, stale, useDo } from "../lib/api.ts";
import { useMe } from "../lib/me.tsx";
import { className, programName } from "../lib/places.ts";
import { languageNow, say } from "../lib/say.ts";
import { PeoplePicker } from "../parts/person.tsx";
import { Avatar } from "../ui/avatar.tsx";
import { Icon } from "../ui/icon.tsx";
import { Photo, usePicture } from "../ui/picture.tsx";
import { usePictures } from "../ui/picker.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { toast } from "../ui/toast.tsx";
import { Top } from "../ui/top.tsx";

/** Words one adds one by one, such as skills. */
export function Tokens({
  of,
  set,
  most,
  placeholder,
  label,
}: {
  of: string[];
  set: (to: string[]) => void;
  most: number;
  placeholder: string;
  label: string;
}) {
  const [typed, setTyped] = useState("");
  const add = () => {
    const word = typed.trim();
    if (word.length > 1 && !of.includes(word)) set([...of, word].slice(0, most));
    setTyped("");
  };
  return (
    <div className="stack">
      {of.length > 0 && (
        <div className="chips">
          {of.map((w) => (
            <button type="button" className="chip" key={w} onClick={() => set(of.filter((x) => x !== w))}>
              <bdi>{w}</bdi>
              <Icon name="x" label={say("شيله", "Remove")} />
            </button>
          ))}
        </div>
      )}
      {of.length < most && (
        <div className="row">
          <input
            className="input grow"
            value={typed}
            maxLength={40}
            dir="auto"
            aria-label={label}
            placeholder={placeholder}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "," || e.key === "،") {
                e.preventDefault();
                add();
              }
            }}
            onBlur={add}
          />
          <button type="button" className="round soft-round" onClick={add} aria-label={say("ضيف", "Add")}>
            <Icon name="plus" />
          </button>
        </div>
      )}
    </div>
  );
}

export function EditPage() {
  const me = useMe();
  const [, go] = useLocation();
  const [form, setForm] = useState({ name: me.name, headline: me.headline, about: me.about, skills: me.skills, links: me.links });
  const photo = usePictures([], 1);
  const cover = usePictures([], 1);
  const [gone, setGone] = useState({ photo: false, cover: false });
  const [placing, setPlacing] = useState(false);
  const set = <K extends keyof typeof form>(key: K, to: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: to }));
  const newPhoto = photo.pictures[0]?.id;
  const newCover = cover.pictures[0]?.id;
  const coverUrl = usePicture(gone.cover ? null : (newCover ?? me.cover), "large");
  const save = useDo(
    () =>
      ask("PATCH", "/me", {
        ...form,
        links: form.links.map((l) => (/^https?:\/\//.test(l) ? l.replace(/^http:/, "https:") : `https://${l}`)),
        ...(newPhoto ? { photo: newPhoto } : gone.photo ? { photo: null } : {}),
        ...(newCover ? { cover: newCover } : gone.cover ? { cover: null } : {}),
      }),
    {
      done: () => {
        stale("/me", `/people/${me.id}`, "/feed");
        toast(say("اتحفظ", "Saved"));
        go(`/people/${me.id}`);
      },
    },
  );
  const shown: Card = { ...me, name: form.name || me.name, photo: gone.photo && !newPhoto ? null : (newPhoto ?? me.photo) };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <Top
        title={say("صفحتي", "My page")}
        end={
          <button
            type="submit"
            className="btn main little"
            disabled={save.isPending || photo.busy || cover.busy || form.name.trim().length < 2}
          >
            {say("احفظ", "Save")}
          </button>
        }
      />
      <div className="cover person edit purple">
        {coverUrl && <img src={coverUrl} alt="" />}
        <button type="button" className="btn little glass" onClick={cover.choose}>
          <Icon name="camera" />
          {say("الغلاف", "Cover")}
        </button>
        {(me.cover || newCover) && !gone.cover && (
          <button
            type="button"
            className="round little glass"
            onClick={() => (cover.setPictures([]), setGone((g) => ({ ...g, cover: true })))}
            aria-label={say("شيل الغلاف", "Remove the cover")}
          >
            <Icon name="trash" />
          </button>
        )}
        {cover.field}
      </div>
      <section className="person-head">
        <div className="row">
          <button
            type="button"
            className="person-photo"
            onClick={photo.choose}
            aria-label={say("غيّر الصورة", "Change the photo")}
          >
            <Avatar of={shown} size={104} />
            <span className="camera">
              <Icon name="camera" />
            </span>
          </button>
          {photo.field}
          {shown.photo && (
            <button
              type="button"
              className="btn little"
              onClick={() => (photo.setPictures([]), setGone((g) => ({ ...g, photo: true })))}
            >
              {say("من غير صورة", "No photo")}
            </button>
          )}
        </div>
      </section>
      <section className="block stack roomy">
        <label className="field">
          <span>{say("اسمك زي ما الناس بتناديك", "Your name, as people call you")}</span>
          <input
            className="input"
            required
            minLength={2}
            maxLength={80}
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            dir="auto"
          />
          <small>
            {say(
              "لو مختلف عن سجل الجامعة، الاتنين بيبانوا في صفحتك: ",
              "When it differs from the university's list, both show on your page: ",
            )}
            <bdi>{me.listed_as}</bdi>
          </small>
        </label>
        <label className="field">
          <span>{say("سطر عنك", "One line about you")}</span>
          <input
            className="input"
            maxLength={120}
            value={form.headline}
            onChange={(e) => set("headline", e.target.value)}
            dir="auto"
          />
        </label>
        <label className="field">
          <span>{say("عنك أكتر", "More about you")}</span>
          <textarea
            className="input"
            maxLength={1200}
            value={form.about}
            onChange={(e) => set("about", e.target.value)}
            dir="auto"
          />
        </label>
        <div className="field">
          <span>{say("شاطر في إيه؟", "What are you good at?")}</span>
          <Tokens
            of={form.skills}
            set={(to) => set("skills", to)}
            most={24}
            label={say("مهارة", "Skill")}
            placeholder={say("مهارة، وبعدها Enter", "A skill, then Enter")}
          />
        </div>
        <div className="field">
          <span>{say("لينكاتك", "Your links")}</span>
          <Tokens
            of={form.links}
            set={(to) => set("links", to)}
            most={6}
            label={say("لينك", "Link")}
            placeholder="github.com/…"
          />
        </div>
        <div className="field">
          <span>{say("مكانك في الجامعة", "Your place at the university")}</span>
          <p className="row">
            <span className="grow">
              {[programName(me.program), me.class_of && className(me.class_of)].filter(Boolean).join(" · ") ||
                say("مش متحدد", "Not set")}
            </span>
            <button type="button" className="btn little" onClick={() => setPlacing(true)}>
              {say("غيّره", "Change")}
            </button>
          </p>
        </div>
      </section>
      {placing && <PlaceSheet onClose={() => setPlacing(false)} />}
    </form>
  );
}

export interface Place {
  program: string | null;
  school: string | null;
  class_of: number | null;
}

/** The program and the class, for the first visit and for those who move. */
export function PlaceFields({ of, set, student }: { of: Place; set: (to: Place) => void; student: boolean }) {
  const now = new Date().getFullYear();
  return (
    <>
      <label className="field">
        <span>{student ? say("بتدرس إيه؟", "What do you study?") : say("بتشتغل مع مين؟", "Whom do you work with?")}</span>
        <select
          className="input"
          value={of.program ?? (of.school ? `school:${of.school}` : "")}
          onChange={(e) => {
            const v = e.target.value;
            if (v.startsWith("school:")) set({ ...of, program: null, school: v.slice(7) });
            else set({ ...of, program: v || null, school: SCHOOLS.find((s) => s.programs.some((p) => p.id === v))?.id ?? null });
          }}
        >
          <option value="">{student ? say("اختار البرنامج", "Choose the program") : say("مش تابع لكلية", "No school")}</option>
          {SCHOOLS.map((s) => (
            <optgroup label={s[languageNow()]} key={s.id}>
              {!student && <option value={`school:${s.id}`}>{say(`كل ${s.ar}`, `All of ${s.en}`)}</option>}
              {s.programs.map((p) => (
                <option value={p.id} key={p.id}>
                  {p[languageNow()]}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {student && (
        <label className="field">
          <span>{say("هتتخرج سنة كام؟", "When will you graduate?")}</span>
          <select
            className="input"
            value={of.class_of ?? ""}
            onChange={(e) => set({ ...of, class_of: Number(e.target.value) || null })}
          >
            <option value="">{say("اختار الدفعة", "Choose the class")}</option>
            {Array.from({ length: 9 }, (_, i) => now - 3 + i).map((y) => (
              <option value={y} key={y}>
                {className(y)}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}

function PlaceSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title={say("مكانك في الجامعة", "Your place at the university")} onClose={onClose} narrow>
      <PlaceForm />
    </Sheet>
  );
}
function PlaceForm() {
  const me = useMe();
  const close = useClose();
  const [place, setPlace] = useState<Place>({ program: me.program, school: me.school, class_of: me.class_of });
  const student = me.role === "student" || me.role === "graduate";
  const save = useDo(() => ask<Me>("PATCH", "/me", { place }), {
    done: () => {
      stale("/me", "/people", "/feed", "/rooms");
      close();
    },
  });
  return (
    <form
      className="stack roomy"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <PlaceFields of={place} set={setPlace} student={student} />
      <p className="tip">
        {say(
          "بيتغير مرة كل أربع شهور، عشان اللي بيتكتب لدفعة يفضل ليها.",
          "This changes once in four months, so that what is written to a class stays with it.",
        )}
      </p>
      <button
        type="submit"
        className="btn main wide"
        disabled={save.isPending || (student && (!place.program || !place.class_of))}
      >
        {say("احفظ", "Save")}
      </button>
    </form>
  );
}

export function ProjectSheet({ of, onClose }: { of?: Project; onClose: () => void }) {
  return (
    <Sheet title={of ? say("عدّل المشروع", "Edit the project") : say("مشروع جديد", "New project")} onClose={onClose}>
      <ProjectForm of={of} />
    </Sheet>
  );
}
function ProjectForm({ of }: { of?: Project }) {
  const me = useMe();
  const close = useClose();
  const [title, setTitle] = useState(of?.title ?? "");
  const [about, setAbout] = useState(of?.about ?? "");
  const [link, setLink] = useState(of?.link ?? "");
  const [year, setYear] = useState(of?.year ?? new Date().getFullYear());
  const [mates, setMates] = useState<Card[]>(of?.mates ?? []);
  const picture = usePictures(of?.picture ? [of.picture] : [], 1);
  const shown = picture.pictures[0];
  const done = () => {
    stale(`/people/${me.id}`);
    close();
  };
  const save = useDo(
    () =>
      ask(of ? "PUT" : "POST", of ? `/projects/${of.id}` : "/projects", {
        title,
        about,
        link: link.trim() ? (link.startsWith("https://") ? link : `https://${link.replace(/^http:\/\//, "")}`) : null,
        year,
        picture: shown?.id ?? null,
        mates: mates.map((m) => m.id),
      }),
    { done },
  );
  const drop = useDo(() => ask("DELETE", `/projects/${of?.id}`), { done });
  return (
    <form
      className="stack roomy"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <button type="button" className="drop" onClick={picture.choose}>
        {shown ? <Photo of={shown} ratio="1.9" sizes="520px" /> : <Icon name="camera" />}
        {!shown && say("صورة للمشروع", "A picture of it")}
      </button>
      {picture.field}
      <div className="two uneven">
        <label className="field">
          <span>{say("اسمه", "Name")}</span>
          <input
            className="input"
            required
            minLength={2}
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            dir="auto"
          />
        </label>
        <label className="field">
          <span>{say("سنة", "Year")}</span>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            required
            min={2000}
            max={2100}
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          />
        </label>
      </div>
      <label className="field">
        <span>{say("بيعمل إيه؟", "What does it do?")}</span>
        <textarea className="input" maxLength={1200} value={about} onChange={(e) => setAbout(e.target.value)} dir="auto" />
      </label>
      <label className="field">
        <span>{say("لينك", "Link")}</span>
        <input
          className="input ltr"
          inputMode="url"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="github.com/…"
        />
      </label>
      <div className="field">
        <span>{say("مين معاك فيه؟", "Who made it with you?")}</span>
        <PeoplePicker chosen={mates} set={setMates} most={12} />
      </div>
      <div className="row">
        <button type="submit" className="btn main grow" disabled={save.isPending || picture.busy || title.trim().length < 2}>
          {say("احفظ", "Save")}
        </button>
        {of && (
          <button
            type="button"
            className="btn bad"
            onClick={() => confirm(say("تمسح المشروع من صفحتك؟", "Take the project off your page?")) && drop.mutate()}
          >
            {say("امسح", "Delete")}
          </button>
        )}
      </div>
    </form>
  );
}
