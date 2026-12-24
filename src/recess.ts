import * as T from "three";
import { opening, cutWall, availableDepth } from "./apertures.mjs";
import type { Batch } from "./batch";
import type { P } from "./world";
type V = [number, number, number];
type Pt = (s: number, y: number, t?: number) => V;
type Ring = number[][];
export function skin(pt: Pt, p: P[], edge: number, sides: Batch) {
  const holes = new Map<number, Ring[]>();
  function recess(
    s: number,
    bottom: number,
    w: number,
    height: number,
    front: number,
    wanted: number,
    lining: string,
    rise = 0,
  ) {
    const left = s - w / 2,
      right = s + w / 2;
    const depth =
      front > 0
        ? Math.min(front - 0.02, wanted)
        : availableDepth(p, edge, left, right, wanted);
    if (depth < 0.035) return front + 0.012;
    const ring = opening(left, right, bottom, bottom + height, rise);
    if (!holes.has(front)) holes.set(front, []);
    holes.get(front)!.push(ring);
    const back = front - depth;
    ring.forEach(([x, y], j) => {
      const [u, v] = ring[(j + 1) % ring.length];
      const shade = new T.Color(lining).multiplyScalar(
        j === 0
          ? 0.86
          : y === v || (j > 1 && j < ring.length - 1)
            ? 0.43
            : 0.66,
      );
      sides.quad(
        pt(x, y, front),
        pt(u, v, front),
        pt(u, v, back),
        pt(x, y, back),
        shade,
      );
    });
    return back;
  }
  function surface(
    batch: Batch,
    left: number,
    right: number,
    base: number,
    top: number,
    front: number,
    paint: T.Color,
    U: number,
    V: number,
  ) {
    const openings = holes.get(front) ?? [];
    const { vertices, indices } = cutWall(left, right, base, top, openings);
    const point = ([x, y]: number[]) => pt(x, y, front);
    for (let k = 0; k < indices.length; k += 3) {
      const a = vertices[indices[k]],
        b = vertices[indices[k + 1]],
        c = vertices[indices[k + 2]];
      batch.tri(
        point(a),
        point(b),
        point(c),
        paint,
        a[0] + U,
        a[1] + V,
        b[0] + U,
        b[1] + V,
        c[0] + U,
        c[1] + V,
      );
    }
  }
  return { recess, surface };
}

// Elliptical stone voussoirs, deep inner edge and a glazed fanlight behind.
export function fanlight(
  pt: Pt,
  batch: Batch,
  s: number,
  y: number,
  w: number,
  rise: number,
  back: number,
  trim: string,
) {
  const arc = (j: number, extra: number, z: number) =>
    pt(
      s + (w / 2 + extra) * Math.cos((j * Math.PI) / 16),
      y + (rise + extra) * Math.sin((j * Math.PI) / 16),
      z,
    );
  const stone = new T.Color(trim);
  for (let j = 0; j < 16; j++) {
    const key = j === 7 || j === 8;
    const h = key ? 0.185 : 0.139,
      t = key ? 0.164 : 0.116;
    const paint = stone
      .clone()
      .multiplyScalar(key ? 1.08 : j % 2 ? 0.91 : 0.98);
    batch.quad(
      arc(j, 0, t),
      arc(j, h, t),
      arc(j + 1, h, t),
      arc(j + 1, 0, t),
      paint,
    );
    batch.quad(
      arc(j, 0, 0),
      arc(j, 0, t),
      arc(j + 1, 0, t),
      arc(j + 1, 0, 0),
      stone.clone().multiplyScalar(0.64),
    );
    batch.quad(
      arc(j, h, 0),
      arc(j, h, t),
      arc(j + 1, h, t),
      arc(j + 1, h, 0),
      paint,
    );
    for (const k of [j, j + 1])
      batch.quad(
        arc(k, 0, 0),
        arc(k, h, 0),
        arc(k, h, t),
        arc(k, 0, t),
        stone.clone().multiplyScalar(0.7),
      );
    batch.tri(
      pt(s, y, back),
      arc(j, 0, back),
      arc(j + 1, 0, back),
      new T.Color("#34444a"),
    );
    if (j % 2 === 0 && j > 0)
      batch.tri(
        pt(s, y, back + 0.014),
        arc(j - 0.135, 0, back + 0.014),
        arc(j + 0.135, 0, back + 0.014),
        new T.Color("#b89c69"),
      );
  }
}
