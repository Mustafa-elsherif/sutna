import { toast } from "../ui/toast.tsx";
import { say } from "./say.ts";

/** The address of a page, as someone else would open it. In the demo pages live behind a #. */
export const addressOf = (path: string): string =>
  __DEMO__ ? `${location.href.split("#")[0]}#${path}` : `${__SERVER__ || location.origin}${path}`;

export async function share(path: string, title: string): Promise<void> {
  const url = addressOf(path);
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    await navigator.share({ url, title }).catch(() => {});
    return;
  }
  await navigator.clipboard.writeText(url).then(
    () => toast(say("تم نسخ الرابط", "Link copied")),
    () => prompt(say("الرابط:", "Link:"), url),
  );
}

export function download(name: string, type: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
