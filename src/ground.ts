import * as T from "three";
import earcut from "earcut";
import { inside } from "./math.mjs";
import { heightAt } from "./terrain.mjs";
export type Terrain = {
  nx: number;
  nz: number;
  step: number;
  x0: number;
  z0: number;
  heights: number[];
};
export function pose(
  t: Terrain,
  x: number,
  z: number,
  angle: number,
  offset: number,
) {
  const h = heightAt(t, x, z);
  const n = new T.Vector3(
    heightAt(t, x - 1, z) - heightAt(t, x + 1, z),
    2,
    heightAt(t, x, z - 1) - heightAt(t, x, z + 1),
  ).normalize();
  return new T.Matrix4()
    .makeRotationFromQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), n),
    )
    .multiply(new T.Matrix4().makeRotationY(angle))
    .setPosition(x, h + offset, z);
}
type P = [number, number];
// Part of a polygon that lies inside a triangle (Sutherland-Hodgman).
function clip(poly: P[], tri: P[]) {
  const turn = (a: P, b: P, p: P) =>
    (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const sign = Math.sign(turn(tri[0], tri[1], tri[2]));
  for (let k = 0; k < 3 && poly.length; k++) {
    const a = tri[k],
      b = tri[(k + 1) % 3],
      out: P[] = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length],
        u = sign * turn(a, b, p),
        v = sign * turn(a, b, q);
      if (u >= 0) out.push(p);
      if (u * v < 0) {
        const f = u / (u - v);
        out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
      }
    });
    poly = out;
  }
  return poly;
}
// The grid is cut along both banks so that the quay drops to the water.
export function groundGrid(t: Terrain, shore: { near: P[]; far: P[] }) {
  const w = t.step * (t.nx - 1),
    d = t.step * (t.nz - 1);
  const mesh = new T.PlaneGeometry(w, d, t.nx - 1, t.nz - 1)
    .rotateX(-Math.PI / 2)
    .translate(t.x0 + w / 2, 0, t.z0 + d / 2);
  const pos = mesh.getAttribute("position"),
    uv = mesh.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, t.heights[i]);
    uv.setXY(i, pos.getX(i), pos.getZ(i));
  }
  mesh.computeVertexNormals();
  const { near, far } = shore;
  const land: P[][] = [
    [...near, [-4000, near.at(-1)![1]], [-4000, 4000], [near[0][0], 4000]],
    [...far, [4000, far.at(-1)![1]], [4000, -4000], [far[0][0], -4000]],
  ];
  const cut = new Set<number>();
  for (const line of [near, far])
    for (let i = 1; i < line.length; i++) {
      const lo = [0, 1].map((k) => Math.min(line[i - 1][k], line[i][k])),
        hi = [0, 1].map((k) => Math.max(line[i - 1][k], line[i][k]));
      const cell = (v: number, from: number, n: number) =>
        Math.max(0, Math.min(n - 2, Math.floor((v - from) / t.step)));
      if (hi[0] < t.x0 || lo[0] > t.x0 + w || hi[1] < t.z0 || lo[1] > t.z0 + d)
        continue;
      for (let v = cell(lo[1], t.z0, t.nz); v <= cell(hi[1], t.z0, t.nz); v++)
        for (let u = cell(lo[0], t.x0, t.nx); u <= cell(hi[0], t.x0, t.nx); u++)
          cut.add(u + v * (t.nx - 1));
    }
  const old = mesh.index!,
    index: number[] = [],
    xyz = [...pos.array],
    normal = [...mesh.getAttribute("normal").array],
    coords = [...uv.array];
  for (let i = 0; i < old.count; i += 3) {
    const v = [0, 1, 2].map((k) => old.getX(i + k));
    const tri = v.map((k): P => [pos.getX(k), pos.getZ(k)]);
    if (!cut.has(Math.floor(i / 6))) {
      const mid: P = [
        (tri[0][0] + tri[1][0] + tri[2][0]) / 3,
        (tri[0][1] + tri[1][1] + tri[2][1]) / 3,
      ];
      if (land.some((p) => inside(mid, p))) index.push(...v);
      continue;
    }
    for (const ring of land) {
      const p = clip(ring, tri);
      if (p.length < 3) continue;
      const first = xyz.length / 3;
      for (const [x, z] of p) {
        xyz.push(x, heightAt(t, x, z), z);
        normal.push(0, 1, 0);
        coords.push(x, z);
      }
      const faces = earcut(p.flat());
      for (let k = 0; k < faces.length; k += 3) {
        const [a, b, c] = faces.slice(k, k + 3);
        const up =
          (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) -
          (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]);
        index.push(
          first + a,
          first + (up < 0 ? b : c),
          first + (up < 0 ? c : b),
        );
      }
    }
  }
  mesh.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  mesh.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  mesh.setAttribute("uv", new T.Float32BufferAttribute(coords, 2));
  mesh.setIndex(index);
  return mesh;
}
