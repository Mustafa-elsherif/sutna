// What a phone has to fetch before the first post is seen, packed. It may not grow without anyone noticing.
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const dist = new URL("../dist/", import.meta.url);
const page = readFileSync(new URL("index.html", dist), "utf8");
const first = [...page.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
const weigh = (names) => names.reduce((n, f) => n + gzipSync(readFileSync(new URL(f, dist)), { level: 9 }).length, 0) / 1000;
const [scripts, styles] = [weigh(first.filter((f) => f.endsWith(".js"))), weigh(first.filter((f) => f.endsWith(".css")))];
console.log(`scripts ${scripts.toFixed(1)} kB of 140, styles ${styles.toFixed(1)} kB of 14, in ${first.length} files`);
if (scripts > 140 || styles > 14) process.exitCode = 1;
