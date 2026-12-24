import { useSyncExternalStore } from "react";

/** How far the demo has come in opening, from 0 to 1. */
let share = 0;
const ears = new Set<() => void>();
export const openingAt = (to: number): void => {
  share = Math.max(share, to);
  for (const hear of ears) hear();
};
export const useOpening = (): number =>
  useSyncExternalStore(
    (hear) => (ears.add(hear), () => ears.delete(hear)),
    () => share,
  );
