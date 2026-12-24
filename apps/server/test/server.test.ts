import { mkdtempSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { asOwner, openSession } from "@sutna/core";
import sharp from "sharp";
import { afterAll, beforeAll, expect, test } from "vitest";
import { settingsFrom } from "../src/config.ts";
import { start } from "../src/start.ts";

let here: Awaited<ReturnType<typeof start>>;
let base: string;
const lines: Record<string, unknown>[] = [];

beforeAll(async () => {
  const settings = settingsFrom({
    SUTNA_DEMO: "true",
    SUTNA_DATA: mkdtempSync(join(tmpdir(), "sutna-")),
    SUTNA_ORIGIN: "http://localhost:8080",
  });
  here = await start(settings, (line) => lines.push(line));
  await new Promise<void>((done) => here.server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${(here.server.address() as AddressInfo).port}`;
}, 30_000);
afterAll(() => here.stop());

async function someone(name: string) {
  const { id, key } = await asOwner(here.host.db, async (sql) => {
    const [p] = await sql<{
      id: string;
    }>`insert into people (email, name, role, class_of, state) values (${`${name}@sut.edu.eg`}, ${name}, 'student', 2028, 'active') returning id`;
    const { id } = p as { id: string };
    return { id, key: await openSession(sql, id, "test") };
  });
  const ask = (method: string, path: string, body?: BodyInit) =>
    fetch(`${base}/api${path}`, {
      method,
      headers: { authorization: `Bearer ${key}`, ...(typeof body === "string" ? { "content-type": "application/json" } : {}) },
      body,
    });
  return { id, key, ask };
}

test("every answer carries the headers that keep the page to itself", async () => {
  for (const path of ["/", "/healthz", "/api/me", "/nothing.js"]) {
    const { headers } = await fetch(base + path);
    expect(headers.get("content-security-policy"), path).toContain("default-src 'none'");
    expect(headers.get("content-security-policy")).not.toContain("unsafe");
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("strict-transport-security")).toContain("max-age=31536000");
  }
  expect(await (await fetch(`${base}/healthz`)).text()).toBe("well");
});

test("a real photo goes in, comes back as one of ours, and is not shown to who has not signed in", async () => {
  const mona = await someone("mona");
  const photo = await sharp({ create: { width: 900, height: 600, channels: 3, background: "#257988" } })
    .jpeg()
    .toBuffer();
  const made = await (await mona.ask("POST", "/pictures?words=sea", new Uint8Array(photo))).json();
  expect(made).toMatchObject({ width: 900, height: 600, words: "sea" });
  const seen = await mona.ask("GET", `/pictures/${made.id}/small`);
  expect([seen.status, seen.headers.get("content-type"), seen.headers.get("cache-control")]).toEqual([
    200,
    "image/webp",
    "private, max-age=31536000, immutable",
  ]);
  expect((await fetch(`${base}/api/pictures/${made.id}/small`)).status).toBe(401);
  expect((await mona.ask("GET", "/pictures/..%2f..%2fpostgres/small")).status).toBe(404);
  expect((await mona.ask("POST", "/pictures", new Uint8Array([60, 115, 118, 103]))).status).toBe(400);
});

test("a demo opens full of people, and anyone may come in as one of them", async () => {
  const cast = await (await fetch(`${base}/api/session/cast`)).json();
  expect(cast.length).toBeGreaterThan(3);
  const { token } = await (
    await fetch(`${base}/api/session/demo`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:8080" },
      body: JSON.stringify({ person: cast[0].id }),
    })
  ).json();
  const ask = (path: string) => fetch(`${base}/api${path}`, { headers: { authorization: `Bearer ${token}` } });
  const { items } = await (await ask("/feed")).json();
  const { id } = items.flatMap((p: { pictures: { id: string }[] }) => p.pictures)[0];
  const picture = await ask(`/pictures/${id}/small`);
  expect([picture.status, picture.headers.get("content-type")]).toEqual([200, "image/webp"]);
});

test("a message rings on the open line of the other, and says nothing of itself", async () => {
  const [omar, sara] = [await someone("omar"), await someone("sara")];
  const line = await sara.ask("GET", "/live");
  expect(line.headers.get("content-type")).toBe("text/event-stream");
  const reader = (line.body as ReadableStream).pipeThrough(new TextDecoderStream()).getReader();
  expect((await reader.read()).value).toBe(": hello\n\n");
  const chat = await (await omar.ask("POST", "/chats", JSON.stringify({ people: [sara.id] }))).json();
  await omar.ask("POST", `/chats/${chat.id}/messages`, JSON.stringify({ words: "سر" }));
  expect((await reader.read()).value).toBe(`data: {"kind":"message","chat":"${chat.id}"}\n\n`);
  expect(here.host.live.isHere(sara.id)).toBe(true);
  await reader.cancel();
  await expect.poll(() => here.host.live.isHere(sara.id)).toBe(false);
});

test("a change without a body, and one that says no length, are read like any other", async () => {
  const laila = await someone("laila");
  const chunked = (bytes: number) =>
    fetch(`${base}/api/posts`, {
      method: "POST",
      headers: { authorization: `Bearer ${laila.key}`, "content-type": "application/json" },
      body: new ReadableStream({
        start(line) {
          line.enqueue(new TextEncoder().encode(JSON.stringify({ words: "ا".repeat(bytes / 2) })));
          line.close();
        },
      }),
      duplex: "half",
    } as RequestInit);
  expect((await chunked(400)).status).toBe(200);
  expect((await chunked(200_000)).status).toBe(413);
  const out = await laila.ask("DELETE", "/session");
  expect([out.status, out.headers.get("clear-site-data")]).toEqual([200, '"cache"']);
  expect(out.headers.get("set-cookie")).toContain("Max-Age=0");
  expect((await laila.ask("GET", "/me")).status).toBe(401);
});

test("knocking under twenty addresses is still knocking twenty times", async () => {
  const other = await start(
    settingsFrom({
      SUTNA_ORIGIN: "https://sutna.example",
      SUTNA_TENANT: "11111111-2222-4333-8444-555555555555",
      SUTNA_CLIENT: "c",
      SUTNA_SECRET: "s",
      SUTNA_DOMAINS: "sut.edu.eg",
      SUTNA_DATA: mkdtempSync(join(tmpdir(), "sutna-")),
    }),
    () => {},
  );
  await new Promise<void>((done) => other.server.listen(0, "127.0.0.1", done));
  const { port } = other.server.address() as AddressInfo;
  const knocks: number[] = [];
  for (let n = 0; n < 25; n++) {
    const headers = { "x-real-ip": `10.0.0.${n}`, "x-forwarded-for": `10.0.1.${n}` };
    knocks.push((await fetch(`http://127.0.0.1:${port}/auth/start`, { redirect: "manual", headers })).status);
  }
  expect(knocks).toEqual([...Array(20).fill(302), ...Array(5).fill(429)]);
  await other.stop();
}, 30_000);

test("nothing in all this was written to the log as broken", () => {
  expect(lines.filter((l) => l.level === "error")).toEqual([]);
});
