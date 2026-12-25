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
      return say("لا يوجد اتصال بالإنترنت. حاول مرة أخرى عند عودته.", "You're offline. Check your connection and try again.");
    case "slow-down":
      return wait > 90
        ? say(
            `محاولات كثيرة. حاول مرة أخرى بعد ${Math.ceil(wait / 60)} دقيقة.`,
            `Too many attempts. Try again in ${Math.ceil(wait / 60)} minutes.`,
          )
        : say(`محاولات كثيرة. حاول مرة أخرى بعد ${wait} ثانية.`, `Too many attempts. Try again in ${wait} seconds.`);
    case "not-allowed":
      return say("هذا الإجراء غير متاح لك.", "You don't have permission to do that.");
    case "not-there":
      return say("هذا المحتوى غير موجود أو غير متاح لك.", "This content isn't available.");
    case "too-soon":
      return say(
        "غيّرت دفعتك أو برنامجك مؤخرًا. انتظر قليلًا.",
        "You changed your class or program recently. Please try again later.",
      );
    case "nothing-written":
      return say("اكتب شيئًا أولًا.", "Please write something first.");
    case "not-a-picture":
      return say("هذا الملف ليس صورة يمكننا فتحها.", "This file isn't a supported image.");
    case "manners-picture":
      return say(
        "هذه الصورة غير لائقة ولا يمكن نشرها. إن كان ذلك خطأ فتواصل مع المشرفين.",
        "This image was blocked as inappropriate. If you think this is a mistake, contact the moderators.",
      );
    case "no-moving-pictures":
      return say(
        "الصور المتحركة والملصقات غير مسموح بها. أرسل صورة ثابتة.",
        "Animated images aren't allowed. Please upload a still photo.",
      );
    case "no-stickers":
      return say(
        "هذا ملصق أو صورة مقصوصة، وصوتنا للصور الحقيقية والمستندات فقط.",
        "Stickers aren't allowed. Please upload a photo or a document.",
      );
    case "picture-too-small":
      return say("الصورة صغيرة جدًا لتكون صورة حقيقية.", "This image is too small. Please upload a larger one.");
    case "too-big":
      return say("حجم الصورة كبير جدًا.", "This image is too large.");
    case "already-past":
    case "already-left":
      return say("هذا الوقت قد مضى.", "This time has already passed.");
    case "over":
      return say("انتهت الفعالية أو أُلغيت.", "This event has ended or was cancelled.");
    case "closed":
      return say("هذه المجموعة مغلقة.", "This group is closed.");
    case "owner-stays":
      return say("سلّم المجموعة إلى شخص آخر أولًا.", "Transfer ownership of the group first.");
    case "already":
      return say("سبق أن فعلت ذلك.", "You've already done this.");
    case "restricted": {
      const days = Math.max(1, Math.ceil(wait / 86_400));
      return say(
        `أوقف أحد المشرفين الكتابة من حسابك مؤقتًا. يمكنك الكتابة مجددًا بعد ${days} يوم.`,
        `A moderator has temporarily restricted your account. You can post again in ${days} ${days === 1 ? "day" : "days"}.`,
      );
    }
    case "paused":
      return say(
        `رُفض ما كتبته أكثر من مرة، لذا أُوقفت الكتابة مؤقتًا لمدة ${Math.ceil(wait / 60)} دقيقة. لم يتغير شيء من منشوراتك السابقة.`,
        `Several of your posts broke the community guidelines. You can write again in ${Math.ceil(wait / 60)} minutes.`,
      );
    case "manners-insult":
      return say(
        "يتضمن النص عبارة مسيئة. يُرجى إعادة الصياغة بما يليق بمجتمع الجامعة.",
        "Your text contains offensive language. Please rephrase it respectfully.",
      );
    case "manners-threat":
      return say(
        "يتضمن النص تهديدًا أو تمنيًا للأذى، ولا يُسمح به هنا بأي صورة.",
        "Your text contains a threat or wishes someone harm. That is never allowed here.",
      );
    case "wait-for-them":
      return say(
        "وصلت رسالتك الأولى. يمكنك المتابعة حين يرد أو يقبل المحادثة.",
        "Your first message was delivered. You can write again once they reply or accept.",
      );
    case "words-first":
      return say("الرسالة الأولى نص فقط، دون صور أو روابط.", "A first message can only be text, without photos or links.");
    case "not-taking-messages":
      return say("هذا الشخص لا يستقبل رسائل جديدة.", "This person isn't accepting new messages.");
    case "said-already":
      return say("كررت هذا النص أكثر من مرة خلال ساعة.", "You've already sent this several times in the last hour.");
    case "let-them-be":
      return say(
        "علّقت كثيرًا عند هذا الشخص في وقت قصير. انتظر حتى يرد.",
        "You've left many comments for this person in a short time. Give them a chance to reply.",
      );
    case "not-welcome-there":
      return say(
        "يتضمن تعليقك كلمة لا يسمح بها صاحب المنشور.",
        "Your comment contains a word the author doesn't allow on their posts.",
      );
    case "many-mentions":
      return say("يمكنك الإشارة إلى ٨ أشخاص بحد أقصى.", "You can mention up to 8 people.");
    case "three-pins":
      return say("يمكنك تثبيت ٣ منشورات. ألغِ تثبيت أحدها أولًا.", "You can pin up to 3 posts. Unpin one first.");
    case "enough-stories":
      return say("نشرت ٣٠ قصة خلال يوم، وهذا هو الحد.", "You've reached the limit of 30 stories a day.");
    case "manners-sexual":
      return say(
        "يتضمن النص لفظًا غير لائق، وهو غير مسموح به هنا.",
        "Your text contains inappropriate language, which isn't allowed here.",
      );
    case "manners-slur":
      return say(
        "يتضمن النص إساءة إلى دين أو أصل أو هيئة أو إعاقة، وهذا مخالف لميثاق صوتنا.",
        "Your text contains discriminatory language, which violates the community guidelines.",
      );
    case "manners-contact":
      return say(
        "لا تنشر رقم هاتف أو رقمًا قوميًا أو بريدًا إلكترونيًا في مكان عام. أرسله في رسالة خاصة.",
        "Don't share phone numbers, national IDs or emails publicly. Send them in a private message instead.",
      );
    case "manners-emoji":
      return say(
        "عدد الرموز التعبيرية كبير، أو أحدها غير لائق. يُرجى تعديل النص.",
        "Too many emoji, or one that isn't appropriate. Please edit your text.",
      );
    case "manners-shouting":
      return say(
        "الحروف الكبيرة والعلامات المتكررة تُقرأ على أنها صياح. يُرجى كتابة النص بصورة عادية.",
        "Please avoid writing in all capitals or repeating punctuation.",
      );
    case "not-understood":
      return say("هناك بيانات ناقصة أو غير صحيحة.", "Some information is missing or invalid.");
    case "suspended":
      return say("حسابك موقوف. تواصل مع مشرفي صوتنا.", "Your account is suspended. Please contact the moderators.");
    default:
      return say("حدث خلل لدينا. حاول مرة أخرى.", "Something went wrong. Please try again.");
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
