import { type InfiniteData, keepPreviousData, QueryClient, useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import type { Page, Post } from "@sutna/core/types";
import { say } from "./say.ts";
import { Refused, type Transport } from "./transport.ts";

let transport: Transport;
export const useTransport = (t: Transport): void => {
  transport = t;
};
export const reach = (): Transport => transport;

export const ask = <T = unknown>(method: string, path: string, body?: unknown): Promise<T> =>
  transport.ask(method, path, body) as Promise<T>;

/** Every question is known by its path. Asking again is `stale("/rooms")`. */
export const answers = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: ({ queryKey }) => ask("GET", queryKey[0] as string),
      staleTime: 30_000,
      gcTime: 10 * 60_000,
      retry: (times, e) => times < 2 && !(e instanceof Refused && e.status >= 400 && e.status < 500),
      refetchOnWindowFocus: true,
    },
  },
});

export const useAsk = <T>(path: string | null) => useQuery<T>({ queryKey: [path], enabled: path !== null });
/** The same, showing the last answer while a new one is on its way, as a search does. */
export const useAskOn = <T>(path: string | null) =>
  useQuery<T>({ queryKey: [path], enabled: path !== null, placeholderData: keepPreviousData });

export function usePages<T>(path: string | null) {
  const found = useInfiniteQuery<Page<T>, Error, InfiniteData<Page<T>>, (string | null)[], string | null>({
    queryKey: [path, "pages"],
    enabled: path !== null,
    initialPageParam: null,
    queryFn: ({ pageParam }) =>
      ask<Page<T>>("GET", pageParam ? `${path}${path?.includes("?") ? "&" : "?"}${pageAfter(pageParam)}` : (path as string)),
    getNextPageParam: (last) => last.next,
  });
  return { ...found, items: found.data?.pages.flatMap((p) => p.items) ?? [] };
}
/** Most lists go on from an id. The class book goes on from a day and an id. */
const pageAfter = (mark: string): string => {
  const [before, after] = mark.split(" ");
  return `before=${before}${after ? `&after=${after}` : ""}`;
};

export const stale = (...starts: string[]): void => {
  for (const start of starts) {
    void answers.invalidateQueries({
      predicate: ({ queryKey }) => typeof queryKey[0] === "string" && queryKey[0].startsWith(start),
    });
  }
};

/** Do something, and say so when it cannot be done. */
export function useDo<I = void, R = unknown>(
  work: (input: I) => Promise<R>,
  then: { done?: (result: R, input: I) => void; undo?: (input: I) => void; quiet?: boolean } = {},
) {
  return useMutation<R, Error, I>({
    mutationFn: work,
    onSuccess: (result, input) => then.done?.(result, input),
    onError: (e, input) => {
      then.undo?.(input);
      if (!then.quiet) tellTrouble(e);
    },
  });
}

let onTrouble: (words: string) => void = () => {};
export const listenForTrouble = (hear: (words: string) => void): void => {
  onTrouble = hear;
};
export const tellTrouble = (e: unknown): void => onTrouble(troubleIn(e));

export function troubleIn(e: unknown): string {
  const { code, wait } = e instanceof Refused ? e : { code: "broken", wait: 0 };
  switch (code) {
    case "offline":
      return say("مفيش نت. جرب تاني لما يرجع.", "You are offline. Try again when it is back.");
    case "slow-down":
      return wait > 90
        ? say(`براحة شوية. جرب بعد ${Math.ceil(wait / 60)} دقيقة.`, `Easy. Try again in ${Math.ceil(wait / 60)} minutes.`)
        : say(`براحة شوية. جرب بعد ${wait} ثانية.`, `Easy. Try again in ${wait} seconds.`);
    case "not-allowed":
      return say("ده مش متاح ليك.", "You cannot do that here.");
    case "not-there":
      return say("الحاجة دي مش موجودة، أو مش ليك.", "It is not there, or not for you.");
    case "too-soon":
      return say("غيرت دفعتك أو برنامجك قريب. استنى شوية.", "You changed your class or program not long ago. Wait a while.");
    case "nothing-written":
      return say("اكتب حاجة الأول.", "Write something first.");
    case "not-a-picture":
      return say("الملف ده مش صورة نعرف نفتحها.", "That is not a picture we can open.");
    case "no-moving-pictures":
      return say(
        "الصور المتحركة والملصقات غير مسموح بها. أرسل صورة ثابتة.",
        "Moving pictures and stickers are not allowed. Send a still picture.",
      );
    case "no-stickers":
      return say(
        "هذه ملصق أو صورة مقصوصة، وصوتنا للصور الحقيقية والمستندات فقط.",
        "That is a sticker or a cut-out. Sutna takes real pictures and documents only.",
      );
    case "picture-too-small":
      return say("الصورة صغيرة جدًا لتكون صورة حقيقية.", "That picture is too small to be a real one.");
    case "too-big":
      return say("الصورة كبيرة أوي.", "That picture is too large.");
    case "full":
      return say("المشوار اكتمل.", "The ride is full.");
    case "turn-taken":
      return say("حد سبقك للميعاد ده. اختار غيره.", "Someone was faster. Pick another turn.");
    case "hours-crossed":
      return say("عندك ساعات تانية في نفس الوقت.", "You have other hours at that time.");
    case "already-past":
    case "already-left":
      return say("الوقت ده فات.", "That time has passed.");
    case "over":
      return say("الفعالية خلصت أو اتلغت.", "The event is over or was called off.");
    case "closed":
      return say("المجموعة دي مقفولة.", "This room is closed.");
    case "owner-stays":
      return say("سلّم المجموعة لحد تاني الأول.", "Hand the room to someone else first.");
    case "not-on-the-list":
      return say("الكود ده مش لحد حاضر، أو دخل قبل كده.", "This code is not a guest's, or was used already.");
    case "already":
      return say("عملتها قبل كده.", "That is done already.");
    case "paused":
      return say(
        `تم رفض ما كتبته أكثر من مرة، لذلك تم إيقاف الكتابة ${Math.ceil(wait / 60)} دقيقة. المنشورات والرسائل السابقة لم تتغير.`,
        `Your writing was refused more than once, so writing is paused for ${Math.ceil(wait / 60)} minutes. Nothing you posted before has changed.`,
      );
    case "manners-insult":
      return say(
        "فيه كلمة مسيئة في اللي كتبته. صوتنا بأسماء حقيقية داخل الجامعة، فمن فضلك أعد صياغتها.",
        "There is an insult in what you wrote. Sutna carries real names inside the university, so please put it another way.",
      );
    case "manners-sexual":
      return say(
        "اللي كتبته فيه لفظ جنسي، وده غير مسموح به هنا.",
        "What you wrote contains sexual language, which is not allowed here.",
      );
    case "manners-slur":
      return say(
        "فيه كلمة فيها إهانة لدين أحد أو أصله أو شكله أو إعاقته، وهذا غير مقبول.",
        "That word insults somebody's religion, origin, body or disability, and it is not accepted.",
      );
    case "manners-contact":
      return say(
        "لا تنشر رقم هاتف أو رقم قومي أو بريدًا إلكترونيًا في مكان عام. أرسله في رسالة خاصة.",
        "Do not publish a phone number, a national number or an email in public. Send it in a private message.",
      );
    case "manners-emoji":
      return say("رموز كثيرة أو رمز غير لائق. استخدم كلماتك.", "Too many faces, or one that is not decent. Use your words.");
    case "manners-shouting":
      return say(
        "الكتابة بحروف كبيرة أو بعلامات كثيرة تُقرأ كصياح. اكتبها عاديًا.",
        "Capitals and rows of marks read as shouting. Write it plainly.",
      );
    case "not-understood":
      return say("فيه حاجة ناقصة أو مكتوبة غلط.", "Something is missing or not written right.");
    case "suspended":
      return say("حسابك موقوف. كلم مشرفي صوتنا.", "Your account is suspended. Talk to Sutna's moderators.");
    default:
      return say("حصلت مشكلة عندنا. جرب تاني.", "Something broke on our side. Try again.");
  }
}

/** Change a post wherever it is shown: in every list, and on its own page. */
export function mendPost(id: string, change: (p: Post) => Post | null): void {
  answers.setQueriesData<unknown>({ predicate: ({ queryKey }) => typeof queryKey[0] === "string" }, (held: unknown) =>
    mendIn(held, id, change),
  );
}

function mendIn(held: unknown, id: string, change: (p: Post) => Post | null): unknown {
  if (typeof held !== "object" || held === null) return held;
  if ("pages" in held && Array.isArray(held.pages)) {
    let touched = false;
    const pages = (held.pages as Page<Post>[]).map((page) => {
      if (!Array.isArray(page?.items) || !page.items.some((p) => p.id === id && "audience" in p)) return page;
      touched = true;
      return { ...page, items: page.items.flatMap((p) => (p.id === id ? (change(p) ?? []) : p)) };
    });
    return touched ? { ...held, pages } : held;
  }
  if ("id" in held && held.id === id && "audience" in held) return change(held as Post) ?? undefined;
  if ("posts" in held && Array.isArray(held.posts)) {
    return { ...held, posts: (held.posts as Post[]).flatMap((p) => (p.id === id ? (change(p) ?? []) : p)) };
  }
  return held;
}
