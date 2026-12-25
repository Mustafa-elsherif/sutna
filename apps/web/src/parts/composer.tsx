import type { Audience, Post, PostKind, Room } from "@sutna/core/types";
import { useRef, useState } from "react";
import { ask, mendPost, stale, useDo } from "../lib/api.ts";
import { teaches, useMe } from "../lib/me.tsx";
import { className, programName, schoolName } from "../lib/places.ts";
import { say } from "../lib/say.ts";
import { Avatar } from "../ui/avatar.tsx";
import { Switch } from "../ui/bits.tsx";
import { Held, useHeld } from "../ui/held.tsx";
import { Icon } from "../ui/icon.tsx";
import { Chosen, PickButton, usePictures } from "../ui/picker.tsx";
import { Radios } from "../ui/radios.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { toast } from "../ui/toast.tsx";
import { Writer, type Writing } from "../ui/writer.tsx";
import { audienceName, KINDS } from "./post.tsx";

interface Props {
  kind?: PostKind;
  room?: Pick<Room, "id" | "name" | "part">;
  edit?: Post;
  onClose: () => void;
}

const HINTS: Record<PostKind, [string, string]> = {
  post: ["شارك خبرًا أو فكرة", "Share an update or an idea"],
  question: ["اطرح سؤالك، وسيجيبك أحد زملائك", "Ask your question"],
  notice: ["نص الإعلان في سطرين", "Write your announcement"],
};

export function Composer({ kind = "post", room, edit, onClose }: Props) {
  const written = useRef(false);
  return (
    <Sheet
      title={edit ? say("تعديل", "Edit") : room ? room.name : say("منشور جديد", "New post")}
      onClose={onClose}
      keeps={() => written.current}
      bare
    >
      <Form kind={edit?.kind ?? kind} room={room} edit={edit} onWritten={(yes) => (written.current = yes)} />
    </Sheet>
  );
}

function Form({
  kind: first,
  room,
  edit,
  onWritten,
}: {
  kind: PostKind;
  room?: Props["room"];
  edit?: Post;
  onWritten: (yes: boolean) => void;
}) {
  const me = useMe();
  const close = useClose();
  const writer = useRef<Writing>(null);
  const [kind, setKind] = useState(first);
  const [empty, setEmpty] = useState(!edit?.words);
  const [audience, setAudience] = useState<Audience>("everyone");
  const [closed, setClosed] = useState(edit?.closed ?? false);
  const [words, setWords] = useState(edit?.words ?? "");
  const [poll, setPoll] = useState<string[] | null>(null);
  const pictures = usePictures(edit?.pictures);

  const send = useDo(
    () => {
      const words = writer.current?.words() ?? "";
      if (edit) return ask<Post>("PATCH", `/posts/${edit.id}`, { words });
      return ask<Post>("POST", "/posts", {
        kind,
        words,
        closed,
        ...(room ? { room: room.id } : { audience }),
        pictures: pictures.pictures.map((p) => p.id),
        ...(poll ? { poll: { choices: poll.map((c) => c.trim()).filter(Boolean), days: 3 } } : {}),
      });
    },
    {
      done: (post) => {
        onWritten(false);
        if (edit) mendPost(post.id, () => post);
        else {
          stale("/feed", "/rooms", "/board", `/people/${me.id}/posts`, "/tags");
          toast(say("نُشر", "Posted"));
          scrollTo({ top: 0, behavior: "smooth" });
        }
        close();
      },
    },
  );

  const kinds: PostKind[] = room
    ? ["post", "question", ...(room.part === "lead" || room.part === "owner" || teaches(me) ? (["notice"] as const) : [])]
    : ["post", "question", ...(teaches(me) ? (["notice"] as const) : [])];
  const audiences: Audience[] = [
    "everyone",
    ...(me.class_of && me.role !== "graduate" ? (["class"] as const) : []),
    ...(me.program ? (["program"] as const) : []),
    ...(me.school ? (["school"] as const) : []),
    "followers",
  ];
  const isOf: Partial<Record<Audience, string | null>> = { class: String(me.class_of), program: me.program, school: me.school };
  const held = useHeld([words, ...(poll ?? [])], { long: true });
  const ready =
    held.ok && (!empty || pictures.pictures.length > 0) && !pictures.busy && (!poll || poll.filter((c) => c.trim()).length >= 2);
  const { ar, en } = KINDS[kind];

  return (
    // Pictures may be dropped anywhere on it. There is a button for the same thing.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) send.mutate();
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!edit) void pictures.add(e.dataTransfer.files);
      }}
    >
      <header className="sheet-head">
        <button type="button" className="round" onClick={close} aria-label={say("إغلاق", "Close")}>
          <Icon name="x" />
        </button>
        <h2 className="grow">{edit ? say("تعديل", "Edit") : kind === "post" ? say("منشور جديد", "New post") : say(ar, en)}</h2>
        <button type="submit" className="btn main little" disabled={!ready || send.isPending}>
          {edit ? say("حفظ", "Save") : say("نشر", "Post")}
        </button>
      </header>
      <div className="sheet-body">
        {!edit && (
          <Radios
            className="kinds"
            label={say("نوع المنشور", "Post type")}
            value={kind}
            set={setKind}
            of={kinds.map((value) => ({ value, label: say(KINDS[value].ar, KINDS[value].en), icon: KINDS[value].icon }))}
          />
        )}
        <div className="row start">
          <Avatar of={me} size={42} />
          <Writer
            ref={writer}
            first={edit?.words}
            className="bare"
            rows={4}
            maxLength={5000}
            placeholder={say(...HINTS[kind])}
            aria-label={say(ar, en)}
            data-first
            onWrite={(w) => {
              setEmpty(!w.trim());
              setWords(w);
              onWritten(w.trim() !== (edit?.words ?? "").trim());
            }}
            onPaste={(e) => {
              const files = [...e.clipboardData.files];
              if (files.length > 0 && !edit) {
                e.preventDefault();
                void pictures.add(files);
              }
            }}
          />
        </div>

        {poll && (
          <fieldset className="stack poll-form">
            <legend className="sr">{say("خيارات التصويت", "Poll options")}</legend>
            {poll.map((choice, i) => (
              // The choices are told apart only by their places.
              // oxlint-disable-next-line react/no-array-index-key
              <div className="row" key={i}>
                <input
                  className="input"
                  dir="auto"
                  value={choice}
                  maxLength={80}
                  placeholder={say(`الخيار ${i + 1}`, `Option ${i + 1}`)}
                  aria-label={say(`الخيار ${i + 1}`, `Option ${i + 1}`)}
                  onChange={(e) => setPoll(poll.map((c, n) => (n === i ? e.target.value : c)))}
                />
                {poll.length > 2 && (
                  <button
                    type="button"
                    className="round little"
                    onClick={() => setPoll(poll.filter((_, n) => n !== i))}
                    aria-label={say("إزالة", "Remove")}
                  >
                    <Icon name="x" />
                  </button>
                )}
              </div>
            ))}
            <div className="row">
              {poll.length < 6 && (
                <button type="button" className="btn little" onClick={() => setPoll([...poll, ""])}>
                  <Icon name="plus" />
                  {say("خيار آخر", "Add option")}
                </button>
              )}
              <span className="grow dim small">{say("ينتهي بعد ٣ أيام", "Ends in 3 days")}</span>
              <button type="button" className="btn little bad" onClick={() => setPoll(null)}>
                {say("إزالة التصويت", "Remove")}
              </button>
            </div>
          </fieldset>
        )}
        <Chosen of={pictures} />
        <Held of={held} />
        {!edit && (
          <Switch
            label={say("إغلاق التعليقات", "Turn off comments")}
            help={say("لن يعلّق أحد غيرك على هذا المنشور", "No one but you can comment on this post")}
            on={closed}
            set={setClosed}
          />
        )}
      </div>
      {!edit && (
        <footer className="sheet-foot">
          <PickButton of={pictures} />
          <button
            type="button"
            className="round"
            onClick={() => setPoll(poll ?? ["", ""])}
            aria-label={say("تصويت", "Poll")}
            aria-pressed={poll !== null}
          >
            <Icon name="chart-bar-horizontal" />
          </button>
          <span className="grow" />
          {room ? (
            <span className="chip">
              <Icon name="users-three" />
              <bdi>{room.name}</bdi>
            </span>
          ) : (
            <label className="to">
              <Icon name={audienceName({ audience, audience_is: null }).icon} />
              <span className="sr">{say("من يراه؟", "Audience")}</span>
              <select value={audience} onChange={(e) => setAudience(e.target.value as Audience)}>
                {audiences.map((a) => (
                  <option value={a} key={a}>
                    {audienceWords(a, isOf[a] ?? null)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </footer>
      )}
    </form>
  );
}

const audienceWords = (a: Audience, is: string | null): string =>
  a === "class"
    ? className(is ?? "")
    : a === "program"
      ? programName(is)
      : a === "school"
        ? schoolName(is)
        : audienceName({ audience: a, audience_is: is }).words;

/** The way into writing, at the top of a page. */
export function WriteBar({ room }: { room?: Props["room"] }) {
  const me = useMe();
  const [open, setOpen] = useState<PostKind | null>(null);
  return (
    <section className="write-bar" aria-label={say("اكتب", "Create")}>
      <Avatar of={me} size={42} />
      <button type="button" className="grow say" onClick={() => setOpen("post")}>
        {room
          ? say("اكتب شيئًا للمجموعة", "Write something to the group")
          : say(`شارك شيئًا مع زملائك يا ${firstName(me.name)}`, `Share something with your campus, ${firstName(me.name)}`)}
      </button>
      <button
        type="button"
        className="round"
        onClick={() => setOpen("question")}
        aria-label={say("اطرح سؤالًا", "Ask a question")}
      >
        <Icon name="question" />
      </button>
      {open && <Composer kind={open} room={room} onClose={() => setOpen(null)} />}
    </section>
  );
}
export const firstName = (name: string): string => name.split(/\s+/).find((w) => !/^\p{L}{1,4}\.$/u.test(w)) ?? name;
