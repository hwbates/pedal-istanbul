import * as T from "three";
import earcut from "earcut";
import type { P } from "./world";
type V = [number, number, number];
export class Batch {
  xyz: number[] = [];
  uv: number[] = [];
  rgb: number[] = [];
  /** Only for soft shapes; everything else gets the normals of its faces. */
  normal: number[] = [];
  tri(
    a: V,
    b: V,
    c: V,
    color: T.Color,
    u = 0,
    v = 0,
    U = 1,
    V = 0,
    s = 1,
    t = 1,
  ) {
    this.xyz.push(...a, ...b, ...c);
    this.uv.push(u, v, U, V, s, t);
    for (let i = 0; i < 3; i++) this.rgb.push(color.r, color.g, color.b);
  }
  quad(a: V, b: V, c: V, d: V, color: T.Color, w = 1, h = 1) {
    this.tri(a, b, c, color, 0, 0, w, 0, w, h);
    this.tri(a, c, d, color, 0, 0, w, h, 0, h);
  }
  flat(p: P[], y: number, color: T.Color) {
    const idx = earcut(p.flat());
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = idx.slice(i, i + 3).map((j) => p[j]);
      this.tri(
        [a[0], y, a[1]],
        [b[0], y, b[1]],
        [c[0], y, c[1]],
        color,
        ...a,
        ...b,
        ...c,
      );
    }
  }
  mesh(mat: T.Material) {
    const g = new T.BufferGeometry();
    for (const [key, arr, n] of [
      ["position", this.xyz, 3],
      ["color", this.rgb, 3],
      ["uv", this.uv, 2],
    ] as const)
      g.setAttribute(key, new T.Float32BufferAttribute(arr, n));
    if (this.normal.length === this.xyz.length)
      g.setAttribute("normal", new T.Float32BufferAttribute(this.normal, 3));
    else g.computeVertexNormals();
    return new T.Mesh(g, mat);
  }
}
