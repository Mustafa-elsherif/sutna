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
      <h1>{say("أهلًا بك. لنتعارف.", "Welcome. Set up your profile")}</h1>
      <label className="field">
        <span>{say("اسمك كما ينادونك", "Name")}</span>
        <input
          className="input"
          required
          minLength={2}
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          dir="auto"
        />
        <small>
          {say("بالعربية أو الإنجليزية. سيجدك الناس بكلتيهما.", "Use Arabic or English. People can find you with either.")}
        </small>
      </label>
      <PlaceFields of={place} set={setPlace} student={student} />
      <p className="tip">
        {say(
          "يحدد هذا الاختيار من يرى ما يُكتب لدفعتك وبرنامجك، فاختره بدقة.",
          "This determines which class and program posts you can see, so please choose carefully.",
        )}
      </p>
      <button
        type="submit"
        className="btn main wide"
        disabled={save.isPending || name.trim().length < 2 || (student && (!place.program || !place.class_of))}
      >
        {say("متابعة", "Continue")}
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
      <h1>{say(`أضف صورتك يا ${firstName(me.name)}`, `Add your photo, ${firstName(me.name)}`)}</h1>
      <p className="dim">
        {say("بها يعرفك زملاؤك، ويمكن إضافتها لاحقًا.", "Help your classmates recognise you. You can add it later.")}
      </p>
      <button type="button" className="person-photo big" onClick={photo.choose} aria-label={say("اختر صورة", "Choose a photo")}>
        <Avatar of={{ ...me, photo: picked?.id ?? null }} size={168} />
        <span className="camera">{photo.busy ? <Spin /> : <Icon name="camera" />}</span>
      </button>
      {photo.field}
      <button type="button" className="btn main wide" disabled={!picked || save.isPending} onClick={() => save.mutate()}>
        {say("جيدة، تابع", "Continue")}
      </button>
      <button type="button" className="btn wide" onClick={next}>
        {say("لاحقًا", "Skip for now")}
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
      <h1>{say("ابدأ من هنا", "Suggested for you")}</h1>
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
                  ? say("انضممت", "Joined")
                  : say("أرسلت الطلب", "Requested")
                : r.door === "open"
                  ? say("انضم", "Join")
                  : say("اطلب", "Request")}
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
        {say("هيا بنا", "Get started")}
      </button>
    </section>
  );
}
