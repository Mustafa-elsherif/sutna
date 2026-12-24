import { useState } from "react";
import { useLocation } from "wouter";
import { useMe } from "../lib/me.tsx";
import { className, programName } from "../lib/places.ts";
import { say } from "../lib/say.ts";
import { addressOf, share } from "../lib/share.ts";
import { Avatar, roleName } from "../ui/avatar.tsx";
import { Shape } from "../ui/bits.tsx";
import { Icon } from "../ui/icon.tsx";
import { Mark } from "../ui/mark.tsx";
import { Code, Reader } from "../ui/qr.tsx";
import { Sheet } from "../ui/sheet.tsx";
import { toast } from "../ui/toast.tsx";
import { Top } from "../ui/top.tsx";

/** A card to hold up to someone just met. It opens one's page, and is no substitute for the
 * university's own card: it says so. */
export function CardPage() {
  const me = useMe();
  const [, go] = useLocation();
  const [reading, setReading] = useState(false);
  const path = `/people/${me.id}`;
  return (
    <>
      <Top
        title={say("كارتي", "My card")}
        end={
          <button type="button" className="round" onClick={() => void share(path, me.name)} aria-label={say("ابعته", "Share")}>
            <Icon name="share-network" />
          </button>
        }
      />
      <section className="my-card">
        <span className="my-card-shapes" aria-hidden>
          <Shape of="s" tint="#cf644b" />
          <Shape of="u" tint="#7a3e96" />
          <Shape of="t" tint="#257988" />
        </span>
        <header className="row">
          <Mark size={30} />
          <span className="grow strong">Sutna · صوتنا</span>
        </header>
        <div className="row">
          <Avatar of={me} size={76} />
          <div className="grow">
            <h2>
              <bdi>{me.name}</bdi>
            </h2>
            <p>{[roleName(me.role), me.class_of && className(me.class_of)].filter(Boolean).join(" · ")}</p>
            <p className="small">{programName(me.program)}</p>
          </div>
        </div>
        <Code of={addressOf(path)} label={say("كود صفحتك", "The code of your page")} />
      </section>
      <section className="block stack">
        <button type="button" className="btn main wide" onClick={() => setReading(true)}>
          <Icon name="scan" />
          {say("اقرا كارت حد", "Read someone's card")}
        </button>
        <p className="dim small quiet">
          {say(
            "الكارت ده بيفتح صفحتك بس. مش بديل لكارنيه الجامعة.",
            "This card only opens your page. It does not replace the university's ID.",
          )}
        </p>
      </section>
      {reading && (
        <Sheet title={say("اقرا كارت", "Read a card")} onClose={() => setReading(false)}>
          <Reader
            onRead={(words) => {
              const found = /\/people\/([0-9a-f-]{36})$/.exec(words);
              if (found) go(`/people/${found[1]}`);
              else toast(say("ده مش كارت من صوتنا", "That is not a card of Sutna's"));
            }}
          />
        </Sheet>
      )}
    </>
  );
}
