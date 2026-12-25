import { type Breach, look, type Manners, type Verdict } from "@sutna/core/manners";
import { useDeferredValue, useMemo } from "react";
import { say } from "../lib/say.ts";
import { Icon } from "./icon.tsx";

/** Read what is being written, as it is written, with the same rules the server keeps. While it is
 * held, whoever writes sees why and cannot send it: nothing of it leaves the device. */
export function useHeld(words: string | string[], how: Manners = {}): Verdict {
  const { long = false, contact = false } = how;
  const all = useDeferredValue(Array.isArray(words) ? words.join("\n") : words);
  return useMemo(() => look(all, { long, contact }), [all, long, contact]);
}

const WHY: Record<Breach, [string, string]> = {
  insult: ["عبارة مسيئة", "Offensive language"],
  sexual: ["لفظ غير لائق", "Inappropriate language"],
  slur: ["إساءة إلى دين أو أصل أو هيئة", "Discriminatory language"],
  threat: ["تهديد أو تحريض على الأذى", "A threat, or wishing harm"],
  contact: ["بيانات شخصية في مكان عام", "Personal details in a public place"],
  emoji: ["رموز كثيرة أو غير لائقة", "Too many emoji, or one that isn't appropriate"],
  shouting: ["أحرف كبيرة أو علامات متكررة", "All capitals, or repeated punctuation"],
};

/** Why it cannot be sent, beside the button that waits for it to change. */
export function Held({ of: v }: { of: Verdict }) {
  return (
    <div role="status" aria-live="polite">
      {!v.ok && v.breach && (
        <p className="held">
          <Icon name="shield-check" full />
          <span>
            <strong>{say(...WHY[v.breach])}</strong>
            {v.found && !/^\d+$/.test(v.found) && (
              <>
                {" "}
                <q dir="auto">{v.found}</q>
              </>
            )}
            <small>
              {say("لن يُرسل ما دام في النص. عدّله ليعود زر الإرسال.", "It won't be sent. Edit it and the button opens again.")}
            </small>
          </span>
        </p>
      )}
    </div>
  );
}
