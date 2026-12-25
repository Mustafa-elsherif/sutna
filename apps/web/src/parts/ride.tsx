import type { Ride } from "@sutna/core/types";
import { useState } from "react";
import { Link } from "wouter";
import { ask, stale, useDo } from "../lib/api.ts";
import { about } from "../lib/places.ts";
import { say } from "../lib/say.ts";
import { clock, coming } from "../lib/time.ts";
import { Avatar } from "../ui/avatar.tsx";
import { Icon } from "../ui/icon.tsx";
import { toast } from "../ui/toast.tsx";
import { PersonRow } from "./person.tsx";

/** The seats of the car: taken ones are full. */
const Seats = ({ all, taken }: { all: number; taken: number }) => (
  <span className="seats" role="img" aria-label={say(`${all - taken} مقعد متاح من ${all}`, `${all - taken} free of ${all}`)}>
    {Array.from({ length: all }, (_, i) => (
      <Icon key={i} name="armchair" full={i < taken} />
    ))}
  </span>
);

export function RideCard({ of: r }: { of: Ride }) {
  const [words, setWords] = useState<string | null>(null);
  const again = () => stale("/rides", "/day");
  const join = useDo(() => ask("PUT", `/rides/${r.id}/me`, { words: words ?? "" }), {
    done: () => {
      again();
      setWords(null);
      toast(say(`طلبك وصل لـ${r.driver.name}`, `Request sent to ${r.driver.name}`));
    },
  });
  const leave = useDo(() => ask("DELETE", `/rides/${r.id}/me`), { done: again });
  const off = useDo(() => ask("DELETE", `/rides/${r.id}`), { done: again });
  const answer = useDo(
    ({ person, yes }: { person: string; yes: boolean }) => ask("PUT", `/rides/${r.id}/riders/${person}`, { yes }),
    { done: again },
  );
  const free = r.seats - r.taken;

  return (
    <article className={r.off ? "ride off" : "ride"}>
      <div className="ride-when">
        <strong>{clock(r.leaves_at)}</strong>
        <span className="dim small">{coming(r.leaves_at).replace(clock(r.leaves_at), "").trim()}</span>
      </div>
      <div className="grow stack">
        <p className="ride-way">
          <bdi className="strong">{r.way === "to" ? r.area : say("الجامعة", "Campus")}</bdi>
          <Icon name="arrow-right" label={say("إلى", "to")} />
          <bdi className="strong">{r.way === "to" ? say("الجامعة", "Campus") : r.area}</bdi>
        </p>
        <Link href={`/people/${r.driver.id}`} className="row">
          <Avatar of={r.driver} size={34} />
          <span className="grow small">
            <bdi className="strong">{r.mine ? say("أنت السائق", "You're driving") : r.driver.name}</bdi>
            {!r.mine && <span className="dim block">{about(r.driver)}</span>}
          </span>
          <Seats all={r.seats} taken={r.taken} />
        </Link>
        <div className="chips">
          {r.for_women && (
            <span className="chip coral">
              <Icon name="gender-female" />
              {say("للطالبات فقط", "Women only")}
            </span>
          )}
          {r.spot && (
            <span className="chip teal" dir="auto">
              <Icon name="map-pin" />
              {r.spot}
            </span>
          )}
          {r.off && <span className="chip coral">{say("أُلغي", "Cancelled")}</span>}
        </div>
        {r.words && (
          <p className="small" dir="auto">
            {r.words}
          </p>
        )}

        {!r.mine && !r.off && (
          <>
            {r.my_state === null && words === null && (
              <button type="button" className="btn soft little" onClick={() => setWords("")} disabled={free === 0}>
                {free === 0 ? say("اكتمل", "Full") : say("اطلب مقعدًا", "Request a seat")}
              </button>
            )}
            {r.my_state === null && words !== null && (
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault();
                  join.mutate();
                }}
              >
                <input
                  className="input grow"
                  // It opened because one asked to write here.
                  // oxlint-disable-next-line jsx-a11y/no-autofocus
                  autoFocus
                  dir="auto"
                  maxLength={200}
                  value={words}
                  onChange={(e) => setWords(e.target.value)}
                  placeholder={say("رسالة إلى السائق (اختياري)", "Message to the driver (optional)")}
                  aria-label={say("رسالة إلى السائق", "Message to the driver")}
                />
                <button type="submit" className="btn main little" disabled={join.isPending}>
                  {say("اطلب", "Request")}
                </button>
              </form>
            )}
            {r.my_state === "asked" && (
              <p className="row small">
                <span className="grow dim">{say("في انتظار رد السائق", "Request pending")}</span>
                <button type="button" className="btn little" onClick={() => leave.mutate()}>
                  {say("تراجع", "Cancel")}
                </button>
              </p>
            )}
            {r.my_state === "in" && (
              <p className="row small">
                <span className="grow chip teal">
                  <Icon name="check" />
                  {say("مقعدك محجوز", "Seat confirmed")}
                </span>
                <button
                  type="button"
                  className="btn little"
                  onClick={() => confirm(say("هل تتنازل عن مقعدك؟", "Cancel your seat?")) && leave.mutate()}
                >
                  {say("لن أحضر", "Cancel seat")}
                </button>
              </p>
            )}
            {r.my_state === "no" && (
              <p className="dim small">{say("لا يستطيع السائق اصطحابك هذه المرة", "The driver couldn't accept your request")}</p>
            )}
          </>
        )}
        {r.mine && (
          <>
            {r.riders.map((p) => (
              <PersonRow
                key={p.id}
                of={p}
                note={p.words || about(p)}
                end={
                  p.state === "asked" ? (
                    <span className="row tight">
                      <button
                        type="button"
                        className="btn main little"
                        disabled={free === 0}
                        onClick={() => answer.mutate({ person: p.id, yes: true })}
                      >
                        {say("قبول", "Accept")}
                      </button>
                      <button
                        type="button"
                        className="round little"
                        onClick={() => answer.mutate({ person: p.id, yes: false })}
                        aria-label={say("اعتذار", "Decline")}
                      >
                        <Icon name="x" />
                      </button>
                    </span>
                  ) : p.state === "in" ? (
                    <span className="chip teal">{say("مؤكَّد", "Confirmed")}</span>
                  ) : (
                    <span className="chip">{say("تم الاعتذار", "Declined")}</span>
                  )
                }
              />
            ))}
            {!r.off && (
              <button
                type="button"
                className="btn little"
                onClick={() =>
                  confirm(say("هل تُلغي المشوار؟ سيصل الخبر إلى الراكبين.", "Cancel this ride? Your riders will be notified.")) &&
                  off.mutate()
                }
              >
                {say("إلغاء المشوار", "Cancel")}
              </button>
            )}
          </>
        )}
      </div>
    </article>
  );
}
