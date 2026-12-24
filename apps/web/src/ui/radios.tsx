import type { ReactNode } from "react";
import { Icon, type IconName } from "./icon.tsx";

export interface Option<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
  help?: string;
  lang?: string;
}

/** Choose one of a few. The tab key comes to the group once, and the arrows move inside it, as with
 * the browser's own radio buttons. */
export function Radios<T extends string>({
  label,
  value,
  set,
  of,
  look = "chips",
  className = "",
}: {
  label: string;
  value: T | "";
  set: (to: T) => void;
  of: Option<T>[];
  look?: "chips" | "list";
  className?: string;
}): ReactNode {
  const at = of.findIndex((o) => o.value === value);
  return (
    <div className={`${look === "chips" ? "chips" : "choices"} ${className}`} role="radiogroup" aria-label={label}>
      {of.map((o, i) => (
        <button
          type="button"
          role="radio"
          key={o.value}
          className={look === "chips" ? "chip" : "choice"}
          aria-checked={i === at}
          tabIndex={i === Math.max(at, 0) ? 0 : -1}
          lang={o.lang}
          onClick={() => set(o.value)}
          onKeyDown={(e) => {
            const along = document.documentElement.dir === "rtl" ? -1 : 1;
            const step = { ArrowRight: along, ArrowLeft: -along, ArrowDown: 1, ArrowUp: -1 }[e.key];
            if (!step) return;
            e.preventDefault();
            const next = (i + step + of.length) % of.length;
            set((of[next] as Option<T>).value);
            (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
          }}
        >
          {o.icon && <Icon name={o.icon} full={look === "chips" && i === at} />}
          {o.help ? (
            <span className="grow">
              <span className="strong">{o.label}</span>
              <span className="dim small block">{o.help}</span>
            </span>
          ) : (
            o.label
          )}
        </button>
      ))}
    </div>
  );
}
