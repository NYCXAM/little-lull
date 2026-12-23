// Built from tauri-app with: npm run site
// One page for each language, at zh/ and en/. The bare address sends a visitor to the one their browser prefers.
import { resolve } from "node:path";
import { page, door } from "./template.js";

const root = import.meta.dirname;
const pages = {
  [resolve(root, "index.html")]: door,
  [resolve(root, "zh/index.html")]: () => page("zh"),
  [resolve(root, "en/index.html")]: () => page("en"),
};
const norm = (id) => resolve(id.split("?")[0]);

export default {
  root,
  base: "./",
  plugins: [{
    name: "pages-from-template",
    enforce: "pre",
    resolveId: (id) => (norm(id) in pages ? id : null),
    load: (id) => pages[norm(id)]?.() ?? null,
  }],
  build: { outDir: "dist", emptyOutDir: true, rollupOptions: { input: Object.keys(pages) } },
};
