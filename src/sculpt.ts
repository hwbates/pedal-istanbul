/**
 * The body of a cat as a few soft capsules, melted into one skin. Pure
 * arithmetic, so that a worker can do it while the street is already there.
 */
export type V = [number, number, number];
// name, parent, pivot
export const skeleton: [string, string, V][] = [
  ["hips", "", [0, 0.235, -0.12]],
  ["chest", "hips", [0, 0.235, 0.02]],
  ["neck", "chest", [0, 0.262, 0.15]],
  ["head", "neck", [0, 0.312, 0.205]],
  ...[1, 2, 3, 4, 5].map((i): [string, string, V] => [
    "tail" + i,
    i > 1 ? "tail" + (i - 1) : "hips",
    [0, 0.252, -0.195 - (i - 1) * 0.062],
  ]),
  ...(["L", "R"] as const).flatMap((s): [string, string, V][] => {
    const k = s === "L" ? 1 : -1;
    return [
      ["arm" + s, "chest", [k * 0.04, 0.225, 0.11]],
      ["fore" + s, "arm" + s, [k * 0.045, 0.133, 0.078]],
      ["paw" + s, "fore" + s, [k * 0.044, 0.036, 0.112]],
      ["thigh" + s, "hips", [k * 0.044, 0.21, -0.135]],
      ["shin" + s, "thigh" + s, [k * 0.052, 0.128, -0.092]],
      ["foot" + s, "shin" + s, [k * 0.049, 0.07, -0.172]],
      ["toe" + s, "foot" + s, [k * 0.048, 0.018, -0.15]],
    ];
  }),
];
const bone = (name: string) => skeleton.findIndex(([n]) => n === name);

// from, to, radii, how flat across x, bone
type Limb = [V, V, number, number, number, number];
const limbs: Limb[] = [
  // Haunches, a waist, a deep chest.
  [[0, 0.224, -0.155], [0, 0.224, -0.1], 0.062, 0.064, 0.86, bone("hips")],
  [[0, 0.224, -0.1], [0, 0.224, -0.03], 0.062, 0.06, 0.86, bone("hips")],
  [[0, 0.222, -0.03], [0, 0.217, 0.06], 0.061, 0.071, 0.82, bone("chest")],
  [[0, 0.217, 0.06], [0, 0.224, 0.125], 0.071, 0.064, 0.8, bone("chest")],
  [[0, 0.243, 0.135], [0, 0.302, 0.205], 0.055, 0.042, 0.95, bone("neck")],
  // Skull, cheeks, bridge of the nose, muzzle and chin.
  [[0, 0.333, 0.215], [0, 0.331, 0.236], 0.05, 0.049, 1.1, bone("head")],
  [[0, 0.338, 0.268], [0, 0.32, 0.29], 0.017, 0.0105, 1.1, bone("head")],
  [[0, 0.299, 0.262], [0, 0.297, 0.279], 0.02, 0.0125, 1.05, bone("head")],
  ...[1, 2, 3, 4, 5].map((i): Limb => [
    [0, 0.252, -0.19 - (i - 1) * 0.062],
    [0, 0.252, -0.19 - i * 0.062],
    0.0185 - i * 0.0011,
    0.0174 - i * 0.0011,
    1,
    bone("tail" + i),
  ]),
  ...(["L", "R"] as const).flatMap((s): Limb[] => {
    const k = s === "L" ? 1 : -1;
    const at = (x: number, y: number, z: number): V => [k * x, y, z];
    const b = (n: string) => bone(n + s);
    return [
      [
        at(0.0095, 0.3075, 0.277),
        at(0.011, 0.3065, 0.287),
        0.0155,
        0.0135,
        1,
        3,
      ],
      [at(0.033, 0.316, 0.232), at(0.03, 0.314, 0.248), 0.027, 0.024, 1, 3],
      [at(0.012, 0.352, 0.272), at(0.037, 0.35, 0.257), 0.0085, 0.0075, 1, 3],
      [at(0.031, 0.36, 0.222), at(0.043, 0.405, 0.217), 0.027, 0.006, 1, 3],
      [
        at(0.036, 0.228, 0.1),
        at(0.045, 0.133, 0.078),
        0.041,
        0.024,
        0.85,
        b("arm"),
      ],
      [
        at(0.045, 0.133, 0.078),
        at(0.044, 0.042, 0.11),
        0.0225,
        0.0135,
        1,
        b("fore"),
      ],
      [
        at(0.044, 0.024, 0.114),
        at(0.044, 0.0165, 0.132),
        0.0155,
        0.0165,
        1.12,
        b("paw"),
      ],
      [
        at(0.04, 0.202, -0.135),
        at(0.052, 0.134, -0.094),
        0.053,
        0.03,
        0.9,
        b("thigh"),
      ],
      [
        at(0.052, 0.128, -0.092),
        at(0.049, 0.072, -0.172),
        0.027,
        0.0135,
        1,
        b("shin"),
      ],
      [
        at(0.049, 0.07, -0.172),
        at(0.048, 0.022, -0.152),
        0.0135,
        0.0135,
        1,
        b("foot"),
      ],
      [
        at(0.048, 0.0165, -0.15),
        at(0.048, 0.0155, -0.122),
        0.0155,
        0.016,
        1.12,
        b("toe"),
      ],
    ];
  }),
];
/**
 * A foreleg as its owner sees it: the wrist in the middle, toes ahead (+z) and
 * the leg behind. Bone 0 is the leg, bone 1 the paw.
 */
const paw: Limb[] = [
  [[0, 0, -0.25], [0, 0, -0.1], 0.029, 0.0235, 1, 0],
  [[0, 0, -0.1], [0, 0, -0.008], 0.0235, 0.0165, 1, 0],
  [[0, -0.005, 0.002], [0, -0.0125, 0.022], 0.0165, 0.0165, 1.12, 1],
  ...[-1.5, -0.5, 0.5, 1.5].map((i): Limb => [
    [i * 0.0085, -0.0125, 0.026],
    [i * 0.0103, -0.0185, 0.0435 - Math.abs(i) * 0.0035],
    0.0092,
    0.0083,
    1,
    1,
  ]),
];
type Body = {
  limbs: Limb[];
  from: V;
  size: V;
  soft: (y: number, z: number) => number;
};
const whole: Body = {
  limbs,
  from: [-0.115, -0.014, -0.54],
  size: [0.23, 0.45, 0.88],
  // The face keeps its features.
  soft: (y, z) => (z > 0.25 && y > 0.27 ? 0.009 : 0.016),
};
const foreleg: Body = {
  limbs: paw,
  from: [-0.04, -0.045, -0.29],
  size: [0.08, 0.085, 0.36],
  soft: (_, z) => (z > 0.03 ? 0.0022 : 0.007),
};

function reach([a, b, r, q, flat]: Limb, x: number, y: number, z: number) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2];
  const px = (x - a[0]) / flat,
    py = y - a[1],
    pz = z - a[2];
  const t = Math.min(
    1,
    Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)),
  );
  return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (r + (q - r) * t);
}
function skin(body: Body, x: number, y: number, z: number) {
  let d = 1;
  const soft = body.soft(y, z);
  for (const limb of body.limbs) {
    const e = reach(limb, x, y, z);
    // Smooth minimum: neighbours melt together over a centimetre or so.
    const h = Math.max(0, soft - Math.abs(d - e)) / soft;
    d = Math.min(d, e) - (h * h * soft) / 4;
  }
  return d;
}

/** Surface nets: one vertex in every cell that the skin passes through. */
export function sculpt(s: number, mine = false) {
  const body = mine ? foreleg : whole;
  const from = body.from,
    [nx, ny, nz] = body.size.map((l) => Math.ceil(l / s));
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const field = new Float32Array(nx * ny * nz).fill(1);
  const B = 5;
  for (let k = 0; k < nz; k += B)
    for (let j = 0; j < ny; j += B)
      for (let i = 0; i < nx; i += B) {
        const mid = skin(
          body,
          from[0] + (i + B / 2) * s,
          from[1] + (j + B / 2) * s,
          from[2] + (k + B / 2) * s,
        );
        // Blocks that the skin cannot reach keep their sign.
        const skip = Math.abs(mid) > B * s * 1.3;
        for (let w = k; w < Math.min(nz, k + B); w++)
          for (let v = j; v < Math.min(ny, j + B); v++)
            for (let u = i; u < Math.min(nx, i + B); u++)
              field[at(u, v, w)] = skip
                ? mid
                : skin(body, from[0] + u * s, from[1] + v * s, from[2] + w * s);
      }
  const id = new Int32Array(field.length).fill(-1),
    xyz: number[] = [],
    index: number[] = [];
  const corner = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [
    c & 1,
    (c >> 1) & 1,
    c >> 2,
  ]);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const v = corner.map(([a, b, c]) => field[at(i + a, j + b, k + c)]);
        const inner = v.filter((e) => e < 0).length;
        if (!inner || inner === 8) continue;
        const sum = [0, 0, 0];
        let n = 0;
        for (let a = 0; a < 8; a++)
          for (const bit of [1, 2, 4]) {
            const b = a | bit;
            if (b === a || v[a] < 0 === v[b] < 0) continue;
            const t = v[a] / (v[a] - v[b]);
            for (let q = 0; q < 3; q++)
              sum[q] += corner[a][q] + (corner[b][q] - corner[a][q]) * t;
            n++;
          }
        id[at(i, j, k)] = xyz.length / 3;
        [i, j, k].forEach((c, q) => xyz.push(from[q] + (c + sum[q] / n) * s));
      }
  const axes = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++)
        for (let q = 0; q < 3; q++) {
          const [a, b, c] = axes[q];
          const here = field[at(i, j, k)] < 0;
          if (here === field[at(i + a, j + b, k + c)] < 0) continue;
          const [u, v] = [axes[(q + 1) % 3], axes[(q + 2) % 3]];
          const cell = (m: number, n: number) =>
            id[
              at(
                i - m * u[0] - n * v[0],
                j - m * u[1] - n * v[1],
                k - m * u[2] - n * v[2],
              )
            ];
          const ring = [cell(0, 0), cell(1, 0), cell(1, 1), cell(0, 1)];
          if (!here) ring.reverse();
          index.push(ring[0], ring[1], ring[2], ring[0], ring[2], ring[3]);
        }
  const count = xyz.length / 3,
    normal = new Float32Array(count * 3),
    joints = new Uint16Array(count * 4),
    weights = new Float32Array(count * 4);
  const e = 0.002;
  for (let i = 0; i < count; i++) {
    const [x, y, z] = xyz.slice(i * 3, i * 3 + 3);
    const g = [
      skin(body, x + e, y, z) - skin(body, x - e, y, z),
      skin(body, x, y + e, z) - skin(body, x, y - e, z),
      skin(body, x, y, z + e) - skin(body, x, y, z - e),
    ];
    const size = Math.hypot(...g);
    g.forEach((v, q) => (normal[i * 3 + q] = v / size));
    const near = new Map<number, number>();
    for (const limb of body.limbs) {
      const d = reach(limb, x, y, z);
      near.set(limb[5], Math.min(near.get(limb[5]) ?? 1, d));
    }
    const best = [...near].sort((a, b) => a[1] - b[1]).slice(0, 4);
    const w = best.map(([, d]) => Math.exp(-(d - best[0][1]) / 0.009));
    const total = w.reduce((a, b) => a + b);
    best.forEach(([b], q) => {
      joints[i * 4 + q] = b;
      weights[i * 4 + q] = w[q] / total;
    });
  }
  return {
    position: Float32Array.from(xyz),
    normal,
    joints,
    weights,
    index: Uint16Array.from(index),
  };
}
export type Skin = ReturnType<typeof sculpt>;
