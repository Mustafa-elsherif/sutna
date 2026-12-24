import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";
import type { Plugin } from "vite";

const FILES = ["pglite.wasm", "pglite.data", "initdb.wasm"];

/** The demo's database, packed. Not every host packs what it serves, and 16 MB is much to ask of a
 * phone where 5 will do. The worker unpacks it, so the plain files are left out of the build. */
export function packedDatabase(): Plugin {
  const folder = dirname(createRequire(import.meta.url).resolve("@electric-sql/pglite"));
  const packed = new Map<string, Buffer>();
  const pack = (name: string): Buffer => {
    const held = packed.get(name) ?? gzipSync(readFileSync(join(folder, name)), { level: 9 });
    packed.set(name, held);
    return held;
  };
  return {
    name: "sutna-packed-database",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("@electric-sql/pglite") && !id.includes("electric-sql_pglite")) return null;
      return code.replaceAll(/new URL\("(\.\/)?(pglite|initdb)\.(wasm|data)",\s*import\.meta\.url\)/g, 'new URL("about:blank")');
    },
    configureServer(server) {
      server.middlewares.use((request, answer, next) => {
        const name = /\/database\/([\w.]+)\.gz$/.exec(request.url ?? "")?.[1];
        if (!name || !FILES.includes(name)) return next();
        answer.setHeader("content-type", "application/gzip");
        answer.end(pack(name));
      });
    },
    generateBundle() {
      for (const name of FILES) this.emitFile({ type: "asset", fileName: `database/${name}.gz`, source: pack(name) });
    },
  };
}
