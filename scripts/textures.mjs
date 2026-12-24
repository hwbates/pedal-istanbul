// Encodes data/materials/*_1k.jpg to the WebP files the browser loads.
// Needs cwebp (libwebp). Run it only after changing a source texture.
import { execFile } from "node:child_process";
import { readdirSync } from "node:fs";
import { promisify } from "node:util";

const run = promisify(execFile);
const sizes = { "1k": 1024, 512: 512 };
const jobs = readdirSync("data/materials")
  .filter((file) => file.endsWith("_1k.jpg"))
  .flatMap((file) =>
    Object.entries(sizes).map(([label, size]) => [
      "data/materials/" + file,
      "public/materials/" + file.replace("_1k.jpg", `_${label}.webp`),
      String(size),
    ]),
  );
const total = jobs.length;
async function worker() {
  for (let job; (job = jobs.pop());) {
    const [source, target, size] = job;
    // sharp_yuv keeps normal map directions intact through chroma subsampling.
    await run("cwebp", [
      ...["-quiet", "-m", "6", "-q", "86", "-sharp_yuv"],
      ...["-resize", size, size, source, "-o", target],
    ]);
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
console.log(total + " doku yazıldı");
