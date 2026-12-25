import { useState } from "react";
import { ask, useDo } from "../lib/api.ts";
import { say } from "../lib/say.ts";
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

export function ReportSheet({ kind, target, onClose }: { kind: string; target: string; onClose: () => void }) {
  return (
    <Sheet title={say("ما المشكلة؟", "Why are you reporting this?")} onClose={onClose} narrow>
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
      toast(say("وصل البلاغ إلى المشرفين. شكرًا لانتباهك.", "Thanks for reporting. Our moderators will review it."));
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
