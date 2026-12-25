import { type ReactNode, useEffect, useEffectEvent, useRef } from "react";
import { troubleIn } from "../lib/api.ts";
import { say } from "../lib/say.ts";
import { Icon } from "./icon.tsx";

export const Spin = () => <div className="spin" role="progressbar" aria-label={say("جارٍ التحميل", "Loading")} />;

/** The three shapes of the university's mark, for a place with nothing in it yet. */
const SHAPES = {
  s: "M50 0A50 50 0 0 0 0 50V72H36V98A50 50 0 0 0 100 50V32H66V3A50 50 0 0 0 50 0Z",
  u: "M0 21 36 0V28Q50 33 64 28V0L100 21V50A50 50 0 0 1 0 50Z",
  t: "M0 50A50 50 0 0 1 100 50V70H64V97Q50 101 36 97V70H0Z",
};
export function Shape({ of, tint }: { of: keyof typeof SHAPES; tint?: string }) {
  const fill = tint ?? { s: "var(--coral)", u: "var(--purple)", t: "var(--teal)" }[of];
  return (
    <svg className="shape" viewBox="0 0 100 100" aria-hidden>
      <path d={SHAPES[of]} fill={fill} />
    </svg>
  );
}

export function Empty({
  shape = "s",
  title,
  children,
  act,
}: {
  shape?: keyof typeof SHAPES;
  title: string;
  children?: ReactNode;
  act?: ReactNode;
}) {
  return (
    <div className="empty">
      <Shape of={shape} />
      <strong>{title}</strong>
      {children && <p>{children}</p>}
      {act}
    </div>
  );
}

export function Trouble({ of, again }: { of: unknown; again?: () => void }) {
  return (
    <div className="empty" role="alert">
      <Icon name="warning-circle" />
      <p>{troubleIn(of)}</p>
      {again && (
        <button type="button" className="btn little" onClick={again}>
          <Icon name="arrow-clockwise" />
          {say("حاول مرة أخرى", "Try again")}
        </button>
      )}
    </div>
  );
}

/** Asks for the next page a little before the last thing comes into sight. */
export function More({ when, load, busy }: { when: boolean; load: () => void; busy: boolean }) {
  const mark = useRef<HTMLDivElement>(null);
  const near = useEffectEvent(load);
  useEffect(() => {
    const el = mark.current;
    if (!el || !when) return;
    const eye = new IntersectionObserver(([e]) => e?.isIntersecting && near(), { rootMargin: "900px" });
    eye.observe(el);
    return () => eye.disconnect();
  }, [when]);
  return <div ref={mark}>{busy && <Spin />}</div>;
}

export function Bones({ many = 3 }: { many?: number }) {
  return (
    <div aria-hidden>
      {Array.from({ length: many }, (_, i) => (
        <div className="post" key={i}>
          <div className="row">
            <span className="bone" style={{ width: 42, height: 42, borderRadius: "50%" }} />
            <span className="grow stack" style={{ gap: 6 }}>
              <span className="bone" style={{ width: "38%", height: 14 }} />
              <span className="bone" style={{ width: "24%", height: 11 }} />
            </span>
          </div>
          <span className="bone" style={{ display: "block", height: 14, marginBlock: "14px 8px" }} />
          <span className="bone" style={{ display: "block", height: 14, width: "70%" }} />
        </div>
      ))}
    </div>
  );
}

export function Switch({ label, help, on, set }: { label: string; help?: string; on: boolean; set: (on: boolean) => void }) {
  return (
    <label className="switch">
      <span className="grow">
        <span className="strong">{label}</span>
        {help && (
          <small className="dim small" style={{ display: "block", lineHeight: 1.35 }}>
            {help}
          </small>
        )}
      </span>
      <input type="checkbox" role="switch" checked={on} aria-checked={on} onChange={(e) => set(e.target.checked)} />
    </label>
  );
}
