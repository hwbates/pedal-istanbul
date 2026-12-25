// Turns the vehicle models of Toronto (vendor/toronto) into small files for the
// game: node scripts/cars.mjs
// Based on Toronto by Houssam Haidar, https://github.com/hhaidar/toronto-simulator
// Toronto Simulator License 1.0, see vendor/toronto/LICENSE.
import { mkdirSync, writeFileSync } from "node:fs";
import { runnerImport } from "vite";

const { sedan, taxi, hatch, tallhatch, van, VM, materialTable } = (
  await runnerImport("./scripts/cars-source.ts")
).module;

const kinds = {
  sedan: { make: sedan, scale: 1 },
  hatch: { make: hatch, scale: 1 },
  tall: { make: tallhatch, scale: 1 },
  van: { make: van, scale: 0.89 },
  taxi: { make: taxi, scale: 1 },
};
const yellow = [0.969, 0.71, 0];
const table = materialTable();
const byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** One level of detail: 28 bytes a vertex. The front turns from -z to +z. */
function convert({ make, scale }, lod) {
  const g = make(lod);
  const { pos, nrm, mat, part, idx, parts } = g;
  // What shows only while a door is open is left out.
  const gone = (i) => part[i] > 0 && parts[part[i] - 1].when === 2;
  // The cab wears a Turkish sign instead of its own.
  let roof = Infinity;
  if (make === taxi)
    mat.forEach((m, i) => {
      if (m === VM.roofSign) roof = Math.min(roof, pos[i * 3 + 1]);
    });
  const lamp = (i) =>
    pos[i * 3 + 1] > roof - 0.05 &&
    Math.abs(pos[i * 3]) < 0.24 &&
    Math.abs(pos[i * 3 + 2] - 0.02) < 0.1 &&
    mat[i] !== VM.paint;
  const plates = new Map();
  const keep = [];
  for (let i = 0; i < idx.length; i += 3) {
    let [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]];
    if (gone(a)) continue;
    if (
      pos[a * 3 + 1] > roof - 0.05 &&
      (mat[a] === VM.roofSign || mat[a] === VM.trim) &&
      [a, b, c].every(lamp)
    )
      continue;
    if (mat[a] === VM.plate || mat[a] === VM.ink) {
      if (mat[a] === VM.plate) {
        const end = pos[a * 3 + 2] < 0 ? 0 : 1;
        if (!plates.has(end)) plates.set(end, new Set());
        for (const v of [a, b, c]) plates.get(end).add(v);
      }
      continue;
    }
    // Some triangles come out back to front: their normals know better.
    const p = (v, k) => pos[v * 3 + k];
    const u = [0, 1, 2].map((k) => p(b, k) - p(a, k)),
      w = [0, 1, 2].map((k) => p(c, k) - p(a, k));
    const n = [
      u[1] * w[2] - u[2] * w[1],
      u[2] * w[0] - u[0] * w[2],
      u[0] * w[1] - u[1] * w[0],
    ];
    const facing = [0, 1, 2].reduce(
      (s, k) => s + n[k] * (nrm[a * 3 + k] + nrm[b * 3 + k] + nrm[c * 3 + k]),
      0,
    );
    if (facing < 0) [b, c] = [c, b];
    keep.push(a, b, c);
  }
  const at = [],
    normal = [],
    tone = [],
    kind = [],
    hub = [],
    index = [],
    known = new Map();
  for (const i of keep) {
    if (!known.has(i)) {
      known.set(i, at.length / 3);
      at.push(
        -pos[i * 3] * scale,
        pos[i * 3 + 1] * scale,
        -pos[i * 3 + 2] * scale,
      );
      normal.push(-nrm[i * 3], nrm[i * 3 + 1], -nrm[i * 3 + 2], 0);
      const m = table[mat[i]];
      const cab =
        make === taxi && [VM.orange, VM.teal, VM.white].includes(mat[i]);
      const glass = m.glass ? [0.045, 0.06, 0.068] : m.color;
      tone.push(...(cab ? yellow : glass).map((v) => byte(linear(v) ** 0.5)));
      // Shine: full for paint and glass, some for polished metal and lamps.
      tone.push(
        byte(
          m.body || m.glass
            ? 1
            : m.coat
              ? 0.7
              : m.metal && m.rough < 0.5
                ? 0.8
                : m.rough < 0.2
                  ? 0.6
                  : 0,
        ),
      );
      const own = parts[part[i] - 1];
      const wheel = own && (own.kind === "wheel" || own.kind === "steer");
      kind.push(
        m.tint ? 255 : 0,
        mat[i] === VM.tail || mat[i] === VM.stop ? 255 : 0,
        wheel ? 255 : 0,
        0,
      );
      hub.push(
        ...(wheel ? [own.pivot[1] * scale, -own.pivot[2] * scale] : [0, 0]),
      );
    }
    index.push(known.get(i));
  }
  // A number plate of the European size where the original has its own.
  for (const set of plates.values()) {
    const list = [...set],
      mean = (a, k) => list.reduce((s, v) => s + a[v * 3 + k], 0) / list.length;
    const c = [0, 1, 2].map((k) => mean(pos, k)),
      n = [0, 1, 2].map((k) => mean(nrm, k));
    const d = Math.hypot(...n);
    const [ny, nz] = [n[1] / d, -n[2] / d];
    const first = at.length / 3,
      side = Math.sign(nz);
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const x = (u - 0.5) * 0.52 * side,
        h = (v - 0.5) * 0.112;
      at.push(
        x,
        c[1] * scale + h * Math.abs(nz) + ny * 0.012,
        -c[2] * scale + nz * 0.012 - h * ny * side,
      );
      normal.push(0, ny, nz, 0);
      tone.push(u * 255, v * 255, 0, 0);
      kind.push(0, 0, 0, 255);
      hub.push(0, 0);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  if (roof < Infinity) {
    const [w, h, d] = [0.28, 0.075, 0.06],
      y = roof + h - 0.015;
    const face = (corners, n, written) => {
      const first = at.length / 3;
      corners.forEach(([x, up, z], i) => {
        at.push(x, y + up, z - 0.02);
        normal.push(...n, 0);
        tone.push(
          written ? [0, 255, 255, 0][i] : 4,
          written ? [0, 0, 255, 255][i] : 4,
          0,
          0,
        );
        kind.push(0, 0, 0, 128);
        hub.push(0, 0);
      });
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    };
    for (const k of [1, -1]) {
      face(
        [
          [-w * k, -h, d * k],
          [w * k, -h, d * k],
          [w * k, h, d * k],
          [-w * k, h, d * k],
        ],
        [0, 0, k],
        true,
      );
      face(
        [
          [w * k, -h, d * k],
          [w * k, -h, -d * k],
          [w * k, h, -d * k],
          [w * k, h, d * k],
        ],
        [k, 0, 0],
      );
    }
    face(
      [
        [-w, h, d],
        [w, h, d],
        [w, h, -d],
        [-w, h, -d],
      ],
      [0, 1, 0],
    );
  }
  return {
    count: at.length / 3,
    index: Uint16Array.from(index),
    blocks: [
      Float32Array.from(at),
      Float32Array.from(hub),
      Int8Array.from(normal, (v) => Math.round(v * 127)),
      Uint8Array.from(tone),
      Uint8Array.from(kind),
    ],
  };
}

mkdirSync("public/cars", { recursive: true });
const catalog = {};
for (const [name, spec] of Object.entries(kinds)) {
  const parts = [];
  let size = 0;
  const put = (a) => {
    const at = size;
    const raw = Buffer.from(a.buffer, a.byteOffset, a.byteLength);
    const pad = (4 - (raw.length % 4)) % 4;
    parts.push(raw, Buffer.alloc(pad));
    size += raw.length + pad;
    return at;
  };
  catalog[name] = ["near", "far"].map((_, i) => {
    const { count, index, blocks } = convert(spec, i);
    if (count > 65535) throw Error(name + " has too many vertices");
    return {
      count,
      blocks: blocks.map(put),
      index: [put(index), index.length],
    };
  });
  writeFileSync(`public/cars/${name}.bin`, Buffer.concat(parts));
  console.log(name, size, ...catalog[name].map((l) => l.index[1] / 3));
}
writeFileSync("public/cars/cars.json", JSON.stringify(catalog) + "\n");
