// Build the page and put it inside the phone apps.
//   node scripts/page.mjs demo                             everything inside the phone, with invented people
//   node scripts/page.mjs https://sutna.example.edu        the page of a real Sutna, which asks that server
import { execFileSync } from "node:child_process";
import { cpSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [what = "demo"] = process.argv.slice(2);
const demo = what === "demo";
if (!demo && !/^https:\/\/[a-z0-9.-]+$/i.test(what))
  throw new Error("Give the server's address, such as https://sutna.example.edu, or say demo.");

const web = fileURLToPath(new URL("../../web/", import.meta.url));
const vite = join(dirname(createRequire(join(web, "package.json")).resolve("vite/package.json")), "bin/vite.js");
execFileSync(process.execPath, [vite, "build", ...(demo ? ["--mode", "demo"] : [])], {
  cwd: web,
  stdio: "inherit",
  env: { ...process.env, SUTNA_SERVER: demo ? "" : what },
});

const to = fileURLToPath(new URL("../www/", import.meta.url));
rmSync(to, { recursive: true, force: true });
// The parts that only a browser asks for stay out.
cpSync(join(web, demo ? "dist-demo" : "dist"), to, {
  recursive: true,
  filter: (from) => !/(sw\.js|manifest\.webmanifest)$/.test(from),
});
console.log(`The page is in ${to}. Next: npx cap sync`);
