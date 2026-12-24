import * as T from "three";
import { Batch } from "./batch";
import { Kit, frame, point } from "./masonry";
import { heightAt } from "./terrain.mjs";
import { random } from "./math.mjs";
import type { City, P } from "./world";

type Row = [number, number, number, number];
export type Flight = {
  id: number;
  name: string;
  handrail: boolean;
  // Riser colours from the bottom; the rest of the flight stays bare.
  paint?: string[];
  y: number[];
  edge: Row[][];
  ends: [Row, Row];
};
const left = (r: Row): P => [r[0], r[1]],
  right = (r: Row): P => [r[2], r[3]];
const across = (r: Row, f: number): P => [
  r[0] + (r[2] - r[0]) * f,
  r[1] + (r[3] - r[1]) * f,
];

// Stepped streets: one tread for every riser that the terrain climbs.
export function steps(scene: T.Scene, city: City) {
  if (!city.steps.length) return;
  const batch = new Batch(),
    cache = new Map<string, T.Color>();
  const kit = new Kit((_, color) => {
    if (!cache.has(color)) cache.set(color, new T.Color(color));
    return [batch, cache.get(color)!];
  }, true);
  const ground = ([x, z]: P) => heightAt(city.terrain, x, z);
  const v = ([x, z]: P, y: number): [number, number, number] => [x, y, z];
  for (const flight of city.steps) {
    const r = random(city.seed ^ flight.id);
    const shade = (color: string, by = 0.2) =>
      "#" +
      new T.Color(color).multiplyScalar(1 - by / 2 + r() * by).getHexString();
    const painted = flight.paint;
    flight.edge.forEach((row, i) => {
      const y = flight.y[i],
        below = i ? flight.y[i - 1] : -Infinity;
      const base = painted ? "#7b5549" : "#9a958b";
      for (let j = 1; j < row.length; j++) {
        const a = row[j - 1],
          b = row[j],
          color = painted ? "#8a6f60" : shade(base, 0.12);
        kit.quad(
          "plain",
          color,
          v(left(a), y),
          v(left(b), y),
          v(right(b), y),
          v(right(a), y),
        );
        // Later stretches of a landing; the first one is laid with the riser.
        if (painted && j > 1) {
          const columns = Math.max(
            1,
            Math.round(Math.hypot(a[0] - a[2], a[1] - a[3]) / 0.36),
          );
          const rows = Math.max(
            1,
            Math.round(
              Math.hypot(
                (a[0] + a[2] - b[0] - b[2]) / 2,
                (a[1] + a[3] - b[1] - b[3]) / 2,
              ) / 0.26,
            ),
          );
          const lerp = (f: number, d: number): P => {
            const p = across(a, f),
              q = across(b, f);
            return [p[0] + (q[0] - p[0]) * d, p[1] + (q[1] - p[1]) * d];
          };
          for (let m = 0; m < rows; m++)
            for (let k = 0; k < columns; k++) {
              const [f0, f1] = [(k + 0.03) / columns, (k + 0.97) / columns],
                [d0, d1] = [(m + 0.05) / rows, (m + 0.95) / rows];
              kit.quad(
                "plain",
                shade("#927464", 0.3),
                v(lerp(f0, d0), y + 0.005),
                v(lerp(f1, d0), y + 0.005),
                v(lerp(f1, d1), y + 0.005),
                v(lerp(f0, d1), y + 0.005),
              );
            }
        }
        for (const side of [left, right])
          kit.quad(
            "plain",
            painted ? "#6d5a4e" : "#857f75",
            v(side(a), Math.min(y, ground(side(a))) - 0.3),
            v(side(b), Math.min(y, ground(side(b))) - 0.3),
            v(side(b), y),
            v(side(a), y),
          );
      }
      // Riser, one slab at a time so that the paint looks brushed on.
      const first = row[0],
        next = row[1],
        w = Math.hypot(first[2] - first[0], first[3] - first[1]);
      const foot = Math.min(
        y - 0.02,
        i ? below : Math.min(ground(left(first)), ground(right(first))) - 0.1,
      );
      const n = Math.max(1, Math.round(w / (painted ? 0.36 : 0.9)));
      const coat = painted?.[i];
      const depth = Math.hypot(
        (next[0] + next[2] - first[0] - first[2]) / 2,
        (next[1] + next[3] - first[1] - first[3]) / 2,
      );
      // A strip of the tread, measured from its front edge.
      const strip = (f0: number, f1: number, d0: number, d1: number) => {
        const at = (f: number, d: number): P => {
          const p = across(first, f),
            q = across(next, f),
            k = Math.min(1, d / depth);
          return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
        };
        return [at(f0, d0), at(f1, d0), at(f1, d1), at(f0, d1)].map((p) =>
          v(p, y + 0.005),
        );
      };
      for (let k = 0; k < n; k++) {
        const f0 = k / n,
          f1 = (k + 1) / n;
        kit.quad(
          "plain",
          coat ? shade(coat, 0.24) : shade(painted ? "#70503f" : "#837d73"),
          v(across(first, f0), foot),
          v(across(first, f1), foot),
          v(across(first, f1), y),
          v(across(first, f0), y),
        );
        if (!painted) continue;
        // Brick headers along the edge, pale slabs behind them.
        for (const m of [0, 0.5]) {
          const g = 0.04 / n,
            u = (k + m) / n;
          const [a, b, c, d] = strip(u + g, u + 0.5 / n - g, 0, 0.2);
          kit.quad("plain", shade("#94604d", 0.34), a, b, c, d);
        }
        const [a, b, c, d] = strip(f0 + 0.02 / n, f1 - 0.02 / n, 0.22, 0.46);
        kit.quad("plain", shade("#bfb29a", 0.24), a, b, c, d);
        // Worn paving on the rest of a long tread.
        for (let e = 0.48; e < depth - 0.06; e += 0.26) {
          const [a, b, c, d] = strip(
            f0 + 0.02 / n,
            f1 - 0.02 / n,
            e,
            Math.min(depth, e + 0.24),
          );
          kit.quad("plain", shade("#927464", 0.3), a, b, c, d);
        }
      }
      if (!painted) {
        const [a, b, c, d] = strip(0, 1, 0, 0.06);
        kit.quad("plain", "#b9b4a8", a, b, c, d);
      }
    });
    if (flight.handrail) rail(kit, flight);
  }
  const mesh = batch.mesh(
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// Tube on posts, off-centre as in the photographs of Merdivenli Mektep.
function rail(kit: Kit, { edge, y, paint }: Flight) {
  const posts: [P, number][] = [];
  let last: P | undefined;
  edge.forEach((row, i) => {
    row.slice(0, -1).forEach((a, j) => {
      const p = across(
        a.map((n, k) => n + (row[j + 1][k] - n) * 0.35) as Row,
        0.3,
      );
      if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 1.7) return;
      posts.push([p, y[i]]);
      last = p;
    });
  });
  const tube = (a: P, b: P, y0: number, y1: number, color: string) => {
    const f = frame(a, b),
      h = 0.03;
    const ring = (s: number, y: number): [number, number, number][] =>
      [
        [-h, -h],
        [h, -h],
        [h, h],
        [-h, h],
      ].map(([t, u]) => {
        const [x, z] = point(f, s, t);
        return [x, y + u, z];
      });
    const p = ring(0, y0),
      q = ring(f.l, y1);
    for (let k = 0; k < 4; k++) {
      const m = (k + 1) % 4;
      kit.quad("plain", color, p[k], q[k], q[m], p[m]);
    }
  };
  const tints = paint
    ? ["#d8b32c", "#6b5591", "#7f9a9c", "#4c5a52", "#6b5591"]
    : ["#6d7370"];
  posts.forEach(([p, y], i) => {
    const f = frame(p, [p[0] + 1, p[1]]);
    kit.box(tints[i % tints.length], f, 0, y, 0, 0.055, 0.95, 0.055);
    if (i)
      tube(
        posts[i - 1][0],
        p,
        posts[i - 1][1] + 0.95,
        y + 0.95,
        paint ? "#5a4247" : "#6d7370",
      );
  });
}

// Outline of every flight: the bicycle goes round, not over.
export const stepEdges = (city: City) =>
  city.steps.flatMap(({ edge, ends }): [P, P][] => {
    const rows = edge.flat();
    return [
      ...ends.map((r): [P, P] => [left(r), right(r)]),
      ...rows.slice(1).flatMap((r, i): [P, P][] => [
        [left(rows[i]), left(r)],
        [right(rows[i]), right(r)],
      ]),
    ];
  });
