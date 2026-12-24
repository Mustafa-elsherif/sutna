import type { Card, Me, Room } from "@sutna/core/types";
import { useState } from "react";
import { ask, stale, useAsk, useDo } from "../lib/api.ts";
import { say } from "../lib/say.ts";
import { firstName } from "../parts/composer.tsx";
import { Follow, PersonRow } from "../parts/person.tsx";
import { RoomRow } from "../parts/room.tsx";
import { Avatar } from "../ui/avatar.tsx";
import { Spin } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
import { Mark } from "../ui/mark.tsx";
import { usePictures } from "../ui/picker.tsx";
import { type Place, PlaceFields } from "./edit.tsx";

/** The first visit: who you are, where you study, a photo, and the first rooms. Three steps, and the
 * last two may be passed over. */
export function Settle({ me, begun, done }: { me: Me; begun: () => void; done: () => void }) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  return (
    <main className="settle">
      <header className="row">
        <Mark size={30} />
        <span className="grow strong">{say("صوتنا", "Sutna")}</span>
        <span className="dim small">{say(`${step} من ٣`, `${step} of 3`)}</span>
      </header>
      <span className="steps" aria-hidden>
        {[1, 2, 3].map((n) => (
          <span key={n} className={n <= step ? "on" : ""} />
        ))}
      </span>
      {step === 1 && <WhoAmI me={me} next={() => (begun(), stale("/me"), setStep(2))} />}
      {step === 2 && <MyPhoto me={me} next={() => setStep(3)} />}
      {step === 3 && <Around done={done} />}
    </main>
  );
}

function WhoAmI({ me, next }: { me: Me; next: () => void }) {
  const [name, setName] = useState(me.name);
  const [place, setPlace] = useState<Place>({ program: me.program, school: me.school, class_of: me.class_of });
  const student = me.role === "student" || me.role === "graduate";
  const save = useDo(() => ask("POST", "/me/settle", { name, ...place }), { done: next });
  return (
    <form
      className="stack roomy"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <h1>{say("أهلا بيك. نتعرف؟", "Welcome. Who are you?")}</h1>
      <label className="field">
        <span>{say("اسمك زي ما الناس بتناديك", "Your name, as people call you")}</span>
        <input
          className="input"
          required
          minLength={2}
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          dir="auto"
        />
        <small>{say("عربي أو إنجليزي. الناس هتلاقيك بالاتنين.", "In Arabic or English. People will find you by either.")}</small>
      </label>
      <PlaceFields of={place} set={setPlace} student={student} />
      <p className="tip">
        {say(
          "ده اللي بيحدد مين يشوف اللي بيتكتب لدفعتك وبرنامجك، فاختاره صح.",
          "This decides who sees what is written to your class and program, so choose it right.",
        )}
      </p>
      <button
        type="submit"
        className="btn main wide"
        disabled={save.isPending || name.trim().length < 2 || (student && (!place.program || !place.class_of))}
      >
        {say("كمّل", "Go on")}
      </button>
    </form>
  );
}

function MyPhoto({ me, next }: { me: Me; next: () => void }) {
  const photo = usePictures([], 1);
  const picked = photo.pictures[0];
  const save = useDo(() => ask("PATCH", "/me", { photo: picked?.id }), { done: next });
  return (
    <section className="stack roomy">
      <h1>{say(`حط صورتك يا ${firstName(me.name)}`, `Add your photo, ${firstName(me.name)}`)}</h1>
      <p className="dim">
        {say("زمايلك هيعرفوك منها. ممكن تعملها بعدين.", "It is how your classmates will know you. It can wait.")}
      </p>
      <button type="button" className="person-photo big" onClick={photo.choose} aria-label={say("اختار صورة", "Choose a photo")}>
        <Avatar of={{ ...me, photo: picked?.id ?? null }} size={168} />
        <span className="camera">{photo.busy ? <Spin /> : <Icon name="camera" />}</span>
      </button>
      {photo.field}
      <button type="button" className="btn main wide" disabled={!picked || save.isPending} onClick={() => save.mutate()}>
        {say("حلوة، كمّل", "Good, go on")}
      </button>
      <button type="button" className="btn wide" onClick={next}>
        {say("بعدين", "Later")}
      </button>
    </section>
  );
}

function Around({ done }: { done: () => void }) {
  const { data: rooms } = useAsk<{ others: Room[] }>("/rooms");
  const { data: people } = useAsk<Card[]>("/people/suggested");
  const [joined, setJoined] = useState(new Set<string>());
  const join = useDo((r: Room) => ask("PUT", `/rooms/${r.id}/me`), {
    undo: (r) => setJoined((s) => new Set([...s].filter((x) => x !== r.id))),
  });
  return (
    <section className="stack roomy">
      <h1>{say("ابدأ من هنا", "Start here")}</h1>
      {!rooms && <Spin />}
      <div>
        {rooms?.others.slice(0, 5).map((r) => (
          <div className="row" key={r.id}>
            <div className="grow">
              <RoomRow of={r} end={<span />} />
            </div>
            <button
              type="button"
              className={joined.has(r.id) ? "btn little" : "btn soft little"}
              disabled={joined.has(r.id)}
              onClick={() => {
                setJoined((s) => new Set(s).add(r.id));
                join.mutate(r);
              }}
            >
              {joined.has(r.id)
                ? r.door === "open"
                  ? say("دخلت", "Joined")
                  : say("طلبت", "Asked")
                : r.door === "open"
                  ? say("ادخل", "Join")
                  : say("اطلب", "Ask")}
            </button>
          </div>
        ))}
      </div>
      {people && people.length > 0 && (
        <div>
          {people.slice(0, 5).map((c) => (
            <PersonRow of={c} key={c.id} end={<Follow who={c} on={false} />} />
          ))}
        </div>
      )}
      <button
        type="button"
        className="btn main wide"
        onClick={() => {
          stale("/");
          done();
        }}
      >
        {say("يلا بينا", "Let us go")}
      </button>
    </section>
  );
}
