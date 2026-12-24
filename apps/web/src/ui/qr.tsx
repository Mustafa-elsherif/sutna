import makeCode from "qrcode-generator";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { say } from "../lib/say.ts";

/** A code that another phone can read, drawn as one path. Always dark on light: cameras need it. */
export function Code({ of, label }: { of: string; label: string }) {
  const { size, path } = useMemo(() => {
    const qr = makeCode(0, "M");
    qr.addData(of);
    qr.make();
    const n = qr.getModuleCount();
    let d = "";
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (!qr.isDark(y, x)) continue;
        let run = 1;
        while (x + run < n && qr.isDark(y, x + run)) run++;
        d += `M${x} ${y}h${run}v1h-${run}z`;
        x += run;
      }
    }
    return { size: n, path: d };
  }, [of]);
  return (
    <svg className="code" viewBox={`-3 -3 ${size + 6} ${size + 6}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect x="-3" y="-3" width={size + 6} height={size + 6} rx="2.5" fill="#fff" />
      <path d={path} fill="#24172c" />
    </svg>
  );
}

/** Look through the camera for a code. The picture stays on this phone: only what the code says is
 * given on. */
export function Reader({ onRead }: { onRead: (words: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [trouble, setTrouble] = useState("");
  const read = useEffectEvent(onRead);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let next = 0;
    let stopped = false;
    let last = "";
    const see = (words: string) => {
      if (words === last) return;
      last = words;
      setTimeout(() => (last = ""), 2500);
      read(words);
    };
    const look = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 } },
          audio: false,
        });
      } catch {
        setTrouble(
          say(
            "مش قادرين نفتح الكاميرا. اسمح بيها من إعدادات المتصفح.",
            "The camera did not open. Allow it in the browser's settings.",
          ),
        );
        return;
      }
      const el = video.current;
      if (!el || stopped) return stream.getTracks().forEach((t) => t.stop());
      el.srcObject = stream;
      await el.play();
      const own =
        "BarcodeDetector" in window && (await BarcodeDetector.getSupportedFormats()).includes("qr_code")
          ? new BarcodeDetector({ formats: ["qr_code"] })
          : null;
      const other = own ? null : (await import("jsqr")).default;
      const canvas = document.createElement("canvas");
      const pen = canvas.getContext("2d", { willReadFrequently: true });
      const tick = async () => {
        if (stopped || !pen) return;
        if (el.readyState >= 2) {
          if (own) {
            const [found] = await own.detect(el).catch(() => []);
            if (found) see(found.rawValue);
          } else if (other) {
            const scale = Math.min(1, 640 / el.videoWidth);
            canvas.width = el.videoWidth * scale;
            canvas.height = el.videoHeight * scale;
            pen.drawImage(el, 0, 0, canvas.width, canvas.height);
            const found = other(pen.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, {
              inversionAttempts: "dontInvert",
            });
            if (found) see(found.data);
          }
        }
        next = window.setTimeout(() => void tick(), 140);
      };
      void tick();
    };
    void look();
    return () => {
      stopped = true;
      clearTimeout(next);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (trouble) return <p className="tip coral">{trouble}</p>;
  return (
    <div className="reader">
      {/* A camera's own picture has nothing to caption. */}
      {/* oxlint-disable-next-line jsx-a11y/media-has-caption */}
      <video ref={video} playsInline muted />
      <span className="frame" aria-hidden />
    </div>
  );
}
