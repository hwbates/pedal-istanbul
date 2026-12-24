import * as T from "three";
import type { City, P } from "./world";
import type { Label } from "./houses";
import { Batch } from "./batch";
import { heightAt } from "./terrain.mjs";
import { random } from "./math.mjs";
import { Kit, edges, frame, point, rect, type Frame } from "./masonry";

// The two neighbours of Merdivenli Mektep Sokağı that people remember, modelled
// by eye from openly licensed Wikimedia Commons photographs.
type Building = City["buildings"][number];

// İncir Ağacı Kahvesi: a terrace on a black hoarding of film stills, under a
// yellow lean-to roof. The stills are only suggested by toned blocks.
const DECK = 2.75;
export function incir(b: Building, kit: Kit) {
  const y = b.base,
    top = y + DECK,
    all = edges(b.p),
    front = all[1],
    stair = all[2],
    l = front.l;
  kit.prism("plain", "#1d1c1d", b.p, y, top, "#8b7a68");
  const r = random(b.id);
  if (kit.detail) {
    for (const f of [front, stair]) {
      const cols = Math.round(f.l / 0.62);
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < 4; j++) {
          // The lower left is one large picture behind the lettering.
          if (f === front && j < 2) continue;
          const w = f.l / cols;
          const tone = Math.round(62 + r() * 95);
          const warm = r() < 0.3 ? 26 : 4;
          const color =
            "#" +
            [tone + warm, tone + warm * 0.4, tone]
              .map((v) => Math.round(v).toString(16).padStart(2, "0"))
              .join("");
          const s = (i + 0.5) * w,
            v = y + 0.12 + j * 0.65;
          kit.box(color, f, s, v, 0.02, w - 0.05, 0.6, 0.04);
          kit.box("#26221f", f, s - w * 0.12, v, 0.035, w * 0.3, 0.42, 0.03);
          kit.box(
            "#c9b7a4",
            f,
            s - w * 0.12,
            v + 0.36,
            0.045,
            w * 0.16,
            0.13,
            0.03,
          );
        }
    }
    kit.box("#d8a62b", front, l * 0.17, y + 0.12, 0.03, l * 0.3, 1.24, 0.05);
    kit.box("#4c5a58", front, l * 0.66, y + 0.12, 0.03, l * 0.64, 1.24, 0.05);
    for (const [s, coat, cap] of [
      [0.42, "#b23a35", "#c9423a"],
      [0.54, "#b98d8a", "#d8d2c6"],
    ] as const) {
      kit.box(coat, front, l * s, y + 0.12, 0.05, 0.5, 0.45, 0.05);
      kit.box("#d9a98c", front, l * s, y + 0.55, 0.06, 0.24, 0.26, 0.05);
      kit.box(cap, front, l * s, y + 0.76, 0.07, 0.32, 0.14, 0.05);
    }
  }
  // Parapet with painted rail, chairs and paper lanterns.
  for (const f of [front, stair]) {
    kit.box("#5c4b8a", f, f.l / 2, top, -0.05, f.l, 0.12, 0.14);
    kit.box("#6f9a94", f, f.l / 2, top + 0.62, -0.05, f.l, 0.07, 0.08);
    if (!kit.detail) continue;
    for (let s = 0.1; s < f.l; s += 0.55)
      kit.box("#6f9a94", f, s, top + 0.1, -0.05, 0.05, 0.55, 0.05);
    const colors = ["#c94a7c", "#4f9f6b", "#d9b13a", "#4b7fb5", "#cf6a3a"];
    for (let i = 0, s = 0.45; s < f.l - 0.3; i++, s += 0.8) {
      kit.box(colors[i % 5], f, s, top - 0.28, 0.12, 0.16, 0.24, 0.16);
      kit.box(colors[(i + 2) % 5], f, s, top, -0.75, 0.42, 0.45, 0.42);
      kit.box(colors[(i + 2) % 5], f, s, top + 0.45, -0.94, 0.42, 0.42, 0.06);
    }
  }
  for (const s of [0.1, l / 2, l - 0.1])
    for (const [t, h] of [
      [-0.05, 2.3],
      [-4.2, 3],
    ])
      kit.box("#d9d4c8", front, s, top, t, 0.09, h, 0.09);
  // Roof panes between dark rafters, falling towards the street.
  const roof = (s0: number, s1: number, lift: number, color: string) => {
    const at = (s: number, t: number, h: number): [number, number, number] => {
      const [x, z] = point(front, s, t);
      return [x, top + h + lift, z];
    };
    kit.quad(
      "plain",
      color,
      at(s0, 0.95, 2.13),
      at(s1, 0.95, 2.13),
      at(s1, -4.4, 3.05),
      at(s0, -4.4, 3.05),
    );
  };
  roof(-0.3, l + 0.5, 0.02, "#c9a44a");
  roof(-0.3, l + 0.5, 0.05, "#d9d0bd");
  if (!kit.detail) return;
  for (let i = 0; i <= 6; i++) {
    const s = -0.25 + ((l + 0.7) * i) / 6;
    roof(s - 0.04, s + 0.04, -0.03, "#3a2c4a");
  }
  kit.box("#e3ddcf", front, l / 2 + 0.1, top + 2.03, 0.95, l + 0.8, 0.14, 0.06);
  // The trunk that gives the café its name grows through the roof.
  const [x, z] = point(front, l * 0.62, -2.6);
  kit.lathe(
    "timber",
    "#7a6a58",
    x,
    z,
    [
      [0.24, top],
      [0.19, top + 1.4],
      [0.16, top + 3.6],
    ],
    8,
  );
}
export const cafeLabels = (b: Building): Label[] => {
  const f = edges(b.p)[1];
  return [
    {
      f,
      s: f.l / 2,
      y: b.base + 0.95,
      t: 0.12,
      w: f.l - 0.5,
      h: 0.46,
      text: "İNCİR AĞACI KAHVESİ",
      color: "#2b2a2a",
      letters: "#f4efe4",
    },
  ];
};

// Round-fronted house in the fork of Sancaktar Yokuşu and Akçin Sokağı: a
// narrow cut-away ground floor under two bowed, unglazed storeys.
export function yuvarlak(b: Building, kit: Kit) {
  const front = edges(b.p)[1],
    l = front.l,
    y = b.base,
    Y = [y, y + 3.1, y + 6.7, y + 9.5],
    body = "#c3a596",
    dark = "#6d574c",
    timber = "#80603a";
  const r = l / 2 + 0.22,
    back = -3.72,
    axis = -r + 0.45;
  const [cx, cz] = point(front, l / 2, axis);
  const n = kit.detail ? 18 : 8;
  // Tangent frames around the bow; 0 looks straight at the fork.
  const bow = (a: number, t = 0): Frame => {
    const nx = -front.dz * Math.cos(a) + front.dx * Math.sin(a),
      nz = front.dx * Math.cos(a) + front.dz * Math.sin(a);
    const o: P = [cx + nx * (r + t) - nz, cz + nz * (r + t) + nx];
    return frame(o, [o[0] + nz, o[1] - nx]);
  };
  const plan = (grow: number): P[] => {
    const arc = Array.from({ length: n + 1 }, (_, i): P => {
      const a = Math.PI / 2 - (i * Math.PI) / n,
        R = r + grow;
      return point(front, l / 2 + Math.sin(a) * R, axis + Math.cos(a) * R);
    });
    const p = [
      ...arc,
      point(front, l / 2 - r - grow, back),
      point(front, l / 2 + r + grow, back),
    ];
    const area = p.reduce((sum, [x, z], i) => {
      const [u, v] = p[(i + 1) % p.length];
      return sum + x * v - u * z;
    }, 0);
    return area > 0 ? p.reverse() : p;
  };
  // Ground floor with both corners cut away under the bow.
  const cut: P[] = [
    point(front, 0.1, back),
    point(front, 0.1, -1.9),
    point(front, 1.35, -0.35),
    point(front, l - 1.35, -0.35),
    point(front, l - 0.1, -1.9),
    point(front, l - 0.1, back),
  ];
  kit.prism("smooth", "#b39a8a", cut, b.bottom, Y[1]);
  kit.prism("smooth", body, plan(0), Y[1], Y[3], "#8d8177");
  kit.flat(plan(0), Y[1], "#6b4f3d");
  for (const [v, h, out, color] of [
    [Y[1], 0.14, 0.1, "#a88b7c"],
    [Y[2] - 0.1, 0.16, 0.13, dark],
    [Y[2] + 0.55, 0.08, 0.05, dark],
    [Y[3] - 0.1, 0.14, 0.12, dark],
  ] as const)
    kit.ledge(plan(0), v, h, out, color);
  if (!kit.detail) return;
  for (const a of [-1.02, 0, 1.02]) {
    const f = bow(a),
      s = 1;
    for (const [v, w, h] of [
      [Y[1] + 0.75, 1.05, 2.35],
      [Y[2] + 0.72, 0.98, 1.45],
    ]) {
      kit.box("#191512", f, s, v, 0.01, w, h, 0.08);
      for (const u of [-1, 1])
        kit.box(timber, f, s + (u * w) / 2, v, 0.04, 0.11, h, 0.12);
      kit.box(timber, f, s, v + h - 0.05, 0.04, w + 0.12, 0.11, 0.12);
      kit.box(timber, f, s, v + h * 0.42, 0.04, w, 0.06, 0.06);
      kit.box("#a88b7c", f, s, v - 0.1, 0.07, w + 0.3, 0.1, 0.2);
      if (h > 2)
        kit.box("#a88b7c", f, s, v + h + 0.08, 0.05, w + 0.2, 0.12, 0.12);
    }
  }
  const faces = edges(cut);
  const door = faces[2];
  kit.box("#2a211c", door, door.l / 2, y, 0.03, 0.95, 2.2, 0.08);
  for (const u of [-1, 1])
    kit.box(timber, door, door.l / 2 + u * 0.52, y, 0.06, 0.1, 2.25, 0.12);
  kit.box(timber, door, door.l / 2, y + 2.2, 0.06, 1.14, 0.1, 0.12);
  for (const f of [faces[1], faces[3]]) {
    kit.box("#2a211c", f, f.l / 2, y + 0.75, 0.03, 0.8, 1.5, 0.08);
    kit.box("#8a7768", f, f.l / 2, y + 0.62, 0.07, 1.05, 0.12, 0.18);
    // Bare brick where the plaster has fallen.
    kit.box("#8d5a48", f, f.l * 0.16, y + 0.1, 0.012, 0.42, 0.9, 0.03, "brick");
  }
  // Timber brackets carry the bow over the cut corners.
  for (const s of [0.55, l - 0.55])
    for (let i = 0; i < 4; i++)
      kit.box(
        "#6b4f3d",
        front,
        s,
        Y[1] - 0.16 - i * 0.16,
        -1.25 + i * -0.14,
        0.16,
        0.16,
        1.5 - i * 0.34,
      );
}

// Pennants and lanterns between the café and the wall across the steps.
export function bunting(scene: T.Scene, city: City) {
  const cafe = city.buildings.find((b) => b.landmark?.kind === "incir");
  if (!cafe) return;
  const batch = new Batch();
  const kit = new Kit((_, color) => [batch, new T.Color(color)], true);
  const front = edges(cafe.p)[1],
    from = point(front, front.l, 0.9),
    to: P = [163.4, -69.8];
  const f = frame(from, to),
    a = cafe.base + DECK + 2.1,
    b = heightAt(city.terrain, ...to) + 2.6;
  const sag = (s: number) => {
    const u = s / f.l;
    return a + (b - a) * u - 1.1 * u * (1 - u);
  };
  const n = 14,
    colors = ["#c9302c", "#c9302c", "#e8e4d8", "#c9302c"],
    lanterns = ["#4b7fb5", "#d9b13a", "#4f9f6b", "#c94a7c"];
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) * f.l) / n,
      y = sag(s),
      w = f.l / n;
    const at = (s: number, h: number): [number, number, number] => {
      const [x, z] = point(f, s);
      return [x, sag(s) + h, z];
    };
    const [s0, s1] = [s - w / 2, s + w / 2];
    kit.quad(
      "plain",
      "#33302d",
      at(s0, 0),
      at(s1, 0),
      at(s1, 0.02),
      at(s0, 0.02),
    );
    if (i % 3 === 1) {
      kit.box("#33302d", f, s, y - 0.3, 0, 0.015, 0.3, 0.015);
      kit.box(lanterns[i % 4], f, s, y - 0.52, 0, 0.17, 0.24, 0.17);
    } else {
      const p = rect(f, s - 0.2, s + 0.2, -0.01, 0.01);
      kit.prism("plain", colors[i % 4], p, y - 0.3, y);
    }
  }
  scene.add(
    batch.mesh(
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    ),
  );
}
