import * as T from "three";
import type { City, P } from "./world";
import type { Batch } from "./batch";
import {
  Kit,
  centre,
  edges,
  frame,
  grow,
  ngon,
  point,
  rect,
  type Frame,
  type Role,
} from "./masonry";

import { house, type HouseLook } from "./houses";
import { hamam, kose, tahta } from "./vodina";
import { incir, yuvarlak } from "./mektep";

// Modelled by eye from openly licensed Wikimedia Commons photographs. The
// footprints come from OpenStreetMap; heights and ornament are estimates.
type Building = City["buildings"][number];
type Look = NonNullable<Building["landmark"]>;
const lead = "#858f97",
  rib = "#7a858e",
  tile = "#a2523a",
  gold = "#d0a13c";
const turn = (a: Frame, b: Frame) => a.dx * b.dz - a.dz * b.dx;
const middle = (f: Frame): P => point(f, f.l / 2);

// Tint textured surfaces so that they average to the requested colour. The
// scans are not neutral, unlike the plaster and timber ones.
const average: Partial<Record<Role, T.Color>> = {
  brick: new T.Color("#6a544b"),
  stone: new T.Color("#867661"),
};
export function detailed(batches: Batch[]) {
  const index = {
    plain: 3,
    brick: 1,
    stone: 11,
    smooth: 0,
    timber: 12,
    leaf: 5,
  };
  const cache = new Map<string, T.Color>();
  return new Kit((role, color) => {
    const key = role + color;
    let tint = cache.get(key);
    if (!tint) {
      tint = new T.Color(color);
      const base = average[role];
      if (base)
        tint.setRGB(
          Math.min(2.4, tint.r / base.r),
          Math.min(2.4, tint.g / base.g),
          Math.min(2.4, tint.b / base.b),
        );
      cache.set(key, tint);
    }
    return [batches[index[role]], tint];
  }, true);
}
export function silhouette(batch: Batch) {
  const cache = new Map<string, T.Color>();
  return new Kit((_, color) => {
    if (!cache.has(color)) cache.set(color, new T.Color(color));
    return [batch, cache.get(color)!];
  }, false);
}

// Free-standing street walls, for collision.
export const yards = (buildings: Building[]) =>
  buildings.flatMap((b): [P, P][] => {
    const t = b.landmark?.yard;
    if (!t) return [];
    const f = edges(b.p)[b.entrance ?? 0];
    return [[point(f, 0, t), point(f, f.l, t)]];
  });

export function landmark(b: Building, kit: Kit) {
  const look = b.landmark!;
  if (look.kind === "house") return house(b, kit, look as HouseLook);
  kit.prism("stone", "#8d8478", b.p, b.bottom, b.base + 0.04, "#9a9287");
  ({
    lisesi,
    stefan,
    yorgi,
    patrikhane,
    fethiye,
    ahrida,
    selim,
    nisanci,
    mosque,
    tahta,
    hamam,
    kose,
    incir,
    yuvarlak,
  })[look.kind](b, kit, look);
}

// Fener Rum Lisesi: red brick, corbelled eaves, castellated corner turrets.
function lisesi(b: Building, kit: Kit) {
  const red = "#a4503c",
    pale = "#c58d73",
    y = b.base,
    H = 19.4;
  const all = edges(b.p),
    front = all.reduce((a, f) => {
      const d = (g: Frame) => {
        const m = middle(g);
        return Math.hypot(m[0] - 125.4, m[1] - 23.7);
      };
      return d(f) < d(a) ? f : a;
    });
  function dress(f: Frame, base: number, h: number) {
    if (!kit.detail || f.l < 1) return;
    const n = Math.max(1, Math.round(f.l / 0.8));
    for (let j = 0; j < n; j++)
      kit.box(
        red,
        f,
        ((j + 0.5) * f.l) / n,
        base + h - 1.55,
        0.18,
        0.3,
        1.3,
        0.36,
      );
    kit.box("#54251d", f, f.l / 2, base + h - 1.5, 0.02, f.l, 1.15, 0.05);
    for (const [at, height, color] of [
      [0.9, 0.24, pale],
      [5.6, 0.34, pale],
      [11.9, 0.55, "#b9aa92"],
      [h - 2.35, 0.5, "#b9aa92"],
      [h - 1.72, 0.17, pale],
    ] as const)
      kit.box(color, f, f.l / 2, base + at, 0.05, f.l, height, 0.12);
    if (f.l < 3) return;
    const bays = Math.max(1, Math.round((f.l - 1) / 2.7)),
      span = (f.l - 1) / bays;
    for (let j = 0; j <= bays; j++) {
      const s = 0.5 + j * span;
      kit.box("#b05a45", f, s, base, 0.14, 0.42, h - 1.7, 0.28, "brick");
      for (let v = 1.8; v < h - 3; v += 1.55)
        kit.box("#4a4a4c", f, s, base + v, 0.3, 0.2, 0.52, 0.03);
    }
    for (let j = 0; j < bays; j++)
      for (const [at, height] of [
        [1.7, 3.3],
        [6.7, 4.5],
        [13, 3.7],
      ])
        kit.arch(
          f,
          0.5 + (j + 0.5) * span,
          base + at,
          Math.min(1.35, span - 1),
          height,
          {
            trim: pale,
            bars: "#e9e4d8",
            glass: "#34424b",
            band: 0.24,
          },
        );
  }
  function turret(x: number, z: number, base: number, h: number, r = 0.85) {
    const top = base + h;
    kit.lathe(
      "brick",
      red,
      x,
      z,
      [
        [r, base],
        [r, top - 2.1],
        [r * 1.5, top - 1.3],
        [r * 1.5, top + 0.35],
        [0, top + 0.35],
      ],
      8,
      Math.PI / 8,
    );
    if (!kit.detail) return;
    ngon(x, z, r * 1.42, 8, Math.PI / 8).forEach((a, i, ring) => {
      const f = frame(a, ring[(i + 1) % 8]);
      kit.box(red, f, f.l / 2, top + 0.35, -0.12, f.l * 0.56, 0.62, 0.26);
      kit.box("#4e221b", f, f.l / 2, top - 1.05, 0.03, 0.24, 0.8, 0.06);
    });
  }
  kit.prism("brick", red, b.p, y, y + H, "#6f5348");
  kit.ledge(b.p, y + H - 0.25, 0.4, 0.42, "#944936");
  all.forEach((f, i) => {
    dress(f, y, H);
    const last = all[(i + all.length - 1) % all.length];
    if (turn(last, f) < -0.35 && last.l > 4 && f.l > 4)
      turret(f.o[0], f.o[1], y, H + 0.9);
  });
  // The taller entrance block and, behind it, the observatory drum.
  const block = rect(front, 0, front.l, -11, 0.35),
    tall = H + 4.6;
  kit.prism("brick", red, block, y, y + tall, "#6f5348");
  kit.ledge(block, y + tall - 0.25, 0.42, 0.42, "#944936");
  const face = frame(point(front, 0, 0.35), point(front, front.l, 0.35));
  dress(face, y, tall);
  kit.round(face, face.l / 2, y + tall - 4.1, 0.95, "#cbb99c");
  for (const s of [0, front.l])
    for (const t of [0.35, -11])
      turret(...point(front, s, t), y, tall + 1.2, 1);
  const [x, z] = [111.2, 35.6],
    drum = y + H + 13.2;
  kit.lathe(
    "brick",
    red,
    x,
    z,
    [
      [4.7, y],
      [4.7, drum - 1.5],
      [5.4, drum - 0.7],
      [5.4, drum],
      [4.4, drum],
    ],
    16,
  );
  for (const f of edges(ngon(x, z, 5.12, 8, Math.PI / 8))) {
    kit.arch(f, f.l / 2, y + H + 6.6, 1.3, 4.1, {
      trim: pale,
      bars: "#e9e4d8",
      band: 0.25,
    });
    if (kit.detail)
      for (let j = 0; j < 4; j++)
        kit.box(red, f, ((j + 0.5) * f.l) / 4, drum, 0.62, 0.5, 0.6, 0.3);
  }
  kit.dome(x, z, drum, 4.6, 3.9, "#7f9096", "#74868d");
  kit.lathe(
    "plain",
    "#8b9a9e",
    x,
    z,
    [
      [0.8, drum + 3.7],
      [0.8, drum + 4.9],
      [0, drum + 5.8],
    ],
    8,
  );
  kit.finial(x, z, drum + 5.6, 0.9);
}

// Sveti Stefan: painted cast iron, tower over the narthex, gilded pinnacles.
function stefan(b: Building, kit: Kit) {
  const iron = "#cbd1d5",
    shade = "#929ca8",
    trim = "#dde1e3",
    y = b.base;
  const p = b.p,
    all = edges(p);
  // Axis from the middle of the tower front to the tip of the apse.
  const back: P = [150.6, -262.3];
  const west: P = [132.75, -244.9];
  const f = frame(west, back),
    H = 10.6;
  kit.prism("smooth", "#b9b6ae", grow(p, 0.22), b.bottom, y + 0.5, "#b9b6ae");
  kit.prism("smooth", shade, p, y, y + 2.5);
  kit.prism("smooth", iron, p, y + 2.5, y + H, "#a2abb0");
  kit.ledge(p, y + 2.4, 0.16, 0.12, trim);
  kit.ledge(p, y + 8.1, 0.2, 0.2, trim);
  kit.ledge(p, y + 9.1, 0.3, 0.4, trim);
  kit.ledge(p, y + H - 0.12, 0.16, 0.14, trim);
  function pinnacle(at: P, base: number, k = 1) {
    const q = rect(
      { o: at, dx: f.dx, dz: f.dz, l: 1 },
      -0.42 * k,
      0.42 * k,
      -0.42 * k,
      0.42 * k,
    );
    kit.prism("plain", trim, q, base, base + 1.35 * k);
    kit.roof(q, base + 1.35 * k, 0.38 * k, 0.1, trim, 1);
    kit.lathe(
      "plain",
      gold,
      ...at,
      [
        [0.24 * k, base + 1.5 * k],
        [0.37 * k, base + 1.78 * k],
        [0.29 * k, base + 2.1 * k],
        [0.07 * k, base + 2.38 * k],
        [0, base + 2.6 * k],
      ],
      kit.detail ? 8 : 4,
    );
    if (kit.detail)
      kit.cross(
        { o: at, dx: f.dx, dz: f.dz, l: 1 },
        0,
        0,
        base + 2.45 * k,
        0.7 * k,
        gold,
      );
  }
  for (const e of all) {
    const bays = Math.max(1, Math.round(e.l / 3.4)),
      span = e.l / bays;
    for (let j = 0; j < bays; j++) {
      const s = (j + 0.5) * span;
      if (kit.detail) {
        for (const d of [-1, 1])
          kit.box(
            trim,
            e,
            s + d * (span / 2 - 0.22),
            y + 2.5,
            0.1,
            0.36,
            5.6,
            0.22,
          );
        for (const d of [-0.42, 0.42])
          kit.arch(e, s + d, y + 3, 0.6, 3, {
            trim,
            band: 0.11,
            glass: "#38444d",
          });
        kit.round(e, s, y + 6.75, 0.5, trim);
        for (let k = 0; k < 4; k++)
          kit.box(
            shade,
            e,
            s + (k - 1.5) * span * 0.23,
            y + 8.42,
            0.04,
            span * 0.15,
            0.5,
            0.07,
          );
      }
      pinnacle(point(e, j * span, -0.35), y + H);
    }
  }
  // Nave roof, then the cross arm with its gabled fronts.
  const nave = rect(f, 6, 23.2, -4.2, 4.2);
  kit.prism("smooth", iron, nave, y + H, y + H + 0.9);
  kit.roof(nave, y + H + 0.9, 2, 0.2, "#a7b0b5", 0);
  const arm = rect(f, 16.4, 21.4, -7.45, 7.45);
  kit.prism("smooth", shade, arm, y, y + 2.5);
  kit.prism("smooth", iron, arm, y + 2.5, y + 12.2);
  kit.roof(arm, y + 12.2, 2.5, 0.22, "#a7b0b5", 0);
  for (const e of edges(arm).filter((g) => g.l < 6)) {
    const tip = point(e, e.l / 2),
      v = (q: P, h: number): [number, number, number] => [q[0], h, q[1]];
    kit.tri(
      iron,
      v(point(e, 0), y + 12.2),
      v(point(e, e.l), y + 12.2),
      v(tip, y + 14.7),
    );
    kit.arch(e, e.l / 2, y + 2.7, 3, 9.4, {
      trim,
      glass: "#c3cacf",
      band: 0.4,
      proud: 0.34,
    });
    kit.round(e, e.l / 2, y + 9.4, 1.05, trim, 0.05);
    if (kit.detail) {
      for (const d of [-0.8, 0, 0.8])
        kit.arch(e, e.l / 2 + d, y + 3.4, 0.55, 3.4, {
          trim,
          t: 0.03,
          band: 0.1,
        });
      kit.box(gold, e, e.l / 2, y + 7.3, 0.1, 0.7, 0.8, 0.08);
      kit.cross(e, e.l / 2, 0, y + 14.8, 1.3, gold);
      for (const s of [0.3, e.l - 0.3])
        pinnacle(point(e, s, -0.3), y + 12.3, 0.95);
    }
  }
  // Tower in two square stages with a ribbed gilt dome.
  const lower = rect(f, 0.35, 7.55, -3.6, 3.6),
    upper = rect(f, 1.25, 6.65, -2.7, 2.7),
    stage = y + 15,
    cornice = y + 22.4;
  kit.prism("smooth", iron, lower, y + H, stage, iron);
  kit.ledge(lower, stage - 0.35, 0.35, 0.3, trim);
  for (const e of edges(lower)) {
    pinnacle(point(e, 0.2, -0.2), stage);
    pinnacle(point(e, e.l / 2, -0.2), stage, 0.85);
    if (kit.detail)
      kit.box(trim, e, e.l / 2, stage, -0.15, e.l - 0.6, 0.72, 0.12);
  }
  kit.prism("smooth", iron, upper, stage, cornice, iron);
  kit.ledge(upper, cornice - 1.55, 0.18, 0.15, trim);
  kit.ledge(upper, cornice - 0.35, 0.4, 0.45, trim);
  for (const e of edges(upper)) {
    kit.arch(e, e.l / 2, stage + 0.9, 2.3, 4.7, {
      trim,
      glass: "#aeb8bf",
      band: 0.3,
      proud: 0.3,
    });
    kit.round(e, e.l / 2, stage + 4.35, 0.6, trim, 0.03);
    for (const d of [-0.55, 0.55])
      kit.arch(e, e.l / 2 + d, stage + 1, 0.6, 2.3, {
        trim,
        t: 0.03,
        band: 0.09,
      });
    if (kit.detail)
      for (const s of [0.3, e.l - 0.3])
        kit.box(trim, e, s, stage, 0.1, 0.5, 5.8, 0.22);
    // Gablet with an oculus on every face of the dome.
    const g = rect(e, e.l / 2 - 1, e.l / 2 + 1, -0.9, 0.1);
    kit.prism("plain", trim, g, cornice, cornice + 1.1);
    kit.roof(g, cornice + 1.1, 0.75, 0.08, trim, 1);
    kit.round(e, e.l / 2, cornice + 0.72, 0.33, shade, 0.1);
    pinnacle(point(e, 0.25, -0.25), cornice, 0.8);
  }
  const [x, z] = point(f, 3.95);
  kit.lathe(
    "smooth",
    iron,
    x,
    z,
    [
      [2.05, cornice],
      [2.05, cornice + 0.9],
    ],
    16,
  );
  kit.dome(x, z, cornice + 0.9, 2.05, 3.1, gold, "#b98b30");
  kit.lathe(
    "plain",
    gold,
    x,
    z,
    [
      [0.62, cornice + 3.75],
      [0.4, cornice + 4.4],
      [0.6, cornice + 4.7],
      [0.12, cornice + 5.4],
    ],
    8,
  );
  kit.cross(
    { o: [x, z], dx: f.dx, dz: f.dz, l: 1 },
    0,
    0,
    cornice + 5.2,
    1.9,
    gold,
  );
  // Main door on the narthex front.
  const out = frame(point(f, -0.02, -2.6), point(f, -0.02, 2.6));
  kit.arch(out, 2.6, y + 0.9, 2.5, 6.6, {
    trim,
    glass: "#b7c0c6",
    band: 0.45,
    proud: 0.42,
  });
  if (kit.detail) {
    kit.arch(out, 2.6, y + 0.9, 1.6, 3.5, {
      trim,
      glass: "#717c88",
      t: 0.03,
      band: 0.14,
    });
    kit.box("#525c67", out, 2.6, y + 0.9, 0.07, 0.05, 3.4, 0.04);
    kit.box(gold, out, 2.6, y + 4.75, 0.08, 0.42, 0.42, 0.06);
    for (let j = 0; j < 4; j++)
      kit.box(
        "#c6c3ba",
        out,
        2.6,
        b.bottom,
        0.3 + j * 0.16,
        4.4,
        y + 0.9 - j * 0.2 - b.bottom,
        0.7 + j * 0.34,
      );
  }
}

// Aya Yorgi: ashlar front with a raised pediment, brick flanks and apses.
function yorgi(b: Building, kit: Kit) {
  const ashlar = "#cdc6b8",
    trim = "#ddd7ca",
    brick = "#a47a64",
    y = b.base,
    side = 9.6,
    high = 12;
  const all = edges(b.p),
    ends = all.filter((f) => f.l < 25);
  const west = ends.reduce((a, f) => (middle(f)[0] < middle(a)[0] ? f : a)),
    W = west.l,
    c = W / 2,
    D = all.find((f) => f.l > 25)!.l,
    deep = D - 3.6;
  const v = (q: P, h: number): [number, number, number] => [q[0], h, q[1]];
  const hall = rect(west, 0, W, -deep, -0.6);
  kit.courses(hall, y, y + side, brick, "#b9ae9c");
  kit.flat(hall, y + side - 0.03, tile);
  // Lower aisle roofs meet the clerestory walls of the nave.
  const nave = rect(west, c - 4.4, c + 4.4, -deep, -0.6);
  kit.prism("brick", brick, nave, y + side, y + high);
  kit.roof(nave, y + high, 2, 0.35, tile, 0);
  for (const s of [c - 4.4, c + 4.4]) {
    const outer = s < c ? -0.4 : W + 0.4;
    kit.quad(
      "plain",
      tile,
      v(point(west, outer, 0), y + side),
      v(point(west, outer, -deep), y + side),
      v(point(west, s, -deep), y + side + 1.5),
      v(point(west, s, 0), y + side + 1.5),
    );
  }
  for (const e of edges(hall).filter((g) => g.l > 25))
    for (let j = 0; j < 7; j++) {
      const s = ((j + 0.5) * e.l) / 7;
      kit.arch(e, s, y + 4.2, 1.3, 2.6, {
        trim: "#a5583f",
        bars: "#3b3d3e",
        band: 0.3,
      });
    }
  // Front slab: square shoulders sweep up to the pediment.
  const front = rect(west, 0, W, -0.6, 0);
  kit.prism("smooth", ashlar, front, y, y + side);
  const slope = (u: number) => {
    const d = Math.abs(u);
    return d < 4.4
      ? high
      : side + (high - side) * Math.pow(Math.max(0, (6.9 - d) / 2.5), 2.2);
  };
  for (const t of [0, -0.6])
    for (let j = 0; j < 40; j++) {
      const u = (j / 40 - 0.5) * W,
        w = ((j + 1) / 40 - 0.5) * W;
      if (slope(u) > side || slope(w) > side)
        kit.quad(
          "smooth",
          ashlar,
          v(point(west, c + u, t), y + side),
          v(point(west, c + w, t), y + side),
          v(point(west, c + w, t), y + slope(w)),
          v(point(west, c + u, t), y + slope(u)),
          W / 40,
          2,
        );
      if (t === 0)
        kit.quad(
          "plain",
          "#6a655d",
          v(point(west, c + u, 0.25), y + slope(u) + 0.02),
          v(point(west, c + w, 0.25), y + slope(w) + 0.02),
          v(point(west, c + w, -0.7), y + slope(w) + 0.02),
          v(point(west, c + u, -0.7), y + slope(u) + 0.02),
        );
    }
  const gable = rect(west, c - 4.6, c + 4.6, -0.6, 0.12);
  kit.tri(
    ashlar,
    v(point(west, c - 4.8, 0.1), y + high),
    v(point(west, c + 4.8, 0.1), y + high),
    v(point(west, c, 0.1), y + high + 2.05),
  );
  kit.ledge(gable, y + high - 0.25, 0.25, 0.22, trim);
  kit.round(west, c, y + high + 0.85, 0.42, trim, 0.1);
  if (kit.detail) {
    kit.box(trim, west, c, y + 5.35, 0.1, W, 0.3, 0.28);
    kit.box(trim, west, c, y + 9.55, 0.06, 8.6, 0.2, 0.18);
    for (const s of [0.4, c - 3.9, c + 3.9, W - 0.4])
      kit.box(
        trim,
        west,
        s,
        y + 5.65,
        0.07,
        0.75,
        s === 0.4 || s === W - 0.4 ? 3.9 : 6.3,
        0.18,
      );
    const span = (W - 1) / 6;
    for (let j = 0; j < 6; j++) {
      const s = 0.5 + (j + 0.5) * span,
        door = j > 0 && j < 4;
      kit.arch(west, s, y + (door ? 0.1 : 1.2), span - 0.95, door ? 4.8 : 3.7, {
        trim,
        bars: "#f2efe6",
        band: 0.3,
        glass: "#3d4a50",
        proud: 0.2,
      });
      kit.box("#e6cfa2", west, s, y, 0.05, span - 1, door ? 0.1 : 1.2, 0.12);
    }
    for (let j = 0; j <= 6; j++)
      kit.box(trim, west, 0.5 + j * span, y, 0.16, 0.5, 3.4, 0.36);
    for (let j = 0; j < 7; j++) {
      const s = c + (j - 3) * 2.6;
      kit.arch(west, s, y + 7, 0.8, 1.4, {
        trim,
        flat: true,
        bars: "#2f3437",
        band: 0.22,
      });
    }
    for (const d of [-2.6, 0, 2.6])
      kit.arch(west, c + d, y + 9.9, d ? 1 : 1.3, d ? 1.5 : 1.8, {
        trim,
        bars: "#2f3437",
        band: 0.2,
      });
    kit.box("#e4dfd3", west, c, y + 5.8, 0.1, 1.2, 1, 0.12);
  }
  // Three apses stay inside the mapped rectangle.
  for (const [s, r, h] of [
    [c, 3.5, 6.6],
    [c - 6.2, 2.1, 5.2],
    [c + 6.2, 2.1, 5.2],
  ]) {
    const [x, z] = point(west, s, -deep);
    kit.lathe(
      "brick",
      brick,
      x,
      z,
      [
        [r, b.bottom],
        [r, y + h],
      ],
      20,
    );
    kit.lathe(
      "plain",
      tile,
      x,
      z,
      [
        [r + 0.25, y + h],
        [0, y + h + 1.5],
      ],
      20,
    );
  }
}

// Patriarchate offices: timber-clad mansion on a masonry basement.
function patrikhane(b: Building, kit: Kit) {
  const y = b.base,
    H = 13.2,
    trim = "#d9d0bf";
  kit.prism("stone", "#a59a8a", b.p, b.bottom, y + 3.6);
  kit.prism("timber", "#8c7766", b.p, y + 3.6, y + H);
  kit.ledge(b.p, y + 3.5, 0.24, 0.2, trim);
  kit.ledge(b.p, y + 6.9, 0.16, 0.1, "#77604f");
  kit.ledge(b.p, y + 10.1, 0.16, 0.1, "#77604f");
  // The mapped outline is two overlapping rectangles.
  const e = edges(b.p),
    long = e.reduce((a, f) => (f.l > a.l ? f : a));
  kit.roof(rect(long, 0, long.l, -14.1, 0), y + H, 3, 1, tile, 1);
  const wing = e.find((f) => f.l > 16.5 && f.l < 18);
  if (wing) kit.roof(rect(wing, 0, wing.l, -11.4, 0), y + H, 2.5, 1, tile, 1);
  for (const f of e) {
    if (f.l < 3) continue;
    const n = Math.max(1, Math.round(f.l / 2.3)),
      span = f.l / n;
    for (let j = 0; j < n; j++) {
      const s = (j + 0.5) * span;
      for (let at = y + 4.4; at < y + H - 1; at += 3.2)
        kit.arch(f, s, at, 1.05, 1.9, {
          trim,
          flat: true,
          bars: "#ece6d8",
          band: 0.14,
        });
      for (let at = y + 1; at > b.bottom + 1.2; at -= 3.3)
        kit.arch(f, s, at, 1, 1.7, { trim, bars: "#33383a", band: 0.16 });
    }
    if (kit.detail)
      for (const s of [0.12, f.l - 0.12])
        kit.box(trim, f, s, y + 3.7, 0.04, 0.24, H - 3.9, 0.12);
  }
}

// Fethiye (Pammakaristos): banded brick and stone, clustered ribbed domes.
function fethiye(b: Building, kit: Kit) {
  const brick = "#9a705d",
    stone = "#b6a78f",
    grey = "#9b9a92",
    y = b.base,
    all = edges(b.p);
  const south = all.reduce((a, f) => (f.l > a.l ? f : a)),
    west = all.reduce((a, f) => (middle(f)[0] < middle(a)[0] ? f : a));
  const low = 7.4;
  kit.courses(b.p, y + 0.03, y + low, brick, stone);
  kit.flat(b.p, y + low, grey);
  kit.ledge(b.p, y + low - 0.15, 0.2, 0.28, "#5f5b56");
  function drum(at: P, base: number, r: number, h: number, n = 12) {
    const [x, z] = at,
      wall = ngon(x, z, r, n, Math.PI / n),
      top = base + h;
    kit.courses(wall, base - 0.3, top, brick, stone);
    kit.ledge(wall, top - 0.05, 0.16, 0.28, "#625e58");
    for (const e of edges(wall))
      kit.arch(e, e.l / 2, base + h * 0.18, e.l * 0.5, h * 0.72, {
        trim: "#b78069",
        bars: "#c9c6bc",
        band: e.l * 0.16,
      });
    kit.dome(x, z, top + 0.1, r + 0.12, r * 0.72, grey, "#8d8d86");
    kit.finial(x, z, top + r * 0.72, 0.7);
  }
  // Main church, set back behind the taller southern chapel.
  const body = rect(south, 8.6, 26.6, -21, -7.6),
    core = rect(south, 11, 23.5, -20.2, -8),
    chapel = rect(south, 9.2, 27.6, -7.8, 0.12);
  kit.courses(body, y + low, y + 9.4, brick, stone);
  kit.flat(body, y + 9.4, grey);
  kit.courses(core, y + 9.4, y + 11.4, brick, stone);
  kit.flat(core, y + 11.4, grey);
  kit.ledge(core, y + 11.3, 0.18, 0.25, "#625e58");
  drum(point(south, 17.2, -14.2), y + 11.4, 4.5, 3.5, 16);
  kit.courses(chapel, y, y + 11.6, brick, stone);
  kit.flat(chapel, y + 11.6, grey);
  kit.ledge(chapel, y + 11.5, 0.2, 0.32, "#5f5b56");
  drum(point(south, 13.2, -3.9), y + 12.1, 2.1, 2.5, 8);
  drum(point(south, 21, -3.9), y + 12.1, 2.7, 2.6, 12);
  // Arched gables break through the eaves on the garden front.
  const f = frame(point(south, 9.2, 0.12), point(south, 27.6, 0.12));
  for (const s of [5, 12.6]) {
    if (kit.detail)
      for (let j = 0; j < 12; j++) {
        const q = (
          i: number,
          r: number,
          t: number,
        ): [number, number, number] => {
          const a = (i * Math.PI) / 12,
            [x, z] = point(f, s + r * Math.cos(a), t);
          return [x, y + 11 + r * 0.8 * Math.sin(a), z];
        };
        kit.quad(
          "plain",
          "#b08a74",
          q(j, 0, 0.05),
          q(j, 2, 0.05),
          q(j + 1, 2, 0.05),
          q(j + 1, 0, 0.05),
        );
        kit.quad(
          "plain",
          "#5f5b56",
          q(j, 2, 0.34),
          q(j, 2.24, 0.34),
          q(j + 1, 2.24, 0.34),
          q(j + 1, 2, 0.34),
        );
        kit.quad(
          "plain",
          grey,
          q(j, 2.24, 0.34),
          q(j, 2.24, -2.2),
          q(j + 1, 2.24, -2.2),
          q(j + 1, 2.24, 0.34),
        );
      }
    kit.arch(f, s, y + 8.3, 1.9, 2.6, {
      trim: "#ad7059",
      bars: "#d6d2c6",
      band: 0.42,
    });
    kit.arch(f, s, y + 5.1, 2.7, 2.5, {
      trim: "#ad7059",
      bars: "#d6d2c6",
      band: 0.36,
    });
  }
  if (kit.detail) {
    kit.box("#8b8175", f, f.l / 2, y + 4.7, 0.08, f.l, 0.18, 0.24);
    for (const s of [1.6, 8.8, 16.6]) {
      kit.arch(f, s, y + 5.1, 1.2, 2.4, {
        trim: "#ad7059",
        bars: "#d6d2c6",
        band: 0.24,
      });
      kit.arch(f, s, y + 8.5, 0.95, 1.7, {
        trim: "#ad7059",
        glass: "#a98a76",
        band: 0.2,
      });
    }
    for (const s of [1.6, 5, 8.8, 12.6, 16.6])
      kit.arch(f, s, y + 0.4, 1.5, 3.7, {
        trim: "#ad7059",
        glass: s === 12.6 ? "#b28d84" : "#a98a76",
        band: 0.24,
      });
  }
  // Tall blind arcade around the remaining, lower walls.
  for (const e of all) {
    if (e.l < 4) continue;
    const limit = e === south ? 8.6 : e.l,
      n = Math.max(1, Math.round(limit / 4.6));
    for (let j = 0; j < n; j++) {
      const s = ((j + 0.5) * limit) / n;
      if (e === west && Math.abs(s - e.l / 2) < 2.4) continue;
      // Leave the corner to the minaret base.
      if ((e === south && s < 3.8) || (e === west && e.l - s < 3.8)) continue;
      kit.arch(e, s, y + 0.3, 3.3, 6.1, {
        trim: "#ad7059",
        glass: "#a88873",
        band: 0.4,
        proud: 0.2,
      });
      kit.arch(e, s, y + 1.9, 1.15, 2.9, {
        trim: "#ad7059",
        bars: "#d6d2c6",
        t: 0.03,
        band: 0.2,
      });
    }
  }
  if (kit.detail) {
    // The green mosque door under a small hipped canopy.
    const s = west.l / 2;
    kit.arch(west, s, y + 0.05, 2.1, 3.3, {
      trim: "#c2b8a6",
      glass: "#5d9c87",
      band: 0.45,
      proud: 0.2,
    });
    kit.box("#4c7f6e", west, s, y + 0.05, 0.05, 0.06, 3.2, 0.05);
    kit.roof(
      rect(west, s - 2.6, s + 2.6, 0, 1.7),
      y + 4.3,
      0.8,
      0.15,
      "#7a5a50",
      1,
    );
  }
  // South-west corner: the point shared by the two outer walls.
  const [x, z] = point(south, 1.5, -1.5);
  kit.minaret(x, z, y, y + 8.4, 27, 1.15);
}

// Ahrida: two-storey prayer hall behind its red street gate.
function ahrida(b: Building, kit: Kit, look: Look) {
  const y = b.base,
    H = 8,
    wall = "#b08e7f",
    trim = "#d8cfbf",
    all = edges(b.p),
    street = all[b.entrance ?? 0];
  kit.prism("smooth", wall, b.p, y, y + H);
  kit.ledge(b.p, y + H - 0.3, 0.3, 0.25, trim);
  kit.ledge(b.p, y + 3.9, 0.16, 0.08, trim);
  kit.roof(b.p, y + H + 0.02, 3.3, 0.5, "#8f979c", 1);
  for (const f of all) {
    const n = Math.round(f.l / 2.7);
    for (let j = 0; j < n; j++) {
      const s = ((j + 0.5) * f.l) / n;
      for (const at of [1, 4.8])
        kit.arch(f, s, y + at, 1.05, 2.2, {
          trim,
          bars: "#e8e2d5",
          band: 0.18,
        });
    }
  }
  if (!kit.detail) return;
  const s = street.l / 2,
    t = look.yard ?? 3.1,
    floor = b.bottom - 0.4;
  const red = "#a8402c",
    white = "#e4ded0";
  kit.box(
    "#99948a",
    street,
    s,
    floor,
    t,
    street.l,
    y + 2.7 - floor,
    0.3,
    "smooth",
  );
  kit.box("#77736a", street, s, y + 2.7, t, street.l, 0.1, 0.4);
  for (let u = 0.15; u < street.l; u += 0.24)
    if (Math.abs(u - s) > 1.9)
      kit.box("#6c7376", street, u, y + 2.8, t, 0.025, 1.1, 0.025);
  for (const h of [2.95, 3.75])
    kit.box("#6c7376", street, s, y + h, t, street.l, 0.035, 0.035);
  kit.box(
    red,
    street,
    s,
    floor,
    t + 0.05,
    3.7,
    y + 3.75 - floor,
    0.44,
    "smooth",
  );
  kit.box(white, street, s, y + 3.4, t + 0.08, 4, 0.2, 0.6);
  const g = t + 0.27;
  for (const d of [-1.7, 1.7]) {
    kit.box(white, street, s + d, floor, g + 0.03, 0.26, y + 3.4 - floor, 0.08);
    kit.lathe(
      "plain",
      white,
      ...point(street, s + d, t),
      [
        [0.13, y + 3.75],
        [0.08, y + 3.9],
        [0.21, y + 4.15],
        [0.17, y + 4.3],
        [0, y + 4.3],
      ],
      10,
    );
  }
  for (const d of [-1.28, 1.28])
    kit.box(white, street, s + d, y + 1.86, g + 0.04, 0.72, 0.13, 0.12);
  kit.arch(street, s, y - 0.1, 1.55, 2.85, {
    trim: "#b04630",
    glass: "#1d2125",
    t: g,
    band: 0.3,
    proud: 0.05,
  });
  kit.box("#0f1214", street, s, y - 0.1, g + 0.03, 0.03, 2.8, 0.02);
  for (const d of [-0.39, 0.39])
    for (const h of [0.4, 1.15, 1.9])
      kit.round(street, s + d, y + h, 0.17, "#b39345", g + 0.01);
  kit.box(white, street, s, y + 2.72, g + 0.05, 0.22, 0.34, 0.12);
  kit.box("#d7d2c6", street, s, y + 3.62, g - 0.02, 1.5, 0.46, 0.1);
}

function opening(b: Building, f: Frame, y: number, kit: Kit) {
  const s = f.l / 2;
  kit.arch(f, s, y, 1.5, 2.7, {
    trim: "#d6cdbb",
    glass: "#4b3427",
    band: 0.34,
    proud: 0.2,
  });
  if (kit.detail) kit.box("#35251c", f, s, y, 0.05, 0.05, 2.5, 0.05);
}

function mosque(b: Building, kit: Kit, look: Look) {
  const c = centre(b.p),
    all = edges(b.p),
    y = b.base,
    domed = look.roof === "dome",
    wall = look.wall === "brick" ? "#a06a55" : "#bdb29f";
  const H = Math.max(5.4, Math.min(13, c.r * (domed ? 1.12 : 1) + 0.6));
  if (look.wall === "brick") kit.courses(b.p, y, y + H, wall, "#c4b7a1");
  else
    kit.prism(
      look.wall === "plaster" ? "smooth" : "stone",
      look.wall === "plaster" ? "#ddd3bd" : wall,
      b.p,
      y,
      y + H,
    );
  kit.ledge(b.p, y + H - 0.22, 0.24, 0.22, "#d2c9b8");
  if (domed) {
    kit.flat(b.p, y + H, lead);
    const spots: [number, number, number][] = [];
    if (look.grid) {
      // Equal domes over a rectangular hall, e.g. the six of Atik Ali Paşa.
      const f = all.reduce((a, e) => (e.l > a.l ? e : a)),
        [m, n] = look.grid,
        depth = Math.abs(
          Math.max(
            ...b.p.map(([x, z]) => (x - f.o[0]) * f.dz - (z - f.o[1]) * f.dx),
          ),
        );
      for (let i = 0; i < m; i++)
        for (let j = 0; j < n; j++) {
          const [x, z] = point(
            f,
            ((i + 0.5) * f.l) / m,
            (-(j + 0.5) * depth) / n,
          );
          spots.push([x, z, Math.min(f.l / m, depth / n) * 0.45]);
        }
    } else spots.push([c.x, c.z, c.r * 0.86]);
    for (const [x, z, r] of spots) {
      const drum = r * 0.34,
        ring = ngon(x, z, r, r > 5 ? 16 : 8, Math.PI / 8);
      kit.prism("stone", wall, ring, y + H, y + H + drum);
      kit.ledge(ring, y + H + drum - 0.1, 0.16, 0.16, "#d2c9b8");
      if (r > 3)
        for (const e of edges(ring))
          kit.arch(
            e,
            e.l / 2,
            y + H + drum * 0.16,
            Math.min(0.9, e.l * 0.36),
            drum * 0.68,
            { trim: "#d6cdbb", bars: "#e0dbcf", band: 0.12 },
          );
      kit.dome(x, z, y + H + drum, r * 0.98, r * 0.8, lead, rib);
      kit.finial(x, z, y + H + drum + r * 0.78, Math.min(1.5, 0.5 + r * 0.12));
    }
  } else
    kit.roof(
      b.p,
      y + H,
      Math.min(3.4, c.r * 0.55),
      0.55,
      tile,
      look.roof === "gable" ? 0 : 1,
    );
  // Right of the entrance, looking towards the south-eastern prayer wall.
  const r = domed && c.r > 6 ? 0.95 : 0.68,
    corner = all.reduce(
      (best, f, i) => {
        const a = all[(i + all.length - 1) % all.length];
        if (turn(a, f) > -0.3) return best;
        const score = -f.o[0] - 0.4 * f.o[1];
        return score > best.score ? { score, a, f } : best;
      },
      { score: -Infinity, a: all[0], f: all[0] },
    );
  const { a, f: next } = corner,
    inset = r * 1.35;
  const tower: P | false = look.minarets !== 0 && [
    next.o[0] + (next.dx - a.dx) * inset,
    next.o[1] + (next.dz - a.dz) * inset,
  ];
  all.forEach((f, i) => {
    if (f.l < 2.4 || !b.faces[i]) return;
    const n = Math.max(1, Math.round(f.l / 3.1)),
      door = i === b.entrance;
    if (door) opening(b, f, y + 0.05, kit);
    for (let j = 0; j < n; j++) {
      const s = ((j + 0.5) * f.l) / n,
        at = point(f, s);
      if (tower && Math.hypot(at[0] - tower[0], at[1] - tower[1]) < r * 2 + 0.6)
        continue;
      if (!door || Math.abs(s - f.l / 2) > 1.8)
        kit.arch(f, s, y + 1, 1.1, 1.75, {
          trim: "#d6cdbb",
          flat: true,
          bars: "#3b4144",
          band: 0.18,
        });
      if (H > 5.2)
        kit.arch(f, s, y + H * 0.56, 0.95, Math.min(2.6, H * 0.3), {
          trim: "#d6cdbb",
          bars: "#dcd6c8",
          band: 0.16,
        });
    }
  });
  if (tower)
    kit.minaret(
      ...tower,
      y,
      y + H + 1,
      domed ? Math.max(20, H * 2.9) : 16.5,
      r,
    );
}

// Large mosques with a colonnaded court. The mapped outline covers court and
// prayer hall; the edge between them fixes the axis.
type Imperial = {
  front: [P, P];
  half: number;
  depth: number;
  low: number;
  H: number;
  r: number;
  minaret: [number, number];
  corners: number[];
};
const selim = (b: Building, kit: Kit) =>
  imperial(b, kit, {
    front: [
      [259.5, 334.7],
      [292.2, 306.2],
    ],
    half: 14.6,
    depth: 29.2,
    low: 8.2,
    H: 16.5,
    r: 13,
    minaret: [44, 1.35],
    corners: [2, -2],
  });
const nisanci = (b: Building, kit: Kit) =>
  imperial(b, kit, {
    front: [
      [-273.8, 595.3],
      [-258.2, 580.1],
    ],
    half: 9.2,
    depth: 18.4,
    low: 6.6,
    H: 11.5,
    r: 7.4,
    minaret: [32, 1.05],
    corners: [0.5],
  });
function imperial(b: Building, kit: Kit, look: Imperial) {
  const { half, depth, low, H, r } = look;
  const y = b.base,
    pale = "#c6bdab",
    trim = "#d8cfbd",
    f = frame(...look.front);
  kit.prism("stone", pale, b.p, y, y + low, lead);
  kit.ledge(b.p, y + low - 0.2, 0.26, 0.28, trim);
  edges(b.p).forEach((e, i) => {
    if (e.l < 4) return;
    const n = Math.floor(e.l / 4.6);
    for (let j = 0; j < n; j++) {
      const s = ((j + 0.5) * e.l) / n;
      const [x, z] = point(e, s, -2.9);
      kit.dome(x, z, y + low + 0.1, 1.95, 1.5, lead, rib);
      if (!b.faces[i]) continue;
      kit.arch(e, s, y + 1.2, 1.4, 2.2, {
        trim,
        flat: true,
        bars: "#3b4144",
        band: 0.22,
      });
      kit.arch(e, s, y + low * 0.58, 1.1, low * 0.27, {
        trim,
        bars: "#dcd6c8",
        band: 0.18,
      });
    }
  });
  // The hall lies outwards from the front edge, towards the south-east.
  const m = f.l / 2;
  const hall = rect(f, m - half, m + half, 1.5, 1.5 + depth);
  kit.prism("stone", pale, hall, y + low, y + H, lead);
  kit.ledge(hall, y + H - 0.25, 0.3, 0.35, trim);
  const row = Math.round(half / 2);
  for (const e of edges(hall))
    for (let j = 0; j < row; j++)
      kit.arch(e, ((j + 0.5) * e.l) / row, y + low + (H - low) * 0.35, 1.4, 3, {
        trim,
        bars: "#dcd6c8",
        band: 0.24,
      });
  const [x, z] = point(f, m, 1.5 + depth / 2),
    ring = ngon(x, z, r, r > 10 ? 24 : 16),
    drum = r * 0.25;
  kit.prism("stone", pale, ring, y + H, y + H + drum);
  kit.ledge(ring, y + H + drum - 0.1, 0.22, 0.3, trim);
  for (const e of edges(ring))
    kit.arch(e, e.l / 2, y + H + drum * 0.16, 1.1, drum * 0.7, {
      trim,
      bars: "#dcd6c8",
      band: 0.18,
    });
  kit.dome(x, z, y + H + drum, r * 0.98, r * 0.74, lead, rib);
  kit.finial(x, z, y + H + drum + r * 0.73, 1 + r * 0.08);
  for (const s of look.corners) {
    const [u, v] = point(f, s < 0 ? f.l + s : s, 0.4);
    kit.minaret(u, v, y, y + low + 2.5, ...look.minaret);
  }
}
