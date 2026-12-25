import { rmSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { packedDatabase } from "./scripts/database.ts";
import { pictureModel } from "./scripts/picture-model.ts";

/** The pictures of the invented people are for the demo, and stay out of the real thing. */
const withoutInvented = (): Plugin => ({
  name: "without-invented",
  apply: "build",
  closeBundle: () => rmSync(new URL("dist/demo", import.meta.url), { recursive: true, force: true }),
});

/** The server sends a policy with the page. Where there is none to send it, in the demo and inside the
 * phone apps, the page carries its own: nothing but what is ours, and one address to ask. */
const carriesPolicy = (server: string): Plugin => {
  const ours = "'self' capacitor://localhost";
  const policy = [
    "default-src 'none'",
    `script-src ${ours}`,
    `style-src ${ours}`,
    `font-src ${ours}`,
    `img-src ${ours} blob: data:`,
    `media-src ${ours} blob:`,
    `connect-src ${ours}${server && ` ${server}`}`,
    `worker-src ${ours}`,
    `manifest-src ${ours}`,
    "base-uri 'none'",
    "form-action 'none'",
    "require-trusted-types-for 'script'",
    "trusted-types sutna",
  ].join("; ");
  return {
    name: "carries-policy",
    apply: "build",
    transformIndexHtml: () => [
      { tag: "meta", attrs: { "http-equiv": "content-security-policy", content: policy }, injectTo: "head-prepend" },
      { tag: "meta", attrs: { name: "referrer", content: "no-referrer" }, injectTo: "head-prepend" },
    ],
  };
};

/** One page, built three ways: `vite build` for the university's server, `--mode demo` with a
 * database inside the page and invented people, and either of them again inside the phone apps. */
export default defineConfig(({ mode }) => {
  const demo = mode === "demo";
  // Where the phone app finds the university's server. The website is served by it and needs none.
  const server = process.env.SUTNA_SERVER ?? "";
  return {
    base: demo ? "./" : "/",
    publicDir: "public",
    plugins: [react(), pictureModel(), demo ? packedDatabase() : withoutInvented(), (demo || server) && carriesPolicy(server)],
    optimizeDeps: { exclude: ["@electric-sql/pglite"] },
    define: {
      __DEMO__: JSON.stringify(demo),
      __SERVER__: JSON.stringify(server),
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
