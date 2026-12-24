// The blink test: npx vite --config ../tools/camera/blink/vite.config.js   (from tauri-app, then open http://127.0.0.1:4175)
import { createReadStream, existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const app = resolve(import.meta.dirname, "../../../tauri-app");
const lib = resolve(app, "node_modules/@mediapipe/tasks-vision");
const TYPES = { js: "text/javascript", wasm: "application/wasm" };

export default {
  root: import.meta.dirname,
  cacheDir: resolve(app, "node_modules/.vite-blink"),
  server: { host: "127.0.0.1", port: 4175, strictPort: true, hmr: false, watch: null, fs: { allow: [resolve(app, "..")] } },
  resolve: { alias: [{ find: /^\/@app\//, replacement: `${resolve(app, "src").replaceAll("\\", "/")}/` }, { find: "@mediapipe/tasks-vision", replacement: resolve(lib, "vision_bundle.mjs") }] },
  plugins: [{
    name: "face-and-save",
    configureServer: (server) => void server.middlewares.use((req, res, next) => {
      const path = req.url.split("?")[0];
      const file = path === "/face/face_landmarker.task" ? resolve(app, "face/face_landmarker.task") : /^\/face\/wasm\/[\w.]+$/.test(path) ? resolve(lib, "wasm", path.split("/").pop()) : null;
      if (file && existsSync(file)) {
        res.setHeader("content-type", TYPES[file.split(".").pop()] || "application/octet-stream");
        return void createReadStream(file).pipe(res);
      }
      if (path !== "/save" || req.method !== "POST") return next();
      let body = "";
      req.on("data", (d) => (body += d));
      req.on("end", () => {
        try {
          JSON.parse(body);
          writeFileSync(resolve(import.meta.dirname, "../vendor", `blink-${new Date().toTimeString().slice(0, 8).replaceAll(":", "")}.json`), body);
          res.end("ok");
        } catch { res.writeHead(400).end(); }
      });
    }),
  }],
};
