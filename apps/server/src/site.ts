import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import type { Hono } from "hono";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain; charset=utf-8",
  ".wasm": "application/wasm",
  ".bin": "application/octet-stream",
};
const PACKED = /\.(html|js|css|svg|json|webmanifest|txt)$/;

/** The page may load and call only what is ours, may run only scripts that came as files, and may
 * not be put inside another page. */
export const HEADERS: Record<string, string> = {
  "content-security-policy": [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "media-src 'self' blob:",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "require-trusted-types-for 'script'",
    "trusted-types sutna",
  ].join("; "),
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "referrer-policy": "same-origin",
  "permissions-policy": "camera=(self), geolocation=(), microphone=(), payment=(), usb=()",
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-resource-policy": "same-origin",
  "x-frame-options": "DENY",
};

interface Kept {
  type: string;
  etag: string;
  raw: Buffer;
  br?: Buffer;
  gzip?: Buffer;
}

/** The built page, read once and packed once, and served from memory. */
export function site(app: Hono, dist: string): void {
  if (!existsSync(dist)) {
    app.get("*", (c) => c.text("The page has not been built yet: npm run build -w apps/web", 503));
    return;
  }
  const kept = new Map<string, Kept>();
  for (const file of readdirSync(dist, { recursive: true, withFileTypes: true })) {
    if (!file.isFile() || file.name.endsWith(".map")) continue;
    const path = join(file.parentPath, file.name);
    const raw = readFileSync(path);
    const url = path.slice(dist.length).replaceAll("\\", "/");
    kept.set(url, {
      type: TYPES[extname(file.name)] ?? "application/octet-stream",
      etag: `"${createHash("sha256").update(raw).digest("base64url").slice(0, 20)}"`,
      raw,
      ...(PACKED.test(file.name)
        ? { br: brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }), gzip: gzipSync(raw, { level: 9 }) }
        : {}),
    });
  }

  app.get("*", (c) => {
    const path = c.req.path;
    // An address of a page inside the app is the app itself. A missing file is a missing file.
    const file = kept.get(path) ?? (extname(path) ? undefined : kept.get("/index.html"));
    if (!file) return c.text("Not found", 404);
    const headers: Record<string, string> = {
      "content-type": file.type,
      etag: file.etag,
      vary: "accept-encoding",
      // Names under /assets change with their content; everything else is asked about each time.
      "cache-control": path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
    };
    // The worker that looks at pictures runs WebAssembly, and it alone may.
    if (/^\/assets\/look\.worker-[\w-]+\.js$/.test(path)) {
      headers["content-security-policy"] = (HEADERS["content-security-policy"] as string).replace(
        "script-src 'self'",
        "script-src 'self' 'wasm-unsafe-eval'",
      );
    }
    if (c.req.header("if-none-match") === file.etag) return c.body(null, 304, headers);
    const takes = c.req.header("accept-encoding") ?? "";
    const packed = takes.includes("br") && file.br ? "br" : takes.includes("gzip") && file.gzip ? "gzip" : null;
    if (packed) headers["content-encoding"] = packed;
    return c.body(new Uint8Array(packed ? (file[packed] as Buffer) : file.raw), 200, headers);
  });
}
