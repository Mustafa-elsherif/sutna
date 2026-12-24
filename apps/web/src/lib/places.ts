import { SCHOOLS } from "@sutna/core/university";
import type { Card } from "@sutna/core/types";
import { roleName } from "../ui/avatar.tsx";
import { languageNow, say } from "./say.ts";

export const programName = (id: string | null): string => {
  for (const s of SCHOOLS) for (const p of s.programs) if (p.id === id) return p[languageNow()];
  return "";
};
const shortName = (id: string | null): string => {
  for (const s of SCHOOLS) for (const p of s.programs) if (p.id === id) return p.short[languageNow()];
  return "";
};
export const schoolName = (id: string | null): string => SCHOOLS.find((s) => s.id === id)?.[languageNow()] ?? "";
export const className = (year: number | string): string => say(`دفعة ${year}`, `Class of ${year}`);

/** One line on who someone is: "ذكاء اصطناعي · دفعة ٢٠٢٨", "معيد · أمن سيبراني". */
export const about = (c: Card): string => {
  const parts =
    c.role === "student"
      ? [shortName(c.program), c.class_of ? className(c.class_of) : ""]
      : [roleName(c.role), shortName(c.program), c.role === "graduate" && c.class_of ? className(c.class_of) : ""];
  return parts.filter(Boolean).join(" · ") || roleName(c.role);
};

/** The same in two words, where there is little room: "ذكاء اصطناعي ٢٠٢٨", "خريج ٢٠٢٦". */
export const brief = (c: Card): string =>
  c.role === "student"
    ? `${shortName(c.program)} ${c.class_of ?? ""}`.trim()
    : c.role === "graduate"
      ? `${roleName(c.role)} ${c.class_of ?? ""}`.trim()
      : roleName(c.role);
