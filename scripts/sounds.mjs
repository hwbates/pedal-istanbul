// Turns recordings of Toronto into AAC, which every browser can decode:
// node scripts/sounds.mjs <toronto-simulator folder>   (macOS, uses afconvert)
// Based on Toronto by Houssam Haidar, https://github.com/hhaidar/toronto-simulator
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { takes } from "../src/takes.mjs";

const from = process.argv[2];
if (!from) throw new Error("node scripts/sounds.mjs <toronto-simulator>");
mkdirSync("public/sounds", { recursive: true });
const work = mkdtempSync(join(tmpdir(), "sounds-"));
const convert = (...args) => execFileSync("afconvert", args);
for (const [name, { stereo }] of Object.entries(takes)) {
  const wav = join(work, name + ".wav");
  const channels = stereo ? ["-c", "2"] : ["-c", "1", "--mix"];
  const original = join(from, "public/audio", name + ".ogg");
  convert("-f", "WAVE", "-d", "LEI16@32000", ...channels, original, wav);
  convert(
    ...["-f", "m4af", "-d", "aac", "-b", stereo ? "72000" : "40000"],
    ...[wav, `public/sounds/${name}.m4a`],
  );
}
rmSync(work, { recursive: true });
// Whoever recorded them, taken from Toronto's own list.
const used = new Set(Object.keys(takes).map((n) => n.replace("-", ".")));
const credits = readFileSync(join(from, "docs/credits/audio.md"), "utf8")
  .split("\n")
  .map((line) => line.split("|").map((cell) => cell.trim()))
  .filter(
    (cells) =>
      cells[3]?.startsWith("http") &&
      cells[4].split(", ").some((n) => used.has(n)),
  )
  .map(([, title, author, url]) => `${title} — ${author} — ${url}`);
writeFileSync(
  "public/sounds/CREDITS.txt",
  `The recordings were released by their authors under CC0 1.0,
https://creativecommons.org/publicdomain/zero/1.0/

They were cut and mixed by Houssam Haidar for Toronto,
https://github.com/hhaidar/toronto-simulator, and converted to AAC for this
game on 25 December 2026. Its license does not apply to the recordings.

${credits.join("\n")}
`,
);
