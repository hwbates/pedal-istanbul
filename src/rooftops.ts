import * as T from "three";
import { Batch } from "./batch";
import { KERB, MEETING, eaves } from "./eaves.mjs";
import { coats, kitty } from "./kitty";
import { random } from "./math.mjs";
import { lite } from "./quality";
import type { City } from "./world";

type V = [number, number, number];
type Cell = [number, number, number, number];
const col = (s: string) => new T.Color(s);

/** Everything up here shares one small page: grain, wood, tiles, cloth, paws. */
function page() {
  const N = 512,
    canvas = document.createElement("canvas");
  canvas.width = canvas.height = N;
  const g = canvas.getContext("2d")!,
    r = random(1923);
  const cell = (i: number, draw: (n: number) => void): Cell => {
    const n = N / 2,
      x = (i % 2) * n,
      y = Math.floor(i / 2) * n;
    g.save();
    g.beginPath();
    g.rect(x, y, n, n);
    g.clip();
    g.translate(x, y);
    draw(n);
    g.restore();
    const e = 2;
    return [(x + e) / N, 1 - (y + n - e) / N, (x + n - e) / N, 1 - (y + e) / N];
  };
  const grain = cell(0, (n) => {
    g.fillStyle = "#e9e6e0";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 90; i++) {
      const s = 12 + r() * 60;
      g.fillStyle = r() < 0.5 ? "#fff2" : "#4a403414";
      g.beginPath();
      g.ellipse(r() * n, r() * n, s, s * (0.3 + r() * 0.5), r() * 3, 0, 7);
      g.fill();
    }
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = r() < 0.5 ? "#fff3" : "#0002";
      g.fillRect(r() * n, r() * n, 1.4, 1.4);
    }
  });
  const wood = cell(1, (n) => {
    g.fillStyle = "#e4d8c4";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = r() < 0.6 ? "#6b4d2c33" : "#fff3";
      g.lineWidth = 0.6 + r() * 1.6;
      const y = r() * n;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(n / 3, y + r() * 8 - 4, n / 1.5, y + r() * 8 - 4, n, y);
      g.stroke();
    }
  });
  const stripes = cell(2, (n) => {
    // A kilim for the meeting, and awning cloth.
    const c = [
      "#9f2f28",
      "#d8a441",
      "#2f4a63",
      "#efe3cb",
      "#9f2f28",
      "#3d6550",
    ];
    for (let i = 0; i < 24; i++) {
      g.fillStyle = c[i % c.length];
      g.fillRect(0, (i * n) / 24, n, n / 24 + 1);
    }
    g.fillStyle = "#efe3cb";
    for (let j = 1; j < 24; j += 3)
      for (let i = 0; i < 12; i++) {
        g.save();
        g.translate(((i + 0.5) * n) / 12, ((j + 0.5) * n) / 24);
        g.rotate(Math.PI / 4);
        g.fillRect(-3.4, -3.4, 6.8, 6.8);
        g.restore();
      }
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = r() < 0.5 ? "#fff2" : "#0002";
      g.fillRect(r() * n, r() * n, 3, 1);
    }
  });
  const paw = cell(3, (n) => {
    g.clearRect(0, 0, n, n);
    g.fillStyle = "#fff";
    const dot = (x: number, y: number, a: number, b: number) => {
      g.beginPath();
      g.ellipse(x * n, y * n, a * n, b * n, 0, 0, 7);
      g.fill();
    };
    dot(0.5, 0.67, 0.2, 0.16);
    dot(0.22, 0.45, 0.08, 0.11);
    dot(0.41, 0.28, 0.085, 0.12);
    dot(0.61, 0.28, 0.085, 0.12);
    dot(0.79, 0.45, 0.08, 0.11);
  });
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return { map, grain, wood, stripes, paw };
}

/** Boxes, drums and cloths in the frame of whatever they belong to. */
function builder(batch: Batch, cells: ReturnType<typeof page>) {
  const put = (
    [a, b, c, d]: V[],
    color: T.Color,
    [u, v, U, W]: Cell,
    w = 1,
    h = 1,
  ) => {
    // A piece of the page in proportion to the size of the face.
    const X = u + (U - u) * Math.min(1, w),
      Y = v + (W - v) * Math.min(1, h);
    batch.tri(a, b, c, color, u, v, X, v, X, Y);
    batch.tri(a, c, d, color, u, v, X, Y, u, Y);
  };
  function at(x: number, y: number, z: number, yaw: number) {
    const s = Math.sin(yaw),
      c = Math.cos(yaw);
    const p = (a: number, b: number, e: number): V => [
      x + a * c + e * s,
      y + b,
      z - a * s + e * c,
    ];
    const box = (
      [X0, X1]: number[],
      [Y0, Y1]: number[],
      [Z0, Z1]: number[],
      color: string,
      cell = cells.grain,
    ) => {
      const k = col(color),
        w = X1 - X0,
        h = Y1 - Y0,
        d = Z1 - Z0;
      const f = (q: V[], m: number, n: number) => put(q, k, cell, m / 2, n / 2);
      f([p(X0, Y0, Z1), p(X1, Y0, Z1), p(X1, Y1, Z1), p(X0, Y1, Z1)], w, h);
      f([p(X1, Y0, Z0), p(X0, Y0, Z0), p(X0, Y1, Z0), p(X1, Y1, Z0)], w, h);
      f([p(X1, Y0, Z1), p(X1, Y0, Z0), p(X1, Y1, Z0), p(X1, Y1, Z1)], d, h);
      f([p(X0, Y0, Z0), p(X0, Y0, Z1), p(X0, Y1, Z1), p(X0, Y1, Z0)], d, h);
      f([p(X0, Y1, Z1), p(X1, Y1, Z1), p(X1, Y1, Z0), p(X0, Y1, Z0)], w, d);
      f([p(X0, Y0, Z0), p(X1, Y0, Z0), p(X1, Y0, Z1), p(X0, Y0, Z1)], w, d);
    };
    /** Rings of (radius, height), round an upright axis or one along x. */
    const drum = (
      [cx, cy, cz]: V,
      rings: [number, number][],
      color: string,
      lying = false,
      n = 14,
    ) => {
      const k = col(color);
      const q = (i: number, j: number): V => {
        const [r, h] = rings[i],
          t = (j / n) * Math.PI * 2,
          a = Math.cos(t) * r,
          b = Math.sin(t) * r;
        return lying ? p(cx + h, cy + a, cz + b) : p(cx + a, cy + h, cz - b);
      };
      for (let i = 1; i < rings.length; i++)
        for (let j = 0; j < n; j++)
          put(
            [q(i - 1, j), q(i - 1, j + 1), q(i, j + 1), q(i, j)],
            k,
            cells.grain,
            0.1,
            0.3,
          );
    };
    const rod = (a: V, b: V, r: number, color: string) => {
      const A = new T.Vector3(...p(...a)),
        B = new T.Vector3(...p(...b)),
        way = B.clone().sub(A).normalize(),
        u = new T.Vector3(0.3, 1, 0.2).cross(way).normalize(),
        v = way.clone().cross(u);
      const q = (o: T.Vector3, j: number): V => {
        const t = (j / 5) * Math.PI * 2;
        return o
          .clone()
          .addScaledVector(u, Math.cos(t) * r)
          .addScaledVector(v, Math.sin(t) * r)
          .toArray();
      };
      for (let j = 0; j < 5; j++)
        put(
          [q(A, j), q(A, j + 1), q(B, j + 1), q(B, j)],
          col(color),
          cells.grain,
          0.05,
          0.05,
        );
    };
    const quad = (q: V[], color: string, cell: Cell, w = 1, h = 1) =>
      put(
        q.map((a) => p(...a)),
        col(color),
        cell,
        w,
        h,
      );
    return { p, box, drum, rod, quad };
  }
  return { at, put };
}

const membranes = [
  "#8f938d",
  "#a2573c",
  "#6f8d74",
  "#b3a995",
  "#9a5a44",
  "#7e8487",
];
const washing = [
  "#f2eee4",
  "#7fa3c4",
  "#c4574c",
  "#e9d9a6",
  "#f4f1ea",
  "#54708f",
  "#d98f9c",
  "#86a27a",
];

function build(way: NonNullable<ReturnType<typeof eaves>>) {
  const batch = new Batch(),
    felt = new Batch(),
    cells = page(),
    { at, put } = builder(batch, cells),
    r = random(5254);

  // The roofs themselves: painted felt, patched, with a kerb to the street.
  let n = 0;
  for (const [id, { b, top }] of way.houses) {
    const paint = col(membranes[n++ % membranes.length]);
    const y = top - 0.002;
    const start = felt.xyz.length / 3;
    felt.flat(b.p, y, paint);
    const [u, v, U, W] = cells.grain;
    for (let i = start; i < felt.xyz.length / 3; i++) {
      // The page does not repeat, so the whole roof takes one piece of it.
      const X = (felt.xyz[i * 3] - b.p[0][0]) / 26 + 0.5,
        Z = (felt.xyz[i * 3 + 2] - b.p[0][1]) / 26 + 0.5;
      felt.uv[i * 2] = u + (U - u) * X;
      felt.uv[i * 2 + 1] = v + (W - v) * Z;
    }
    b.p.forEach((_: unknown, i: number) => {
      const f = way.frame(id, i),
        [x, z] = f.at(0, 0),
        o = at(x, top, z, f.yaw);
      if (!b.faces[i]) return;
      o.box([0, f.l], [0, KERB], [-0.14, 0.02], "#a89f90");
      o.box(
        [-0.02, f.l + 0.02],
        [KERB, KERB + 0.035],
        [-0.17, 0.06],
        "#8d8678",
      );
    });
    // Seams and mended places.
    const f = way.frame(id, b.entrance);
    for (let k = 0; k < 4; k++) {
      const s = 0.5 + r() * Math.max(0.2, f.l - 1.6),
        t = -1.4 - r() * 5,
        [x, z] = f.at(s, t),
        tone = paint.clone().multiplyScalar(0.75 + r() * 0.45);
      const o = at(x, top + 0.004 + k * 0.003, z, f.yaw),
        w = 0.4 + r() * 0.9,
        d = 0.3 + r() * 0.8;
      put(
        [o.p(0, 0, 0), o.p(w, 0, 0), o.p(w, 0, -d), o.p(0, 0, -d)],
        tone,
        cells.grain,
        w / 2,
        d / 2,
      );
    }
  }

  for (const { kind, x, y, z, yaw, w, d, h, id } of way.props) {
    const o = at(x, y, z, yaw),
      X = [-w / 2, w / 2],
      Z = [-d / 2, d / 2];
    if (kind === "chimney") {
      o.box(X, [0, h - 0.34], Z, "#a5644c");
      o.box(
        [X[0] - 0.05, X[1] + 0.05],
        [h - 0.34, h - 0.25],
        [Z[0] - 0.05, Z[1] + 0.05],
        "#b9ae9c",
      );
      o.drum(
        [0, h - 0.25, 0],
        [
          [0.13, 0],
          [0.11, 0.2],
          [0.15, 0.25],
          [0.12, 0.25],
          [0.1, 0],
        ],
        "#b0583a",
      );
    } else if (kind === "tank") {
      for (const a of [-0.34, 0.34])
        o.box([a - 0.05, a + 0.05], [0, 0.18], [-0.42, 0.42], "#7b7f80");
      o.drum(
        [0, 0.18, 0],
        [
          [0.46, 0],
          [0.47, 0.3],
          [0.44, 0.33],
          [0.47, 0.37],
          [0.47, 0.66],
          [0.44, 0.69],
          [0.46, 0.73],
          [0.4, 0.93],
          [0.2, 1.02],
          [0.2, 1.1],
          [0, 1.12],
        ],
        "#3a6ea5",
        false,
        20,
      );
      o.rod([0.44, 0.24, 0], [0.62, 0.02, 0], 0.025, "#c9c9c4");
    } else if (kind === "solar") {
      // The water heater that stands on every other roof.
      const lo = 0.12,
        hi = 0.92;
      for (const a of [-0.45, 0.45]) {
        o.rod([a, 0, -0.75], [a, hi, -0.75], 0.022, "#a9adad");
        o.rod([a, 0, 0.85], [a, lo, 0.85], 0.022, "#a9adad");
        o.rod([a, lo, 0.85], [a, hi, -0.6], 0.022, "#a9adad");
      }
      o.quad(
        [
          [-0.5, lo + 0.03, 0.88],
          [0.5, lo + 0.03, 0.88],
          [0.5, hi - 0.02, -0.52],
          [-0.5, hi - 0.02, -0.52],
        ],
        "#1c2a3a",
        cells.grain,
        0.5,
        0.7,
      );
      for (let k = 0; k <= 5; k++)
        o.rod(
          [-0.5 + k * 0.2, lo + 0.045, 0.88],
          [-0.5 + k * 0.2, hi, -0.52],
          0.008,
          "#8a9aa8",
        );
      o.drum(
        [0, hi, -0.75],
        [
          [0, -0.55],
          [0.17, -0.53],
          [0.2, -0.48],
          [0.2, 0.48],
          [0.17, 0.53],
          [0, 0.55],
        ],
        "#e4e6e4",
        true,
        16,
      );
    } else if (kind === "hut") {
      o.box(X, [0, h], Z, "#d3c4a6");
      o.box(
        [X[0] - 0.12, X[1] + 0.12],
        [h, h + 0.07],
        [Z[0] - 0.12, Z[1] + 0.16],
        "#8a5440",
      );
      o.box(
        [-0.36, 0.36],
        [0.05, 1.72],
        [Z[1] - 0.02, Z[1] + 0.03],
        "#3f6b66",
        cells.wood,
      );
      o.box([-0.43, 0.43], [1.72, 1.8], [Z[1], Z[1] + 0.05], "#efe6d2");
      o.box([0.24, 0.28], [0.85, 0.89], [Z[1] + 0.03, Z[1] + 0.08], "#c9a14c");
      // A dish that looks for a satellite in the south.
      o.rod([X[0] + 0.2, h, 0], [X[0] + 0.2, h + 0.5, 0], 0.02, "#9a9c9b");
      const q = at(...o.p(X[0] + 0.2, h + 0.62, 0), 0.5);
      for (let j = 0; j < 14; j++) {
        const e = (k: number, r: number): V => {
          const t = (k / 14) * Math.PI * 2;
          return [
            Math.cos(t) * r,
            Math.sin(t) * r * 0.94 + r * 0.1,
            -0.1 + r * r * 0.7,
          ];
        };
        q.quad(
          [e(j, 0), e(j, 0.36), e(j + 1, 0.36), e(j + 1, 0)],
          "#dcdcd6",
          cells.grain,
          0.2,
          0.2,
        );
      }
      q.rod([0, -0.3, 0], [0, 0.02, 0.34], 0.012, "#8f9190");
    } else if (kind === "coop") {
      // Pigeon fanciers are as much Balat as the washing is.
      o.box(X, [0.32, 0.38], Z, "#7a5a3a", cells.wood);
      for (const a of X)
        for (const c of Z)
          o.box(
            [a - 0.03, a + 0.03],
            [0, h],
            [c - 0.03, c + 0.03],
            "#6b4c30",
            cells.wood,
          );
      o.box([X[0], X[0] + 0.03], [0.38, h], Z, "#93b0ae", cells.wood);
      o.box(X, [0.38, h], [Z[0], Z[0] + 0.03], "#93b0ae", cells.wood);
      o.box(
        [X[0] - 0.08, X[1] + 0.08],
        [h - 0.05, h],
        [Z[0] - 0.08, Z[1] + 0.08],
        "#8b3f33",
        cells.wood,
      );
      for (let k = 1; k < 16; k++) {
        const c = Z[0] + (d * k) / 16;
        o.rod([X[1], 0.38, c], [X[1], h - 0.05, c], 0.006, "#5a5d5c");
      }
      for (let k = 1; k < 8; k++) {
        const e = 0.38 + ((h - 0.43) * k) / 8;
        o.rod([X[1], e, Z[0]], [X[1], e, Z[1]], 0.006, "#5a5d5c");
        if (k < 7)
          o.rod(
            [X[0] + (w * k) / 7, 0.38, Z[1]],
            [X[0] + (w * k) / 7, h - 0.05, Z[1]],
            0.006,
            "#5a5d5c",
          );
      }
      o.box(
        [X[0] + 0.03, X[1] - 0.1],
        [0.85, 0.88],
        [Z[0] + 0.1, Z[0] + 0.45],
        "#a98758",
        cells.wood,
      );
    } else if (kind === "tin") {
      // Flowers in an olive oil tin.
      o.box(
        [-0.12, 0.12],
        [0, 0.26],
        [-0.12, 0.12],
        id === MEETING ? "#c9a227" : "#b8443a",
      );
      o.box([-0.1, 0.1], [0.24, 0.262], [-0.1, 0.1], "#4a3524");
      for (let k = 0; k < 26; k++) {
        const t = r() * 7,
          m = 0.05 + r() * 0.15,
          e = 0.3 + r() * 0.24,
          s = 0.045 + r() * 0.03,
          c = Math.cos(t),
          q = Math.sin(t);
        const red = k > 18;
        o.quad(
          [
            [c * m - q * s, e, q * m + c * s],
            [c * (m + s), e + s * 0.7, q * (m + s)],
            [c * m + q * s, e + 0.02, q * m - c * s],
            [c * (m - s), e - s * 0.4, q * (m - s)],
          ],
          red ? "#c93a45" : k % 2 ? "#4d6b35" : "#688a45",
          cells.grain,
          0.05,
          0.05,
        );
      }
    } else if (kind === "sofa") {
      const red = "#7d3d3a",
        dark = "#683130";
      o.box(X, [0.1, 0.28], Z, dark);
      for (const [a, c] of [
        [X[0] + 0.24, -0.02],
        [0.02, X[1] - 0.24],
      ])
        o.box([a, c], [0.28, 0.42], [Z[0] + 0.2, Z[1]], red);
      o.box(X, [0.28, 0.86], [Z[0], Z[0] + 0.2], red);
      for (const a of [X[0], X[1] - 0.22])
        o.box([a, a + 0.22], [0.28, 0.6], Z, dark);
      for (const a of [X[0] + 0.08, X[1] - 0.08])
        for (const c of [Z[0] + 0.08, Z[1] - 0.08])
          o.box(
            [a - 0.03, a + 0.03],
            [0, 0.1],
            [c - 0.03, c + 0.03],
            "#3d2a1c",
            cells.wood,
          );
    }
  }

  // The ladder on the wall, with a trail of paws that somebody painted.
  way.ledges.forEach(({ kind, x, y, z, yaw, w, d }, i) => {
    const o = at(x, y, z, yaw),
      X = [-w / 2, w / 2],
      Z = [-d / 2, d / 2];
    if (kind === "crate") {
      const low = way.street - y;
      const half = low / 2;
      for (const [a, b, m] of [
        [low, half - 0.01, 0],
        [half + 0.01, 0, 0.05],
      ] as const) {
        for (const c of [Z[0], Z[1] - 0.025])
          for (let k = 0; k < 3; k++) {
            const e = a + ((b - a) * (k + 0.12)) / 3;
            o.box(
              [X[0] + m, X[1] - m],
              [e, e + ((b - a) / 3) * 0.78],
              [c, c + 0.025],
              k % 2 ? "#b98d58" : "#a77c4a",
              cells.wood,
            );
          }
        for (const c of [X[0] + m, X[1] - m - 0.025])
          for (let k = 0; k < 3; k++) {
            const e = a + ((b - a) * (k + 0.12)) / 3;
            o.box(
              [c, c + 0.025],
              [e, e + ((b - a) / 3) * 0.78],
              Z,
              "#a77c4a",
              cells.wood,
            );
          }
        o.box([X[0] + m, X[1] - m], [b - 0.03, b], Z, "#c39a66", cells.wood);
      }
    } else if (kind === "cooler") {
      o.box(X, [-0.6, 0], Z, "#dcdbd2");
      for (const a of X)
        o.box(
          [a * 0.8 - 0.02, a * 0.8 + 0.02],
          [-0.64, -0.6],
          [-0.38, Z[1]],
          "#6f706c",
        );
      o.drum(
        [-0.1, -0.3, Z[1] + 0.006],
        [
          [0.0, 0],
          [0.24, 0],
        ],
        "#33383a",
      );
      const c = o.p(-0.1, -0.3, Z[1] + 0.012),
        q = at(...c, yaw);
      for (let k = 0; k < 18; k++) {
        const t = (k / 18) * Math.PI * 2,
          e = ((k + 1) / 18) * Math.PI * 2;
        const s = (a: number, m: number): V => [
          Math.cos(a) * m,
          Math.sin(a) * m,
          0,
        ];
        q.quad(
          [s(t, 0), s(t, 0.24), s(e, 0.24), s(e, 0)],
          "#33383a",
          cells.grain,
          0.1,
          0.1,
        );
        if (k % 3 === 0)
          q.rod(
            [0, 0, 0.012],
            [Math.cos(t) * 0.24, Math.sin(t) * 0.24, 0.012],
            0.005,
            "#c9c9c2",
          );
      }
      for (const m of [0.08, 0.16, 0.24])
        for (let k = 0; k < 18; k++) {
          const t = (k / 18) * Math.PI * 2,
            e = ((k + 1) / 18) * Math.PI * 2;
          q.rod(
            [Math.cos(t) * m, Math.sin(t) * m, 0.012],
            [Math.cos(e) * m, Math.sin(e) * m, 0.012],
            0.005,
            "#c9c9c2",
          );
        }
      o.rod(
        [X[1], -0.45, 0],
        [X[1] + 0.12, -0.9, Z[0] - 0.03],
        0.02,
        "#e8e6dc",
      );
    } else {
      const c = i % 3 ? "#3f7f86" : "#c98f3d";
      o.box(X, [-0.045, 0], Z, c, cells.wood);
      o.box(X, [0, 0.008], [Z[0] + 0.04, Z[1] - 0.04], "#b99b74");
      for (const a of [X[0] + 0.1, X[1] - 0.1]) {
        o.box(
          [a - 0.018, a + 0.018],
          [-0.36, -0.045],
          [Z[0] - 0.06, Z[0] - 0.03],
          "#6b4c30",
          cells.wood,
        );
        o.rod(
          [a, -0.33, Z[0] - 0.05],
          [a, -0.05, Z[1] - 0.06],
          0.016,
          "#6b4c30",
        );
      }
    }
  });
  {
    const [x, z] = way.wall.at(0, 0),
      o = at(x, 0, z, way.wall.yaw);
    const marks = [
      [way.ledges[0], 0.75],
      [way.ledges[1], 2.15],
      [way.ledges[2], 3.55],
      [way.ledges[3], 2.15],
    ] as const;
    marks.forEach(([, s], i) => {
      const y = way.ledges[i].y,
        next = marks[i + 1]?.[1] ?? s,
        up = (way.ledges[i + 1]?.y ?? y + 0.9) - y;
      for (let k = 0; k < 4; k++) {
        const u = (k + 0.6) / 4,
          cx = s + (next - s) * u + (k % 2 ? 0.05 : -0.05),
          cy = y + 0.12 + (up - 0.1) * u,
          lean = Math.atan2(next - s, up) * 0.8,
          e = 0.052;
        const c = (a: number, b: number): V => [
          cx + (a * Math.cos(lean) + b * Math.sin(lean)) * e,
          cy + (b * Math.cos(lean) - a * Math.sin(lean)) * e,
          0.022,
        ];
        o.quad([c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)], "#f4efe2", cells.paw);
      }
    });
  }

  // The plank, with battens like those of a hen house.
  {
    const { a, b, w, length } = way.bridge,
      yaw = Math.atan2(b[0] - a[0], b[2] - a[2]),
      climb = (b[1] - a[1]) / length,
      o = at(a[0], a[1], a[2], yaw);
    for (const [m, k] of [
      [-w / 2, "#b08a5a"],
      [0, "#a27c4e"],
    ] as const) {
      const M = m + w / 2;
      const s = (x: number, y: number, z: number): V => [x, y + z * climb, z];
      const L = length;
      o.quad([s(m, 0, 0), s(M, 0, 0), s(M, 0, L), s(m, 0, L)], k, cells.wood);
      o.quad(
        [s(m, -0.05, L), s(M, -0.05, L), s(M, -0.05, 0), s(m, -0.05, 0)],
        k,
        cells.wood,
      );
      o.quad(
        [s(M, -0.05, 0), s(M, -0.05, L), s(M, 0, L), s(M, 0, 0)],
        k,
        cells.wood,
        1,
        0.1,
      );
      o.quad(
        [s(m, -0.05, L), s(m, -0.05, 0), s(m, 0, 0), s(m, 0, L)],
        k,
        cells.wood,
        1,
        0.1,
      );
    }
    for (let z = 0.25; z < length; z += 0.3)
      o.box(
        [-w / 2, w / 2],
        [z * climb, z * climb + 0.018],
        [z - 0.02, z + 0.02],
        "#7d5c38",
        cells.wood,
      );
    // A rail of rope on one side: for people it would not do.
    for (const z of [0.3, length - 0.3])
      o.rod(
        [-w / 2, z * climb - 0.2, z],
        [-w / 2, z * climb + 0.62, z],
        0.022,
        "#6b4c30",
      );
    for (let k = 0; k < 10; k++) {
      const q = (j: number): V => {
        const u = j / 10,
          z = 0.3 + (length - 0.6) * u;
        return [-w / 2, z * climb + 0.58 - 0.9 * u * (1 - u), z];
      };
      o.rod(q(k), q(k + 1), 0.011, "#c8b48a");
    }
  }

  // Washing, hung along the terrace.
  for (const [id, s0, s1, t] of [
    [527404956, 1.2, 3.9, -4.4],
    [527404955, 0.3, 3.2, -1.7],
    [527404953, 0.9, 5.2, -4.9],
    [527404959, 0.5, 3.2, -6.6],
  ]) {
    const f = way.frame(id, id === 527404955 ? 4 : 3),
      [x, z] = f.at(s0, t),
      o = at(x, way.houses.get(id)!.top, z, f.yaw),
      l = s1 - s0,
      H = 1.62;
    for (const a of [0, l]) {
      o.rod([a, 0, 0], [a, H + 0.05, 0], 0.024, "#7c7f7e");
      o.drum(
        [a, 0, 0],
        [
          [0.16, 0],
          [0.13, 0.16],
          [0, 0.17],
        ],
        "#9b968c",
      );
    }
    const line = (u: number) => H - 0.3 * u * (1 - u);
    for (let k = 0; k < 8; k++)
      o.rod(
        [(l * k) / 8, line(k / 8), 0],
        [(l * (k + 1)) / 8, line((k + 1) / 8), 0],
        0.006,
        "#d9d5c8",
      );
    for (let a = 0.18; a < l - 0.4;) {
      const w = 0.3 + r() * 0.42,
        h = 0.4 + r() * 0.55,
        c = washing[Math.floor(r() * washing.length)],
        blow = 0.05 + r() * 0.09;
      if (a + w > l - 0.1) break;
      const q = (i: number, j: number): V => {
        const u = a + (w * i) / 4,
          v = j / 4;
        return [
          u,
          line(u / l) - h * v,
          blow * v * v * 1.6 + Math.sin(i * 1.7 + a * 9) * 0.025 * v,
        ];
      };
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++)
          o.quad(
            [q(i, j + 1), q(i + 1, j + 1), q(i + 1, j), q(i, j)],
            c,
            cells.grain,
            0.2,
            0.2,
          );
      for (const i of [0.03, w - 0.03])
        o.box(
          [a + i - 0.008, a + i + 0.008],
          [line((a + i) / l) - 0.05, line((a + i) / l) + 0.025],
          [-0.012, 0.012],
          "#d8b06a",
        );
      a += w + 0.05 + r() * 0.12;
    }
  }

  // Where they meet: a rug, bowls and one cushion that stays free.
  {
    const { x, y, z, yaw } = way.meeting,
      o = at(x, y, z, yaw);
    o.quad(
      [
        [-1.55, 0.024, -0.15],
        [1.55, 0.024, -0.15],
        [1.55, 0.024, -1.6],
        [-1.55, 0.024, -1.6],
      ],
      "#fff",
      cells.stripes,
    );
    const cushion = (a: number, c: number, k: string) =>
      o.drum(
        [a, 0.012, c],
        [
          [0.2, 0],
          [0.235, 0.022],
          [0.22, 0.045],
          [0.12, 0.05],
          [0, 0.05],
        ],
        k,
        false,
        18,
      );
    cushion(0, 0, "#d9a441");
    for (const [i, g] of way.meeting.guests.entries()) {
      if (g.y > y + 0.2) continue;
      const s = Math.sin(yaw),
        c = Math.cos(yaw),
        dx = g.x - x,
        dz = g.z - z;
      cushion(
        dx * c - dz * s,
        dx * s + dz * c,
        ["#3f7f86", "#a4473d", "#6d7f4d", "#8c5a86"][i % 4],
      );
    }
    for (const [a, c, k, f] of [
      [-0.5, -0.8, "#c9ced0", "#7a4a2c"],
      [-0.15, -0.95, "#3a6ea5", "#a9c6d2"],
    ] as const) {
      o.drum(
        [a, 0.026, c],
        [
          [0.1, 0],
          [0.12, 0.05],
          [0.105, 0.05],
          [0.09, 0.035],
        ],
        k,
      );
      o.drum(
        [a, 0.026, c],
        [
          [0.092, 0.036],
          [0, 0.038],
        ],
        f,
      );
    }
  }
  const material = new T.MeshLambertMaterial({
    map: cells.map,
    vertexColors: true,
    side: T.DoubleSide,
    shadowSide: T.BackSide,
    alphaTest: 0.5,
  });
  const root = new T.Group();
  // Flat felt that throws a shadow would only throw it on itself.
  for (const [mesh, casts] of [
    [batch.mesh(material), true],
    [felt.mesh(material), false],
  ] as const) {
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  return root;
}

/** The roofs with the cats that wait there; both only while one is near. */
export function rooftops(scene: T.Scene, city: City) {
  const way = eaves(city);
  if (!way) return;
  const { meeting } = way;
  let mesh: T.Group | undefined;
  type Guest = { den: T.Group; model: ReturnType<typeof kitty>; yaw: number };
  let party: Guest[] | undefined;
  const guests = meeting.guests.slice(0, lite ? 4 : 6);
  return {
    ...way,
    /** How far a cat is from the free cushion; far below is far away. */
    near: (x: number, y: number, z: number) =>
      Math.hypot(meeting.x - x, (meeting.y - y) * 2, meeting.z - z),
    tick(dt: number, x: number, z: number, y?: number) {
      const far = Math.hypot(meeting.x - x, meeting.z - z);
      if (far < 120 && !mesh) scene.add((mesh = build(way)));
      if (mesh) mesh.visible = far < 130;
      // Nobody in the street can see them.
      const seen = far < 45 && y !== undefined && y > meeting.y - 5;
      if (!seen) {
        for (const { den, model } of party ?? []) {
          model.dispose();
          scene.remove(den);
        }
        party = undefined;
        return false;
      }
      party ??= guests.map((g) => {
        const den = new T.Group();
        den.position.set(g.x, g.y, g.z);
        scene.add(den);
        const model = kitty(den, coats[g.coat]);
        model.settle();
        return { den, model, yaw: Math.PI - g.heading };
      });
      party.forEach(({ den, model, yaw }, i) => {
        // They look round at whoever comes, and then at the water again.
        const g = guests[i],
          away = Math.hypot(g.x - x, g.z - z);
        let turn = 0;
        if (away < 4.5 && away > 0.9 && far > 0.8) {
          const off = Math.atan2(x - g.x, z - g.z) - yaw;
          turn = T.MathUtils.clamp(
            Math.atan2(Math.sin(off), Math.cos(off)),
            -1.1,
            1.1,
          );
        }
        den.rotation.y = T.MathUtils.damp(
          den.rotation.y || yaw,
          yaw + turn,
          1.1 + i * 0.25,
          dt,
        );
        model.detail(away < 3 ? 0 : away < 9 ? 1 : 2);
        model.animate(dt, { speed: 0, turn: 0, air: false, rise: 0 });
      });
      return true;
    },
  };
}
