import type { LiveEvent } from "@sutna/core/types";
import { useEffect, useState } from "react";
import { reach, stale } from "./api.ts";

const ears = new Set<(e: LiveEvent) => void>();
export const hearLive = (hear: (e: LiveEvent) => void): (() => void) => {
  ears.add(hear);
  return () => ears.delete(hear);
};

/** Keep one line open while the page is, and freshen what each event has made old. */
export function useLive(): boolean {
  const [open, setOpen] = useState(true);
  useEffect(
    () =>
      reach().live(
        (e) => {
          if (e.kind === "message" || e.kind === "counts") stale("/counts", "/chats");
          if (e.kind === "notice") stale("/counts", "/notices");
          for (const hear of ears) hear(e);
        },
        (on) => {
          setOpen(on);
          // Whatever happened while the line was down is asked for now.
          if (on) stale("/counts", "/chats");
        },
      ),
    [],
  );
  return open;
}
