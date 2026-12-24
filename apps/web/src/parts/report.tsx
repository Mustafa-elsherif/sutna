import { useState } from "react";
import { ask, useDo } from "../lib/api.ts";
import { say } from "../lib/say.ts";
import { Radios } from "../ui/radios.tsx";
import { Sheet, useClose } from "../ui/sheet.tsx";
import { toast } from "../ui/toast.tsx";

export const REASONS: Record<string, { ar: string; en: string }> = {
  harassment: { ar: "مضايقة أو إهانة لحد", en: "Harassment or insult" },
  hate: { ar: "كراهية أو عنصرية", en: "Hate" },
  sexual: { ar: "محتوى جنسي", en: "Sexual content" },
  violence: { ar: "عنف أو تهديد", en: "Violence or a threat" },
  "self-harm": { ar: "حد ممكن يكون في خطر", en: "Someone may be in danger" },
  privacy: { ar: "نشر حاجة خاصة بحد", en: "Something private about someone" },
  spam: { ar: "إعلانات أو سبام", en: "Spam" },
  false: { ar: "معلومة غلط أو انتحال", en: "False, or pretending to be someone" },
  other: { ar: "حاجة تانية", en: "Something else" },
};

export function ReportSheet({ kind, target, onClose }: { kind: string; target: string; onClose: () => void }) {
  return (
    <Sheet title={say("إيه المشكلة؟", "What is wrong?")} onClose={onClose} narrow>
      <ReportForm kind={kind} target={target} />
    </Sheet>
  );
}

function ReportForm({ kind, target }: { kind: string; target: string }) {
  const close = useClose();
  const [reason, setReason] = useState("");
  const [words, setWords] = useState("");
  const send = useDo(() => ask("POST", "/reports", { kind, target, reason, words }), {
    done: () => {
      toast(say("وصل للمشرفين. شكرا إنك خدت بالك.", "The moderators have it. Thank you for looking out."));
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
      <Radios
        label={say("السبب", "Reason")}
        value={reason}
        set={setReason}
        of={Object.entries(REASONS).map(([value, r]) => ({ value, label: say(r.ar, r.en) }))}
      />
      {reason === "self-harm" && (
        <p className="tip coral">
          {say(
            "لو حد في خطر دلوقتي، كلم الإسعاف ١٢٣ أو أمن الجامعة فورا، وبعدها ابعت البلاغ.",
            "If someone is in danger right now, call an ambulance on 123 or campus security first, then send this.",
          )}
        </p>
      )}
      <textarea
        className="input"
        value={words}
        maxLength={1000}
        onChange={(e) => setWords(e.target.value)}
        placeholder={say("حابب تقول حاجة للمشرفين؟ (اختياري)", "Anything the moderators should know? (optional)")}
        aria-label={say("تفاصيل", "Details")}
        dir="auto"
      />
      <button type="submit" className="btn main wide" disabled={!reason || send.isPending}>
        {say("ابعت البلاغ", "Send the report")}
      </button>
    </form>
  );
}
