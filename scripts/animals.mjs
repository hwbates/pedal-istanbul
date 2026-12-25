// Turns the dog, the gull, the pigeon and the bicycle of Toronto
// (vendor/toronto) into small files: node scripts/animals.mjs (needs cwebp).
// Based on Toronto by Houssam Haidar, https://github.com/hhaidar/toronto-simulator
// Toronto Simulator License 1.0, see vendor/toronto/LICENSE.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DataUtils } from "three";
import { runnerImport } from "vite";

const { DOGS, BIRDS, Pose, PAGE, bicycle, VM, materialTable } = (
  await runnerImport("./scripts/animals-source.ts")
).module;
const target = "public/animals";
mkdirSync(target, { recursive: true });
const work = mkdtempSync(join(tmpdir(), "animals-"));

const mix = (a, b, t) => a + (b - a) * t;
const ease = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

// The dogs of Istanbul's streets: no collar, a tag in the ear.
// Coat of the original, tone, dark mask, colour of the tag.
const strays = [
  { base: 3, tone: [0.86, 0.72, 0.52], mask: 1, tag: [0.93, 0.72, 0.1] },
  { base: 1, tone: [1, 1, 1], mask: 0, tag: [0.93, 0.72, 0.1] },
  { base: 4, tone: [1, 1, 1], mask: 0, tag: [0.75, 0.16, 0.12] },
  { base: 3, tone: [0.98, 0.95, 0.9], mask: 0, tag: [0.15, 0.4, 0.7] },
  { base: 0, tone: [0.82, 0.72, 0.62], mask: 0.45, tag: [0.93, 0.72, 0.1] },
];
function stray() {
  const dog = DOGS.dog();
  for (const loft of dog.flesh.lofts) {
    const { paint, name } = loft;
    loft.paint = (q) => {
      const { base, tone, mask, tag } = strays[q.coat];
      // The collar is painted by height: up there it is out of the way.
      let c = paint({ ...q, coat: base, y: name === "body" ? 99 : q.y });
      if (name === "eye" || name === "nose") return c;
      c = [...c.slice(0, 3).map((v, k) => v * tone[k]), c[3]];
      const dark = [0.1, 0.085, 0.075, 0.8];
      if (name === "body")
        c = blend(c, dark, mask * 0.85 * ease(0.74, 0.86, q.t));
      if (name === "ear") {
        c = blend(c, dark, mask * 0.7);
        if (Math.hypot((q.t - 0.42) * 1.2, q.a - 0.27) < 0.075)
          c = [...tag, 0.5];
      }
      return c;
    };
  }
  for (const hair of dog.flesh.hairs) {
    const { paint } = hair;
    hair.paint = (tip, q) => {
      const { base, tone } = strays[q.coat],
        c = paint(tip, { ...q, coat: base });
      return [...c.slice(0, 3).map((v, k) => v * tone[k]), c[3]];
    };
  }
  dog.coats = strays.length;
  const { rig } = dog.flesh;
  const at = (name) => rig.at[rig.of(name)];
  // Two ways of resting that the original does not know.
  const rest = {
    // Belly on the ground, paws ahead, now and then a look around.
    lie: (p, t) => {
      const look = Math.sin(t * Math.PI * 2);
      p.move("hips", 0, -0.352, 0)
        .bend("hips", 0.02)
        .bend("chest", 0.05 + 0.008 * Math.sin(t * Math.PI * 6))
        .bend("neck", 0.05, 0.25 * look)
        .bend("head", -0.06, 0.3 * look);
      p.bend("tail1", -0.1, 0.5).bend("tail2", 0.05, 0.4).bend("tail3", 0, 0.3);
      for (const [s, k] of [
        ["R", 1],
        ["L", -1],
      ]) {
        const arm = p.where("arm" + s),
          leg = p.where("leg" + s);
        p.reach(
          "arm" + s,
          "elbow" + s,
          "wrist" + s,
          [arm[0] + 0.012 * k, 0.05, arm[2] - 0.2],
          1,
        ).set("wrist" + s, 1.15);
        p.reach(
          "leg" + s,
          "knee" + s,
          "heel" + s,
          [leg[0] + 0.055 * k, 0.05, leg[2] + 0.02],
          -1,
        ).set("heel" + s, 1.2);
      }
    },
    // Flat on its side in the sun, fast asleep.
    sleep: (p, t) => {
      const breath = Math.sin(t * Math.PI * 2);
      p.move("hips", 0, 0.115 - at("hips")[1], 0)
        .bend("hips", 0, 0, 1.5)
        .bend("loin", -0.06, 0.05)
        .bend("chest", -0.1 + 0.012 * breath, 0.03)
        .bend("neck", -0.12, -0.12)
        .bend("head", -0.2, -0.1);
      p.bend("tail1", 0.5, 0.1).bend("tail2", 0.1).bend("tail3", -0.15);
      for (const [s, k] of [
        ["R", 1],
        ["L", -1],
      ]) {
        p.bend("arm" + s, 0.55 + 0.22 * k, 0, -0.06 * k)
          .bend("elbow" + s, 0.25 - 0.1 * k)
          .bend("wrist" + s, -0.5);
        p.bend("leg" + s, 0.25 + 0.2 * k, 0, -0.06 * k)
          .bend("knee" + s, -0.2 * k)
          .bend("heel" + s, -0.35);
      }
    },
  };
  const size = dog.joints * 12,
    parts = [dog.frames];
  let first = dog.frames.length / size;
  for (const [name, f] of Object.entries(rest)) {
    const frames = 24,
      out = new Float32Array(frames * size);
    for (let i = 0; i < frames; i++) {
      const p = new Pose(rig);
      f(p, i / frames);
      p.write(out, i * size);
    }
    parts.push(out);
    dog.clips.push({
      name,
      frames,
      secs: name === "sleep" ? 3.4 : 9,
      stride: 0,
      first,
    });
    first += frames;
  }
  const frames = new Float32Array(first * size);
  let o = 0;
  for (const part of parts) {
    frames.set(part, o);
    o += part.length;
  }
  dog.frames = frames;
  return dog;
}

function store(file, blocks) {
  const layout = {},
    parts = [];
  let size = 0;
  for (const [name, a] of Object.entries(blocks)) {
    layout[name] = [size, a.length];
    const raw = Buffer.from(a.buffer, a.byteOffset, a.byteLength),
      pad = (4 - (raw.length % 4)) % 4;
    parts.push(raw, Buffer.alloc(pad));
    size += raw.length + pad;
  }
  writeFileSync(join(target, file), Buffer.concat(parts));
  return { layout, size };
}
// Some triangles come out back to front: their normals know better.
function facing(idx, at, normal) {
  const out = [];
  for (let i = 0; i < idx.length; i += 3) {
    let [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]];
    const u = [0, 1, 2].map((k) => at(b, k) - at(a, k)),
      w = [0, 1, 2].map((k) => at(c, k) - at(a, k));
    const n = [
      u[1] * w[2] - u[2] * w[1],
      u[2] * w[0] - u[0] * w[2],
      u[0] * w[1] - u[1] * w[0],
    ];
    const s = [0, 1, 2].reduce(
      (s, k) => s + n[k] * (normal(a, k) + normal(b, k) + normal(c, k)),
      0,
    );
    if (s < 0) [b, c] = [c, b];
    out.push(a, b, c);
  }
  return Uint16Array.from(out);
}

const kinds = {
  dog: {
    make: stray,
    lods: [0, 1],
    clips: ["stand", "sniff", "sit", "walk", "run", "lie", "sleep"],
  },
  pigeon: {
    make: BIRDS.pigeon,
    lods: [0, 2],
    clips: ["stand", "walk", "run", "alert", "peck", "preen"].concat([
      "fly",
      "glide",
      "land",
      "rise",
    ]),
  },
  gull: {
    make: BIRDS.gull,
    lods: [0, 2],
    clips: ["stand", "walk", "preen", "fly", "glide", "land"],
  },
};
const catalog = {};
for (const [name, { make, lods, clips }] of Object.entries(kinds)) {
  const c = make();
  const blocks = {};
  lods.forEach((lod, i) => {
    const { data, n, idx } = c.flesh.mesh(lod);
    const f = new Float32Array(data),
      b = new Int8Array(data),
      s = new Uint16Array(data),
      u = new Uint8Array(data);
    const position = new Uint16Array(n * 4),
      normal = new Int8Array(n * 4),
      tex = new Uint16Array(n * 2),
      joint = new Uint8Array(n * 4);
    // The front turns from -z to +z.
    const sign = [-1, 1, -1];
    for (let v = 0; v < n; v++) {
      for (let k = 0; k < 3; k++) {
        position[v * 4 + k] = DataUtils.toHalfFloat(f[v * 6 + k] * sign[k]);
        normal[v * 4 + k] = b[v * 24 + 12 + k] * sign[k];
      }
      tex.set(s.subarray(v * 12 + 8, v * 12 + 10), v * 2);
      joint.set(u.subarray(v * 24 + 20, v * 24 + 24), v * 4);
    }
    const index = facing(
      idx,
      (v, k) => f[v * 6 + k],
      (v, k) => b[v * 24 + 12 + k],
    );
    for (const [key, a] of Object.entries({
      position,
      normal,
      tex,
      joint,
      index,
    }))
      blocks[key + i] = a;
  });
  const size = c.joints * 12,
    table = [],
    kept = {};
  for (const clip of clips) {
    const { first, frames, secs, stride } = c.clips.find(
      (e) => e.name === clip,
    );
    kept[clip] = { first: table.length / size, frames, secs, stride };
    for (let i = first * size; i < (first + frames) * size; i++) {
      const r = Math.floor((i % 12) / 4),
        k = i % 4;
      const flip = (r === 1 ? 1 : -1) * (k === 1 || k === 3 ? 1 : -1);
      table.push(DataUtils.toHalfFloat(c.frames[i] * flip));
    }
  }
  blocks.table = Uint16Array.from(table);
  const { layout, size: bytes } = store(name + ".bin", blocks);
  const pam = join(work, name + ".pam");
  writeFileSync(
    pam,
    Buffer.concat([
      Buffer.from(
        `P7\nWIDTH ${PAGE}\nHEIGHT ${PAGE * c.coats}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`,
      ),
      ...Array.from({ length: c.coats }, (_, i) => {
        const page = Buffer.from(c.flesh.coat(i));
        for (let k = 3; k < page.length; k += 4) page[k] = 255;
        return page;
      }),
    ]),
  );
  execFileSync("cwebp", [
    ...["-quiet", "-m", "6", "-q", "84", pam],
    ...["-o", join(target, name + ".webp")],
  ]);
  catalog[name] = { bones: c.joints, coats: c.coats, clips: kept, layout };
  console.log(name, bytes, layout.index0[1] / 3, layout.index1[1] / 3);
}
writeFileSync(join(target, "animals.json"), JSON.stringify(catalog) + "\n");
rmSync(work, { recursive: true });

// The bicycle in pieces: what stands still, what rolls and what is pedalled.
{
  const { pos, nrm, mat, part, idx, parts } = bicycle(0),
    table = materialTable();
  const byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  const kind = (v) => {
    const p = parts[part[v] - 1];
    if (!p) return "frame";
    if (p.level) return p.level[1] < 0.28 ? "right" : "left";
    if (p.radius > 0.5) return "crank";
    return p.pivot[2] < 0 ? "front" : "rear";
  };
  const order = facing(
    idx,
    (v, k) => pos[v * 3 + k],
    (v, k) => nrm[v * 3 + k],
  );
  const pieces = {};
  for (let i = 0; i < order.length; i += 3)
    (pieces[kind(order[i])] ??= []).push(...order.slice(i, i + 3));
  const blocks = {},
    pivots = {};
  for (const [name, list] of Object.entries(pieces)) {
    const p = parts[part[list[0]] - 1];
    // Pedals turn about the bracket, and level about their own axle.
    const c = p ? (p.level ?? p.pivot) : [0, 0, 0];
    pivots[name] = [-c[0], c[1], -c[2]];
    const known = new Map(),
      at = [],
      normal = [],
      color = [];
    const index = list.map((v) => {
      if (!known.has(v)) {
        known.set(v, known.size);
        at.push(-(pos[v * 3] - c[0]), pos[v * 3 + 1] - c[1]);
        at.push(-(pos[v * 3 + 2] - c[2]));
        normal.push(-nrm[v * 3], nrm[v * 3 + 1], -nrm[v * 3 + 2], 0);
        const m = table[mat[v]];
        // Alpha tells paint that takes a colour and metal apart.
        color.push(
          ...(mat[v] === VM.paint ? [1, 1, 1] : m.color).map(byte),
          mat[v] === VM.paint ? 255 : m.metal ? 128 : 0,
        );
      }
      return known.get(v);
    });
    blocks[name + "-position"] = Float32Array.from(at);
    blocks[name + "-normal"] = Int8Array.from(normal, (v) =>
      Math.round(v * 127),
    );
    blocks[name + "-color"] = Uint8Array.from(color);
    blocks[name + "-index"] = Uint16Array.from(index);
  }
  const { layout, size } = store("bicycle.bin", blocks);
  writeFileSync(
    join(target, "bicycle.json"),
    JSON.stringify({ pivots, layout }) + "\n",
  );
  console.log("bisiklet", size, idx.length / 3, pivots);
}
