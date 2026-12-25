// Generate the Node startup module locally. Flect's image-based services use
// stock Node with --import so no private package registry credentials are needed.
import { rolldown } from "rolldown";
import { mkdirSync, writeFileSync } from "node:fs";
const build = await rolldown({
  input: "scripts/relay.mjs",
  platform: "node",
  external: ["bufferutil", "utf-8-validate"],
});
const {
  output: [bundle],
} = await build.generate({ format: "esm", minify: true });
await build.close();
// Node's createRequire needs a file URL even for ESM loaded from a data URL.
const source = bundle.code.replaceAll(
  "import.meta.url",
  JSON.stringify("file:///relay.mjs"),
);
const preload =
  "--import=data:text/javascript;base64," +
  Buffer.from(source).toString("base64");
mkdirSync(".flect", { recursive: true });
writeFileSync(
  ".flect/relay.toml",
  `[app]
name = "pedal-istanbul"
scope = "default/main/production"

[services.ride]
image = "docker.io/library/node:22-alpine"
public = true
port = 3000
replicas = 1
health = "/health"

[services.ride.vars]
RIDE_ORIGIN = "https://pedal-istanbul-4529b9.up.flect.run"
NODE_OPTIONS = "${preload}"
`,
);
