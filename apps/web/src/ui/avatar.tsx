import type { Card, Role } from "@sutna/core/types";
import type { CSSProperties } from "react";
import { say } from "../lib/say.ts";
import { Icon } from "./icon.tsx";
import { usePicture } from "./picture.tsx";

const TINTS = ["#58286e", "#a9432c", "#257988", "#7d4b93", "#8a4f7d", "#3b6e94", "#b2603f", "#4b5a9c"];
const tintOf = (id: string) => TINTS[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % TINTS.length];

/** The first letter of the name itself, past a title such as "د." or "Dr." */
const letterOf = (name: string) => (name.split(/\s+/).find((w) => !/^\p{L}{1,4}\.$/u.test(w)) ?? name).slice(0, 1).toUpperCase();

export const roleName = (role: Role): string =>
  ({
    student: say("طالب", "Student"),
    assistant: say("معيد", "Teaching assistant"),
    professor: say("عضو هيئة تدريس", "Faculty"),
    staff: say("موظف", "Staff"),
    graduate: say("خريج", "Graduate"),
  })[role];

export function Avatar({ of, size = 42 }: { of: Card | null; size?: number }) {
  const url = usePicture(of?.photo ?? null, size > 96 ? "large" : "small");
  const style = { "--size": `${size}px`, ...(of ? { "--tint": tintOf(of.id) } : {}) } as CSSProperties;
  if (!of) {
    return (
      <span className="avatar nobody" style={style} aria-hidden>
        <Icon name="question" />
      </span>
    );
  }
  return (
    <span className={`avatar ${of.role}`} style={style} aria-hidden>
      {url ? <img src={url} alt="" loading="lazy" decoding="async" draggable={false} /> : letterOf(of.name)}
    </span>
  );
}

export function Faces({ of, size = 28 }: { of: Card[]; size?: number }) {
  return (
    <span className="faces" aria-hidden>
      {of.map((c) => (
        <Avatar key={c.id} of={c} size={size} />
      ))}
    </span>
  );
}
