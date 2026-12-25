import type { Card } from "@sutna/core/types";
import { useState } from "react";
import { ask, stale, useDo } from "../lib/api.ts";
import { say } from "../lib/say.ts";
import { Icon } from "../ui/icon.tsx";
import { Radios } from "../ui/radios.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { toast } from "../ui/toast.tsx";

export const REASONS: Record<string, { ar: string; en: string }> = {
  harassment: { ar: "مضايقة أو إهانة", en: "Harassment or insult" },
  hate: { ar: "كراهية أو عنصرية", en: "Hate speech" },
  sexual: { ar: "محتوى غير لائق", en: "Inappropriate content" },
  violence: { ar: "عنف أو تهديد", en: "Violence or threats" },
  "self-harm": { ar: "شخص قد يكون في خطر", en: "Someone may be at risk" },
  privacy: { ar: "انتهاك خصوصية", en: "Privacy violation" },
  spam: { ar: "إعلانات أو رسائل مزعجة", en: "Spam" },
  false: { ar: "معلومة خاطئة أو انتحال شخصية", en: "False information or impersonation" },
  other: { ar: "سبب آخر", en: "Something else" },
};

interface Props {
  kind: string;
  target: string;
  /** Who is behind it, to be muted or blocked as well. */
  who?: Pick<Card, "id" | "name"> | null;
}

export function ReportSheet({ onClose, ...of }: Props & { onClose: () => void }) {
  return (
    <Sheet title={say("ما المشكلة؟", "Why are you reporting this?")} onClose={onClose} narrow>
      <ReportForm {...of} />
    </Sheet>
  );
}

function ReportForm({ kind, target, who }: Props) {
  const close = useClose();
  const [reason, setReason] = useState("");
  const [words, setWords] = useState("");
  const send = useDo(() => ask("POST", "/reports", { kind, target, reason, words }), {
    done: () => setSent(true),
  });
  const [sent, setSent] = useState(false);
  const then = useDo((what: "mute" | "block") => ask("PUT", `/people/${who?.id}/${what}`), {
    done: (_, what) => {
      stale("/");
      toast(what === "block" ? say("لن يرى أحدكما الآخر", "Blocked. You won't see each other again.") : say("كُتم", "Muted"));
      close();
    },
  });
  if (sent) {
    return (
      <div className="stack">
        <p className="tip teal">
          <Icon name="check" />
          {say(
            "وصل البلاغ إلى المشرفين. لن يعرف أحد أنك من أبلغ.",
            "Your report reached the moderators. No one will be told it came from you.",
          )}
        </p>
        {who && (
          <>
            <h2>{say(`لا تريد أن يصل إليك ${who.name}؟`, `Don't want to hear from ${who.name}?`)}</h2>
            <button type="button" className="btn wide" onClick={() => then.mutate("mute")}>
              {say("كتم، ولن يعرف", "Mute. They won't be told")}
            </button>
            <button type="button" className="btn bad wide" onClick={() => then.mutate("block")}>
              {say("حظر، فلا يرى أحدكما الآخر", "Block. You won't see each other")}
            </button>
          </>
        )}
        <button type="button" className="btn main wide" onClick={close}>
          {say("تم", "Done")}
        </button>
      </div>
    );
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        send.mutate();
      }}
    >
      <Radios
        label={say("السبب", "Reason")}
        value={reason}
        set={setReason}
        of={Object.entries(REASONS).map(([value, r]) => ({ value, label: say(r.ar, r.en) }))}
      />
      {reason === "self-harm" && (
        <p className="tip coral">
          {say(
            "إن كان أحد في خطر الآن، فاتصل فورًا بالإسعاف ١٢٣ أو بأمن الجامعة، ثم أرسل البلاغ.",
            "If someone is in immediate danger, call an ambulance on 123 or campus security first, then submit this report.",
          )}
        </p>
      )}
      <textarea
        className="input"
        value={words}
        maxLength={1000}
        onChange={(e) => setWords(e.target.value)}
        placeholder={say("هل من شيء يجدر بالمشرفين معرفته؟ (اختياري)", "Additional details (optional)")}
        aria-label={say("تفاصيل", "Details")}
        dir="auto"
      />
      <button type="submit" className="btn main wide" disabled={!reason || send.isPending}>
        {say("إرسال البلاغ", "Submit report")}
      </button>
    </form>
  );
}
