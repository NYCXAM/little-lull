import { defineConfig } from "vite";
import { resolve } from "path";
import { cpSync, createReadStream, existsSync } from "fs";

const repoRoot = resolve(__dirname, "../../..");
const wasm = resolve(__dirname, "node_modules/@mediapipe/tasks-vision/wasm");
const parts = {
  "face/face_landmarker.task": resolve(repoRoot, "tauri-app/face/face_landmarker.task"),
  ...Object.fromEntries(
    ["js", "wasm"].map((x) => [`face/wasm/vision_wasm_internal.${x}`, resolve(wasm, `vision_wasm_internal.${x}`)])
  ),
};

const faceParts = {
  name: "face-parts",
  configureServer: (server) => {
    server.middlewares.use((req, res, next) => {
      const file = parts[(req.url || "").split("?")[0].slice(1)];
      if (!file || !existsSync(file)) return next();
      res.setHeader(
        "content-type",
        file.endsWith(".js") ? "text/javascript" : file.endsWith(".wasm") ? "application/wasm" : "application/octet-stream"
      );
      createReadStream(file).pipe(res);
    });
  },
  writeBundle: ({ dir }) => {
    for (const [to, from] of Object.entries(parts)) {
      if (existsSync(from)) cpSync(from, resolve(dir, to));
    }
  },
};

export default defineConfig({
  clearScreen: false,
  plugins: [faceParts],
  resolve: {
    alias: {
      "@repo-lens": resolve(repoRoot, "tauri-app/src/lens.js"),
      "@mediapipe/tasks-vision": resolve(__dirname, "node_modules/@mediapipe/tasks-vision"),
    },
  },
  server: {
    port: 1429,
    strictPort: true,
    host: "127.0.0.1",
    fs: {
      allow: [repoRoot],
    },
  },
  build: {
    target: ["es2021", "safari15"],
    outDir: "dist",
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        eye: resolve(__dirname, "eye.html"),
        cue: resolve(__dirname, "cue.html"),
      },
    },
  },
});
