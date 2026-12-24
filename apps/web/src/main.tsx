import "./styles/base.css";
import "./styles/ui.css";
import "./styles/parts.css";
import "./styles/pages.css";
import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode, useReducer } from "react";
import { createRoot } from "react-dom/client";
import { Router } from "wouter";
import { App } from "./app.tsx";
import { answers, useTransport } from "./lib/api.ts";
import { useHash } from "./lib/hash.ts";
import { watchLook } from "./lib/look.ts";
import { onRedraw } from "./lib/redraw.ts";
import { findLanguage, languageNow, speak } from "./lib/say.ts";
import { overNetwork } from "./lib/transport.ts";
import { keepShell } from "./lib/worker.ts";

watchLook();
speak(findLanguage());

// Where a text box does not yet grow by itself with what is written in it.
if (!CSS.supports("field-sizing", "content")) {
  addEventListener("input", ({ target }) => {
    if (!(target instanceof HTMLTextAreaElement)) return;
    target.style.height = "auto";
    target.style.height = `${target.scrollHeight + 2}px`;
  });
}

function Root() {
  const [, again] = useReducer((n: number) => n + 1, 0);
  onRedraw(again);
  return (
    <StrictMode>
      <QueryClientProvider client={answers}>
        {/* oxlint-disable-next-line react/hooks */}
        <Router hook={__DEMO__ || __SERVER__ ? useHash : undefined} key={languageNow()}>
          <App />
        </Router>
      </QueryClientProvider>
    </StrictMode>
  );
}

if (__DEMO__ || __SERVER__) void import("./lib/native.ts").then((m) => m.settleOnPhone());
if (__DEMO__) useTransport((await import("./demo/transport.ts")).inside());
else if (__SERVER__) useTransport(await (await import("./lib/phone.ts")).onPhone(__SERVER__));
else {
  useTransport(overNetwork(""));
  keepShell();
}
createRoot(document.querySelector("#root") as HTMLElement).render(<Root />);
