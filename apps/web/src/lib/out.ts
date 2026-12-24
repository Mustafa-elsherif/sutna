import { answers } from "./api.ts";

/** Out, with nothing left behind: a new page knows nothing of what the last one held. The demo is
 * all inside this page, so there one goes back to its door, and may come in as someone else. */
export async function goOut(): Promise<void> {
  if (!__DEMO__) return location.assign("/");
  location.hash = "/";
  await answers.resetQueries();
}
