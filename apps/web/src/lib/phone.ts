import { SecureStorage } from "@aparajita/capacitor-secure-storage";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { challengeOf, token as random } from "@sutna/core/keys";
import { overNetwork, type Transport } from "./transport.ts";

/** Sutna inside the phone apps. The page comes from the phone, so there is no cookie: the session's
 * token is kept where the phone keeps its passwords. Signing in happens in the phone's own browser,
 * never in a window of ours, so nobody has to take our word that we do not look. */
export async function onPhone(server: string): Promise<Transport> {
  let token = await SecureStorage.getItem("session");

  await App.addListener("appUrlOpen", ({ url }) => {
    const code = /^sutna:\/\/auth\?code=([\w-]{43})$/.exec(url)?.[1];
    if (code) void collect(code);
  });
  const collect = async (code: string) => {
    const verifier = await SecureStorage.getItem("verifier");
    await SecureStorage.removeItem("verifier");
    await Browser.close().catch(() => {});
    if (!verifier) return;
    const answer = await fetch(`${server}/api/session/collect`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code, verifier }),
    });
    if (!answer.ok) return;
    token = ((await answer.json()) as { token: string }).token;
    await SecureStorage.setItem("session", token);
    location.reload();
  };

  return overNetwork(server, {
    token: () => token,
    enter: () => {
      void (async () => {
        // The app may be put away while the browser is open, so what it must prove later is kept too.
        const verifier = random(48);
        await SecureStorage.setItem("verifier", verifier);
        await Browser.open({ url: `${server}/auth/start?${new URLSearchParams({ challenge: await challengeOf(verifier) })}` });
      })();
    },
    forget: async () => {
      token = null;
      await SecureStorage.removeItem("session");
    },
  });
}
