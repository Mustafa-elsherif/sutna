import type { Card, Me } from "@sutna/core/types";
import { createContext, use } from "react";

export const MeContext = createContext<Me | null>(null);

/** The person using the page. Everything inside the app has one. */
export function useMe(): Me {
  const me = use(MeContext);
  if (!me) throw new Error("nobody is here");
  return me;
}
export const teaches = (c: Card): boolean => c.role === "professor" || c.role === "assistant" || c.role === "staff";
export const watches = (me: Me): boolean => me.moderator || me.admin;
