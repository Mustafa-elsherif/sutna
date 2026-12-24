import { exportJWK, generateKeyPair, createLocalJWKSet, SignJWT } from "jose";
import { beforeAll, expect, test } from "vitest";
import { entra } from "../src/entra.ts";
import { challengeOf, token } from "../src/keys.ts";
import { type World, world } from "./world.ts";

const TENANT = "11111111-2222-4333-8444-555555555555";
const CLIENT = "99999999-2222-4333-8444-555555555555";
const ISSUER = `https://login.microsoftonline.com/${TENANT}/v2.0`;

let w: World;
/** What the pretended Microsoft will say next, and what it was asked. */
let claims: Record<string, unknown> = {};
let signing: CryptoKey;
let asked: URLSearchParams;
let signer: CryptoKey;

beforeAll(async () => {
  const real = await generateKeyPair("RS256");
  signer = signing = real.privateKey;
  const jwk = { ...(await exportJWK(real.publicKey)), kid: "one", alg: "RS256" };
  const directory = entra({
    tenant: TENANT,
    client: CLIENT,
    secret: "hush",
    back: "https://sutna.test/auth/back",
    domains: ["sut.edu.eg"],
    admins: ["dean@sut.edu.eg"],
    keys: createLocalJWKSet({ keys: [jwk] }),
    fetch: async (_, init) => {
      asked = init?.body as URLSearchParams;
      const { iss = ISSUER, aud = CLIENT, exp = "5m", ...rest } = claims as { iss?: string; aud?: string; exp?: string };
      const jwt = await new SignJWT(rest)
        .setProtectedHeader({ alg: "RS256", kid: "one" })
        .setIssuer(iss)
        .setAudience(aud)
        .setIssuedAt()
        .setExpirationTime(exp)
        .sign(signing);
      return Response.json({ id_token: jwt });
    },
  });
  w = await world({ directory });
});

const cookieOf = (answer: Response, name: string) =>
  answer.headers
    .getSetCookie()
    .map((c) => new RegExp(`^${name}=([^;]*)`).exec(c)?.[1])
    .find((v) => v);

/** Go through the whole door, as a browser would. */
async function comeIn(
  who: Record<string, unknown>,
  options: { back?: string; challenge?: string; cookie?: string; nonce?: string } = {},
) {
  const query = new URLSearchParams({
    ...(options.back ? { back: options.back } : {}),
    ...(options.challenge ? { challenge: options.challenge } : {}),
  });
  const start = await w.app.request(`https://sutna.test/auth/start?${query}`);
  const to = new URL(start.headers.get("location") as string);
  const way = options.cookie ?? cookieOf(start, "__Host-sutna-way");
  claims = { oid: crypto.randomUUID(), tid: TENANT, nonce: options.nonce ?? to.searchParams.get("nonce"), ...who };
  const back = await w.app.request(`https://sutna.test/auth/back?code=abc&state=${to.searchParams.get("state")}`, {
    headers: { cookie: `__Host-sutna-way=${way}`, "user-agent": "Mozilla/5.0 (Linux; Android 15) Chrome/140" },
  });
  return { to, back, state: to.searchParams.get("state") as string, key: cookieOf(back, "__Host-sutna") };
}
const me = async (key: string) => (await w.call(key, "GET", "/api/me")).body;

test("a student comes in with the university's account, says where they study, and is in", async () => {
  const { to, back, key } = await comeIn(
    { preferred_username: "Mona240100000@sut.edu.eg", name: "Mona Adel Hassan 240100000" },
    { back: "/campus" },
  );
  expect(to.origin + to.pathname).toBe(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/authorize`);
  expect(Object.fromEntries(to.searchParams)).toMatchObject({
    response_type: "code",
    code_challenge_method: "S256",
    scope: "openid profile email",
  });
  // The verifier that Microsoft is shown is the one whose challenge went ahead.
  expect(await challengeOf(asked.get("code_verifier") as string)).toBe(to.searchParams.get("code_challenge"));
  expect(back.headers.get("location")).toBe("/campus");
  expect(back.headers.getSetCookie().find((c) => c.startsWith("__Host-sutna="))).toMatch(
    /Path=\/; HttpOnly; Secure; SameSite=Lax/i,
  );
  expect(await me(key as string)).toMatchObject({ name: "Mona Adel Hassan", role: "student", class_of: 2028, state: "new" });
  expect((await w.call(key as string, "GET", "/api/feed")).body.error).toBe("settle-first");
  expect(
    (await w.call(key as string, "POST", "/api/me/settle", { name: "منى عادل", school: null, program: null, class_of: 2028 }))
      .body.error,
  ).toBe("place-needed");
  await w.call(key as string, "POST", "/api/me/settle", { name: "منى عادل", school: null, program: "ai-data", class_of: 2028 });
  expect(await me(key as string)).toMatchObject({
    name: "منى عادل",
    listed_as: "Mona Adel Hassan",
    school: "engineering",
    state: "active",
  });
  expect((await w.call(key as string, "GET", "/api/me/sessions")).body).toMatchObject([
    { device: "Chrome · Android", here: true },
  ]);
});

test("the directory says who teaches and who runs things, and coming again is not a new person", async () => {
  const oid = crypto.randomUUID();
  const first = await comeIn({
    oid,
    preferred_username: "hala.mansour@sut.edu.eg",
    name: "Hala Mansour",
    roles: ["Sutna.assistant"],
  });
  const again = await comeIn({ oid, preferred_username: "hala.m@sut.edu.eg", name: "Hala Mansour", roles: ["Sutna.professor"] });
  const [a, b] = [await me(first.key as string), await me(again.key as string)];
  expect(a.id).toBe(b.id);
  expect(b).toMatchObject({ role: "professor", email: "hala.m@sut.edu.eg", admin: false });
  expect(await me((await comeIn({ preferred_username: "dean@sut.edu.eg", name: "Dean" })).key as string)).toMatchObject({
    role: "staff",
    admin: true,
  });
});

test("an address that is given to someone new does not open the old one's page", async () => {
  const before = await comeIn({ preferred_username: "reused240100009@sut.edu.eg", name: "Before" });
  const after = await comeIn({ preferred_username: "reused240100009@sut.edu.eg", name: "After" });
  expect(await me(after.key as string)).toMatchObject({ name: "After", state: "new" });
  expect((await w.call(before.key as string, "GET", "/api/me")).status).toBe(403);
});

test("who is not of the university, or whose token is not what it should be, stays outside", async () => {
  const good = { preferred_username: "omar240100001@sut.edu.eg", name: "Omar" };
  const outside = async (who: Record<string, unknown>, options = {}) => {
    const { back, key } = await comeIn({ ...good, ...who }, options);
    expect(key).toBeUndefined();
    return back.headers.get("location");
  };
  expect(await outside({ preferred_username: "omar@gmail.com" })).toBe("/?door=not-ours");
  expect(await outside({ preferred_username: "omar@sut.edu.eg.evil.com" })).toBe("/?door=not-ours");
  expect(await outside({ tid: crypto.randomUUID() })).toBe("/?door=not-ours");
  expect(await outside({ iss: "https://login.microsoftonline.com/common/v2.0" })).toBe("/?door=again");
  expect(await outside({ aud: "another-app" })).toBe("/?door=again");
  expect(await outside({ exp: "-10m" })).toBe("/?door=again");
  expect(await outside({}, { nonce: "of-another-sign-in" })).toBe("/?door=again");
  expect(await outside({}, { cookie: "of-another-browser" })).toBe("/?door=again");
  signing = (await generateKeyPair("RS256")).privateKey;
  expect(await outside({})).toBe("/?door=again");
  signing = signer;
  expect((await comeIn(good)).key).toBeDefined();
});

test("a sign-in is used once, and sends nobody to another site", async () => {
  const good = { preferred_username: "sara240100002@sut.edu.eg", name: "Sara" };
  const { state } = await comeIn(good);
  const twice = await w.app.request(`https://sutna.test/auth/back?code=abc&state=${state}`, {
    headers: { cookie: `__Host-sutna-way=${state}` },
  });
  expect(twice.headers.get("location")).toBe("/?door=again");
  for (const back of ["https://evil.example", "//evil.example", "/\\evil.example", "/auth/start", "javascript:alert(1)"]) {
    expect((await comeIn(good, { back })).back.headers.get("location"), back).toBe("/");
  }
});

test("a phone app gets a code that only it can turn into a session, once", async () => {
  const verifier = token(48);
  const { back, key } = await comeIn(
    { preferred_username: "ziad240100003@sut.edu.eg", name: "Ziad" },
    { challenge: await challengeOf(verifier) },
  );
  expect(key).toBeUndefined();
  const code = new URL(back.headers.get("location") as string).searchParams.get("code");
  const collect = (body: unknown) => w.call(null, "POST", "/api/session/collect", body, { origin: "https://sutna.test" });
  expect((await collect({ code, verifier: token(48) })).status).toBe(401);
  // A wrong try burns the code: whoever stole it has spoiled it.
  expect((await collect({ code, verifier })).status).toBe(401);
  const second = await comeIn(
    { preferred_username: "ziad240100003@sut.edu.eg", name: "Ziad" },
    { challenge: await challengeOf(verifier) },
  );
  const { body } = await collect({
    code: new URL(second.back.headers.get("location") as string).searchParams.get("code"),
    verifier,
  });
  expect(await me(body.token)).toMatchObject({ name: "Ziad" });
  // The database keeps the mark of a token and never the token.
  expect(JSON.stringify(await w.owner((sql) => sql`select encode(token_hash, 'escape') as h, * from sessions`))).not.toContain(
    body.token,
  );
});

test("signing out ends the session here and leaves the others", async () => {
  const oid = crypto.randomUUID();
  const who = { oid, preferred_username: "nour240100004@sut.edu.eg", name: "Nour" };
  const [a, b] = [(await comeIn(who)).key as string, (await comeIn(who)).key as string];
  await w.call(a, "DELETE", "/api/session");
  expect((await w.call(a, "GET", "/api/me")).status).toBe(401);
  expect((await w.call(a, "GET", "/api/session")).body).toEqual({ here: false, demo: false });
  expect((await w.call(b, "GET", "/api/session")).body.here).toBe(true);
  expect((await w.call(null, "GET", "/api/me")).status).toBe(401);
});

test("the demo's way in does not exist where the people are real", async () => {
  expect((await w.call(null, "GET", "/api/session/cast")).status).toBe(401);
  expect((await w.call(null, "POST", "/api/session/demo", { person: crypto.randomUUID() })).status).toBe(401);
  const demo = await world({ demo: true });
  const mona = await demo.person("Mona");
  const { body } = await demo.call(null, "POST", "/api/session/demo", { person: mona.id });
  expect((await demo.call(body.token, "GET", "/api/me")).body.name).toBe("Mona");
});
