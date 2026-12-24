import * as T from "three";
import type { Batch } from "./batch";
import type { P } from "./world";

// Small solid-modelling kit shared by the landmark buildings. All heights are
// absolute metres; `t` is the distance out of a wall and `s` runs along it.
export type Role = "plain" | "brick" | "stone" | "smooth" | "timber" | "leaf";
export type Pick = (role: Role, color: string) => [Batch, T.Color];
type V = [number, number, number];
export type Frame = { o: P; dx: number; dz: number; l: number };
type ArchLook = {
  trim: string;
  glass?: string;
  bars?: string;
  t?: number;
  band?: number;
  flat?: boolean;
  proud?: number;
};

export const frame = (o: P, to: P): Frame => {
  const l = Math.hypot(to[0] - o[0], to[1] - o[1]) || 1;
  return { o, dx: (to[0] - o[0]) / l, dz: (to[1] - o[1]) / l, l };
};
export const edges = (p: P[]) =>
  p.map((a, i) => frame(a, p[(i + 1) % p.length]));
export const point = (f: Frame, s: number, t = 0): P => [
  f.o[0] + f.dx * s - f.dz * t,
  f.o[1] + f.dz * s + f.dx * t,
];
const area = (p: P[]) =>
  p.reduce((sum, [x, z], i) => {
    const [u, v] = p[(i + 1) % p.length];
    return sum + (x * v - u * z) / 2;
  }, 0);
export const rect = (
  f: Frame,
  s0: number,
  s1: number,
  t0: number,
  t1: number,
) => {
  const p = [
    point(f, s0, t0),
    point(f, s1, t0),
    point(f, s1, t1),
    point(f, s0, t1),
  ];
  return area(p) > 0 ? p.reverse() : p;
};
export const ngon = (x: number, z: number, r: number, n: number, phase = 0) =>
  Array.from({ length: n }, (_, i): P => {
    const a = phase - (i * 2 * Math.PI) / n;
    return [x + r * Math.cos(a), z + r * Math.sin(a)];
  });
// Offset a footprint outwards; mitres are limited on sharp corners.
export function grow(p: P[], d: number): P[] {
  const e = edges(p);
  return p.map(([x, z], i) => {
    const a = e[(i + p.length - 1) % p.length],
      b = e[i];
    const nx = -a.dz - b.dz,
      nz = a.dx + b.dx,
      k = d / Math.max(0.6, 1 + a.dx * b.dx + a.dz * b.dz);
    return [x + nx * k, z + nz * k];
  });
}
// Centre and radius of the largest circle that fits in a footprint.
export function centre(p: P[]) {
  const xs = p.map((a) => a[0]),
    zs = p.map((a) => a[1]);
  const x0 = Math.min(...xs),
    z0 = Math.min(...zs),
    w = Math.max(...xs) - x0,
    h = Math.max(...zs) - z0;
  const e = edges(p);
  let best = { x: x0 + w / 2, z: z0 + h / 2, r: 0 };
  for (let i = 1; i < 40; i++)
    for (let j = 1; j < 40; j++) {
      const x = x0 + (w * i) / 40,
        z = z0 + (h * j) / 40;
      let r = Infinity,
        odd = false;
      for (const f of e) {
        const s = (x - f.o[0]) * f.dx + (z - f.o[1]) * f.dz,
          c = Math.max(0, Math.min(f.l, s));
        r = Math.min(
          r,
          Math.hypot(x - f.o[0] - f.dx * c, z - f.o[1] - f.dz * c),
        );
        const v = f.o[1] + f.dz * f.l;
        if (f.o[1] > z !== v > z)
          odd = odd !== x < f.o[0] + ((z - f.o[1]) / f.dz) * f.dx;
      }
      if (odd && r > best.r) best = { x, z, r };
    }
  return best;
}

export class Kit {
  constructor(
    readonly pick: Pick,
    readonly detail: boolean,
  ) {}
  quad(role: Role, color: string, a: V, b: V, c: V, d: V, w = 1, h = 1) {
    const [batch, tint] = this.pick(role, color);
    batch.quad(a, b, c, d, tint, w, h);
  }
  tri(color: string, a: V, b: V, c: V) {
    const [batch, tint] = this.pick("plain", color);
    batch.tri(a, b, c, tint);
  }
  wall(role: Role, color: string, a: P, b: P, y0: number, y1: number) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [batch, tint] = this.pick(role, color);
    const A: V = [a[0], y0, a[1]],
      C: V = [b[0], y1, b[1]];
    // Absolute heights keep the courses continuous between storeys.
    batch.tri(A, [b[0], y0, b[1]], C, tint, 0, y0, l, y0, l, y1);
    batch.tri(A, C, [a[0], y1, a[1]], tint, 0, y0, l, y1, 0, y1);
  }
  prism(
    role: Role,
    color: string,
    p: P[],
    y0: number,
    y1: number,
    roof?: string,
  ) {
    p.forEach((a, i) =>
      this.wall(role, color, a, p[(i + 1) % p.length], y0, y1),
    );
    if (roof) this.flat(p, y1, roof);
  }
  flat(p: P[], y: number, color: string) {
    const [batch, tint] = this.pick("plain", color);
    batch.flat(p, y, tint);
  }
  // Alternating Byzantine courses of brick and pale stone.
  courses(p: P[], y0: number, y1: number, brick: string, stone: string) {
    if (!this.detail) return this.prism("plain", "#a58a74", p, y0, y1);
    for (let y = y0, j = 0; y < y1; j++) {
      const top = Math.min(y1, y + (j % 2 ? 0.34 : 0.52));
      this.prism(j % 2 ? "stone" : "brick", j % 2 ? stone : brick, p, y, top);
      y = top;
    }
  }
  // Projecting string course or eaves around a closed footprint.
  ledge(p: P[], y: number, h: number, out: number, color: string) {
    const q = grow(p, out);
    p.forEach((a, i) => {
      const j = (i + 1) % p.length,
        b = p[j],
        c = q[j],
        d = q[i];
      this.wall("plain", color, d, c, y, y + h);
      for (const [level, shade] of [
        [y, "#5d5851"],
        [y + h, color],
      ] as const)
        this.quad(
          "plain",
          shade,
          [a[0], level, a[1]],
          [b[0], level, b[1]],
          [c[0], level, c[1]],
          [d[0], level, d[1]],
        );
    });
  }
  box(
    color: string,
    f: Frame,
    s: number,
    y: number,
    t: number,
    w: number,
    h: number,
    d: number,
    role: Role = "plain",
  ) {
    this.prism(
      role,
      color,
      rect(f, s - w / 2, s + w / 2, t - d / 2, t + d / 2),
      y,
      y + h,
      color,
    );
  }
  lathe(
    role: Role,
    color: string,
    x: number,
    z: number,
    profile: [number, number][],
    n: number,
    phase = 0,
    rib?: string,
  ) {
    const at = (r: number, y: number, i: number): V => {
      const a = phase + (i * 2 * Math.PI) / n;
      return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
    };
    for (let j = 1; j < profile.length; j++) {
      const [r, y] = profile[j - 1],
        [R, Y] = profile[j],
        w = (Math.PI * (r + R)) / n;
      for (let i = 0; i < n; i++)
        this.quad(
          role,
          rib && i % 2 ? rib : color,
          at(r, y, i),
          at(r, y, i + 1),
          at(R, Y, i + 1),
          at(R, Y, i),
          w,
          Math.hypot(R - r, Y - y),
        );
    }
  }
  dome(
    x: number,
    z: number,
    y: number,
    r: number,
    h: number,
    color: string,
    rib?: string,
  ) {
    const small = r < 2.5;
    const steps = !this.detail ? 5 : small ? 6 : 9;
    const profile = Array.from(
      { length: steps + 1 },
      (_, j): [number, number] => {
        const a = (j * Math.PI) / 2 / steps;
        return [r * Math.cos(a), y + h * Math.sin(a)];
      },
    );
    this.lathe(
      "plain",
      color,
      x,
      z,
      profile,
      !this.detail ? 12 : small ? 20 : 32,
      0,
      rib ?? color,
    );
  }
  finial(x: number, z: number, y: number, k = 1, color = "#c9a14c") {
    if (!this.detail) return;
    this.lathe(
      "plain",
      color,
      x,
      z,
      [
        [0.16 * k, y],
        [0.06 * k, y + 0.2 * k],
        [0.2 * k, y + 0.42 * k],
        [0.05 * k, y + 0.65 * k],
        [0.13 * k, y + 0.8 * k],
        [0.04 * k, y + 0.96 * k],
        [0, y + 1.5 * k],
      ],
      8,
    );
  }
  cross(f: Frame, s: number, t: number, y: number, h: number, color: string) {
    const w = h * 0.1;
    this.box(color, f, s, y, t, w, h, w);
    this.box(color, f, s, y + h * 0.6, t, w, w, h * 0.58);
    this.box(color, f, s, y + h * 0.8, t, w, w, h * 0.3);
  }
  // Glazed opening framed by a proud surround. `h` includes the round head.
  arch(f: Frame, s: number, y: number, w: number, h: number, look: ArchLook) {
    if (!this.detail) return;
    const { trim, t = 0, band = 0.16, flat = false, proud = 0.13 } = look;
    const glass = look.glass ?? "#2d3a42",
      n = flat ? 1 : 10,
      spring = flat ? y + h : y + h - w / 2;
    const at = (u: number, v: number, d: number): V => {
      const [x, z] = point(f, s + u, t + d);
      return [x, v, z];
    };
    const ring = (extra: number): [number, number][] => {
      const r = w / 2 + extra;
      if (flat)
        return [
          [r, y],
          [r, y + h + extra],
          [-r, y + h + extra],
          [-r, y],
        ];
      return [
        [r, y],
        ...Array.from({ length: n + 1 }, (_, j): [number, number] => {
          const a = (j * Math.PI) / n;
          return [r * Math.cos(a), spring + r * Math.sin(a)];
        }),
        [-r, y],
      ];
    };
    const inner = ring(0),
      outer = ring(band);
    for (let j = 1; j < inner.length; j++) {
      const [a, b] = inner[j - 1],
        [c, d] = inner[j],
        [A, B] = outer[j - 1],
        [C, D] = outer[j];
      this.tri(glass, at(0, y, 0.02), at(a, b, 0.02), at(c, d, 0.02));
      this.quad(
        "plain",
        trim,
        at(a, b, proud),
        at(A, B, proud),
        at(C, D, proud),
        at(c, d, proud),
      );
      this.quad(
        "plain",
        "#5f5a53",
        at(a, b, 0.02),
        at(a, b, proud),
        at(c, d, proud),
        at(c, d, 0.02),
      );
      this.quad(
        "plain",
        trim,
        at(A, B, 0),
        at(A, B, proud),
        at(C, D, proud),
        at(C, D, 0),
      );
    }
    const strip = (u: number, v: number, W: number, H: number) =>
      this.quad(
        "plain",
        look.bars!,
        at(u - W / 2, v, 0.045),
        at(u + W / 2, v, 0.045),
        at(u + W / 2, v + H, 0.045),
        at(u - W / 2, v + H, 0.045),
      );
    if (look.bars) {
      const columns = w > 1.5 ? 4 : w > 0.7 ? 2 : 1;
      for (let j = 1; j < columns; j++) {
        const u = (j / columns - 0.5) * w;
        const top = flat ? y + h : spring + Math.sqrt(w * w * 0.25 - u * u);
        strip(u, y, 0.055, top - y);
      }
      for (let v = y + 0.72; v < spring + 0.1; v += 0.72) strip(0, v, w, 0.055);
      for (const u of [-1, 1]) strip(u * (w / 2 - 0.035), y, 0.07, spring - y);
      strip(0, y, w, 0.08);
    }
  }
  round(f: Frame, s: number, y: number, r: number, trim: string, t = 0) {
    if (!this.detail) return;
    const at = (q: number, i: number, d: number): V => {
      const a = (i * Math.PI) / 8,
        [x, z] = point(f, s + q * Math.cos(a), t + d);
      return [x, y + q * Math.sin(a), z];
    };
    for (let i = 0; i < 16; i++) {
      this.tri("#2d3a42", at(0, 0, 0.03), at(r, i, 0.03), at(r, i + 1, 0.03));
      this.quad(
        "plain",
        trim,
        at(r, i, 0.12),
        at(r * 1.24, i, 0.12),
        at(r * 1.24, i + 1, 0.12),
        at(r, i + 1, 0.12),
      );
      if (i % 2 === 0)
        this.tri(
          trim,
          at(0, 0, 0.06),
          at(r, i - 0.13, 0.06),
          at(r, i + 0.13, 0.06),
        );
    }
  }
  // Each eaves edge climbs to its own projection on the ridge. `inset` 1 gives
  // a hipped roof and 0 a gable.
  roof(
    p: P[],
    y: number,
    rise: number,
    over: number,
    color: string,
    inset = 1,
  ) {
    const f = edges(p).reduce((a, b) => (b.l > a.l ? b : a)),
      q = grow(p, over);
    const local = q.map(([x, z]) => [
      (x - f.o[0]) * f.dx + (z - f.o[1]) * f.dz,
      -(x - f.o[0]) * f.dz + (z - f.o[1]) * f.dx,
    ]);
    const S = local.map((a) => a[0]),
      R = local.map((a) => a[1]);
    const mid = (Math.min(...R) + Math.max(...R)) / 2,
      half = ((Math.max(...R) - Math.min(...R)) / 2) * inset;
    let lo = Math.min(...S) + half,
      hi = Math.max(...S) - half;
    if (lo > hi) lo = hi = (lo + hi) / 2;
    const top = (i: number): V => {
      const [x, z] = point(f, Math.max(lo, Math.min(hi, S[i])), mid);
      return [x, y + rise, z];
    };
    q.forEach((a, i) => {
      const j = (i + 1) % q.length,
        b = q[j];
      this.quad(
        "plain",
        color,
        [a[0], y, a[1]],
        [b[0], y, b[1]],
        top(j),
        top(i),
      );
    });
    this.ledge(p, y - 0.16, 0.17, over, "#71665a");
  }
  minaret(
    x: number,
    z: number,
    y0: number,
    neck: number,
    h: number,
    r: number,
  ) {
    const stone = "#c9c2b2",
      n = this.detail ? 16 : 8,
      top = y0 + h,
      gallery = neck + (top - neck) * 0.64;
    const f: Frame = { o: [x, z], dx: 1, dz: 0, l: 1 };
    const k = r * 1.5;
    this.prism("stone", stone, rect(f, -k, k, -k, k), y0 - 1.5, neck);
    this.ledge(rect(f, -k, k, -k, k), neck - 0.2, 0.22, 0.1, stone);
    this.lathe(
      "smooth",
      stone,
      x,
      z,
      [
        [k * 1.2, neck],
        [r * 1.12, neck + r * 2],
        [r, neck + r * 2.1],
        [r * 0.93, gallery],
        [r * 1.75, gallery + r * 1.1],
      ],
      n,
    );
    // Gallery floor, parapet and the thinner shaft behind it.
    this.lathe(
      "smooth",
      "#d8d1c1",
      x,
      z,
      [
        [r * 1.8, gallery + r * 1.1],
        [r * 1.8, gallery + r * 1.1 + 1],
        [r * 1.66, gallery + r * 1.1 + 1],
        [r * 1.66, gallery + r * 1.1 + 0.04],
        [r * 0.8, gallery + r * 1.1 + 0.04],
      ],
      n,
    );
    const cone = top - r * 4.6;
    this.lathe(
      "smooth",
      stone,
      x,
      z,
      [
        [r * 0.8, gallery + r],
        [r * 0.78, cone],
      ],
      n,
    );
    this.lathe(
      "plain",
      "#737d84",
      x,
      z,
      [
        [r * 1.02, cone],
        [r * 0.96, cone + 0.12],
        [0.05, top],
      ],
      n,
    );
    this.finial(x, z, top - 0.15, 0.9);
  }
}
