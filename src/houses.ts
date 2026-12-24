import * as T from "three";
import type { City, P } from "./world";
import { Batch } from "./batch";
import { random } from "./math.mjs";
import { heightAt } from "./terrain.mjs";
import { Kit, edges, frame, point, rect, type Frame } from "./masonry";

// Late Ottoman row houses, described in data/houses.json from openly licensed
// photographs. Positions along the front are fractions, left to right as seen
// from the street. Heights are estimates.
export type HouseLook = {
  color: string;
  role?: "brick";
  floors: number;
  // Height of the ground floor above the street.
  plinth?: number;
  trim: string;
  sash: string;
  // From, to, projection, first and last (exclusive) storey, corner cut.
  bay?: [number, number, number, number, number, number];
  top: "flat" | "terrace" | "gable" | "eaves";
  pediment?: string;
  // Storey whose door opens above the bay, and full flat balconies.
  balcony?: number;
  balconies?: number[];
  door?: number;
  doorColor?: string;
  // Round awning over the door.
  hood?: string;
  // Window columns and widest window; both follow the front when omitted.
  columns?: number;
  glazing?: number;
  // Portholes instead of windows upstairs.
  round?: boolean;
  // Storeys with a timber balcony along the whole front.
  gallery?: number[];
  shops?: Shop[];
  plates?: Plate[];
  // Ground floor finish: "brick", "stone" or a colour.
  base?: string;
  grille?: "straight" | "belly";
  stained?: boolean;
  crest?: boolean;
  arched?: boolean;
  pilasters?: boolean;
  // Climber: from, to, storeys reached.
  ivy?: [number, number, number];
  front?: number;
  ground?: [number, number];
};
// Street-level shop between two fractions of the front.
export type Shop = {
  from: number;
  to: number;
  // Another street-facing wall of the footprint; the front when omitted.
  edge?: number;
  kind?: "glass" | "shutter" | "door";
  joinery: string;
  fascia: string;
  sign?: string;
  letters?: string;
  awning?: string;
};
export type Plate = {
  text: string;
  at: number;
  width: number;
  color: string;
  letters: string;
};
export type Stairs = {
  name: string;
  from: P;
  to: P;
  out: [number, number, number];
  color: string;
};
type Opening = { arched?: boolean; crest?: boolean; stained?: boolean };
const storey = 3.05,
  metal = "#24272a",
  iron = metal,
  wood = "#857868",
  tile = "#8f4c39";

const fasciaTop = storey - 0.22,
  fasciaHeight = 0.52;
// Vertical strip or panel lying `t` out of a wall.
function panel(
  kit: Kit,
  color: string,
  f: Frame,
  s0: number,
  s1: number,
  y0: number,
  y1: number,
  t: number,
) {
  const a = point(f, s0, t),
    b = point(f, s1, t);
  kit.quad(
    "plain",
    color,
    [a[0], y0, a[1]],
    [b[0], y0, b[1]],
    [b[0], y1, b[1]],
    [a[0], y1, a[1]],
  );
}
function opening(
  kit: Kit,
  look: HouseLook,
  f: Frame,
  s: number,
  y: number,
  w: number,
  h: number,
  o: Opening = {},
) {
  if (!kit.detail) return;
  if (o.arched)
    return kit.arch(f, s, y, w, h + 0.12, {
      trim: look.trim,
      bars: look.sash,
      band: 0.12,
      proud: 0.09,
    });
  const L = s - w / 2,
    R = s + w / 2,
    b = 0.12;
  const bar = (x0: number, x1: number, y0: number, y1: number, t = 0.055) =>
    panel(kit, look.sash, f, x0, x1, y0, y1, t);
  panel(kit, "#2c363d", f, L, R, y, y + h, 0.02);
  // Drawn net curtains.
  panel(kit, "#8f9493", f, L, L + w * 0.27, y, y + h, 0.028);
  panel(kit, "#8f9493", f, R - w * 0.27, R, y, y + h, 0.028);
  if (o.stained)
    ["#a8323a", "#3a5aa0", "#3f8a55"].forEach((c, i) =>
      panel(
        kit,
        c,
        f,
        L + (w * i) / 3,
        L + (w * (i + 1)) / 3,
        y + h * 0.84,
        y + h,
        0.04,
      ),
    );
  bar(L, L + 0.06, y, y + h);
  bar(R - 0.06, R, y, y + h);
  bar(s - 0.025, s + 0.025, y, y + h);
  for (const v of [0, 0.48, 0.82, 0.975])
    bar(L, R, y + h * v, y + h * v + 0.05);
  // Moulded surround, sill and head.
  kit.box(look.trim, f, L - b / 2, y - 0.02, 0.05, b, h + 0.04, 0.1);
  kit.box(look.trim, f, R + b / 2, y - 0.02, 0.05, b, h + 0.04, 0.1);
  kit.box(look.trim, f, s, y - 0.12, 0.08, w + b * 2.6, 0.11, 0.17);
  kit.box(look.trim, f, s, y + h, 0.07, w + b * 2.4, 0.14, 0.14);
  if (o.crest) {
    const at = (u: number, v: number): [number, number, number] => {
      const [x, z] = point(f, s + u, 0.1);
      return [x, y + h + 0.14 + v, z];
    };
    const n = 8,
      r = w * 0.52;
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI) / n,
        c = ((i + 1) * Math.PI) / n;
      kit.tri(
        look.trim,
        at(0, 0),
        at(r * Math.cos(a), 0.24 * Math.sin(a)),
        at(r * Math.cos(c), 0.24 * Math.sin(c)),
      );
    }
  }
}
// Iron bars; the traditional kind bellies out near the sill for flowerpots.
function grille(
  kit: Kit,
  f: Frame,
  s: number,
  y: number,
  w: number,
  h: number,
  belly: boolean,
) {
  if (!kit.detail) return;
  const color = belly ? iron : "#d9d8d2";
  const path: [number, number][] = belly
    ? [
        [0.1, 0],
        [0.36, 0.08],
        [0.42, 0.24],
        [0.3, 0.42],
        [0.16, 0.56],
        [0.14, 1.04],
      ]
    : [
        [0.14, 0],
        [0.14, 1.02],
      ];
  const n = Math.max(4, Math.round(w / 0.15));
  for (let i = 0; i <= n; i++) {
    const u = s - w / 2 + (w * i) / n;
    for (let j = 1; j < path.length; j++) {
      const [t, v] = path[j - 1],
        [T1, V] = path[j];
      const a = point(f, u - 0.016, t),
        b = point(f, u + 0.016, t),
        c = point(f, u + 0.016, T1),
        d = point(f, u - 0.016, T1);
      kit.quad(
        "plain",
        color,
        [a[0], y + v * h, a[1]],
        [b[0], y + v * h, b[1]],
        [c[0], y + V * h, c[1]],
        [d[0], y + V * h, d[1]],
      );
    }
  }
  for (const [t, v] of belly
    ? path.slice(1, 5)
    : [
        [0.14, 0.1],
        [0.14, 0.9],
      ])
    panel(kit, color, f, s - w / 2, s + w / 2, y + v * h, y + v * h + 0.035, t);
}
function railing(kit: Kit, line: P[], y: number, h: number, iron = metal) {
  for (let i = 1; i < line.length; i++) {
    const f = frame(line[i - 1], line[i]);
    if (!kit.detail) continue;
    kit.box(iron, f, f.l / 2, y + h, 0, f.l, 0.05, 0.05);
    panel(kit, iron, f, 0, f.l, y + 0.1, y + 0.14, 0);
    const n = Math.max(2, Math.round(f.l / 0.16));
    for (let j = 0; j <= n; j++) {
      const s = (f.l * j) / n;
      panel(kit, iron, f, s - 0.014, s + 0.014, y, y + h, 0);
      if (j % 2)
        panel(
          kit,
          iron,
          f,
          s - 0.05,
          s + 0.05,
          y + h * 0.5,
          y + h * 0.62,
          0.01,
        );
    }
  }
}
function sprays(
  kit: Kit,
  f: Frame,
  seed: number,
  s0: number,
  s1: number,
  y0: number,
  y1: number,
  density: number,
) {
  if (!kit.detail) return;
  const r = random(seed),
    greens = ["#6d8f35", "#4c6d30", "#84a548", "#456a2f"];
  const n = Math.ceil((s1 - s0) * (y1 - y0) * density);
  for (let i = 0; i < n; i++) {
    // The climber thins out towards its top.
    const v = 1 - Math.sqrt(1 - r() * 0.96),
      s = s0 + r() * (s1 - s0),
      y = y0 + v * (y1 - y0),
      w = 0.34 + r() * 0.3,
      t = 0.1 + r() * 0.32,
      lean = (r() - 0.5) * 0.5;
    const a = point(f, s - w, t),
      b = point(f, s + w, t + lean * 0.4),
      c = point(f, s + w + lean * 0.3, t + 0.18),
      d = point(f, s - w + lean * 0.3, t + 0.1);
    kit.quad(
      "leaf",
      greens[Math.floor(r() * 4)],
      [a[0], y - lean * w, a[1]],
      [b[0], y + lean * w, b[1]],
      [c[0], y + w * 1.7 + lean * w, c[1]],
      [d[0], y + w * 1.7 - lean * w, d[1]],
    );
  }
}

// Quarter-round canvas awning, as over the café doors.
function hood(kit: Kit, f: Frame, s: number, y: number, color: string) {
  const n = 6,
    at = (u: number, i: number): [number, number, number] => {
      const a = (i * Math.PI) / 2 / n,
        [x, z] = point(f, s + u, 0.04 + 1 * Math.cos(a));
      return [x, y + 0.95 * Math.sin(a), z];
    };
  for (let i = 0; i < n; i++) {
    kit.quad(
      "plain",
      color,
      at(-0.95, i),
      at(0.95, i),
      at(0.95, i + 1),
      at(-0.95, i + 1),
    );
    for (const u of [-0.95, 0.95]) {
      const [x, z] = point(f, s + u, 0.04);
      kit.tri(color, [x, y, z], at(u, i), at(u, i + 1));
    }
  }
  panel(kit, color, f, s - 0.95, s + 0.95, y - 0.2, y, 1.04);
}
function shopfront(
  kit: Kit,
  f: Frame,
  o: Shop,
  y: number,
  ground: (s: number) => number,
) {
  const a = o.from * f.l,
    b = o.to * f.l,
    w = b - a,
    low = Math.min(ground(a), ground(b)),
    top = y + fasciaTop - fasciaHeight;
  if (!kit.detail) return panel(kit, o.joinery, f, a, b, low, top, 0.03);
  const post = (s: number, v = 0.12) =>
    kit.box(o.joinery, f, s, low, 0.07, v, top - low, 0.14);
  kit.box(o.fascia, f, (a + b) / 2, top, 0.1, w, fasciaHeight, 0.2);
  kit.box(
    o.joinery,
    f,
    (a + b) / 2,
    top + fasciaHeight,
    0.13,
    w + 0.1,
    0.07,
    0.28,
  );
  post(a + 0.06);
  post(b - 0.06);
  if (o.kind === "shutter") {
    panel(kit, o.joinery, f, a, b, low, top, 0.03);
    for (let v = low + 0.14; v < top; v += 0.14)
      panel(kit, "#1f2f30", f, a + 0.12, b - 0.12, v, v + 0.025, 0.036);
    return;
  }
  panel(kit, "#231f1c", f, a, b, low, top, 0.02);
  if (o.kind === "door") {
    // Deep porch with panelled leaves.
    const m = (a + b) / 2;
    for (const side of [-1, 1])
      kit.box("#4a2d20", f, m + side * 0.42, y, 0.05, 0.8, 2.05, 0.05);
    post(m, 0.06);
    kit.box("#8f8a80", f, m, low, 0.2, w - 0.2, y - low + 0.06, 0.4);
  } else {
    const bays = Math.max(2, Math.round(w / 1.25)),
      entry = Math.floor(bays / 2);
    for (let i = 0; i < bays; i++) {
      const s0 = a + (w * i) / bays,
        s1 = a + (w * (i + 1)) / bays,
        m = (s0 + s1) / 2;
      if (i) post(s0, 0.09);
      if (i === entry) {
        // Dark open doorway below a transom.
        kit.box(o.joinery, f, m, y + 2.05, 0.06, s1 - s0, 0.08, 0.1);
        kit.box("#8f8a80", f, m, low, 0.16, s1 - s0, y - low + 0.04, 0.3);
        continue;
      }
      // Lit interior, stall riser and a shelf of goods behind the glass.
      panel(kit, "#4d4335", f, s0, s1, y + 0.5, top, 0.03);
      panel(kit, "#a98d5e", f, s0, s1, top - 0.42, top - 0.1, 0.034);
      const goods = ["#a56a43", "#c9b58c", "#6d7f6b", "#8c4238", "#d8cdb2"];
      for (let k = 0; k < 4; k++)
        for (const [row, h] of [
          [0.62, 0.3],
          [1.2, 0.26],
        ]) {
          const u = s0 + ((k + 0.5) * (s1 - s0)) / 4;
          panel(
            kit,
            goods[(k * 3 + i + (row > 1 ? 2 : 0)) % 5],
            f,
            u - 0.09,
            u + 0.09,
            y + row,
            y + row + h - (k % 2) * 0.08,
            0.038,
          );
        }
      kit.box(o.joinery, f, m, low, 0.07, s1 - s0, y + 0.5 - low, 0.12);
      kit.box(o.joinery, f, m, y + 1.95, 0.06, s1 - s0, 0.06, 0.1);
    }
  }
  if (o.awning) {
    const at = (s: number, t: number, v: number): [number, number, number] => {
      const [x, z] = point(f, s, t);
      return [x, v, z];
    };
    const v = top + 0.02,
      drop = v - 0.42;
    kit.quad(
      "plain",
      o.awning,
      at(a, 1.25, drop),
      at(b, 1.25, drop),
      at(b, 0.2, v),
      at(a, 0.2, v),
    );
    panel(kit, o.awning, f, a, b, drop - 0.2, drop, 1.25);
  }
}

// Lettering on fascias and name plates: centre, width and height on the wall.
export type Label = {
  f: Frame;
  s: number;
  y: number;
  t: number;
  w: number;
  h: number;
  text: string;
  color: string;
  letters: string;
};
export function houseLabels(b: City["buildings"][number]): Label[] {
  const look = b.landmark as HouseLook,
    all = edges(b.p),
    f = all[look.front ?? 0],
    y = Math.max(...(look.ground ?? [b.base])) + (look.plinth ?? 0.45);
  return [
    ...(look.shops ?? []).flatMap((o) =>
      o.sign
        ? [
            {
              f: all[o.edge ?? look.front ?? 0],
              s: ((o.from + o.to) / 2) * all[o.edge ?? look.front ?? 0].l,
              y: y + fasciaTop - fasciaHeight / 2,
              t: 0.215,
              w: (o.to - o.from) * all[o.edge ?? look.front ?? 0].l - 0.1,
              h: fasciaHeight - 0.08,
              text: o.sign,
              color: o.fascia,
              letters: o.letters ?? "#f2ead8",
            },
          ]
        : [],
    ),
    ...(look.plates ?? []).map((o) => ({
      f,
      s: o.at * f.l,
      y: y + storey - 0.31,
      t: 0.165,
      w: o.width - 0.08,
      h: 0.36,
      text: o.text,
      color: o.color,
      letters: o.letters,
    })),
  ];
}

export function house(b: City["buildings"][number], kit: Kit, look: HouseLook) {
  const all = edges(b.p),
    index = look.front ?? b.entrance ?? 0,
    f = all[index],
    l = f.l,
    n = look.floors,
    role = look.role ?? "smooth";
  const [g0, g1] = look.ground ?? [b.base, b.base],
    ground = (s: number) => g0 + ((g1 - g0) * s) / l;
  const y0 = Math.max(g0, g1) + (look.plinth ?? 0.45),
    Y = (j: number) => y0 + j * storey,
    top = Y(n);
  const split = Y(look.base === "brick" ? 0.02 : 1) - 0.12;
  const lower =
    look.base === "brick" || look.base === "stone" ? look.base : role;
  const tint =
    look.base === "brick"
      ? "#94533f"
      : look.base === "stone"
        ? "#b3a48c"
        : (look.base ?? look.color);
  kit.prism(lower, tint, b.p, b.bottom, split);
  kit.prism(role, look.color, b.p, split, top, tile);

  const [from, to, out, first, last, cut] = look.bay ?? [0, 0, 0, 0, 0, 0];
  const covered = (j: number, s: number) =>
    !!look.bay &&
    j >= first &&
    j < last &&
    s > from * l - 0.3 &&
    s < to * l + 0.3;
  const wide = look.columns ?? Math.max(2, Math.round(l / 1.75)),
    w = Math.min(
      look.glazing ?? 1.02,
      (l / wide) * (look.glazing ? 0.72 : 0.6),
    ),
    tall = 1.72,
    sill = 0.78;
  const door = look.door === undefined ? -9 : look.door * l;
  const shops = look.shops ?? [];
  const traded = (s: number, gap: number) =>
    shops.some(
      (o) => o.edge === undefined && s > o.from * l - gap && s < o.to * l + gap,
    );
  const trimmed = {
    crest: look.crest,
    stained: look.stained,
    arched: look.arched,
  };

  // String courses and shallow corner strips.
  for (let j = 1; j < n; j++)
    kit.box(look.trim, f, l / 2, Y(j) - 0.12, 0.05, l, 0.16, 0.1);
  if (look.pilasters && kit.detail)
    for (let i = 0; i <= wide; i++) {
      const s = 0.12 + ((l - 0.24) * i) / wide,
        foot = Math.abs(s - door) < 0.95 || traded(s, 0.1) ? Y(1) : b.bottom;
      kit.box(look.trim, f, s, foot, 0.05, 0.2, top - foot - 0.1, 0.1);
    }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < wide; i++) {
      const s = (l * (i + 0.5)) / wide;
      if (
        covered(j, s) ||
        (j === 0 && (Math.abs(s - door) < w / 2 + 0.68 || traded(s, w / 2)))
      )
        continue;
      if (look.gallery?.includes(j)) {
        opening(kit, look, f, s, Y(j) + 0.08, w, 2.2);
        continue;
      }
      if (look.round && j) {
        kit.round(f, s, Y(j) + 1.7, 0.34, look.trim);
        continue;
      }
      if (look.balconies?.includes(j) && i === wide - 1) {
        opening(kit, look, f, s, Y(j) + 0.08, w, 2.35);
        const q = rect(f, s - 0.95, s + 0.95, 0, 0.8);
        kit.prism("plain", look.trim, q, Y(j) - 0.12, Y(j) + 0.04, look.trim);
        railing(
          kit,
          [
            point(f, s - 0.93),
            point(f, s - 0.93, 0.78),
            point(f, s + 0.93, 0.78),
            point(f, s + 0.93),
          ],
          Y(j) + 0.04,
          0.92,
        );
        continue;
      }
      opening(
        kit,
        look,
        f,
        s,
        Y(j) + sill,
        w,
        tall,
        j ? trimmed : { arched: look.arched },
      );
      if (!j && look.grille)
        grille(
          kit,
          f,
          s,
          Y(0) + sill - 0.06,
          w + 0.12,
          tall + 0.1,
          look.grille === "belly",
        );
    }
  for (const j of look.gallery ?? []) {
    kit.prism("plain", wood, rect(f, 0.05, l - 0.05, 0, 1), Y(j) - 0.14, Y(j));
    kit.flat(rect(f, 0.05, l - 0.05, 0, 1), Y(j) + 0.01, wood);
    railing(
      kit,
      [
        point(f, 0.1),
        point(f, 0.1, 0.96),
        point(f, l - 0.1, 0.96),
        point(f, l - 0.1),
      ],
      Y(j),
      0.95,
      wood,
    );
    if (kit.detail)
      for (const s of [0.12, l / 2, l - 0.12])
        kit.box(wood, f, s, Y(j), 0.92, 0.1, storey - 0.14, 0.1);
  }
  for (const o of shops)
    shopfront(
      kit,
      all[o.edge ?? index],
      o,
      y0,
      o.edge === undefined ? ground : () => b.base,
    );
  if (kit.detail)
    for (const o of look.plates ?? [])
      kit.box(o.color, f, o.at * l, Y(1) - 0.52, 0.1, o.width, 0.42, 0.1);
  if (look.hood && kit.detail) hood(kit, f, door, y0 + 2.3, look.hood);

  // Basement lights where the street falls away.
  if (kit.detail && !shops.length)
    for (let i = 0; i < wide; i++) {
      const s = (l * (i + 0.5)) / wide,
        deep = y0 - ground(s);
      if (deep > 0.95 && Math.abs(s - door) > 1)
        kit.arch(f, s, ground(s) + 0.22, 0.62, Math.min(0.88, deep - 0.4), {
          trim: look.trim,
          bars: iron,
          band: 0.07,
          proud: 0.05,
        });
    }

  // Entrance: panelled leaves, fanlight and stone steps down to the street.
  const deep = Math.max(0, y0 - ground(door)),
    threshold = ground(door) + Math.min(0.54, deep),
    height = y0 + 2.42 - threshold;
  if (kit.detail && look.door !== undefined) {
    const paint = look.doorColor ?? "#3a2a22";
    panel(
      kit,
      "#1d1c1b",
      f,
      door - 0.58,
      door + 0.58,
      threshold,
      threshold + height,
      0.02,
    );
    for (const side of [-1, 1]) {
      const s = door + side * 0.28;
      panel(
        kit,
        paint,
        f,
        s - 0.26,
        s + 0.26,
        threshold + 0.03,
        threshold + 2.12,
        0.035,
      );
      for (const [at, h] of [
        [0.18, 0.7],
        [1.02, 0.95],
      ])
        kit.box(paint, f, s, threshold + at, 0.055, 0.33, h, 0.04);
      kit.box(
        look.trim,
        f,
        door + side * 0.67,
        threshold,
        0.06,
        0.17,
        height,
        0.12,
      );
    }
    kit.box(look.trim, f, door, threshold + height, 0.08, 1.56, 0.17, 0.16);
    for (let s = -0.42; s < 0.5; s += 0.21)
      panel(
        kit,
        iron,
        f,
        door + s - 0.012,
        door + s + 0.012,
        threshold + 2.16,
        threshold + height,
        0.05,
      );
    const steps = Math.ceil((threshold - ground(door)) / 0.18);
    for (let i = 0; i < steps; i++)
      kit.prism(
        "plain",
        "#aaa79d",
        rect(f, door - 0.78, door + 0.78, 0, 0.26 * (steps - i)),
        ground(door) - 0.4,
        ground(door) + 0.18 * (i + 1),
        "#b9b6ab",
      );
  }

  if (look.bay) {
    const c = cut,
      A = from * l,
      B = to * l;
    const plan: P[] = [
      point(f, A),
      point(f, A + c, out),
      point(f, B - c, out),
      point(f, B),
    ];
    const low = Y(first) - 0.22,
      high = Y(last) - (last < n ? 0.02 : 0);
    kit.prism(role, look.color, plan, low, high, last < n ? look.trim : tile);
    kit.flat(plan, low, look.color);
    kit.ledge(plan, low, 0.16, 0.08, look.trim);
    for (let j = first + 1; j <= last; j++)
      kit.ledge(plan, Y(j) - 0.16, 0.15, 0.08, look.trim);
    // Scrolled brackets under the overhang.
    for (const s of [A + 0.35 + c / 2, B - 0.35 - c / 2])
      for (let i = 0; i < 4; i++)
        kit.box(
          look.trim,
          f,
          s,
          low - 0.17 * (i + 1),
          (out * (1 - i * 0.24)) / 2,
          0.16,
          0.17,
          out * (1 - i * 0.24),
        );
    edges(plan).forEach((e, i) => {
      if (i > 2 || e.l < 0.62) return;
      const many = Math.max(1, Math.round(e.l / 1.7));
      const width = Math.min(1.08, (e.l / many) * 0.62);
      for (let j = first; j < last; j++)
        for (let k = 0; k < many; k++)
          opening(
            kit,
            look,
            e,
            (e.l * (k + 0.5)) / many,
            Y(j) + sill,
            width,
            tall,
            {
              ...trimmed,
              crest: look.crest && i === 1,
            },
          );
    });
    if (look.balcony) railing(kit, plan, Y(look.balcony), 0.92);
  }
  // Plain windows on any other face that looks onto a street.
  all.forEach((e, i) => {
    if (i === index || b.faces[i] < 2 || e.l < 2.4) return;
    const many = Math.max(1, Math.round(e.l / 2.5));
    for (let j = shops.some((o) => o.edge === i) ? 1 : 0; j < n; j++)
      for (let k = 0; k < many; k++)
        opening(kit, look, e, (e.l * (k + 0.5)) / many, Y(j) + sill, 0.9, tall);
  });

  if (look.top === "gable") {
    kit.roof(b.p, top, 1.05, 0.28, tile, 0);
    const [a, c] = [point(f, 0.05, 0.3), point(f, l - 0.05, 0.3)],
      m = point(f, l / 2, 0.3);
    kit.tri(
      look.pediment ?? look.color,
      [a[0], top + 0.02, a[1]],
      [c[0], top + 0.02, c[1]],
      [m[0], top + 0.94, m[1]],
    );
  } else if (look.top === "eaves") {
    kit.roof(b.p, top, 1.15, 0.95, tile, 1);
    kit.box(look.trim, f, l / 2, top - 0.34, 0.07, l, 0.16, 0.14);
  } else {
    kit.ledge(b.p, top - 0.14, 0.18, 0.2, look.trim);
    kit.box(look.trim, f, l / 2, top - 0.36, 0.09, l, 0.2, 0.18);
    if (look.top === "terrace") {
      railing(
        kit,
        [
          point(f, 0.1, -1.6),
          point(f, 0.1, 0.05),
          point(f, l - 0.1, 0.05),
          point(f, l - 0.1, -1.6),
        ],
        top + 0.04,
        0.95,
      );
      sprays(
        kit,
        { ...f, o: point(f, 0, -0.75) },
        b.id + 7,
        0.4,
        l - 0.4,
        top,
        top + 1,
        2.4,
      );
    }
  }
  if (look.ivy)
    sprays(
      kit,
      f,
      b.id,
      look.ivy[0] * l,
      look.ivy[1] * l,
      y0 - 0.3,
      Y(look.ivy[2]),
      7,
    );
}

// Broad shallow steps beside the cobbles, one tread every 80 cm.
export function stairs(scene: T.Scene, city: City) {
  const batch = new Batch(),
    cache = new Map<string, T.Color>();
  const kit = new Kit((_, color) => {
    if (!cache.has(color)) cache.set(color, new T.Color(color));
    return [batch, cache.get(color)!];
  }, true);
  const y = ([x, z]: P) => heightAt(city.terrain, x, z);
  for (const flight of city.stairs) {
    const f = frame(flight.from, flight.to),
      n = Math.round(f.l / 0.8),
      r = random(city.seed + 91);
    const out = (s: number) => width(flight, s / f.l);
    for (let i = 0; i < n; i++) {
      const s0 = (f.l * i) / n,
        s1 = (f.l * (i + 1)) / n,
        t0 = out(s0),
        t1 = out(s1);
      const p: P[] = [
        point(f, s0),
        point(f, s0, t0),
        point(f, s1, t1),
        point(f, s1),
      ];
      const level = Math.max(...p.map(y)) + 0.05;
      const color =
        "#" +
        new T.Color(flight.color)
          .multiplyScalar(0.88 + r() * 0.24)
          .getHexString();
      kit.prism("plain", color, p, Math.min(...p.map(y)) - 0.2, level, color);
      // Pale worn nosing on the tread below.
      const lip: P[] = [
        point(f, s0, 0),
        point(f, s0, t0),
        point(f, s0 + 0.07, t0),
        point(f, s0 + 0.07, 0),
      ];
      kit.flat(lip, level + 0.006, "#a07a6c");
      // The kerb slopes with the street instead of stepping.
      const inner = [point(f, s0, t0), point(f, s1, t1)],
        outer = [point(f, s0, t0 + 0.2), point(f, s1, t1 + 0.2)];
      const top = (q: P, up: number): [number, number, number] => [
        q[0],
        y(q) + up,
        q[1],
      ];
      const [a, c] = inner,
        [d, e] = outer;
      const h = 0.21;
      kit.quad("plain", "#a5a198", top(a, h), top(c, h), top(e, h), top(d, h));
      kit.quad(
        "plain",
        "#8d8a83",
        top(d, -0.3),
        top(e, -0.3),
        top(e, h),
        top(d, h),
      );
      kit.quad(
        "plain",
        "#8d8a83",
        top(a, -0.3),
        top(c, -0.3),
        top(c, h),
        top(a, h),
      );
    }
  }
  if (!batch.xyz.length) return;
  const mesh = batch.mesh(
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  mesh.receiveShadow = true;
  scene.add(mesh);
}
function width({ out: [a, m, b] }: Stairs, u: number) {
  return u < 0.5 ? a + (m - a) * u * 2 : m + (b - m) * (u * 2 - 1);
}
// Outline of every flight, which the bicycle cannot climb.
export const stairEdges = (city: City) =>
  city.stairs.flatMap((flight): [P, P][] => {
    const f = frame(flight.from, flight.to);
    const line = [
      point(f, 0),
      ...[0, 0.5, 1].map((u) => point(f, u * f.l, width(flight, u))),
      point(f, f.l),
    ];
    return line.slice(1).map((p, i) => [line[i], p]);
  });
