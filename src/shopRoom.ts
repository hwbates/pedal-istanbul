import * as T from "three";
import { random } from "./math.mjs";
import type { Batch } from "./batch";
type Point = (s: number, y: number, t: number) => [number, number, number];
type Box = (
  s: number,
  y: number,
  t: number,
  w: number,
  h: number,
  d: number,
  color: string,
) => void;

// The shop plane at the back is the distant decor. Everything between it
// and the glass has a world position, including the turned lamps and cups.
export function shopRoom(
  pt: Point,
  box: Box,
  plain: Batch,
  seed: number,
  center: number,
  width: number,
  back: number,
  style: number,
  kind?: string,
) {
  const D = -back;
  if (D < 0.24 || width < 0.76) return;
  const r = random(seed);
  const wood = ["#976344", "#704831", "#815338", "#5c4036"][style];
  const palette = [
    "#d4af6e",
    "#a64532",
    "#2b6862",
    "#31516a",
    "#614033",
    "#ece1cc",
  ];
  const pick = () => palette[Math.floor(r() * palette.length)];
  const W = width - 0.07;
  const lamp = style === 2 ? "#b67732" : "#363334";
  function turned(
    s: number,
    y: number,
    t: number,
    radius: number,
    top: number,
    height: number,
    tint: string,
  ) {
    const shade = new T.Color(tint);
    if (tint === "#ffe2a3") shade.multiplyScalar(2.8);
    const at = (j: number, h: number, rad: number) =>
      pt(
        s + Math.cos((j * Math.PI) / 5) * rad,
        y + h,
        t + Math.sin((j * Math.PI) / 5) * rad,
      );
    for (let j = 0; j < 10; j++) {
      plain.quad(
        at(j, 0, radius),
        at(j, height, top),
        at(j + 1, height, top),
        at(j + 1, 0, radius),
        shade,
      );
      plain.tri(
        pt(s, y + height, t),
        at(j + 1, height, top),
        at(j, height, top),
        shade,
      );
    }
  }
  const pendant = center + W * (r() - 0.5) * 0.46;
  box(pendant, 2.35, -D * 0.49, 0.014, 0.33, 0.014, "#231f1b");
  turned(pendant, 2.08, -D * 0.49, Math.min(0.165, D * 0.4), 0.041, 0.12, lamp);
  turned(pendant, 2.046, -D * 0.49, 0.049, 0.065, 0.034, "#ffe2a3");
  for (const side of [-1, 1]) {
    const at = center + side * (W * 0.5 - 0.012);
    box(at, 1.39, -D * 0.5, 0.03, 2.08, D * 0.91, wood);
    for (const y of [0.69, 1.58, 1.99])
      box(at - side * 0.015, y, -D * 0.5, 0.042, 0.033, D * 0.94, "#ad8351");
  }
  if (kind && ["clothes", "tailor", "dressmaker"].includes(kind)) {
    box(center, 1.87, -D * 0.62, W, 0.026, 0.033, "#cfaa65");
    for (let i = 0; i < 3; i++) {
      const s = center + (i - 1) * W * 0.285,
        t = -D * (0.48 + 0.12 * r()),
        color = pick();
      box(s, 1.805, -D * 0.62, 0.015, 0.14, 0.014, "#cfaa65");
      const width = Math.min(0.248, W * 0.13),
        hem = 1.02 + r() * 0.19;
      const coat = new T.Color(color);
      for (const side of [-1, 1]) {
        const at = (u: number, y: number, z: number) =>
          pt(s + side * width * u, y, t + z);
        plain.quad(
          at(0, hem, 0.043),
          at(0.72, hem, 0.015),
          at(0.66, 1.675, 0),
          at(0, 1.755, 0.043),
          coat,
        );
        plain.quad(
          at(0.61, 1.68, 0),
          at(0.82, 1.65, 0),
          at(1, 1.31, 0.014),
          at(0.76, 1.295, 0.015),
          coat.clone().multiplyScalar(0.82),
        );
        plain.tri(
          at(0, 1.55, 0.05),
          at(0.38, 1.689, 0.036),
          at(0.07, 1.77, 0.054),
          coat.clone().multiplyScalar(1.58),
        );
        plain.quad(
          at(0.72, hem, 0.015),
          at(0.72, hem, -0.06),
          at(0.66, 1.675, -0.06),
          at(0.66, 1.675, 0),
          coat,
        );
      }
      box(s, 1.39, t + 0.05, 0.008, 0.47, 0.009, "#d5c69e");
      for (let k = 0; k < 4; k++)
        box(
          s + 0.016,
          1.23 + k * 0.085,
          t + 0.047,
          0.014,
          0.014,
          0.008,
          "#dfb573",
        );
    }
    return;
  }
  const counter = style === 2;
  const top = counter ? 0.96 : 0.68;
  const depth = Math.min(D * 0.46, 0.41);
  box(
    center,
    top / 2 + 0.105,
    -D * 0.43,
    W * 0.95,
    top - 0.21,
    depth * 0.89,
    wood,
  );
  box(center, top, -D * 0.43, W, 0.056, depth, "#be9267");
  box(
    center,
    top - 0.081,
    -D * 0.43 + depth * 0.45,
    W * 0.95,
    0.026,
    0.024,
    "#38271b",
  );
  if (counter) {
    const s = center - W * 0.26;
    box(s, 1.16, -D * 0.49, W * 0.28, 0.33, depth * 0.72, "#424346");
    box(s, 1.28, -D * 0.49 + depth * 0.39, W * 0.3, 0.11, 0.049, "#bfb9a7");
    for (let j = 0; j < 3; j++) {
      const x = center + W * (0.04 + 0.151 * j),
        t = -D * (0.29 + r() * 0.15);
      turned(x, 1, t, 0.075, 0.075, 0.023, "#c5b99f");
      turned(x, 1.023, t, 0.038, 0.058, 0.095, j === 1 ? "#b86945" : "#e6d8bc");
      box(x + 0.058, 1.073, t, 0.032, 0.043, 0.028, "#e6d8bc");
    }
    return;
  }
  const rows = style === 1 ? 3 : 2;
  for (let row = 0; row < rows; row++) {
    const y = top + 0.03 + row * 0.426,
      t = -D * (0.38 + row * 0.13);
    if (row) box(center, y - 0.016, t, W, 0.032, depth * 0.68, wood);
    const count = Math.max(
      3,
      Math.min(11, Math.floor(W / (style === 1 ? 0.113 : 0.237))),
    );
    for (let i = 0; i < count; i++) {
      const x = center + W * ((i + 0.5) / count - 0.5),
        z = t + (r() - 0.5) * depth * 0.24;
      const w = Math.min(0.165, (W / count) * 0.82);
      if (style === 0) {
        turned(x, y, z, w * 0.52, w * 0.37, 0.077 + r() * 0.06, "#c78842");
      } else if (style === 1) {
        const h = 0.19 + r() * 0.164;
        box(x, y + h / 2, z, w, h, depth * 0.39, pick());
        box(
          x,
          y + h * 0.77,
          z + depth * 0.2,
          w * 0.75,
          0.014,
          0.012,
          "#e9d6ab",
        );
      } else if (
        (!kind || ["pottery", "craft", "gift"].includes(kind)) &&
        i % 2 === row % 2
      ) {
        const h = 0.17 + r() * 0.115,
          tint = pick(),
          radius = Math.min(w * 0.51, D * 0.25);
        turned(x, y, z, radius * 0.65, radius, h * 0.46, tint);
        turned(x, y + h * 0.46, z, radius, radius * 0.44, h * 0.31, tint);
        turned(
          x,
          y + h * 0.77,
          z,
          radius * 0.44,
          radius * 0.48,
          h * 0.23,
          tint,
        );
        turned(x, y + h, z, radius * 0.54, radius * 0.54, 0.012, "#c6a268");
      } else {
        const h = 0.128 + r() * 0.127;
        box(x, y + h / 2, z, w, h, depth * 0.34, pick());
        box(
          x,
          y + h * 0.54,
          z + depth * 0.175,
          w * 0.8,
          h * 0.36,
          0.009,
          "#e7d5ad",
        );
      }
    }
  }
}
