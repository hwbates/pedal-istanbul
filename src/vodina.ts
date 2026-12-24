import * as T from "three";
import type { City, P } from "./world";
import { cafeLabels } from "./mektep";
import { houseLabels, type Label } from "./houses";
import {
  Kit,
  centre,
  edges,
  frame,
  ngon,
  point,
  rect,
  type Frame,
} from "./masonry";

// One-off buildings along Vodina Caddesi, modelled by eye from openly licensed
// Wikimedia Commons photographs. Heights and ornament are estimates.
type Building = City["buildings"][number];
const TAHTA = 331063883,
  KOSE = 1332155139;

// Tahta Minare Camii: low white hall on a stone course, three tall grilled
// windows on the street and a stout brick minaret.
export function tahta(b: Building, kit: Kit) {
  const y = b.base,
    H = 5.2,
    white = "#dedfda",
    pale = "#b9ae99",
    iron = "#4b2f27";
  const all = edges(b.p),
    [end, street, portal] = all;
  kit.prism("stone", "#aea18b", b.p, y, y + 1.75);
  kit.prism("smooth", white, b.p, y + 1.75, y + H);
  kit.roof(b.p, y + H, 2.2, 0.6, "#8a4b38", 1);
  const window = (f: Frame, s: number) => {
    kit.arch(f, s, y + 0.8, 1.45, 3.3, {
      trim: pale,
      bars: iron,
      band: 0.3,
      proud: 0.1,
      glass: "#20262b",
    });
    if (!kit.detail) return;
    kit.box(pale, f, s, y + 0.56, 0.1, 2.15, 0.24, 0.22);
    kit.box(pale, f, s, y + 4.06, 0.09, 0.32, 0.42, 0.2);
    // Wrought scrolls between the bars.
    for (let i = 0; i < 6; i++)
      for (const u of [-0.36, 0.36])
        kit.round(f, s + u, y + 1.15 + i * 0.42, 0.13, iron, 0.03);
  };
  for (const s of [3.3, 7.1, 10.9]) window(street, s);
  window(end, end.l - 1);
  window(end, end.l - 6.4);
  if (kit.detail) {
    // Stone gate at the narrow end.
    const g = portal,
      s = g.l / 2;
    kit.box("#a39782", g, s, y - 0.3, 0.2, g.l + 0.5, 4.2, 0.5, "stone");
    kit.box(pale, g, s, y + 3.9, 0.28, g.l + 0.8, 0.22, 0.76);
    kit.box("#d2c9b6", g, s, y + 3.15, 0.46, 1.5, 0.48, 0.06);
    kit.arch(g, s, y, 1.35, 2.75, {
      trim: pale,
      glass: "#86685c",
      band: 0.18,
      t: 0.45,
      proud: 0.07,
    });
    for (const s of [0.35, 12.9]) {
      kit.box("#c9c9c4", street, s, y + 0.2, 0.09, 0.1, H - 0.4, 0.1);
      kit.box("#4a3026", street, s, y, 0.09, 0.12, 1.1, 0.12);
    }
  }
  const [x, z] = point(street, street.l - 3.4, -2.5),
    n = kit.detail ? 20 : 8,
    brick = "#93705c",
    top = y + 14.6;
  kit.lathe(
    "brick",
    brick,
    x,
    z,
    [
      [1.18, y + H],
      [1.16, y + 7],
      [1.05, top],
    ],
    n,
  );
  for (const [v, r] of [
    [y + 7.2, 1.24],
    [top - 0.3, 1.14],
  ])
    kit.lathe(
      "plain",
      "#b59a84",
      x,
      z,
      [
        [r - 0.1, v],
        [r, v + 0.06],
        [r, v + 0.18],
        [r - 0.1, v + 0.24],
      ],
      n,
    );
  // Stepped brick corbels under the stone parapet.
  const steps: [number, number][] = [];
  for (let i = 0; i < 7; i++) {
    const r = 1.08 + 0.52 * (i / 6) ** 1.5;
    steps.push([r, top + i * 0.23], [r, top + i * 0.23 + 0.16]);
  }
  kit.lathe("brick", "#7f5a49", x, z, steps, n);
  const floor = top + 1.56,
    ring = ngon(x, z, 1.74, 12);
  kit.prism("smooth", "#cbc7bc", ring, floor, floor + 1.15, "#8d8a82");
  kit.ledge(ring, floor + 1.05, 0.12, 0.06, "#d8d4ca");
  for (const e of edges(ring)) {
    kit.round(e, e.l / 2, floor + 0.55, 0.26, "#a8a499");
    kit.box("#d8d4ca", e, 0, floor, 0.02, 0.13, 1.1, 0.12);
  }
  kit.lathe(
    "brick",
    brick,
    x,
    z,
    [
      [0.86, floor + 1.1],
      [0.82, floor + 3.35],
    ],
    n,
  );
  const cap = floor + 3.35;
  kit.lathe(
    "plain",
    "#7d4136",
    x,
    z,
    [
      [0.98, cap - 0.05],
      [0.98, cap + 0.1],
      [0.42, cap + 0.3],
      [0.62, cap + 0.6],
      [0.24, cap + 0.95],
      [0.44, cap + 1.35],
      [0.42, cap + 1.65],
      [0.14, cap + 2.1],
      [0.28, cap + 2.3],
      [0.06, cap + 2.6],
    ],
    n,
  );
  kit.finial(x, z, cap + 2.4, 0.7, "#7d4136");
  fountain(b, kit);
}

// Halil Ağa Çeşmesi projects from the end wall of the mosque.
const basin = (b: Building) => {
  const f = edges(b.p)[0];
  return frame(point(f, f.l - 2, 3.1), point(f, f.l - 2, 0));
};
function crescent(kit: Kit, f: Frame, s: number, y: number, side: number) {
  const at = (
    r: number,
    i: number,
    shift: number,
  ): [number, number, number] => {
    const a = 0.7 + (i * (2 * Math.PI - 1.4)) / 12,
      [x, z] = point(f, s - side * (shift + r * Math.cos(a)), 0.06);
    return [x, y + r * Math.sin(a), z];
  };
  for (let i = 0; i < 12; i++)
    kit.quad(
      "plain",
      "#d8b45a",
      at(0.13, i, 0),
      at(0.13, i + 1, 0),
      at(0.1, i + 1, 0.035),
      at(0.1, i, 0.035),
    );
}
function fountain(b: Building, kit: Kit) {
  const f = basin(b),
    y = b.base,
    lime = "#cfc6b3",
    m = f.l / 2 - 0.05;
  kit.prism("stone", lime, rect(f, 0.1, f.l, -0.9, 0), b.bottom, y + 2.95);
  if (!kit.detail) return;
  kit.box(lime, f, m, y + 2.95, -0.45, f.l + 0.05, 0.14, 1.15);
  kit.box("#ddd5c4", f, m, y + 3.09, -0.45, f.l + 0.2, 0.16, 1.35);
  for (const s of [0.3, m, f.l - 0.3])
    kit.dome(...point(f, s, -0.3), y + 3.42, 0.17, 0.17, "#ddd5c4");
  for (const s of [0.3, m, f.l - 0.3])
    kit.box("#ddd5c4", f, s, y + 3.24, -0.3, 0.3, 0.2, 0.3);
  // Red inscription panel with gilded border, crescents and script strokes.
  kit.box("#b8923f", f, m, y + 2.32, 0.02, 2.66, 0.44, 0.04);
  kit.box("#7c2622", f, m, y + 2.345, 0.03, 2.6, 0.39, 0.04);
  for (const side of [-1, 1]) {
    crescent(kit, f, m + side * 1.08, y + 2.54, side);
    kit.box("#d8b45a", f, m + side * 0.86, y + 2.5, 0.055, 0.07, 0.07, 0.02);
  }
  for (let i = 0; i < 26; i++) {
    const s = m - 0.7 + (i % 13) * 0.115,
      v = y + (i < 13 ? 2.58 : 2.41);
    kit.box(
      "#d8b45a",
      f,
      s,
      v,
      0.055,
      i % 3 ? 0.08 : 0.025,
      i % 3 ? 0.022 : 0.1,
      0.02,
    );
  }
  // Carved vase, niche with its tap, and the marble trough between two ledges.
  kit.box("#bdb39f", f, m, y + 1.92, 0.04, 0.16, 0.2, 0.1);
  kit.box("#bdb39f", f, m, y + 2.1, 0.04, 0.3, 0.14, 0.08);
  kit.box("#aba595", f, m, y + 1.35, 0.06, 0.62, 0.1, 0.14);
  kit.box("#b9b5aa", f, m, y + 0.62, 0.02, 0.5, 0.73, 0.06);
  kit.box("#9c7a3a", f, m, y + 0.86, 0.12, 0.05, 0.08, 0.2);
  kit.box("#c9c8c4", f, m, y - 0.2, 0.3, 1.5, 0.72, 0.6);
  kit.box("#5e6a6c", f, m, y + 0.525, 0.28, 1.3, 0.01, 0.42);
  for (const side of [-1, 1]) {
    kit.box(lime, f, m + side * 1.08, y - 0.2, 0.28, 0.66, 0.78, 0.56, "stone");
    kit.box("#bcbab4", f, m + side * 1.08, y + 0.58, 0.3, 0.74, 0.08, 0.66);
  }
}
// The bicycle cannot ride through the fountain.
export const fountainEdges = (city: City): [P, P][] =>
  city.buildings
    .filter((b) => b.id === TAHTA)
    .flatMap((b) => {
      const p = rect(basin(b), 0, 3.1, -0.9, 0.6);
      return p.map((a, i): [P, P] => [a, p[(i + 1) % p.length]]);
    });

// Tahta Minare Hamamı behind its street houses. Only the front was
// photographed, so the hall stays plain.
export function hamam(b: Building, kit: Kit) {
  const c = centre(b.p),
    y = b.base,
    H = 4.9,
    lead = "#858f97";
  kit.courses(b.p, y, y + H, "#a06a55", "#c4b7a1");
  kit.flat(b.p, y + H, lead);
  // Small high lights, as usual on bath walls.
  edges(b.p).forEach((f, i) => {
    if (!b.faces[i]) return;
    const n = Math.floor(f.l / 3);
    for (let j = 0; j < n; j++)
      kit.arch(f, ((j + 0.5) * f.l) / n, y + 2.9, 0.62, 1.05, {
        trim: "#cfc4ae",
        bars: "#3b3f40",
        band: 0.13,
      });
  });
  kit.ledge(b.p, y + H - 0.2, 0.22, 0.2, "#c4baa6");
  const r = c.r * 0.82,
    ring = ngon(c.x, c.z, r, 8, Math.PI / 8);
  kit.prism("stone", "#a99c86", ring, y + H, y + H + 0.9, lead);
  kit.ledge(ring, y + H + 0.8, 0.14, 0.12, "#c4baa6");
  kit.dome(c.x, c.z, y + H + 0.9, r * 0.97, r * 0.62, lead);
  if (!kit.detail) return;
  // Bulls' eye lights scattered over the dome.
  for (const [k, n] of [
    [0.4, 6],
    [0.72, 10],
  ])
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n,
        q = r * 0.97 * k;
      kit.dome(
        c.x + q * Math.cos(a),
        c.z + q * Math.sin(a),
        y + H + 0.86 + r * 0.62 * Math.sqrt(1 - k * k),
        0.17,
        0.16,
        "#9fb0ae",
      );
    }
}

// Vodina 14, on the corner of Akçin Sokağı: shops, a tall main floor with an
// arcaded porch, then two storeys leaning out around the corner.
const corner = (b: Building) => {
  const all = edges(b.p);
  return { side: all[0], front: all[3] };
};
const boards = (b: Building) => {
  const { side, front } = corner(b),
    l = front.l;
  return [
    { f: side, s: 3.9, w: 4.2 },
    { f: front, s: l - 3.6, w: 4 },
    { f: front, s: l - 8.2, w: 2.6 },
  ];
};
export function kose(b: Building, kit: Kit) {
  const { side, front } = corner(b),
    l = front.l,
    body = "#cfc096",
    trim = "#bfae83",
    teal = "#2c6470",
    y = b.base,
    Y = [y, y + 3.15, y + 6.7, y + 10.1, y + 13.4];
  const look = { trim, bars: teal, glass: "#26343c", band: 0.17, proud: 0.1 };
  kit.prism("smooth", body, b.p, b.bottom, Y[2]);
  const plan: P[] = [
    point(front, 1.3),
    point(front, 1.9, 0.95),
    point(front, l - 1.2, 0.95),
    point(side, 1.2, 0.95),
    point(side, 7.2, 0.95),
    point(side, 7.8),
  ];
  kit.prism("smooth", body, b.p, Y[2], Y[4], "#8d8677");
  kit.prism("smooth", body, plan, Y[2] - 0.2, Y[4], "#8d8677");
  kit.flat(plan, Y[2] - 0.2, "#a2946f");
  for (const [v, h, out] of [
    [Y[2] - 0.2, 0.26, 0.14],
    [Y[3] - 0.5, 0.18, 0.12],
    [Y[4] - 0.55, 0.2, 0.18],
    [Y[4] - 0.25, 0.3, 0.42],
  ]) {
    kit.ledge(b.p, v, h, out, trim);
    kit.ledge(plan, v, h, out, trim);
  }
  if (!kit.detail) return;
  kit.ledge(b.p, Y[1] - 0.06, 0.2, 0.16, trim);
  const window = (f: Frame, s: number, v: number, w: number, h: number) => {
    kit.arch(f, s, v, w, h, look);
    kit.box(trim, f, s, v - 0.14, 0.1, w + 0.5, 0.13, 0.22);
    for (const u of [-1, 1])
      kit.box(trim, f, s + u * (w / 2 + 0.1), v - 0.36, 0.08, 0.14, 0.24, 0.16);
  };
  // Two rows of round-headed windows; one more beyond the overhang.
  const faces = edges(plan);
  for (const j of [2, 3]) {
    const v = Y[j] + 0.72,
      h = j === 2 ? 2.1 : 1.85;
    const row = (f: Frame, n: number) => {
      for (let i = 0; i < n; i++)
        window(f, (f.l * (i + 0.5)) / n, v, Math.min(0.95, f.l * 0.6), h);
    };
    row(faces[1], 4);
    row(faces[2], 1);
    row(faces[3], 3);
    window(side, 9.9, v, 1.05, h);
  }
  // Main floor.
  window(side, 3.6, Y[1] + 0.95, 1.2, 2.05);
  for (const s of [l - 2.4, l - 5, l - 8.4])
    window(front, s, Y[1] + 0.95, s < l - 8 ? 0.85 : 1.1, s < l - 8 ? 1.6 : 2);
  for (const [f, list] of [
    [side, [0.2, 2.3, 5, 6.9]],
    [front, [l - 0.2, l - 3.7, l - 6.4, l - 10.2, 0.2]],
  ] as const)
    for (const s of list)
      kit.box(trim, f, s, b.bottom, 0.07, 0.36, Y[2] - b.bottom - 0.3, 0.14);
  // Scrolled brackets carry the overhang.
  for (const [f, list] of [
    [side, [0.6, 2.4, 4.9, 7]],
    [front, [l - 0.6, l - 3.7, l - 6.3, 2.1]],
  ] as const)
    for (const s of list)
      for (let i = 0; i < 4; i++)
        kit.box(
          trim,
          f,
          s,
          Y[2] - 0.38 - i * 0.18,
          0.46 * (1 - i * 0.24),
          0.24,
          0.18,
          0.92 * (1 - i * 0.24),
        );
  // Porch: two dark arches on slim columns over a pierced balustrade.
  for (const s of [8.35, 10.05]) {
    kit.arch(side, s, Y[0] + 1.35, 1.36, 4.75, {
      trim,
      glass: "#1b1c1c",
      band: 0.17,
      proud: 0.14,
      t: 0.05,
    });
    kit.box(trim, side, s, Y[0] + 1.05, 0.12, 1.7, 0.2, 0.26);
    kit.box("#a89a75", side, s, Y[0] + 0.3, 0.08, 1.4, 0.72, 0.1);
    for (const u of [-0.42, 0, 0.42])
      kit.round(side, s + u, Y[0] + 0.66, 0.13, trim, 0.1);
  }
  for (const s of [7.5, 9.2, 10.9])
    kit.box(trim, side, s, b.bottom, 0.12, 0.22, Y[0] + 5.45 - b.bottom, 0.22);
  // Shop windows under black boards.
  for (const { f, s, w } of boards(b)) {
    kit.box("#191a1a", f, s, Y[1] - 0.86, 0.12, w, 0.7, 0.22);
    kit.box("#202324", f, s, Y[0] - 0.1, 0.05, w, Y[1] - 0.86 - Y[0], 0.08);
    const n = Math.round(w / 1.3);
    for (let i = 0; i < n; i++) {
      const m = s - w / 2 + ((i + 0.5) * w) / n;
      kit.box("#7d6a48", f, m, Y[0] + 0.35, 0.1, w / n - 0.16, 1.7, 0.02);
      kit.box("#c3a56c", f, m, Y[0] + 1.75, 0.115, w / n - 0.16, 0.16, 0.01);
      kit.box("#8f4a3a", f, m - 0.2, Y[0] + 0.5, 0.115, 0.22, 0.75, 0.01);
      kit.box("#d9cfb8", f, m + 0.16, Y[0] + 0.5, 0.115, 0.2, 0.55, 0.01);
    }
  }
  kit.box("#a02a26", side, 0.75, Y[0] + 2.1, 0.09, 0.3, 0.2, 0.04);
  // Pergola on the roof terrace.
  for (let i = 0; i < 5; i++)
    kit.box("#5a3a2c", side, 5.4 + i * 0.7, Y[4] + 2.2, -1.9, 0.1, 0.14, 3.4);
  for (const s of [5.4, 8.2])
    for (const t of [-0.6, -3.2])
      kit.box("#5a3a2c", side, s, Y[4], t, 0.12, 2.2, 0.12);
}
const cornerLabels = (b: Building): Label[] =>
  boards(b).map(({ f, s, w }) => ({
    f,
    s,
    y: b.base + 3.15 - 0.51,
    t: 0.245,
    w: w - 0.1,
    h: 0.6,
    text: "LIKE STORE",
    color: "#191a1a",
    letters: "#f1efe9",
  }));

// All lettering shares one canvas, so the whole street costs one draw call.
export function labels(scene: T.Scene, city: City) {
  const list = city.buildings.flatMap((b) =>
    b.landmark?.kind === "house"
      ? houseLabels(b)
      : b.id === KOSE && b.landmark?.kind === "kose"
        ? cornerLabels(b)
        : b.landmark?.kind === "incir"
          ? cafeLabels(b)
          : [],
  );
  if (!list.length) return;
  const row = 96,
    width = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = row * list.length;
  const g = canvas.getContext("2d")!;
  const xyz: number[] = [],
    uv: number[] = [],
    normal: number[] = [];
  list.forEach((o, i) => {
    // Keep the letters in proportion on boards of every length.
    const span = Math.min(width, (row * o.w) / o.h);
    g.fillStyle = o.color;
    g.fillRect(0, i * row, width, row);
    g.fillStyle = o.letters;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold 58px Georgia,serif";
    g.fillText(o.text, span / 2, (i + 0.53) * row, span - 36);
    const at = (u: number, v: number) => {
      const [x, z] = point(o.f, o.s + (u - 0.5) * o.w, o.t);
      xyz.push(x, o.y + (v - 0.5) * o.h, z);
      uv.push((u * span) / width, 1 - (i + 1 - v) / list.length);
      normal.push(-o.f.dz, 0, o.f.dx);
    };
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ])
      at(u, v);
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  scene.add(
    new T.Mesh(
      geometry,
      new T.MeshLambertMaterial({ map, side: T.DoubleSide }),
    ),
  );
}
