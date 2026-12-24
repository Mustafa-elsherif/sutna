import { type IconName, ICONS } from "./icons.ts";

/** Arrows point the way one reads. */
const TURNS = new Set<IconName>([
  "caret-left",
  "caret-right",
  "arrow-left",
  "arrow-right",
  "paper-plane-tilt",
  "arrow-bend-up-left",
  "sign-out",
  "list-checks",
]);

export function Icon({ name, full = false, label }: { name: IconName; full?: boolean; label?: string }) {
  return (
    <svg
      className={TURNS.has(name) ? "icon turns" : "icon"}
      viewBox="0 0 256 256"
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    >
      <path d={ICONS[name][full ? 1 : 0]} />
    </svg>
  );
}
export type { IconName };
