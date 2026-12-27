import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

/** Writes dist/sw.js, which stores every built file so the app opens with no connection. */
export function offline(): Plugin {
  let publicDir = "";
  return {
    name: "offline-service-worker",
    apply: "build",
    configResolved(config) {
      publicDir = config.publicDir;
    },
    generateBundle(_options, bundle) {
      const hash = createHash("sha256");
      const files = ["./"];
      for (const [name, output] of Object.entries(bundle)) {
        if (name !== "index.html") files.push(`./${name}`);
        hash.update(name).update(output.type === "chunk" ? output.code : output.source);
      }
      for (const name of readdirSync(publicDir)) {
        files.push(`./${name}`);
        hash.update(name).update(readFileSync(join(publicDir, name)));
      }
      hash.update(readFileSync("index.html"));
      const cache = `bjt-${hash.digest("hex").slice(0, 12)}`;
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: `const CACHE = "${cache}";
const FILES = ${JSON.stringify(files)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("bjt-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.open(CACHE)
      .then((cache) => cache.match(event.request, { ignoreSearch: true, ignoreVary: true }))
      .then((saved) => saved || fetch(event.request)),
  );
});
`,
      });
    },
  };
}
