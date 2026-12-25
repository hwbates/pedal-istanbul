// Turns avatars of the Microsoft Rocketbox library into the small files in
// public/people. Run it only to add or change a figure; it needs cwebp and a
// flat folder with the .fbx and .tga files (see docs/SOURCES.md):
//   node scripts/people.mjs path/to/rocketbox
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MeshoptSimplifier } from "meshoptimizer";
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";

const source = process.argv[2];
if (!source) throw Error("Rocketbox klasörünü yaz");
// The loader wants to start fetching pictures; they are read below instead.
globalThis.window ??= globalThis;
globalThis.document ??= {
  createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }),
};
const load = (file) => {
  const b = readFileSync(join(source, file));
  return new FBXLoader().parse(
    b.buffer.slice(b.byteOffset, b.byteOffset + b.length),
    "",
  );
};

// Name of the avatar and its height in metres.
const figures = {
  Female_Adult_03: 1.66,
  Female_Adult_05: 1.63,
  Female_Adult_11: 1.68,
  Female_Adult_14: 1.61,
  Business_Female_02: 1.67,
  Male_Adult_03: 1.78,
  Male_Adult_05: 1.74,
  Male_Adult_07: 1.76,
  Male_Adult_10: 1.8,
  Business_Male_02: 1.77,
};
const side = (s) =>
  [
    "Clavicle",
    "UpperArm",
    "Forearm",
    "Hand",
    "Thigh",
    "Calf",
    "Foot",
    "Toe0",
  ].map((n) => `Bip01_${s}_${n}`);
const kept = [
  ...["Pelvis", "Spine", "Spine1", "Spine2", "Neck", "Head"].map(
    (n) => "Bip01_" + n,
  ),
  ...side("L"),
  ...side("R"),
];

function readTga(file) {
  const b = readFileSync(file);
  if (b[2] !== 2) throw Error(file + ": sıkıştırılmış TGA");
  const w = b.readUInt16LE(12),
    h = b.readUInt16LE(14),
    n = b[16] / 8,
    from = 18 + b[0],
    down = b[17] & 32;
  return {
    w,
    h,
    at(x, y, k) {
      const i = from + ((down ? y : h - 1 - y) * w + x) * n;
      return k === 3 ? (n === 4 ? b[i + 3] : 255) : b[i + 2 - k];
    },
  };
}
// Box filter; transparent texels do not bleed their colour into the hair.
function shrink(tga, size) {
  const out = new Float32Array(size * size * 4),
    f = tga.w / size;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let sum = [0, 0, 0],
        plain = [0, 0, 0],
        a = 0;
      for (let j = 0; j < f; j++)
        for (let i = 0; i < f; i++) {
          const u = x * f + i,
            v = y * f + j,
            alpha = tga.at(u, v, 3);
          a += alpha;
          for (let k = 0; k < 3; k++) {
            sum[k] += tga.at(u, v, k) * alpha;
            plain[k] += tga.at(u, v, k);
          }
        }
      const i = (y * size + x) * 4;
      for (let k = 0; k < 3; k++)
        out[i + k] = a ? sum[k] / a : plain[k] / (f * f);
      out[i + 3] = a / (f * f);
    }
  return out;
}
const chroma = (r, g, b) => {
  const l = 0.299 * r + 0.587 * g + 0.114 * b;
  return [(r - l) / (l + 12), (b - l) / (l + 12), l];
};
// Body on the left, head and hair stacked on the right.
const W = 1536,
  H = 1024;
function atlas(prefix, target, work) {
  const pick = (kind) =>
    shrink(
      readTga(join(source, prefix + kind)),
      0 || (kind[1] === "b" ? 1024 : 512),
    );
  const body = pick("_body_color.tga"),
    head = pick("_head_color.tga"),
    hair = pick("_opacity_color.tga");
  // The middle of the face tells the tone of the skin.
  const seen = [];
  for (let i = 0; i < head.length; i += 4) {
    const [r, b, l] = chroma(head[i], head[i + 1], head[i + 2]);
    if (l > 60 && r > 0.1 && b < -0.1) seen.push([r, b, l]);
  }
  const middle = (k) => {
    const list = seen.map((s) => s[k]).sort((a, b) => a - b);
    return list[list.length >> 1];
  };
  const skin = [middle(0), middle(1), middle(2)];
  // Garments are opaque, bare skin is half so: only garments take a dye.
  for (let i = 0; i < body.length; i += 4) {
    const [r, b, l] = chroma(body[i], body[i + 1], body[i + 2]);
    const like =
      Math.hypot(r - skin[0], b - skin[1]) < 0.16 &&
      l > skin[2] * 0.45 &&
      l < skin[2] * 1.5;
    body[i + 3] = like ? 128 : 255;
  }
  const out = Buffer.alloc(W * H * 4);
  const put = (img, size, X, Y) => {
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size * 4; x++)
        out[((Y + y) * W + X) * 4 + x] = Math.round(img[y * size * 4 + x]);
  };
  put(body, 1024, 0, 0);
  put(head, 512, 1024, 0);
  put(hair, 512, 1024, 512);
  const pam = join(work, prefix + ".pam");
  writeFileSync(
    pam,
    Buffer.concat([
      Buffer.from(
        `P7\nWIDTH ${W}\nHEIGHT ${H}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`,
      ),
      out,
    ]),
  );
  for (const [suffix, w] of [
    ["", W],
    ["_s", W / 2],
  ])
    execFileSync("cwebp", [
      ...["-quiet", "-exact", "-m", "6", "-q", "80", "-alpha_q", "70"],
      ...["-resize", String(w), "0", pam, "-o", target + suffix + ".webp"],
    ]);
}

const clips = Object.fromEntries(
  ["f", "m"].map((s) => [
    s,
    {
      walk: load(s + "_walk_neutral_01.max.fbx"),
      idle: load(s + "_idle_breathe_01.max.fbx"),
    },
  ]),
);
const v = () => new T.Vector3();
/** Swings a bone so that its child lies in the given direction of the world. */
function aim(root, name, child, direction) {
  const bone = root.getObjectByName(name),
    tip = root.getObjectByName(child);
  root.updateMatrixWorld(true);
  const now = tip
    .getWorldPosition(v())
    .sub(bone.getWorldPosition(v()))
    .normalize();
  const turn = new T.Quaternion().setFromUnitVectors(
    now,
    v().fromArray(direction).normalize(),
  );
  const world = bone.getWorldQuaternion(new T.Quaternion()).premultiply(turn);
  bone.quaternion.copy(
    bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(world),
  );
}
const poses = {
  walk: [32],
  idle: [20],
  // A parcel in front of the chest.
  hold: [
    20,
    (root) => {
      for (const [s, k] of [
        ["L", 1],
        ["R", -1],
      ]) {
        aim(root, `Bip01_${s}_UpperArm`, `Bip01_${s}_Forearm`, [
          k * 0.22,
          -1,
          0.12,
        ]);
        aim(root, `Bip01_${s}_Forearm`, `Bip01_${s}_Hand`, [
          -k * 0.18,
          0.12,
          1,
        ]);
      }
    },
  ],
  wave: [
    24,
    (root, t) => {
      const swing = 0.42 * Math.sin(t * Math.PI * 4);
      aim(root, "Bip01_R_UpperArm", "Bip01_R_Forearm", [-0.8, 0.12, 0.35]);
      aim(root, "Bip01_R_Forearm", "Bip01_R_Hand", [-0.12 + swing, 1, 0.22]);
      aim(root, "Bip01_R_Hand", "Bip01_R_Finger2", [
        -0.05 + swing * 1.2,
        1,
        0.1,
      ]);
    },
  ],
};

await MeshoptSimplifier.ready;
const target = "public/people";
mkdirSync(target, { recursive: true });
const work = mkdtempSync(join(tmpdir(), "people-"));
const catalog = [];
for (const [name, height] of Object.entries(figures)) {
  const root = load(name + ".fbx");
  root.updateMatrixWorld(true);
  let mesh;
  root.traverse((n) => {
    if (n.isSkinnedMesh) mesh = n;
  });
  const skeleton = mesh.skeleton,
    geo = mesh.geometry;
  const bones = kept.map((n) => skeleton.bones.findIndex((b) => b.name === n));
  if (bones.includes(-1)) throw Error(name + ": kemik eksik");
  // Every other bone (fingers, face) follows its nearest kept ancestor.
  const owner = skeleton.bones.map((b) => {
    for (let p = b; p; p = p.parent)
      if (kept.includes(p.name)) return kept.indexOf(p.name);
    return 0;
  });
  const own = clips[name.includes("Female") ? "f" : "m"];
  const rest = new Map();
  root.traverse((n) => rest.set(n, [n.position.clone(), n.quaternion.clone()]));
  const hips = (o) => o.getObjectByName("Bip01").position.y;
  function pose(clip, t) {
    for (const [n, [p, q]] of rest) {
      n.position.copy(p);
      n.quaternion.copy(q);
    }
    const from = own[clip === "walk" ? "walk" : "idle"],
      anim = from.animations[0];
    const [, change] = poses[clip];
    for (const track of anim.tracks) {
      const [bone, key] = track.name.split(".");
      const node = root.getObjectByName(bone);
      if (!node) continue;
      const value = track.createInterpolant().evaluate(t * anim.duration);
      if (key === "quaternion") node.quaternion.fromArray(value).normalize();
      if (key === "position" && bone === "Bip01")
        node.position.fromArray(value);
    }
    root.updateMatrixWorld(true);
    change?.(root, t);
    root.updateMatrixWorld(true);
  }
  const travel = (() => {
    const track = own.walk.animations[0].tracks.find(
      (t) => t.name === "Bip01.position",
    );
    const n = track.values.length;
    return v()
      .fromArray(track.values, n - 3)
      .sub(v().fromArray(track.values, 0));
  })();

  // Fingers keep the relaxed curl of the first idle frame.
  pose("idle", 0);
  const tall = new T.Box3().setFromObject(mesh, true);
  const scale = height / (tall.max.y - tall.min.y);
  const inverse = skeleton.boneInverses;
  const at = skeleton.bones.map((b, i) =>
    b.matrixWorld.clone().multiply(inverse[i]),
  );
  const fold = at.map((m, i) =>
    at[bones[owner[i]]].clone().invert().multiply(m),
  );
  const count = geo.attributes.position.count;
  const corner = [];
  const p = v(),
    n = v(),
    q = v(),
    sum = v(),
    turn = v();
  const prefix = [mesh.material].flat()[0].name.split("_")[0];
  const kinds = [mesh.material].flat().map((m) => m.name.slice(prefix.length));
  const kindOf = new Array(count).fill("");
  for (const g of geo.groups.length
    ? geo.groups
    : [{ start: 0, count, materialIndex: 0 }])
    kindOf.fill(kinds[g.materialIndex], g.start, g.start + g.count);
  const uv = geo.attributes.uv;
  const clean = (x) =>
    x < -0.001 || x > 1.001
      ? x - Math.floor(x)
      : Math.min(0.999, Math.max(0.001, x));
  for (let i = 0; i < count; i++) {
    if (kindOf[i].includes("glasses")) continue;
    p.fromBufferAttribute(geo.attributes.position, i).applyMatrix4(
      mesh.bindMatrix,
    );
    n.fromBufferAttribute(geo.attributes.normal, i);
    sum.set(0, 0, 0);
    turn.set(0, 0, 0);
    const weights = new Map();
    for (let k = 0; k < 4; k++) {
      const w = geo.attributes.skinWeight.getComponent(i, k),
        b = geo.attributes.skinIndex.getComponent(i, k);
      if (!w) continue;
      sum.addScaledVector(q.copy(p).applyMatrix4(fold[b]), w);
      turn.addScaledVector(q.copy(n).transformDirection(fold[b]), w);
      weights.set(owner[b], (weights.get(owner[b]) ?? 0) + w);
    }
    turn.normalize();
    const total = [...weights.values()].reduce((a, b) => a + b, 0);
    sum.multiplyScalar(1 / total);
    const list = [...weights].sort((a, b) => b[1] - a[1]);
    while (list.length < 4) list.push([0, 0]);
    let U = clean(uv.getX(i)),
      V = clean(uv.getY(i));
    if (kindOf[i].startsWith("_body")) U = U * (2 / 3);
    else {
      U = 2 / 3 + U / 3;
      V = V / 2 + (kindOf[i].startsWith("_head") ? 0.5 : 0);
    }
    corner.push([sum.toArray(), turn.toArray(), [U, V], list]);
  }
  // Weld corners that agree in everything.
  const index = [],
    unique = [],
    seen = new Map();
  for (const c of corner) {
    const key = JSON.stringify([
      c[0].map((x) => Math.round(x * 50)),
      c[1].map((x) => Math.round(x * 12)),
      c[2].map((x) => Math.round(x * 4000)),
    ]);
    if (!seen.has(key)) seen.set(key, unique.push(c) - 1);
    index.push(seen.get(key));
  }
  const flat = new Float32Array(
    unique.flatMap((c) => c[0].map((x) => x * scale)),
  );
  const extra = new Float32Array(unique.flatMap((c) => [...c[1], ...c[2]]));
  const simplify = (triangles, error) =>
    MeshoptSimplifier.simplifyWithAttributes(
      new Uint32Array(index),
      flat,
      3,
      extra,
      5,
      [0.35, 0.35, 0.35, 1.2, 1.2],
      null,
      triangles * 3,
      error,
      [],
    )[0];
  const near = simplify(4200, 0.02),
    far = simplify(900, 0.2);
  // Only keep the points that a level still uses.
  const place = new Map(),
    order = [];
  const renumber = (list) =>
    Uint16Array.from(list, (i) => {
      if (!place.has(i)) place.set(i, order.push(i) - 1);
      return place.get(i);
    });
  const levels = [renumber(far), renumber(near)];

  // Matrices that carry a resting point in metres to each frame.
  const frames = [];
  let floor = Infinity;
  const shrinkBy = new T.Matrix4().makeScale(scale, scale, scale),
    grow = shrinkBy.clone().invert();
  const starts = {};
  for (const [clip, [length]] of Object.entries(poses)) {
    starts[clip] = [frames.length, length];
    for (let f = 0; f < length; f++) {
      pose(clip, f / length);
      const shift = new T.Matrix4();
      if (clip === "walk")
        shift.makeTranslation(
          (-travel.x * f) / length,
          0,
          (-travel.z * f) / length,
        );
      frames.push(
        bones.map((b) =>
          shrinkBy
            .clone()
            .multiply(shift)
            .multiply(skeleton.bones[b].matrixWorld)
            .multiply(inverse[b])
            .multiply(grow),
        ),
      );
    }
  }
  const lowest = (set) => {
    let low = Infinity;
    for (const i of order) {
      const c = unique[i];
      let y = 0;
      for (const [b, w] of c[3])
        if (w)
          y +=
            w * q.fromArray(c[0]).multiplyScalar(scale).applyMatrix4(set[b]).y;
      low = Math.min(low, y / c[3].reduce((a, e) => a + e[1], 0));
    }
    return low;
  };
  floor = lowest(frames[starts.idle[0]]);
  const table = new Uint16Array(frames.length * kept.length * 12);
  frames.forEach((set, f) =>
    set.forEach((m, b) => {
      const e = m.elements;
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 4; c++)
          table[(f * kept.length + b) * 12 + r * 4 + c] =
            T.DataUtils.toHalfFloat(
              e[c * 4 + r] - (r === 1 && c === 3 ? floor : 0),
            );
    }),
  );
  const N = order.length;
  const position = new Uint16Array(N * 4),
    normal = new Int8Array(N * 4),
    tex = new Uint16Array(N * 2),
    joint = new Uint8Array(N * 4),
    weight = new Uint8Array(N * 4);
  order.forEach((i, k) => {
    const c = unique[i];
    c[0].forEach(
      (x, a) => (position[k * 4 + a] = T.DataUtils.toHalfFloat(x * scale)),
    );
    c[1].forEach((x, a) => (normal[k * 4 + a] = Math.round(x * 127)));
    c[2].forEach((x, a) => (tex[k * 2 + a] = Math.round(x * 65535)));
    let left = 255;
    c[3].slice(0, 4).forEach(([b, w], a) => {
      joint[k * 4 + a] = b;
      weight[k * 4 + a] = a === 0 ? 0 : Math.round(w * 255);
      if (a) left -= weight[k * 4 + a];
    });
    weight[k * 4] = left;
  });
  const parts = {
    position,
    normal,
    tex,
    joint,
    weight,
    far: levels[0],
    near: levels[1],
    table,
  };
  let offset = 0;
  const layout = {},
    buffers = [];
  for (const [key, a] of Object.entries(parts)) {
    layout[key] = [offset, a.length];
    const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength);
    const pad = (4 - (b.length % 4)) % 4;
    buffers.push(b, Buffer.alloc(pad));
    offset += b.length + pad;
  }
  const file = name.toLowerCase();
  writeFileSync(join(target, file + ".bin"), Buffer.concat(buffers));
  atlas(prefix, join(target, file), work);
  catalog.push({
    file,
    bones: kept.length,
    // Metres covered by one walk cycle of two steps.
    stride: +(travel.length() * scale).toFixed(4),
    clips: starts,
    layout,
  });
  console.log(
    name,
    prefix,
    "üçgen",
    near.length / 3,
    far.length / 3,
    "nokta",
    N,
    "bayt",
    offset,
    "taban",
    floor.toFixed(3),
    "adım",
    catalog.at(-1).stride,
  );
}
writeFileSync(join(target, "people.json"), JSON.stringify(catalog));
rmSync(work, { recursive: true });
console.log(readdirSync(target).length + " dosya yazıldı");
