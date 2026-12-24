import * as T from "three";
import type { City } from "./world";
import { Batch } from "./batch";
type V = [number, number, number];
export function plaques(city: City) {
  const names = [
    ...new Set(city.roads.map((r) => r.name).filter(Boolean)),
  ].sort();
  const canvas = document.createElement("canvas");
  const cols = 8,
    rows = Math.ceil(names.length / cols),
    w = 384,
    h = 98;
  canvas.width = w * cols;
  canvas.height = h * rows;
  const c = canvas.getContext("2d")!;
  c.textAlign = "center";
  const index = new Map<string, number>();
  names.forEach((name, i) => {
    index.set(name, i);
    const x = (i % cols) * w,
      y = Math.floor(i / cols) * h;
    c.fillStyle = "#671a18";
    c.fillRect(x, y, w, h);
    c.fillStyle = "#bc2925";
    c.fillRect(x + 3, y + 3, w - 6, h - 6);
    c.strokeStyle = "#ffeae2";
    c.lineWidth = 2;
    c.strokeRect(x + 6, y + 6, w - 12, h - 12);
    c.fillStyle = "#fff9ef";
    c.font = "bold 21px system-ui";
    c.fillText("F A T İ H", x + w / 2, y + 31);
    c.font = "bold 42px system-ui";
    c.fillText(name.toLocaleUpperCase("tr-TR"), x + w / 2, y + 77, w - 34);
    for (const px of [x + 13, x + w - 13]) {
      c.beginPath();
      c.arc(px, y + h / 2, 3, 0, 7);
      c.fill();
    }
  });
  const tex = new T.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshLambertMaterial({ map: tex, vertexColors: true });
  function draw(
    batch: Batch,
    name: string,
    point: (s: number, y: number, t: number) => V,
    mid: number,
    y: number,
  ) {
    const i = index.get(name);
    if (i === undefined) return;
    const v = 1 - (Math.floor(i / cols) + 1) / rows,
      u = (i % cols) / cols,
      U = u + 1 / cols,
      V = v + 1 / rows;
    const a = point(mid - 0.61, y, 0.062),
      b = point(mid + 0.61, y, 0.062),
      c = point(mid + 0.61, y + 0.315, 0.062),
      d = point(mid - 0.61, y + 0.315, 0.062);
    const color = new T.Color("#fffdf4").multiplyScalar(1.25);
    batch.tri(a, b, c, color, u, v, U, v, U, V);
    batch.tri(a, c, d, color, u, v, U, V, u, V);
  }
  return { mat, draw };
}
