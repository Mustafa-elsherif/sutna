import { rmSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { packedDatabase } from "./scripts/database.ts";

/** The pictures of the invented people are for the demo, and stay out of the real thing. */
const withoutInvented = (): Plugin => ({
  name: "without-invented",
  apply: "build",
  closeBundle: () => rmSync(new URL("dist/demo", import.meta.url), { recursive: true, force: true }),
});

/** One page, built three ways: `vite build` for the university's server, `--mode demo` with a
 * database inside the page and invented people, and either of them again inside the phone apps. */
export default defineConfig(({ mode }) => {
  const demo = mode === "demo";
  return {
    base: demo ? "./" : "/",
    publicDir: "public",
    plugins: [react(), demo ? packedDatabase() : withoutInvented()],
    optimizeDeps: { exclude: ["@electric-sql/pglite"] },
    define: {
      __DEMO__: JSON.stringify(demo),
      // Where the phone app finds the university's server. The website is served by it and needs none.
      __SERVER__: JSON.stringify(process.env.SUTNA_SERVER ?? ""),
    },
    build: {
      target: "es2022",
      outDir: demo ? "dist-demo" : "dist",
      assetsInlineLimit: 0,
      modulePreload: { polyfill: false },
      // What is not ours changes seldom, so a new version of Sutna does not send it again.
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: "react",
                test: /node_modules[\\/](react|react-dom|scheduler|@tanstack|wouter|regexparam|use-sync-external-store)[\\/]/,
              },
            ],
          },
        },
      },
    },
    worker: { format: "es" as const, plugins: () => (demo ? [packedDatabase()] : []) },
    server: { port: 5173, proxy: { "/api": "http://localhost:8080", "/auth": "http://localhost:8080" } },
  };
});
