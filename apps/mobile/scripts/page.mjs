// Put a built page inside the phone apps: the demo, or the one that talks to a server.
import { cpSync, existsSync, rmSync } from "node:fs";

const from = new URL(`../../web/${process.argv[2] ?? "dist-demo"}/`, import.meta.url);
const to = new URL("../www/", import.meta.url);
if (!existsSync(from)) throw new Error(`${from.pathname} has not been built`);
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
console.log(`the page is in ${to.pathname}`);
