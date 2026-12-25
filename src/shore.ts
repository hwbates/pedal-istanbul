import * as T from "three";
import { night } from "./hour";
import { Batch } from "./batch";
import { heightAt } from "./terrain.mjs";
import { track } from "./motion.mjs";
import { inside, near, random } from "./math.mjs";
import { Kit, frame, point, rect, type Frame } from "./masonry";
import { sign } from "./furniture";
import { DECK, RAMP, deckAt } from "./cabin.mjs";
import type { City, P } from "./world";

// The Golden Horn quay, both ferry piers and the T5 stops. Modelled by eye
// from openly licensed Wikimedia Commons photographs; positions are from
// OpenStreetMap, heights and small fittings are estimates.
type V = [number, number, number];
export const level = -0.9;
const steel = "#a9adad",
  concrete = "#b9b6ae";

function pair() {
  const solid = new Batch(),
    glass = new Batch(),
    cache = new Map<string, T.Color>();
  const kit = new Kit((role, color) => {
    if (!cache.has(color)) cache.set(color, new T.Color(color));
    return [role === "smooth" ? glass : solid, cache.get(color)!];
  }, true);
  return { solid, glass, kit };
}
const wet = (city: City, p: P) => city.water.some((w) => inside(p, w));

// Paved track bed, grooved rails and the flush supply strip between them.
export function rails(city: City, batch: (p: P, i?: number) => Batch) {
  const paving = new T.Color("#ffffff").multiplyScalar(1.3),
    rail = new T.Color("#5e5a55"),
    supply = new T.Color("#7c7973");
  city.tram.tracks.forEach((line, k) => {
    let phase = 0;
    for (let i = 1; i < line.length; i++) {
      const f = frame(line[i - 1], line[i]);
      const before = line[i - 2] ? frame(line[i - 2], line[i - 1]) : f,
        after = line[i + 1] ? frame(line[i], line[i + 1]) : f;
      const joint = (p: P, g: Frame, t: number, y: number): V => {
        const l = Math.hypot(f.dx + g.dx, f.dz + g.dz);
        return [
          p[0] - ((f.dz + g.dz) / l) * t,
          y,
          p[1] + ((f.dx + g.dx) / l) * t,
        ];
      };
      const strip = (
        b: Batch,
        t0: number,
        t1: number,
        y: number,
        c: T.Color,
      ) => {
        const A = joint(line[i - 1], before, t0, y),
          B = joint(line[i - 1], before, t1, y),
          C = joint(line[i], after, t1, y),
          D = joint(line[i], after, t0, y);
        b.tri(A, B, C, c, t0, phase, t1, phase, t1, phase + f.l);
        b.tri(A, C, D, c, t0, phase, t1, phase + f.l, t0, phase + f.l);
      };
      strip(batch(line[i], 2), -1.85, 1.85, 0.062 + k * 0.003, paving);
      const metal = batch(line[i]);
      for (const side of [-1, 1])
        strip(metal, side * 0.7175 - 0.05, side * 0.7175 + 0.05, 0.075, rail);
      strip(metal, -0.13, 0.13, 0.071, supply);
      phase += f.l;
    }
  });
}

function texts(
  scene: T.Scene,
  material: T.Material,
  planes: { p: P; y: number; n: P; w: number; h: number }[],
) {
  for (const { p, y, n, w, h } of planes) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), material);
    m.position.set(p[0], y, p[1]);
    m.rotation.y = Math.atan2(n[0], n[1]);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    scene.add(m);
  }
}
const front = (m: T.Material) => {
  m.side = T.FrontSide;
  return m;
};
const outward = (f: Frame, s = 1): P => [-f.dz * s, f.dx * s];

function stops(city: City, scene: T.Scene) {
  const names = new Map<string, T.Material>();
  const board = ["ALİBEYKÖY", "EMİNÖNÜ"].map((to) =>
    front(
      sign(512, 128, (c) => {
        c.fillStyle = "#111315";
        c.fillRect(0, 0, 512, 128);
        c.fillStyle = "#ff6a2b";
        c.font = "bold 44px monospace";
        c.fillText(to, 18, 54, 320);
        c.fillText("4 dk", 370, 54);
        c.fillText(to, 18, 108, 320);
        c.fillText("12 dk", 370, 108);
      }),
    ),
  );
  return city.tram.platforms.map((o) => {
    const { solid, glass, kit } = pair();
    const f = frame(o.from, o.to),
      W = o.width;
    const y = (p: P) => heightAt(city.terrain, ...p);
    // A strip that follows the gentle slope of the street.
    function slab(
      s0: number,
      s1: number,
      t0: number,
      t1: number,
      lo: number,
      hi: number,
      color: string,
    ) {
      const n = Math.ceil((s1 - s0) / 4);
      for (let i = 0; i < n; i++) {
        const a = s0 + ((s1 - s0) * i) / n,
          b = s0 + ((s1 - s0) * (i + 1)) / n;
        const at = (s: number, t: number, h: number): V => {
          const p = point(f, s, t);
          // It comes down to the pavement at both ends.
          const down = h > 0 ? deckAt(s, f.l) - DECK : 0;
          return [p[0], y(p) + h + down, p[1]];
        };
        const face = (A: V, B: V, C: V, D: V) =>
          kit.quad("plain", color, A, B, C, D);
        face(at(a, t1, hi), at(b, t1, hi), at(b, t0, hi), at(a, t0, hi));
        for (const t of [t0, t1])
          face(at(a, t, lo), at(b, t, lo), at(b, t, hi), at(a, t, hi));
        for (const s of [i ? null : a, i === n - 1 ? b : null])
          if (s !== null)
            face(at(s, t0, lo), at(s, t1, lo), at(s, t1, hi), at(s, t0, hi));
      }
    }
    for (const [a, b] of [
      [0, RAMP],
      [RAMP, f.l - RAMP],
      [f.l - RAMP, f.l],
    ]) {
      slab(a, b, -W, 0, -0.4, 0.3, "#aaa9a5");
      slab(a, b, -0.34, 0.01, -0.1, 0.306, "#c9c7c1");
    }
    slab(RAMP, f.l - RAMP, -1.02, -0.5, 0.25, 0.314, "#e3bd3c");
    // Glazed guard rail at the back.
    slab(0.4, f.l - 0.4, -W + 0.06, -W + 0.11, 1.3, 1.35, steel);
    for (let s = 0.4; s < f.l; s += 1.98) {
      const p = point(f, s, -W + 0.08);
      kit.box(steel, f, s, y(p) + 0.3, -W + 0.08, 0.06, 1.05, 0.06);
      if (s + 1.9 < f.l)
        kit.box(
          "#cfe3df",
          f,
          s + 0.99,
          y(p) + 0.45,
          -W + 0.085,
          1.8,
          0.76,
          0.015,
          "smooth",
        );
    }
    if (!names.has(o.name))
      names.set(
        o.name,
        front(
          sign(1024, 116, (c) => {
            c.fillStyle = "#e9ecea";
            c.fillRect(0, 0, 1024, 116);
            c.fillStyle = "#4d3f94";
            c.fillRect(0, 0, 1024, 26);
            c.beginPath();
            c.arc(400, 71, 32, 0, 7);
            c.fill();
            c.textBaseline = "middle";
            c.fillStyle = "white";
            c.font = "bold 34px system-ui";
            c.textAlign = "center";
            c.fillText("T5", 400, 73);
            c.fillStyle = "#23262b";
            c.textAlign = "left";
            c.font = "bold 58px system-ui";
            c.fillText(o.name.toLocaleUpperCase("tr"), 446, 74);
            c.font = "bold 30px system-ui";
            c.fillText("← Çıkış", 26, 74);
            c.fillText("Çıkış →", 886, 74);
          }),
        ),
      );
    const planes: Parameters<typeof texts>[2] = [],
      leds: typeof planes = [];
    for (const u of [0.13, 0.37, 0.63, 0.87]) {
      const s = u * f.l,
        w = 4.4,
        back = -W + 0.42,
        base = y(point(f, s, -W / 2)) + 0.3;
      for (const side of [-1, 1]) {
        const e = s + (side * w) / 2;
        kit.box(steel, f, e, base, back, 0.13, 2.62, 0.13);
        kit.box(steel, f, e, base + 2.5, back + 0.75, 0.13, 0.13, 1.7);
        kit.box(
          "#cfe3df",
          f,
          e,
          base + 0.2,
          back + 0.55,
          0.02,
          2.2,
          0.95,
          "smooth",
        );
      }
      kit.box(steel, f, s, base + 2.5, back, w, 0.13, 0.13);
      kit.box(steel, f, s, base + 2.5, back + 1.6, w + 0.3, 0.13, 0.1);
      kit.box(steel, f, s, base + 0.2, back, w, 0.08, 0.08);
      kit.box(
        "#bcd6cf",
        f,
        s,
        base + 2.65,
        back + 0.75,
        w + 0.4,
        0.03,
        2.1,
        "smooth",
      );
      kit.box("#cfe3df", f, s, base + 0.3, back, w, 2.2, 0.02, "smooth");
      // Perforated steel bench.
      kit.box("#8f9495", f, s + 0.5, base + 0.44, back + 0.42, 2.8, 0.05, 0.46);
      kit.box("#8f9495", f, s + 0.5, base + 0.5, back + 0.17, 2.8, 0.42, 0.04);
      for (const e of [-0.7, 0.5, 1.7])
        kit.box("#7d8283", f, s + e, base, back + 0.4, 0.06, 0.46, 0.3);
      for (const side of [1, -1])
        planes.push({
          p: point(f, s, back + side * 0.03),
          y: base + 1.92,
          n: outward(f, side),
          w: 4.2,
          h: 0.42,
        });
    }
    for (const u of [0.25, 0.75]) {
      const s = u * f.l,
        base = y(point(f, s, -W / 2)) + 0.3;
      kit.box(steel, f, s, base, -W + 0.45, 0.14, 3, 0.14);
      kit.box(steel, f, s, base + 2.9, -W + 1.1, 0.12, 0.1, 1.5);
      kit.box("#1b1d1f", f, s, base + 2.36, -W + 1.2, 0.16, 0.44, 1.3);
      for (const side of [1, -1])
        leds.push({
          p: [
            point(f, s + side * 0.09, -W + 1.2)[0],
            point(f, s + side * 0.09, -W + 1.2)[1],
          ],
          y: base + 2.58,
          n: [f.dx * side, f.dz * side],
          w: 1.24,
          h: 0.32,
        });
      // Equipment cabinet.
      kit.box("#8b9096", f, s + 3, base, -W + 0.5, 1.7, 1.35, 0.62);
    }
    // Concrete blocks between the two tracks.
    if (o.track === 0)
      for (let s = 6; s < f.l; s += 14) {
        const base = y(point(f, s, 3.2));
        kit.box("#a9a69e", f, s, base, 3.25, 1.5, 0.5, 0.42);
        kit.box("#e3bd3c", f, s, base + 0.5, 3.25, 1.52, 0.08, 0.44);
      }
    texts(scene, names.get(o.name)!, planes);
    texts(scene, board[o.track], leds);
    return { solid, glass };
  });
}

function pier(o: City["piers"][number], scene: T.Scene) {
  const { solid, glass, kit } = pair();
  const f = frame(o.from, o.to),
    top = 0.42;
  const deck = rect(f, 0, f.l, -o.depth, 0);
  kit.prism("plain", "#77746b", deck, -0.12, top, concrete);
  for (let s = 0.6; s < f.l; s += 1.9)
    for (const t of [-0.4, -o.depth / 2, -o.depth + 0.5])
      kit.box("#4c4a43", f, s, level - 0.6, t, 0.34, 0.8, 0.34);
  kit.box("#d8b53c", f, f.l / 2, top, -0.12, f.l, 0.05, 0.24);
  // Lorry tyres hung as fenders along the berth.
  const n = Math.floor(f.l / 1.45),
    tyre = new Batch(),
    black = new T.Color("#26282a");
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) * f.l) / n,
      ring = (r: number, t: number, a: number): V => {
        const p = point(f, s + Math.cos(a) * r, t);
        return [p[0], top - 0.66 + Math.sin(a) * r, p[1]];
      };
    for (let j = 0; j < 18; j++) {
      const a = (j * Math.PI) / 9,
        b = a + Math.PI / 9;
      tyre.quad(
        ring(0.3, 0.36, a),
        ring(0.62, 0.36, a),
        ring(0.62, 0.36, b),
        ring(0.3, 0.36, b),
        black,
      );
      tyre.quad(
        ring(0.62, 0.02, a),
        ring(0.62, 0.36, a),
        ring(0.62, 0.36, b),
        ring(0.62, 0.02, b),
        black,
      );
    }
  }
  solid.xyz.push(...tyre.xyz);
  solid.uv.push(...tyre.uv);
  solid.rgb.push(...tyre.rgb);
  // Timber waiting room with an open veranda at one end.
  const s0 = 1.3,
    s1 = f.l - 1.5,
    t1 = -1.7,
    t0 = t1 - o.hut,
    room = s0 + (s1 - s0) * 0.26,
    H = 2.75;
  const hut = rect(f, room, s1, t0, t1),
    all = rect(f, s0, s1, t0, t1);
  const white = "#e9e8e2",
    dark = "#22262a";
  kit.prism("plain", white, hut, top, top + H, white);
  for (const e of [0, 1, 2, 3]) {
    const w = frame(hut[e], hut[(e + 1) % 4]);
    for (let h = 0.22; h < H; h += 0.22)
      kit.box("#cfcdc5", w, w.l / 2, top + h, 0.012, w.l, 0.018, 0.024);
    const count = Math.max(2, Math.round(w.l / 2)),
      span = w.l / count;
    for (let i = 0; i < count; i++) {
      const door = i === Math.floor(count / 2),
        s = (i + 0.5) * span;
      kit.arch(
        w,
        s,
        top + (door ? 0.05 : 0.85),
        door ? 1.5 : 1.05,
        door ? 2.15 : 1.35,
        {
          trim: dark,
          bars: dark,
          glass: "#4d5b61",
          flat: true,
          band: 0.08,
          proud: 0.05,
        },
      );
    }
    for (const s of [0.05, w.l - 0.05])
      kit.box(dark, w, s, top, 0.02, 0.1, H, 0.06);
  }
  for (const s of [s0 + 0.12, (s0 + room) / 2])
    for (const t of [t0 + 0.12, t1 - 0.12])
      kit.box(white, f, s, top, t, 0.18, H, 0.18);
  kit.roof(all, top + H, 1.75, 0.6, "#b4694a");
  // Tile courses read as fine lines from the quay.
  const railing = (a: P, b: P) => {
    const w = frame(a, b);
    for (const h of [0.55, 1])
      kit.box(dark, w, w.l / 2, top + h, 0, w.l, 0.05, 0.05);
    for (let s = 0; s <= w.l; s += 0.32)
      kit.box(dark, w, s, top, 0, 0.03, 1, 0.03);
  };
  railing(point(f, 0.1, -0.3), point(f, 0.1, -o.depth));
  railing(point(f, f.l - 0.1, -0.3), point(f, f.l - 0.1, -o.depth));
  kit.box("#7b5a3a", f, room + 2.2, top + 0.42, t1 + 0.4, 2, 0.06, 0.4);
  for (const s of [1.4, 3])
    kit.box(dark, f, room + s, top, t1 + 0.4, 0.06, 0.44, 0.36);
  const plate = front(
    sign(256, 64, (c) => {
      c.fillStyle = "#f2f1ec";
      c.fillRect(0, 0, 256, 64);
      c.strokeStyle = "#16191c";
      c.lineWidth = 6;
      c.strokeRect(3, 3, 250, 58);
      c.fillStyle = "#16191c";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "bold 42px Georgia";
      c.fillText(o.name, 128, 35);
    }),
  );
  const mid = (room + s1) / 2;
  texts(scene, plate, [
    {
      p: point(f, mid, t1 + 0.09),
      y: top + 2.5,
      n: outward(f),
      w: 1.5,
      h: 0.36,
    },
    {
      p: point(f, mid, t0 - 0.09),
      y: top + 2.5,
      n: outward(f, -1),
      w: 1.5,
      h: 0.36,
    },
  ]);
  return { solid, glass };
}

function quay(city: City) {
  const { solid, glass, kit } = pair();
  const y = (p: P) => heightAt(city.terrain, ...p);
  const [x0, z0, x1, z1] = city.box;
  const line = city.shore.near;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    if (
      Math.max(a[0], b[0]) < x0 - 120 ||
      Math.min(a[0], b[0]) > x1 + 120 ||
      Math.max(a[1], b[1]) < z0 - 120 ||
      Math.min(a[1], b[1]) > z1 + 120
    )
      continue;
    const f = frame(a, b),
      n = Math.ceil(f.l / 3);
    for (let j = 0; j < n; j++) {
      const s = (f.l * j) / n,
        e = (f.l * (j + 1)) / n,
        mid = point(f, (s + e) / 2);
      const at = (u: number, t: number, h: number): V => {
        const p = point(f, u, t);
        return [p[0], y(p) + h, p[1]];
      };
      const open = city.tram.tracks.some((t) =>
        t.some((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1]) < 4),
      );
      const h = open ? 0 : 0.16;
      const foot = (u: number): V => [
        point(f, u, 0.02)[0],
        level - 0.4,
        point(f, u, 0.02)[1],
      ];
      kit.quad(
        "plain",
        j % 2 ? "#8c897f" : "#87847b",
        foot(s),
        foot(e),
        at(e, 0.02, h),
        at(s, 0.02, h),
      );
      if (open) continue;
      kit.quad(
        "plain",
        j % 2 ? "#c4c0b6" : "#bdb9af",
        at(s, 0.02, h),
        at(e, 0.02, h),
        at(e, -0.7, h),
        at(s, -0.7, h),
      );
      kit.quad(
        "plain",
        "#a5a198",
        at(s, -0.7, -0.1),
        at(e, -0.7, -0.1),
        at(e, -0.7, h),
        at(s, -0.7, h),
      );
    }
  }
  // Tram viaduct where the shoreline cuts in between Balat and Fener.
  city.tram.tracks.forEach((track, k) => {
    for (let i = 1; i < track.length; i++) {
      if (!wet(city, track[i]) && !wet(city, track[i - 1])) continue;
      const f = frame(track[i - 1], track[i]),
        out = 2.35,
        t0 = -1.9;
      kit.prism(
        "plain",
        "#9a978e",
        rect(f, -0.03, f.l + 0.03, t0, out),
        -0.6,
        0.045,
        "#c9c6be",
      );
      if (i % 2) continue;
      kit.box(steel, f, 0, 0, out - 0.1, 0.05, 1.05, 0.05);
      for (const h of [0.5, 1])
        kit.box(steel, f, 0, h, out - 0.1, f.l * 2 + 0.1, 0.05, 0.05);
      if (i % 8 === 0)
        kit.box("#7d7a72", f, 0, level - 0.8, k ? 0.6 : 0.4, 1, 1.4, 2.6);
    }
  });
  return { solid, glass };
}

const hulls = [
  ["#f1efe8", "#8a4f2c"],
  ["#eceae2", "#2f6a5b"],
  ["#dfe6e8", "#35588a"],
  ["#f1efe8", "#a93f33"],
];
function boats(city: City) {
  const { solid, glass, kit } = pair();
  for (const { p, angle, style } of city.boats) {
    const f: Frame = { o: p, dx: Math.sin(angle), dz: Math.cos(angle), l: 1 };
    const [white, trim] = hulls[style];
    // Stations from the transom to the raised bow: position, half-beam, sheer.
    const lines = [
      [-3, 0.85, 0.72],
      [-1.4, 1.08, 0.66],
      [0.6, 1.08, 0.72],
      [2.1, 0.72, 0.9],
      [3.2, 0.04, 1.15],
    ];
    const at = (s: number, t: number, h: number): V => {
      const q = point(f, s, t);
      return [q[0], level + h, q[1]];
    };
    for (let i = 1; i < lines.length; i++) {
      const [a, b, c] = lines[i - 1],
        [d, e, g] = lines[i];
      for (const m of [-1, 1]) {
        kit.quad(
          "plain",
          white,
          at(a, m * b * 0.7, -0.2),
          at(d, m * e * 0.7, -0.2),
          at(d, m * e, g - 0.14),
          at(a, m * b, c - 0.14),
        );
        kit.quad(
          "plain",
          trim,
          at(a, m * b, c - 0.14),
          at(d, m * e, g - 0.14),
          at(d, m * e, g),
          at(a, m * b, c),
        );
      }
      if (style !== 2 && i === 1)
        kit.box("#d9d9d4", f, -2.9, level + 0.6, 0, 0.04, 1.4, 0.04);
      kit.quad(
        "plain",
        "#b08a5c",
        at(a, -b, c - 0.1),
        at(d, -e, g - 0.1),
        at(d, e, g - 0.1),
        at(a, b, c - 0.1),
      );
    }
    kit.quad(
      "plain",
      white,
      at(-3, -0.6, -0.2),
      at(-3, 0.6, -0.2),
      at(-3, 0.85, 0.72),
      at(-3, -0.85, 0.72),
    );
    if (style !== 2) {
      kit.box(white, f, 0.5, level + 0.55, 0, 1.9, 0.75, 1.4);
      kit.box("#3a4a52", f, 0.5, level + 1.3, 0, 1.8, 0.42, 1.32);
      kit.box(white, f, 0.45, level + 1.72, 0, 2.2, 0.08, 1.6);
    } else
      for (const s of [-1.6, 0.1])
        kit.box("#9a7448", f, s, level + 0.62, 0, 0.3, 0.06, 1.9);
    for (const s of [-1.8, 1])
      kit.box("#d9632f", f, s, level + 0.2, 1.12, 0.22, 0.42, 0.22);
  }
  return { solid, glass };
}

// White two-deck passenger ferry of the Golden Horn line.
function vessel(material: T.Material, glass: T.Material) {
  const { solid, glass: panes, kit } = pair();
  const f: Frame = { o: [0, 0], dx: 0, dz: 1, l: 1 };
  const plan = (k: number, s: number): P[] =>
    (
      [
        [-19, 3.1],
        [-16, 4.1],
        [10, 4.1],
        [16, 2.8],
        [20, 0.15],
        [20, -0.15],
        [16, -2.8],
        [10, -4.1],
        [-16, -4.1],
        [-19, -3.1],
      ] as P[]
    )
      .map(([a, b]) => point(f, a * s, b * k))
      .reverse();
  kit.prism("plain", "#1f3350", plan(0.93, 0.97), -0.5, 0.9);
  kit.prism("plain", "#f1f2ef", plan(1, 1), 0.9, 2.1, "#c9c4b6");
  for (const [y, a, b, w] of [
    [2.1, -16, 10.5, 3.6],
    [4.8, -13.5, 7, 3.3],
  ]) {
    kit.prism("plain", "#f1f2ef", rect(f, a, b, -w, w), y, y + 2.45, "#e4e5e1");
    for (const side of [-1, 1])
      for (let s = a + 1.2; s < b - 1; s += 1.75)
        kit.box("#33434e", f, s, y + 0.95, side * (w + 0.01), 1.35, 0.95, 0.05);
    kit.box(
      "#f1f2ef",
      f,
      (a + b) / 2,
      y + 2.45,
      0,
      b - a + 1.4,
      0.16,
      w * 2 + 0.7,
    );
  }
  kit.box("#f1f2ef", f, 4.2, 7.4, 0, 3.4, 2.1, 4);
  kit.box("#33434e", f, 4.2, 8.2, 0, 3.46, 0.8, 4.06);
  kit.box("#e0b23a", f, -4.5, 7.4, 0, 2.2, 2.3, 1.7);
  kit.box("#1c1f24", f, -4.5, 9.7, 0, 2.24, 0.5, 1.74);
  kit.box("#d8d9d6", f, 2.6, 9.4, 0, 0.12, 3, 0.12);
  const group = new T.Group();
  group.add(tidy(solid, material));
  if (panes.xyz.length) group.add(panes.mesh(glass));
  return group;
}
function crescent() {
  return sign(192, 128, (c) => {
    c.fillStyle = "#e30a17";
    c.fillRect(0, 0, 192, 128);
    c.fillStyle = "white";
    c.beginPath();
    c.arc(70, 64, 32, 0, 7);
    c.fill();
    c.fillStyle = "#e30a17";
    c.beginPath();
    c.arc(78, 64, 25.6, 0, 7);
    c.fill();
    c.fillStyle = "white";
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = Math.PI + (i * Math.PI) / 5,
        r = i % 2 ? 6.1 : 16;
      c.lineTo(117 + r * Math.cos(a), 64 + r * Math.sin(a));
    }
    c.fill();
  });
}
// Flat faces must report the side the sun reaches, or they shadow themselves.
function tidy(batch: Batch, material: T.Material, cast = true) {
  const mesh = batch.mesh(material),
    n = mesh.geometry.getAttribute("normal");
  for (let i = 0; i < n.count; i++)
    if (n.getY(i) < -0.5) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}

// Hasköy across the water, sketched as hazy blocks. The heights are invented.
function opposite(city: City, scene: T.Scene) {
  const batch = new Batch(),
    r = random(city.seed ^ 8123);
  const tones = [
    "#cdb9a0",
    "#c98f73",
    "#d8d2c4",
    "#b7a995",
    "#c7a27e",
    "#d9c79c",
  ];
  const coast = city.shore.far,
    land: P[] = [
      ...coast,
      [4000, coast.at(-1)![1]],
      [4000, -4000],
      [coast[0][0], -4000],
    ];
  const step = 22,
    x0 = Math.min(...coast.map((p) => p[0])) - 60,
    x1 = Math.max(...coast.map((p) => p[0])) + 60,
    z0 = Math.min(...coast.map((p) => p[1])) - 60,
    z1 = Math.max(...coast.map((p) => p[1])) + 60;
  const nx = Math.ceil((x1 - x0) / step) + 1,
    nz = Math.ceil((z1 - z0) / step) + 1;
  // Distance inland decides the height; both ends sink into the haze.
  const inland = (p: P) =>
    inside(p, land)
      ? coast.reduce(
          (d, q, i) => (i ? Math.min(d, near(p, coast[i - 1], q)) : d),
          Infinity,
        )
      : 0;
  const ends = [coast[0], coast.at(-1)!];
  const hill = (p: P, d: number) =>
    level +
    0.6 +
    46 *
      (1 - Math.exp(-d / 170)) *
      (0.75 + 0.25 * Math.sin((p[0] + p[1]) / 170)) *
      Math.min(
        1,
        ...ends.map((e) => Math.hypot(p[0] - e[0], p[1] - e[1]) / 260),
      );
  const nodes = Array.from({ length: nx * nz }, (_, i) => {
    const p: P = [x0 + (i % nx) * step, z0 + Math.floor(i / nx) * step],
      d = inland(p);
    return { p, d, y: hill(p, d) };
  });
  const green = new T.Color("#7d8a70"),
    roof = new T.Color("#a8604a");
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const k = i + j * nx,
        cell = [nodes[k], nodes[k + 1], nodes[k + nx + 1], nodes[k + nx]];
      if (cell.every((n) => !n.d) || cell.every((n) => n.d > 300)) continue;
      const [A, B, C, D] = cell.map(({ p, y }): V => [p[0], y, p[1]]);
      batch.quad(A, B, C, D, green);
      if (cell.some((n) => n.d < 12) || r() < 0.18) continue;
      const f = frame(
        [cell[0].p[0] + step / 2, cell[0].p[1] + step / 2],
        [cell[0].p[0] + step / 2 + 1, cell[0].p[1] + step / 2 + r() - 0.5],
      );
      const w = 5.5 + r() * 3.5,
        l = 5 + r() * 3,
        h = 7 + r() * 9,
        b = rect(f, -w, w, -l, l),
        base = Math.min(...cell.map((n) => n.y)) - 1,
        tone = new T.Color(tones[Math.floor(r() * tones.length)]);
      b.forEach((p, m) => {
        const q = b[(m + 1) % 4],
          shade = tone.clone().multiplyScalar(0.72 + 0.14 * (m % 3)),
          g = frame(p, q),
          a = point(g, g.l * 0.12, 0.1),
          c = point(g, g.l * 0.88, 0.1);
        const face = (u: P, v: P, y: number, Y: number, color: T.Color) =>
          batch.quad(
            [u[0], y, u[1]],
            [v[0], y, v[1]],
            [v[0], Y, v[1]],
            [u[0], Y, u[1]],
            color,
          );
        face(p, q, base, base + h + 1, shade);
        // Rows of windows, as darker bands.
        for (let v = 4.4; v < h; v += 3)
          face(
            a,
            c,
            base + v,
            base + v + 1.3,
            shade.clone().multiplyScalar(0.62),
          );
      });
      batch.flat(b, base + h + 1, r() < 0.55 ? roof : tone);
    }
  const strength = { value: 0 },
    haze = { value: new T.Color("#dde2e8") };
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    fog: false,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { strength, haze, night });
    // It stands beyond the far plane, so pin it just in front of the sky.
    // Relative depth is kept in the last sliver of the range.
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      gl_Position.z = gl_Position.w * (0.999995 - 0.00006 / (1.0 + gl_Position.w * 0.01));`,
    );
    shader.fragmentShader =
      "uniform float strength,night; uniform vec3 haze;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        "outgoingLight = mix(mix(haze, vec3(.024,.026,.038), night), outgoingLight, strength);\n#include <opaque_fragment>",
      );
  };
  const mesh = batch.mesh(material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  return (x: number, z: number) => {
    const d = city.shore.near.reduce(
      (best, p, i, all) =>
        i ? Math.min(best, near([x, z], all[i - 1], p)) : best,
      Infinity,
    );
    strength.value = 0.36 * Math.max(0, Math.min(1, (150 - d) / 80));
    mesh.visible = strength.value > 0.01;
  };
}

function ripples() {
  const n = 256,
    data = new Uint8Array(n * n * 4),
    r = random(771);
  // Whole numbers of waves keep the tile seamless.
  const waves = Array.from({ length: 26 }, () => {
    const k = 2 + Math.floor(r() * 15),
      a = r() * 2.2 - 0.6;
    return [
      Math.round(k * Math.cos(a)),
      Math.round(k * Math.sin(a)),
      r() * 7,
      0.55 / Math.sqrt(k),
    ];
  });
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let u = 0,
        v = 0;
      for (const [p, q, phase, h] of waves) {
        const c =
          Math.cos(((p * i + q * j) * 2 * Math.PI) / n + phase) * h * 0.09;
        u += c * p;
        v += c * q;
      }
      const l = Math.hypot(u, v, 1);
      data.set(
        [u / l, v / l, 1 / l].map((c) => 127.5 + 127.5 * c),
        (j * n + i) * 4,
      );
      data[(j * n + i) * 4 + 3] = 255;
    }
  const map = new T.DataTexture(data, n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.setScalar(1 / 11);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}

export function shoreline(city: City, scene: T.Scene, sky: T.Texture) {
  const sea = new Batch();
  for (const p of city.water) sea.flat(p, level, new T.Color("#ffffff"));
  const waves = ripples();
  const water = sea.mesh(
    new T.MeshStandardMaterial({
      color: "#2f5260",
      roughness: 0.36,
      metalness: 0,
      normalMap: waves,
      normalScale: new T.Vector2(0.3, 0.3),
      envMap: sky,
      envMapIntensity: 0.5,
      side: T.DoubleSide,
    }),
  );
  // Triangulation order must not decide which side is lit.
  const normals = water.geometry.getAttribute("normal");
  for (let i = 0; i < normals.count; i++) normals.setXYZ(i, 0, 1, 0);
  scene.add(water);
  const solid = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const glass = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.32,
    shininess: 90,
    depthWrite: false,
  });
  for (const part of [
    ...stops(city, scene).map((o) => ({ ...o, cast: true })),
    ...city.piers.map((o) => ({ ...pier(o, scene), cast: true })),
    { ...quay(city), cast: false },
    { ...boats(city), cast: false },
  ]) {
    if (part.solid.xyz.length) {
      scene.add(tidy(part.solid, solid, part.cast));
    }
    if (part.glass.xyz.length) scene.add(part.glass.mesh(glass));
  }
  const view = opposite(city, scene);
  const cloth = crescent();
  const flag = (parent: T.Object3D, at: V, w: number, turn: number) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, w / 1.5), cloth);
    m.position.set(...at);
    m.rotation.y = turn;
    parent.add(m);
  };
  for (const { p, angle, style } of city.boats)
    if (style !== 2) {
      const stern: P = [
        p[0] - Math.sin(angle) * 3.2,
        p[1] - Math.cos(angle) * 3.2,
      ];
      flag(scene, [stern[0], level + 1.75, stern[1]], 0.6, angle + 1.2);
    }
  const ship = vessel(solid, glass);
  flag(ship, [0, 5.4, -19.4], 1.8, Math.PI / 2);
  scene.add(ship);
  const route = track(city.ferry);
  return {
    view,
    ferry: ship.position,
    flow(time: number, x: number, z: number) {
      const lap = route.length / 4.6,
        clock = (time / lap + 0.36) % 2,
        back = clock > 1;
      const at = route.sample((back ? 2 - clock : clock) * route.length);
      ship.position.set(at.x, level + Math.sin(time * 0.9) * 0.05, at.z);
      ship.rotation.y = at.angle + (back ? Math.PI : 0);
      ship.visible = Math.hypot(at.x - x, at.z - z) < 280;
      waves.offset.set((time * 0.017) % 1, (time * 0.011) % 1);
    },
  };
}
// Platforms and piers the bicycle has to go around; a cat walks onto the first.
const around = (areas: { from: P; to: P; depth: number }[]): [P, P][] =>
  areas.flatMap(({ from, to, depth }) => {
    const f = frame(from, to),
      p = rect(f, 0, f.l, -depth, 0);
    return p.map((a, i): [P, P] => [a, p[(i + 1) % 4]]);
  });
export const pierEdges = (city: City) => around(city.piers);
export const platformEdges = (city: City) =>
  around(city.tram.platforms.map((o) => ({ ...o, depth: o.width })));
