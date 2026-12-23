// Turns screenshots into the numbers the running app sees, through the real capture program.
import { spawn } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";

export function pixels(file) {
  const raw = readFileSync(file), parts = [];
  let at = 8, w = 0, h = 0, n = 3;
  while (at < raw.length) {
    const size = raw.readUInt32BE(at), type = raw.toString("latin1", at + 4, at + 8), body = raw.subarray(at + 8, at + 8 + size);
    if (type === "IHDR") { w = body.readUInt32BE(0); h = body.readUInt32BE(4); n = body[9] === 6 ? 4 : 3; }
    if (type === "IDAT") parts.push(body);
    at += size + 12;
  }
  const data = inflateSync(Buffer.concat(parts)), row = w * n, out = Buffer.alloc(w * h * 4, 255);
  let above = Buffer.alloc(row);
  for (let y = 0; y < h; y++) {
    const filter = data[y * (row + 1)], line = data.subarray(y * (row + 1) + 1, (y + 1) * (row + 1));
    for (let i = 0; i < row; i++) {
      const a = i >= n ? line[i - n] : 0, b = above[i], c = i >= n ? above[i - n] : 0;
      let add = 0;
      if (filter === 1) add = a;
      else if (filter === 2) add = b;
      else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      line[i] = (line[i] + add) & 255;
    }
    for (let x = 0, o = y * w * 4; x < w; x++, o += 4) { out[o] = line[x * n + 2]; out[o + 1] = line[x * n + 1]; out[o + 2] = line[x * n]; }
    above = line;
  }
  return { w, h, out };
}

export async function read(folder, { invert = false, exe = "native/capture.exe" } = {}) {
  const files = readdirSync(folder).filter((f) => f.endsWith(".png")).sort();
  const child = spawn(exe, ["--fixtures"], { stdio: ["pipe", "pipe", "inherit"] });
  let text = "";
  child.stdout.on("data", (d) => (text += d));
  const done = new Promise((ok) => child.on("close", ok));
  for (const file of files) {
    const { w, h, out } = pixels(join(folder, file));
    // Inverted colours stand in for the dark version of a page.
    if (invert) for (let i = 0; i < out.length; i++) if (i % 4 !== 3) out[i] = 255 - (out[i] * 9) / 10;
    const head = Buffer.alloc(40);
    [w, h, 0, 0, w, h, 1, 0, 0, 0].forEach((v, i) => head.writeUInt32LE(v, i * 4));
    if (!child.stdin.write(Buffer.concat([head, out]))) await new Promise((ok) => child.stdin.once("drain", ok));
  }
  child.stdin.end();
  await done;
  return text.trim().split(/\r?\n/).map((line, i) => ({ file: files[i], kind: files[i].split("_")[0], raw: line.trim().split(/\s+/).map(Number) }));
}
