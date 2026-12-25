import { type ComponentType, lazy, Suspense } from "react";

/** What opens over a page when somebody asks for it. None of it is needed to read, so it comes a moment
 * after the first page has been drawn, or when it is first wanted. */
export const parts = {
  composer: () => import("./composer.tsx"),
  story: () => import("./story.tsx"),
  send: () => import("./send.tsx"),
  report: () => import("./report.tsx"),
};

function later<P extends object>(load: () => Promise<ComponentType<P>>): ComponentType<P> {
  const Part = lazy(async () => ({ default: await load() }));
  return function Later(props: P) {
    return (
      <Suspense fallback={null}>
        <Part {...props} />
      </Suspense>
    );
  };
}

export const Composer = later(() => parts.composer().then((m) => m.Composer));
export const StoryViewer = later(() => parts.story().then((m) => m.StoryViewer));
export const StorySheet = later(() => parts.story().then((m) => m.StorySheet));
export const SendSheet = later(() => parts.send().then((m) => m.SendSheet));
export const ReportSheet = later(() => parts.report().then((m) => m.ReportSheet));
