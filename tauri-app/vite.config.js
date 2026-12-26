import { defineConfig } from "vite";
import { resolve } from "path";
import { cpSync, createReadStream, existsSync } from "fs";

// The camera is only in the desktop app: the pages on the website carry neither its windows nor the 22 MB it needs.
const desktop = Boolean(process.env.TAURI_ENV_PLATFORM);
const wasm = resolve(__dirname, "node_modules/@mediapipe/tasks-vision/wasm");
const parts = {
  "face/face_landmarker.task": resolve(__dirname, "face/face_landmarker.task"),
  "face/efficientdet_lite0.tflite": resolve(__dirname, "face/efficientdet_lite0.tflite"),
  ...Object.fromEntries(["js", "wasm"].map((x) => [`face/wasm/vision_wasm_internal.${x}`, resolve(wasm, `vision_wasm_internal.${x}`)])),
};
const faceParts = {
  name: "face-parts",
  configureServer: (server) => void server.middlewares.use((req, res, next) => {
    const file = parts[req.url.split("?")[0].slice(1)];
    if (!file || !existsSync(file)) return next();
    res.setHeader("content-type", file.endsWith(".js") ? "text/javascript" : file.endsWith(".wasm") ? "application/wasm" : "application/octet-stream");
    createReadStream(file).pipe(res);
  }),
  writeBundle: ({ dir }) => desktop && Object.entries(parts).forEach(([to, from]) => cpSync(from, resolve(dir, to))),
};

export default defineConfig({
  clearScreen: false,
  plugins: [faceParts],
  server: {
    port: 1420,
    strictPort: true,
    host: "127.0.0.1",
  },
  build: {
    target: ["es2021", "chrome105", "safari15"],
    outDir: "dist",
    rollupOptions: {
      preserveEntrySignatures: "exports-only",
      input: {
        main: resolve(__dirname, "index.html"),
        widget: resolve(__dirname, "widget.html"),
        cue: resolve(__dirname, "cue.html"),
        ...(desktop && {
          eye: resolve(__dirname, "eye.html"),
          "eye-worker": resolve(__dirname, "src/eye-worker-entry.js"),
          cover: resolve(__dirname, "cover.html"),
        }),
      },
      output: {
        entryFileNames: (chunk) => (chunk.name === "eye-worker" ? "eye-worker.js" : "assets/[name]-[hash].js"),
      },
    },
  },
});
