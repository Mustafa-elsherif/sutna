import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import vm from "node:vm";
import type { Plugin } from "vite";

/** The model that looks at pictures comes as scripts that hold it in base64. It is written out here as
 * what it is, one description and its numbers: a third smaller, and nothing in it is run. */
export function pictureModel(): Plugin {
  const within = createRequire(import.meta.url).resolve("nsfwjs/core");
  const folder = join(within.slice(0, within.lastIndexOf("/dist/")), "dist/models/mobilenet_v2_mid");
  const files = new Map<string, Buffer | string>();
  const open = (name: string): unknown => {
    const box: { exports: unknown } = { exports: {} };
    vm.runInNewContext(readFileSync(join(folder, `${name}.min.js`), "utf8"), { module: box, exports: box.exports });
    const { exports } = box as { exports: { default?: unknown } };
    return exports.default ?? exports;
  };
  const read = () => {
    if (files.size > 0) return files;
    const model = open("model") as { weightsManifest: { paths: string[] }[] };
    for (const { paths } of model.weightsManifest) {
      for (const [i, path] of paths.entries()) {
        files.set(`${path}.bin`, Buffer.from(open(path) as string, "base64"));
        paths[i] = `${path}.bin`;
      }
    }
    files.set("model.json", JSON.stringify(model));
    return files;
  };
  return {
    name: "sutna-picture-model",
    configureServer(server) {
      server.middlewares.use((request, answer, next) => {
        const found = read().get(/\/model\/([\w.]+)$/.exec(request.url ?? "")?.[1] ?? "");
        if (!found) return next();
        answer.end(found);
      });
    },
    generateBundle() {
      for (const [name, source] of read()) this.emitFile({ type: "asset", fileName: `model/${name}`, source });
    },
  };
}
